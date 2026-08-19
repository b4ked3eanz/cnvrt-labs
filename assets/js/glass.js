// Figma GLASS material — real refraction + chromatic dispersion of the backdrop.
//
// Not a mimic. The backdrop is genuinely resampled: a displacement map is built
// from the signed distance field of the element's own rounded rect, baked to a
// canvas, and fed to feDisplacementMap inside backdrop-filter. Three passes at
// staggered scales, isolated per channel, give the chromatic split.
//
// Parameters come from Figma's GlassEffect (developers.figma.com/docs/plugins/api/Effect):
//   refraction  0..1   intensity of the refraction distortion (NOT an IOR)
//   depth       px     how far the curved bezel reaches in from the border
//   dispersion  0..1   chromatic aberration
//   frost       px     Figma's blur radius (CSS blur is half of it, as with
//                      BACKGROUND_BLUR elsewhere in this file)
//
// scale_px = depth * refraction, with depth clamped to min(halfW,halfH)-1 so the
// bezel can never exceed the element. This is band-width based, not element-size
// based - refraction happens at the bezel, so a 1200x60 bar must not refract 20x
// harder than a 60x60 chip.
//
// Two encodings that are easy to get wrong and silently ruin the effect:
//   * feDisplacementMap shifts by scale*(channel/255 - 0.5), i.e. +-scale/2.
//     So the scale ATTRIBUTE must be 2*STR when STR is the peak displacement in
//     px, and the byte is (0.5 - u*gate/2)*255. Encoding against STR instead of
//     2*STR clips the rim to 0/255 and flattens exactly the band that matters.
//   * color-interpolation-filters MUST be sRGB. SVG filters default to
//     linearRGB, which remaps neutral grey 128 to ~0.216 and injects a constant
//     phantom displacement across the whole element.
//
// backdrop-filter: url(#f) is Chromium-only. Safari and Firefox accept the
// property and silently drop the SVG part, so they keep the blur and the
// specular rim and simply do not refract. That degrades on its own - no
// feature detection needed, because the blur is in the same declaration.

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var uid = 0;

  // erf via tanh, as Aave's shipped engine does. 1.7724538509 = sqrt(pi).
  function erf(x) { return Math.tanh(1.7724538509 * x); }

  // Signed distance to a rounded rect centred at the origin. <0 inside.
  function sdRoundRect(px, py, hw, hh, r) {
    var qx = Math.abs(px) - hw + r;
    var qy = Math.abs(py) - hh + r;
    return Math.min(Math.max(qx, qy), 0) +
           Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
  }

  // Gradient of that SDF = the outward unit normal. Analytic, so the corners
  // bend radially about the arc centre instead of pinching diagonally the way
  // crossed-linear-ramp maps do.
  function sdGrad(px, py, hw, hh, r, out) {
    var sx = px < 0 ? -1 : 1, sy = py < 0 ? -1 : 1;
    var qx = Math.abs(px) - hw + r;
    var qy = Math.abs(py) - hh + r;
    if (qx > 0 && qy > 0) {
      var l = Math.hypot(qx, qy) || 1;
      out[0] = sx * qx / l; out[1] = sy * qy / l;
    } else if (qx > qy) {
      out[0] = sx; out[1] = 0;
    } else {
      out[0] = 0; out[1] = sy;
    }
  }

  /* ----------------------------------------------------------------------
     An arbitrary vector, not a rounded rect.

     Section 2's `glasset` (873:15230) is an ANNULUS plus the mark, and neither
     is expressible as sdRoundRect. Rather than approximate the geometry, the
     real exported path is rasterised and distance-transformed, so the field
     below is the true SDF of the shape Figma drew.

     Felzenszwalb & Huttenlocher, "Distance Transforms of Sampled Functions":
     exact squared Euclidean, O(n) per scanline. 591x591 costs ~40ms and is
     baked ONCE — the map lives in the element's own space, so it rotates with
     the element and scrolling never rebuilds it.
     -------------------------------------------------------------------- */
  function edt1d(f, n, d, v, z) {
    var k = 0, q, s;
    v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (q = 1; q < n; q++) {
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (k > 0 && s <= z[k]) {
        k--;
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    for (k = 0, q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  }

  function edt2d(f, w, h) {
    var n = Math.max(w, h);
    var d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    var col = new Float64Array(h), x, y;
    for (y = 0; y < h; y++) {
      var row = f.subarray(y * w, y * w + w);
      edt1d(row, w, d, v, z);
      for (x = 0; x < w; x++) row[x] = d[x];
    }
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) col[y] = f[y * w + x];
      edt1d(col, h, d, v, z);
      for (y = 0; y < h; y++) f[y * w + x] = d[y];
    }
    return f;
  }

  // Signed distance to the path, in the element's own pixel space. <0 inside.
  // evenodd, because both of the exported subpath groups are holes-in-shapes
  // (the ring's bore, the mark's eye) and nonzero would fill them in.
  function sdfFromPath(pathD, pw, ph, W, H, solid, margin) {
    /* PAD the raster. This ring's outer edge is a circle of radius 295.5 in a
       591 box, so it touches the bounding box exactly — and an unpadded
       distance transform has no OUTSIDE pixels beyond it to measure against.
       The bottom of the band then reads as deep interior instead of as an edge,
       and the outer rim line vanishes along with the bezel there. Measured
       before the fix: Figma's bottom outer edge is +37/255 and the build was
       -1. Eight pixels of margin is enough for any shape that merely touches
       its box; the field is cropped back to W x H afterwards. */
    var P = margin, PW = W + 2 * P, PH = H + 2 * P;
    var cv = document.createElement('canvas');
    cv.width = PW; cv.height = PH;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.setTransform(W / pw, 0, 0, H / ph, P, P);
    cx.fillStyle = '#fff';
    cx.fill(new Path2D(pathD), 'evenodd');
    var a = cx.getImageData(0, 0, PW, PH).data;

    var n = PW * PH, INF = 1e20, i;
    var fi = new Float64Array(n), fo = new Float64Array(n);
    for (i = 0; i < n; i++) {
      if (a[i * 4 + 3] > 127) { fi[i] = INF; fo[i] = 0; }   // inside
      else                    { fi[i] = 0;   fo[i] = INF; } // outside
    }
    /* data-glass-solid: build the field from the shape's OUTER SILHOUETTE, with
       every hole filled, and let the clip-path cut the holes back out.

       This is the difference between one glass surface and several. Take the
       SDF of the annulus as drawn and the band has TWO boundaries facing each
       other, so it carries two bezels that meet down the middle and the normal
       flips 180 degrees there. Rendered, the outer half of the band samples
       inward and shows the dark bore while the inner half samples outward and
       shows the type — one ring reading as two concentric surfaces with a seam.
       Filled, the field is that of a disc: one boundary, normals radial and
       monotonic all the way across the band, one surface. The holes still exist
       visually because the clip is still evenodd; they just stop generating
       geometry for the lens to bend around. */
    if (solid) {
      var seen = new Uint8Array(n), st = [], k;
      for (k = 0; k < PW; k++) { st.push(k); st.push((PH - 1) * PW + k); }
      for (k = 0; k < PH; k++) { st.push(k * PW); st.push(k * PW + PW - 1); }
      while (st.length) {
        var c = st.pop();
        if (seen[c] || fo[c] === 0) continue;    // already done, or inside
        seen[c] = 1;
        var qx = c % PW, qy = (c - qx) / PW;
        if (qx > 0)      st.push(c - 1);
        if (qx < PW - 1) st.push(c + 1);
        if (qy > 0)      st.push(c - PW);
        if (qy < PH - 1) st.push(c + PW);
      }
      for (k = 0; k < n; k++) {
        if (!seen[k]) { fi[k] = INF; fo[k] = 0; }   // unreachable => interior
      }
    }

    edt2d(fi, PW, PH);   // fi -> squared distance to the nearest OUTSIDE pixel
    edt2d(fo, PW, PH);   // fo -> squared distance to the nearest INSIDE pixel

    /* Returned at the PADDED size, not cropped back. The ring's outer edge is a
       circle of radius 295.5 in a 591 box, so it is tangent to that box at the
       four compass points — and a texture cut there has no room for the shape's
       soft edge or for the emboss's offset copy, which shows up as four flat
       spots on the circle. The margin is the room. */
    var sd = new Float32Array(n);
    for (i = 0; i < n; i++) sd[i] = (fo[i] === 0) ? -Math.sqrt(fi[i]) : Math.sqrt(fo[i]);
    return { sd: sd, W: PW, H: PH, M: P };
  }

  /* Separable box blur over the distance field, sliding-window so the radius
     is free. O(n) regardless of r, which matters because r wants to be large.

     WHY LARGE. |grad(sd)| is 1 everywhere on a distance field except on the
     medial axis, where it drops to 0 — and on the raw field that drop happens
     within a pixel or two. Inside the ring that is catastrophic: the medial
     axis runs down the middle of the band, so the displacement goes 67px in,
     to zero, to 67px out across about four pixels, and the backdrop gets
     mapped through several folds. That, not the magnitude, is what shattered
     the text; turning the refraction down only made a smaller mess.

     Smoothed over a radius comparable to the band's half-thickness, the same
     gradient ramps from 1 at the rim to 0 at the axis ACROSS the whole band.
     The displacement then falls off linearly from each edge to the middle,
     which maps the band onto itself inverted exactly once — the clean flipped
     image Figma renders. The radius is self-scaling in the useful sense: it is
     the local thickness that decides how fast the gradient turns over, so the
     ring and the mark's thinner arms each get a bezel proportional to
     themselves off one number. */
  function smoothField(f, W, H, r) {
    var t = new Float32Array(W * H), x, y, i, acc, lo, hi, n;
    var win = 2 * r + 1;
    for (y = 0; y < H; y++) {
      var o = y * W;
      acc = 0;
      for (i = 0; i <= r && i < W; i++) acc += f[o + i];
      n = Math.min(r + 1, W);
      for (x = 0; x < W; x++) {
        t[o + x] = acc / n;
        lo = x - r; hi = x + r + 1;
        if (hi < W) { acc += f[o + hi]; n++; }
        if (lo >= 0) { acc -= f[o + lo]; n--; }
      }
    }
    for (x = 0; x < W; x++) {
      acc = 0;
      for (i = 0; i <= r && i < H; i++) acc += t[i * W + x];
      n = Math.min(r + 1, H);
      for (y = 0; y < H; y++) {
        f[y * W + x] = acc / n;
        lo = y - r; hi = y + r + 1;
        if (hi < H) { acc += t[hi * W + x]; n++; }
        if (lo >= 0) { acc -= t[lo * W + x]; n--; }
      }
    }
    return f;
  }

  /* Unit normal, the same contract sdGrad gives the rounded-rect branch.

     It was briefly left unnormalised, on the reasoning that |grad(sd)| falls to
     0 on the medial axis and that is "physically" where a lens has no preferred
     direction. That produced a lens with a DEAD STRIPE down the middle of the
     ring: zero displacement along the whole medial axis, so the backdrop showed
     straight through the centre of the band undistorted. The buttons never do
     that because sdGrad is unit-length everywhere. Neither does this now. */
  function gradAt(sd, W, H, x, y, S, out) {
    var x0 = x < S ? 0 : x - S, x1 = x + S >= W ? W - 1 : x + S;
    var y0 = y < S ? 0 : y - S, y1 = y + S >= H ? H - 1 : y + S;
    var gx = (sd[y * W + x1] - sd[y * W + x0]) / (x1 - x0);
    var gy = (sd[y1 * W + x] - sd[y0 * W + x]) / (y1 - y0);
    var L = Math.sqrt(gx * gx + gy * gy);
    if (L > 1e-4) { out[0] = gx / L; out[1] = gy / L; }
    else          { out[0] = 0; out[1] = 0; }
    return L;
  }

  /* The SHAPE, as an antialiased alpha mask. Not a rim, not a lit anything —
     just the silhouette, so CSS can build the highlight itself.

     Why CSS and not here: the lighting is NORMAL-based, and this element turns
     through 240 degrees. Anything baked in local space turns with it, so a lit
     side baked into a texture makes the light orbit the page. Bake the plain
     shape instead and the highlight becomes shape MINUS shape-offset-along-the-
     light, which CSS can do with two mask layers and `mask-composite: subtract`
     — and the offset is a pair of custom properties, so it can be re-aimed
     every frame for free. Wide where the boundary faces the light, nothing
     where it is edge-on: a directional emboss that stays put while the shape
     rotates under it.

     That it is normal-based is measured, off Figma's own clean render of the
     surface (ref/fig-surface.png, no type behind it to contaminate the read).
     Sampling both boundaries by angle, the outer edge at theta always matches
     the bore at theta+180 — 63/63 at 270, 67/67 at 300, 40/40 at 120 — and
     those are the same NORMAL direction. A positional gradient across the box
     cannot produce that; only per-normal lighting can. */
  function buildShapePath(sd, W, H, soft) {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(W, H), d = img.data;
    /* SOFT edge, not 1px antialiasing. The highlight is this mask minus a
       shifted copy of itself, so whatever profile the mask's boundary has is
       the profile the highlight band gets. A hard edge gives a hard-sided
       stripe; Figma's falls off gradually over about 10px. Ramping the mask
       over `soft` px hands that falloff to the subtraction for free. */
    var k = 1 / Math.max(0.5, soft);
    for (var i = 0; i < W * H; i++) {
      var a = 0.5 - sd[i] * k;
      d[i * 4] = 255; d[i * 4 + 1] = 255; d[i * 4 + 2] = 255;
      d[i * 4 + 3] = a <= 0 ? 0 : (a >= 1 ? 255 : Math.round(a * 255));
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  /* An OMNIDIRECTIONAL edge band, for the blurred copies only.

     The base gets a directional emboss because direction is what makes it read
     as lit. The two blurred copies cannot use it: at 13px of Gaussian — let
     alone 94 — there is no direction left to resolve, and building them from a
     thin one-sided band leaves almost no energy to spread, which measured out
     at +7/255 against the +24 Figma's copies contribute.

     What Figma's blurred layers actually carry is the GLASS rim on BOTH edges
     around most of the ring (its clean render runs 9 to 67 by angle, only near
     zero at the four points perpendicular to the light). Blurred at 13px across
     a band 67.8px wide, two rims that strong fill the middle — which is exactly
     the lift the render shows. So: a band on every boundary, no direction. */
  function buildEdgePath(sd, W, H, width) {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(W, H), d = img.data;
    for (var i = 0; i < W * H; i++) {
      var t = -sd[i];
      if (t < 0) { d[i * 4 + 3] = 0; continue; }
      var u = t / width;
      d[i * 4] = 255; d[i * 4 + 1] = 255; d[i * 4 + 2] = 255;
      d[i * 4 + 3] = Math.round(255 * Math.exp(-(u * u * u * u)));
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  function buildMapPath(pathD, pw, ph, w, h, depth, smooth, clamp, splay, solid, margin) {
    var F = sdfFromPath(pathD, pw, ph, Math.max(1, Math.round(w)),
                        Math.max(1, Math.round(h)), solid, margin);
    var W = F.W, H = F.H;                  // texture size = shape + 2 * margin
    var sd = smoothField(F.sd, W, H, Math.max(1, Math.round(smooth)));

    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(W, H), d = img.data;

    /* The rect branch clamps depth to min(halfW,halfH)-1 so the bezel can never
       be deeper than the shape it sits on. For a path the element's half-extent
       is meaningless — the ring is 67.8px thick inside a 591px box — but the
       clamp itself is not: the right generalisation is the deepest point of the
       shape, which IS max(-sd) on the field we just built. For this ring that
       is its half-thickness, ~33.9, so depth 100 clamps to ~32.9 and the bezel
       spans the band instead of overshooting it by 3x. Same rule as the pills,
       measured off the geometry rather than off the box. */
    var dep = Math.max(0.01, depth);
    if (clamp) {
      var deepest = 0;
      for (var q = 0; q < sd.length; q++) if (-sd[q] > deepest) deepest = -sd[q];
      dep = Math.max(0.01, Math.min(depth, deepest - 1));
    }
    /* Splay is the WIDTH of the bezel's falloff, as a fraction of Depth — the
       one GLASS parameter the REST API hides that changes the SHAPE of the
       curve rather than its size. The hero's pills run it at 98: the transition
       is as wide as the bezel is deep, so the bend eases far in. This node runs
       it at 0, the opposite — the gate snaps, and with Depth 100 over a band
       only 67.8px thick that puts the WHOLE band at full strength instead of
       easing off toward the middle. */
    var wid = dep * (0.06 + 0.94 * splay);
    var E = 1 / (wid * Math.SQRT2);
    var S = 2;                       // gradient stencil
    var g = [0, 0];

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var i = y * W + x, o = i * 4;
        var s = sd[i];
        if (s >= 0) {                       // outside the lens: neutral
          d[o] = 128; d[o + 1] = 128; d[o + 2] = 128; d[o + 3] = 255;
          continue;
        }
        /* gradAt returns the UNIT direction and the raw magnitude. |grad(sd)| is
           1 everywhere on a distance field except on a medial axis, where the
           two nearest boundary points pull opposite ways and it collapses — so
           the raw magnitude is a ready-made "is the direction meaningful here"
           test. Ungated, the mark's star points each fire a medial axis inward
           from their corner, the displacement fans out along it and dispersion
           splits the fan into a rainbow spike. Figma has none; measured, the
           build carried nearly twice its colour noise over the mark.

           Gating on it is surgical rather than the blunt fix: the direction
           stays unit-length everywhere it means anything, and only the two or
           three pixels straddling a singularity lose throw. That is not the
           dead stripe an unnormalised gradient produces, which fades across a
           whole band. */
        var mag = gradAt(sd, W, H, x, y, S, g);
        var gx = g[0], gy = g[1];
        if (mag < 0.7) { gx *= mag / 0.7; gy *= mag / 0.7; }
        /* Eroding a shape by `dep` shifts its SDF by exactly +dep, so the inner
           gate the rect path builds a second rounded rect for is just s + dep
           here — same 0.5*(1+erf(inner/(dep*sqrt2))) curve, one term instead of
           a whole second distance function. */
        var gate = 0.5 * (1 + erf((s + dep) * E));
        d[o]     = Math.max(0, Math.min(255, Math.round((0.5 - 0.5 * gx * gate) * 255)));
        d[o + 1] = Math.max(0, Math.min(255, Math.round((0.5 - 0.5 * gy * gate) * 255)));
        d[o + 2] = 128;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: cv.toDataURL(), dep: dep, sd: sd, W: W, H: H, M: F.M };
  }

  // Bake the displacement map. Returns a data URL.
  function buildMap(w, h, radius, depth) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(cv.width, cv.height);
    var d = img.data;

    var hw = w / 2, hh = h / 2;
    var R = Math.min(radius, Math.min(hw, hh));
    // The bezel cannot be deeper than the element's half-extent.
    var dep = Math.max(0.01, Math.min(depth, Math.min(hw, hh) - 1));

    // Inner rect, inset by depth. gate = Phi(inner_sd / depth): ~0.84 at the
    // rim, 0.50 at depth inward, ~0.16 at 2*depth. Visible band ~2.3*depth.
    var iw = Math.max(0, hw - dep), ih = Math.max(0, hh - dep);
    var ir = Math.max(0, Math.min(R, Math.min(iw, ih)));
    var E = 1 / (dep * Math.SQRT2);

    var g = [0, 0];
    for (var y = 0; y < cv.height; y++) {
      for (var x = 0; x < cv.width; x++) {
        var px = x + 0.5 - hw, py = y + 0.5 - hh;
        var i = (y * cv.width + x) * 4;
        var outer = sdRoundRect(px, py, hw, hh, R);
        if (outer >= 0) {                 // outside the lens: neutral
          d[i] = 128; d[i + 1] = 128; d[i + 2] = 128; d[i + 3] = 255;
          continue;
        }
        var inner = sdRoundRect(px, py, iw, ih, ir);
        var gate = 0.5 * (1 + erf(inner * E));
        sdGrad(px, py, hw, hh, R, g);
        // byte = (0.5 - u*gate/2)*255  ->  displacement = -STR * u * gate
        d[i]     = Math.max(0, Math.min(255, Math.round((0.5 - 0.5 * g[0] * gate) * 255)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round((0.5 - 0.5 * g[1] * gate) * 255)));
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  function el(name, attrs) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function defsHost() {
    var host = document.getElementById('cnvrt-glass-defs');
    if (host) return host;
    host = el('svg', { id: 'cnvrt-glass-defs', width: 0, height: 0 });
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(host);
    return host;
  }

  function num(v, dflt) { var n = parseFloat(v); return isNaN(n) ? dflt : n; }

  function build(node) {
    /* offsetWidth/Height, NOT getBoundingClientRect.

       The rect is the TRANSFORMED box, and section 2's asset is rotated — so
       on a 591x591 element mid-rotation the rect reads 591*(|cos|+|sin|), up to
       836. Every texture was being baked at that size and then squashed back to
       591 by background-size, and the filter region was sized for a box the
       element does not have. Measured: an 804x804 rim on a 591 element, so the
       whole profile ran 26% narrow and no amount of tuning the falloff was ever
       going to land. offsetWidth is the untransformed border box, which is the
       space the map and the clip both live in.

       The rect is kept as the fallback for anything with no layout box. The
       hero's pills are unrotated, so this is a no-op for them — verified
       byte-identical after the change. */
    var r = node.getBoundingClientRect();
    var w = node.offsetWidth || r.width, h = node.offsetHeight || r.height;
    if (!w || !h) return;

    var refraction = num(node.getAttribute('data-glass-refraction'), 0.8);
    var depth      = num(node.getAttribute('data-glass-depth'), 100);
    var dispersion = num(node.getAttribute('data-glass-dispersion'), 1);
    var radius     = num(node.getAttribute('data-glass-radius'), 10);

    /* data-glass-path points at a <clipPath> in the document; the element takes
       its lens shape from that same path, so the clip and the refraction can
       never drift apart. Without it, the rounded rect above. */
    var pathSel = node.getAttribute('data-glass-path');
    var pathD = '', pw = w, ph = h;
    if (pathSel) {
      var host = document.querySelector(pathSel);
      var pel = host && (host.tagName.toLowerCase() === 'path' ? host : host.querySelector('path'));
      if (!pel) return;
      pathD = pel.getAttribute('d');
      pw = num(node.getAttribute('data-glass-path-w'), w);
      ph = num(node.getAttribute('data-glass-path-h'), h);
    }

    /* data-glass-pad: margin between the element's box and the shape inside it.

       The bloom has to escape the silhouette, and neither CSS route allows it:
       a backdrop-filter is clipped to the border box, and clip-path cuts
       whatever survives that. With the shape flush to a 591 box the glow had
       nowhere to go and piled up INSIDE the vector as a flat wash. So the
       element grows, the clip comes off, and the lens is shaped by the filter
       itself — after which the blur is free to spread into the padding. */
    var bloomAttr = (node.getAttribute('data-glass-bloom') || '').trim();

    /* AUTO-SIZED, because getting it wrong is invisible until it isn't. A
       backdrop-filter is always clipped to the element's border box, so if the
       padding is smaller than the bloom's reach the glow does not fade out — it
       stops dead, in a straight line, on all four sides. A Gaussian is done at
       three sigma, so that is the number, taken from the widest bloom pass and
       written back as --ga-pad before the box is measured. Hand-set it with
       data-glass-pad only to override. */
    var pad = 0;
    if (pathSel) {
      var manual = node.getAttribute('data-glass-pad');
      if (manual !== null && manual !== 'auto') {
        pad = num(manual, 0);
      } else if (bloomAttr) {
        var widest = 0;
        bloomAttr.split(',').forEach(function (spec) {
          var sd = parseFloat(spec);
          if (sd > widest) widest = sd;
        });
        pad = Math.ceil(3 * widest) + 8;
      }
      /* set it before reading the box back, or w/h are a frame stale */
      node.style.setProperty('--ga-pad', pad + 'px');
      w = node.offsetWidth || w;
      h = node.offsetHeight || h;
    }
    var sw = w - 2 * pad, sh = h - 2 * pad;   // the shape's own size

    /* Texture margin. The shape's soft edge spills half of data-glass-shape-soft
       outside the boundary, and the emboss samples the mask again offset by the
       rim width, so the texture has to be bigger than the shape by at least the
       sum of those. Generous, because being short shows up as flat spots. */
    var tmargin = Math.ceil(num(node.getAttribute('data-glass-shape-soft'), 6)) + 28;
    if (pathSel) node.style.setProperty('--ga-tm', tmargin + 'px');

    var hw = w / 2, hh = h / 2;

    var key = [Math.round(w), Math.round(h), refraction, depth, dispersion, radius,
               pathSel || '', node.getAttribute('data-glass-smooth') || '',
               node.getAttribute('data-glass-clamp') || '',
               node.getAttribute('data-glass-splay') || '',
               node.getAttribute('data-glass-solid') || '',
               node.getAttribute('data-glass-shape-soft') || '',
               node.getAttribute('data-glass-edge-width') || '',
               node.getAttribute('data-glass-bloom') || '',
               node.getAttribute('data-glass-pad') || '',
               node.getAttribute('data-glass-fill-alpha') || '',
               node.getAttribute('data-glass-fill') || ''].join('_');
    if (node.__glassKey === key) return;
    node.__glassKey = key;

    var id = node.__glassId || ('cnvrt-glass-' + (++uid));
    node.__glassId = id;

    var host = defsHost();
    var old = document.getElementById(id);
    if (old) old.remove();

    /* dep has to come back OUT of the map builder on the path branch, not be
       recomputed here. The clamp is measured off the distance field — the
       deepest point of the actual shape — so this is the only place that knows
       it. Computing it twice is how the map ended up encoded for a 32.9px bezel
       while feDisplacementMap was driven at a scale for a 100px one: every
       sample landed 2.4x too far and the lens read as a smear over the top of
       an undistorted backdrop. One number, one source. */
    var built = pathSel
      ? buildMapPath(pathD, pw, ph, sw, sh, depth,
                     num(node.getAttribute('data-glass-smooth'), 2),
                     num(node.getAttribute('data-glass-clamp'), 1),
                     num(node.getAttribute('data-glass-splay'), 0.98),
                     num(node.getAttribute('data-glass-solid'), 0), tmargin)
      : { map: buildMap(w, h, radius, depth),
          dep: Math.max(0.01, Math.min(depth, Math.min(hw, hh) - 1)) };

    var mapHref = built.map;
    var dep = built.dep;

    /* The rim cannot live in the SVG filter: backdrop-filter only ever draws
       the BACKDROP, and this is the element's own surface. It goes to CSS as a
       data URL in the property named by data-glass-rim-var. */
    var edgeVar = node.getAttribute('data-glass-edge-var');
    if (edgeVar && built.sd) {
      document.documentElement.style.setProperty(edgeVar, 'url("' +
        buildEdgePath(built.sd, built.W, built.H,
                      num(node.getAttribute('data-glass-edge-width'), 9)) + '")');
    }

    var shapeHref = null;
    if (built.sd) {
      shapeHref = buildShapePath(built.sd, built.W, built.H,
                    num(node.getAttribute('data-glass-shape-soft'), 6));
      var shapeVar = node.getAttribute('data-glass-shape-var');
      if (shapeVar) document.documentElement.style.setProperty(shapeVar, 'url("' + shapeHref + '")');
    }
    var STR = dep * refraction;                    // peak displacement, px
    var base = 2 * STR;                            // the feDisplacementMap scale

    // Aave's shipped spread: R = S(1+0.2c), G = S(1+0.1c), B = S.
    var sR = base * (1 + 0.20 * dispersion);
    var sG = base * (1 + 0.10 * dispersion);
    var sB = base;

    // Room for the widest (red) pass to sample from, or it reads transparent
    // black past the edge and leaves a dark fringe.
    var fpad = Math.ceil(sR / 2) + 2;

    var f = el('filter', {
      id: id,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB',
      x: -fpad, y: -fpad, width: w + 2 * fpad, height: h + 2 * fpad
    });

    f.appendChild(el('feImage', {
      href: mapHref,
      x: pad - tmargin, y: pad - tmargin,
      width: sw + 2 * tmargin, height: sh + 2 * tmargin,
      preserveAspectRatio: 'none',
      result: 'map'
    }));

    var chans = [
      ['R', sR, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'],
      ['G', sG, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'],
      ['B', sB, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']
    ];
    chans.forEach(function (c) {
      f.appendChild(el('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'map', scale: c[1],
        xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c[0]
      }));
      f.appendChild(el('feColorMatrix', {
        in: 'd' + c[0], type: 'matrix', values: c[2], result: 'c' + c[0]
      }));
    });
    // Channel-disjoint, so additive recombination is exact.
    f.appendChild(el('feComposite', {
      in: 'cR', in2: 'cG', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'cRG'
    }));
    f.appendChild(el('feComposite', {
      in: 'cRG', in2: 'cB', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'raw'
    }));

    /* Shape the lens HERE instead of with clip-path, and lay the vector's own
       fill in while we are at it. Both have to happen inside the filter for the
       bloom below to be able to spread: clip-path runs AFTER filter, so
       anything it touches can only ever be cut back to the silhouette. */
    var lens = 'raw';
    if (shapeHref) {
      f.appendChild(el('feImage', {
        href: shapeHref, x: pad - tmargin, y: pad - tmargin,
        width: sw + 2 * tmargin, height: sh + 2 * tmargin,
        preserveAspectRatio: 'none', result: 'shp'
      }));
      f.appendChild(el('feComposite', { in: 'raw', in2: 'shp', operator: 'in', result: 'lensShaped' }));
      lens = 'lensShaped';

      var fillA = num(node.getAttribute('data-glass-fill-alpha'), 0);
      if (fillA > 0) {
        f.appendChild(el('feFlood', {
          'flood-color': node.getAttribute('data-glass-fill') || '#000',
          'flood-opacity': fillA, result: 'fl'
        }));
        f.appendChild(el('feComposite', { in: 'fl', in2: 'shp', operator: 'in', result: 'fls' }));
        var mg = el('feMerge', { result: 'lensFilled' });
        mg.appendChild(el('feMergeNode', { in: lens }));
        mg.appendChild(el('feMergeNode', { in: 'fls' }));
        f.appendChild(mg);
        lens = 'lensFilled';
      }
    }

    /* BLOOM — Figma's other two layers, done here instead of as DOM copies.

       873:15230 is the same vector three times: the base, then two more each
       carrying GLASS, a LAYER_BLUR and LINEAR_DODGE at 80%. Built as three
       elements that is unbuildable in CSS, and the reason is worth recording:
       an element cannot both consume the backdrop and additively blend with it.
       With a lens on, `mix-blend-mode: plus-lighter` silently stops applying and
       the copies composite NORMALLY — measured, that took the ring from +19/255
       to -5.8, so the duplicates darkened the thing they were meant to bloom.
       Nesting is worse: mix-blend-mode on a parent makes it a backdrop root and
       severs the child's backdrop-filter entirely, and the wrapper's own border
       box slices the blur into a visible rotated square.

       Inside the filter none of that applies. `blur` and `add` are just more
       primitives, so the copies get the real refracted image to bloom — which
       is what fills the ring band and stops the type reading straight through
       it. data-glass-bloom is "stdDeviation:opacity" pairs; 13.4318:0.8 and
       94.0227:0.8 are the file's own numbers.

       What it gives up is the bloom OUTSIDE the silhouette: a backdrop-filter is
       clipped to the border box and then by clip-path, so the spill has nowhere
       to go. Figma measures +5/255 there. That is the whole cost. */
    if (bloomAttr) {
      var acc = lens, n = 0;
      bloomAttr.split(',').forEach(function (spec) {
        var q = spec.split(':');
        var sd = parseFloat(q[0]), op = q.length > 1 ? parseFloat(q[1]) : 1;
        if (!(sd > 0)) return;
        n++;
        f.appendChild(el('feGaussianBlur', {
          in: lens, stdDeviation: sd, result: 'bl' + n
        }));
        f.appendChild(el('feComposite', {
          in: acc, in2: 'bl' + n, operator: 'arithmetic',
          k1: 0, k2: 1, k3: op, k4: 0, result: 'ac' + n
        }));
        acc = 'ac' + n;
      });
      if (n) f.appendChild(el('feOffset', { in: acc, dx: 0, dy: 0 }));
    }

    host.appendChild(f);

    // Figma's frost radius halves into CSS, matching how BACKGROUND_BLUR maps
    // everywhere else here. Frost 4 -> blur(2px): almost nothing, by design.
    var frost = num(node.getAttribute('data-glass-frost'), 4) / 2;
    var fl = (frost > 0 ? 'blur(' + frost + 'px) ' : '') + 'url(#' + id + ')';
    node.style.backdropFilter = fl;
    node.style.webkitBackdropFilter = fl;
  }

  function applyAll() {
    var els = document.querySelectorAll('[data-glass]');
    for (var i = 0; i < els.length; i++) build(els[i]);
  }

  window.CNVRT_GLASS = { applyAll: applyAll, build: build };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyAll);
  } else {
    applyAll();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(applyAll);

  var raf = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(applyAll);
  });
})();
