/* ===========================================================================
   CNVRT_GLASS — Figma "Glass" material for the web.

   Bakes a per-pixel displacement map from the element's OWN outline (the same
   squircle path CNVRT_SQUIRCLE writes into clip-path, so per-corner radii and
   cornerSmoothing are honoured exactly), feeds it to an inline SVG filter, and
   hangs that filter off `backdrop-filter: url(#id)`.

   Everything is generated at runtime from a canvas -> data: URL, so there is
   no build step, no fetch, no module import: it runs off file:// unchanged.

   Chromium only. Safari and Firefox parse `backdrop-filter: url()` and then
   silently drop it (WebKit 245510 / Mozilla 1961378), and @supports reports
   true in both, so the check below is an engine check, not a @supports check.

   Load AFTER assets/js/squircle.js.
   =========================================================================== */
(function (global) {
'use strict';

var NS = 'http://www.w3.org/2000/svg';
var uid = 0;
var defs = null;

/* ---------------------------------------------------------------------------
   0. capability
   -------------------------------------------------------------------------*/
var SUPPORTED = (function () {
  try {
    if (!CSS.supports('backdrop-filter', 'blur(1px)')) return false;
    var d = navigator.userAgentData;
    if (d && d.brands) {
      for (var i = 0; i < d.brands.length; i++)
        if (d.brands[i].brand === 'Chromium') return true;
      return false;                       /* Safari/Firefox expose no brands */
    }
    var ua = navigator.userAgent;         /* pre-UA-CH Chromium, and everyone else */
    return /Chrome\/\d/.test(ua) && !/Firefox\//.test(ua);
  } catch (e) { return false; }
})();

/* an ancestor with any of these becomes the "backdrop root": the element's
   backdrop-filter then only sees content painted inside that ancestor, which
   in practice means it sees nothing at all. VERIFIED in Chrome 151: clip-path
   and opacity<1 kill it; overflow:hidden+border-radius and isolation:isolate
   do not. */
function backdropBlocker(el) {
  var n = el.parentElement;
  while (n && n !== document.documentElement) {
    var cs = getComputedStyle(n);
    if (cs.clipPath !== 'none') return { node: n, why: 'clip-path' };
    if (parseFloat(cs.opacity) < 1) return { node: n, why: 'opacity < 1' };
    if (cs.filter !== 'none') return { node: n, why: 'filter' };
    if (cs.maskImage && cs.maskImage !== 'none') return { node: n, why: 'mask-image' };
    if (cs.mixBlendMode !== 'normal') return { node: n, why: 'mix-blend-mode' };
    if (cs.backdropFilter && cs.backdropFilter !== 'none') return { node: n, why: 'backdrop-filter' };
    n = n.parentElement;
  }
  return null;
}

/* ---------------------------------------------------------------------------
   1. exact euclidean distance transform  (Felzenszwalb & Huttenlocher 2012)
   -------------------------------------------------------------------------*/
function edt1d(f, d, v, z, n) {
  var k = 0, q, s;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (q = 1; q < n; q++) {
    s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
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
  var m = Math.max(w, h);
  var d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  var col = new Float64Array(h), row = new Float64Array(w), x, y;
  for (x = 0; x < w; x++) {
    for (y = 0; y < h; y++) col[y] = f[y * w + x];
    edt1d(col, d, v, z, h);
    for (y = 0; y < h; y++) f[y * w + x] = d[y];
  }
  for (y = 0; y < h; y++) {
    for (x = 0; x < w; x++) row[x] = f[y * w + x];
    edt1d(row, d, v, z, w);
    for (x = 0; x < w; x++) f[y * w + x] = d[x];
  }
  return f;
}

/* ---------------------------------------------------------------------------
   2. signed distance field + coverage, from the element's real outline
      Rasterise the path SS x oversampled, distance-transform inside and
      outside, subtract. Works for ANY path, so the squircle's per-corner
      radii come through exactly rather than being approximated by a circle.
   -------------------------------------------------------------------------*/
function fieldFromPath(pathD, W, H, P, SS) {
  var cw = W + 2 * P, ch = H + 2 * P;
  var c = document.createElement('canvas');
  c.width = cw * SS; c.height = ch * SS;
  var ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(SS, 0, 0, SS, P * SS, P * SS);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(pathD));
  var px = ctx.getImageData(0, 0, cw * SS, ch * SS).data;
  var n = cw * SS * ch * SS, i;
  var fin = new Float64Array(n), fout = new Float64Array(n), cov = new Float32Array(n);
  for (i = 0; i < n; i++) {
    var a = px[i * 4 + 3] / 255;
    cov[i] = a;
    fin[i]  = a > 0.5 ? 1e20 : 0;   /* seeds = outside -> distance in  */
    fout[i] = a > 0.5 ? 0 : 1e20;   /* seeds = inside  -> distance out */
  }
  edt2d(fin, cw * SS, ch * SS);
  edt2d(fout, cw * SS, ch * SS);
  /* binary EDT measures centre-to-centre, which overshoots the true boundary
     by half a sample; take that back so the zero level sits on the outline */
  var sdS = new Float32Array(n);
  for (i = 0; i < n; i++) {
    var d = Math.sqrt(fout[i]) - Math.sqrt(fin[i]);
    d = d > 0 ? Math.max(0, d - 0.5) : Math.min(0, d + 0.5);
    sdS[i] = d / SS;
  }
  var sd = new Float32Array(cw * ch), al = new Float32Array(cw * ch), x, y, sx, sy;
  var inv = 1 / (SS * SS);
  for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) {
    var s = 0, av = 0;
    for (sy = 0; sy < SS; sy++) for (sx = 0; sx < SS; sx++) {
      var j = (y * SS + sy) * cw * SS + (x * SS + sx);
      s += sdS[j]; av += cov[j];
    }
    sd[y * cw + x] = s * inv;
    al[y * cw + x] = av * inv;
  }
  return { sd: sd, alpha: al, cw: cw, ch: ch };
}

/* separable box blur x3 ~= gaussian, edge-clamped */
function blurField(src, w, h, r) {
  if (r < 0.5) return src;
  var a = src.slice(), b = new Float32Array(w * h);
  var R = Math.max(1, Math.round(r)), pass, x, y, i, k, s, n;
  for (pass = 0; pass < 3; pass++) {
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      for (s = 0, n = 0, k = -R; k <= R; k++) {
        i = x + k; if (i < 0) i = 0; else if (i >= w) i = w - 1;
        s += a[y * w + i]; n++;
      }
      b[y * w + x] = s / n;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      for (s = 0, n = 0, k = -R; k <= R; k++) {
        i = y + k; if (i < 0) i = 0; else if (i >= h) i = h - 1;
        s += b[i * w + x]; n++;
      }
      a[y * w + x] = s / n;
    }
  }
  return a;
}

/* ---------------------------------------------------------------------------
   3. refraction profile across the bevel
      Surface = convex squircle dome  y = (1 - (1-x)^4)^(1/4).
      A straight-down view ray meets it at incidence atan(slope), Snell it at
      `ior`, take the lateral deviation sin(thetaI - thetaT). Normalised to 1
      at the rim. Monotone: 1.000 at the rim, 0.73 at 5% in, 0.31 at 20%, 0 at
      the flat centre. That shape IS the liquid-glass look, and it falls out of
      the optics rather than being dialled in.
   -------------------------------------------------------------------------*/
function profileLUT(ior, N) {
  var p = new Float64Array(N + 1), mx = 0, i;
  for (i = 0; i <= N; i++) {
    var u = 1 - i / N;                                     /* 1 rim -> 0 centre */
    var slope = Math.pow(u, 3) / Math.pow(Math.max(1e-9, 1 - Math.pow(u, 4)), 0.75);
    var ti = Math.atan(slope);
    var tt = Math.asin(Math.min(1, Math.sin(ti) / ior));
    p[i] = Math.sin(ti - tt);
    if (p[i] > mx) mx = p[i];
  }
  for (i = 0; i <= N; i++) p[i] /= mx || 1;
  return p;
}

/* ---------------------------------------------------------------------------
   4. bake the three maps: displacement, shape alpha, specular rim
   -------------------------------------------------------------------------*/
function buildMaps(o) {
  var DPR  = Math.max(1, o.pixelRatio || 1);
  var W    = Math.round(o.W * DPR), H = Math.round(o.H * DPR);
  var BAND = Math.max(1, Math.min(o.depth * DPR, Math.min(W, H) / 2));
  var STR  = o.refraction * BAND;
  var RB   = Math.max(0, o.ridge * DPR);
  var FP   = Math.ceil(3 * RB) + 4;              /* field pad for the blur */
  var SCALE = 2 * STR / DPR;                     /* filter scale is CSS px */

  var F   = fieldFromPath(o.path, W, H, FP, o.oversample);
  var fw  = F.cw, sd = F.sd;
  var sdb = blurField(sd, F.cw, F.ch, RB);
  var prof = profileLUT(o.ior, 512);

  /* light arrives from (-cos a, sin a) in CSS pixel space (x right, y down).
     At Figma's -45 that is up-and-left, which is what the 2x Figma render of
     these nodes measures (top .50 / left .44 vs right .27 / bottom .27).
     Figma does not document its zero reference: if a node reads mirrored,
     flip the sign of lightAngle. */
  var ux = -Math.cos(o.light), uy = Math.sin(o.light);
  var lobe = 0.5 + 24 * Math.pow(1 - o.splay, 2);   /* splay -> specular width */
  var rimW = Math.max(0.5, o.rimWidth * DPR);

  function cv() { var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  var dc = cv(), sc = cv(), mc = cv();
  var dctx = dc.getContext('2d'), sctx = sc.getContext('2d'), mctx = mc.getContext('2d');
  var dimg = dctx.createImageData(W, H), simg = sctx.createImageData(W, H),
      mimg = mctx.createImageData(W, H);

  var x, y, i, j, maxShift = 0;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    i = y * W + x;
    j = (y + FP) * fw + (x + FP);
    var s = sd[j], dx = 0, dy = 0, spec = 0;
    if (s < 0) {
      /* direction from the SLIGHTLY BLURRED field. Two reasons: it removes the
         hard crease along the medial axis (where the nearest edge switches),
         and its gradient magnitude falls to 0 exactly on that ridge, which is
         what the top of a dome should do anyway. */
      var gx = (sdb[j + 1] - sdb[j - 1]) * 0.5;
      var gy = (sdb[j + fw] - sdb[j - fw]) * 0.5;
      var gl = Math.hypot(gx, gy);
      if (gl > 1) { gx /= gl; gy /= gl; gl = 1; }

      var inside = -s;
      var t = Math.min(1, inside / BAND);
      var D = prof[(t * 512) | 0] * STR;
      /* the browser cannot show us anything outside the element's own box, so
         a sample taken further out than `inside` gets edge-mirrored and leaves
         a visible fold. Cap it: the lens can only bend light it can see. */
      if (o.edgeClamp > 0) D = Math.min(D, inside * o.edgeClamp);
      dx = D * gx; dy = D * gy;                 /* sample OUTWARD -> rim compresses */
      if (D > maxShift) maxShift = D;

      if (inside < rimW + 1 && gl > 1e-4) {
        var dot = (gx * ux + gy * uy) / gl;
        if (dot > 0) spec = Math.pow(dot, lobe) * o.lightIntensity *
                            Math.max(0, Math.min(1, rimW + 0.5 - inside));
      }
    }
    /* feDisplacementMap shifts by scale*(c/255 - 0.5), i.e. +/- scale/2, so the
       attribute has to be 2*STR and 0/255 is the full excursion. Encoding
       against STR instead clips the rim flat - the classic bug. */
    var b0 = Math.round((0.5 + (dx / DPR) / SCALE) * 255);
    var b1 = Math.round((0.5 + (dy / DPR) / SCALE) * 255);
    dimg.data[i * 4]     = b0 < 0 ? 0 : b0 > 255 ? 255 : b0;
    dimg.data[i * 4 + 1] = b1 < 0 ? 0 : b1 > 255 ? 255 : b1;
    dimg.data[i * 4 + 2] = 128;
    dimg.data[i * 4 + 3] = 255;

    simg.data[i * 4] = simg.data[i * 4 + 1] = simg.data[i * 4 + 2] = 255;
    simg.data[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, spec)));

    mimg.data[i * 4] = mimg.data[i * 4 + 1] = mimg.data[i * 4 + 2] = 255;
    mimg.data[i * 4 + 3] = Math.round(255 * F.alpha[j]);
  }
  dctx.putImageData(dimg, 0, 0);
  sctx.putImageData(simg, 0, 0);
  mctx.putImageData(mimg, 0, 0);

  /* sub-pixel blur on the map: feDisplacementMap point-samples it, so without
     this the rim stair-steps */
  if (o.smooth > 0) {
    var t2 = document.createElement('canvas');
    t2.width = W; t2.height = H;
    var t2c = t2.getContext('2d');
    t2c.filter = 'blur(' + (o.smooth * DPR) + 'px)';
    t2c.drawImage(dc, 0, 0);
    dc = t2;
  }
  return {
    map: dc.toDataURL(), shape: mc.toDataURL(), spec: sc.toDataURL(),
    W: o.W, H: o.H, SCALE: SCALE, BAND: BAND / DPR, STR: STR / DPR,
    maxShift: Math.round(maxShift / DPR * 100) / 100
  };
}

/* ---------------------------------------------------------------------------
   5. the filter graph
   -------------------------------------------------------------------------*/
function ensureDefs() {
  if (defs && defs.isConnected) return defs;
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  /* width/height 0 keeps it live; display:none would stop feImage loading */
  svg.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;' +
                      'overflow:hidden;pointer-events:none';
  defs = document.createElementNS(NS, 'defs');
  svg.appendChild(defs);
  document.body.appendChild(svg);
  return defs;
}

function filterMarkup(id, m, o) {
  var S = m.SCALE;
  /* Cauchy weights for the sRGB primaries (611/549/464nm) put green at 0.325
     of the R->B span, so pinning green keeps mean refraction constant while
     dispersion moves R and B apart. kappa 0.20 = Aave's ceiling.
     Blue bends hardest (n_blue > n_red); flip the two signs for the artistic
     convention every shipping JS library uses. */
  var k  = o.chroma * o.dispersion;
  var sR = (S * (1 - 0.325 * k)).toFixed(3);
  var sG = S.toFixed(3);
  var sB = (S * (1 + 0.675 * k)).toFixed(3);
  var box = ' x="0" y="0" width="' + m.W + '" height="' + m.H + '"';
  function pass(n, sc, mat) {
    return '<feDisplacementMap in="pre" in2="map" scale="' + sc +
           '" xChannelSelector="R" yChannelSelector="G" result="' + n + '"/>' +
           '<feColorMatrix in="' + n + '" type="matrix" values="' + mat +
           '" result="c' + n + '"/>';
  }
  return '<filter id="' + id + '"' +
      ' filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse"' + box +
      /* LOAD-BEARING. Filters default to linearRGB, which remaps the map's
         neutral 128 and injects a constant phantom shift over the whole
         element. */
      ' color-interpolation-filters="sRGB">' +
    '<feImage href="' + m.map + '" preserveAspectRatio="none"' + box + ' result="map"/>' +
    '<feImage href="' + m.shape + '" preserveAspectRatio="none"' + box + ' result="shape"/>' +
    '<feColorMatrix in="SourceGraphic" type="saturate" values="' + o.saturate + '" result="sat"/>' +
    (o.frost > 0
      ? '<feGaussianBlur in="sat" stdDeviation="' + o.frost.toFixed(3) + '" result="pre"/>'
      : '<feOffset in="sat" dx="0" dy="0" result="pre"/>') +
    (o.dispersion > 0 && o.chroma > 0
      ? pass('dR', sR, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        pass('dG', sG, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        pass('dB', sB, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0') +
        /* channels are disjoint, so screen == additive recombination */
        '<feBlend in="cdR" in2="cdG" mode="screen" result="rg"/>' +
        '<feBlend in="rg" in2="cdB" mode="screen" result="lit"/>'
      : '<feDisplacementMap in="pre" in2="map" scale="' + sG +
        '" xChannelSelector="R" yChannelSelector="G" result="lit"/>') +
    /* shape the output here rather than relying on clip-path: outside the
       squircle the result is transparent, so the untouched backdrop shows
       through. Keeps the corners honest even if the clip is ever removed. */
    '<feComposite in="lit" in2="shape" operator="in"/>' +
    '</filter>';
}

/* ---------------------------------------------------------------------------
   6. public API
   -------------------------------------------------------------------------*/
var DEFAULTS = {
  /* --- the seven Figma panel values, in Figma's own units --------------- */
  refraction: 80,        /* 0-100 %   Refraction                            */
  depth: 100,            /* 1-100 px  Depth (bevel band width)              */
  dispersion: 100,       /* 0-100 %   Dispersion                            */
  frost: 4,              /* 0-100 px  Frost                                 */
  lightAngle: -45,       /* deg       Light angle                           */
  lightIntensity: 80,    /* 0-100 %   Light intensity                       */
  splay: 98,             /* 0-100 %   Splay                                 */
  /* --- web-side knobs Figma has no equivalent for ----------------------- */
  ior: 1.5,              /* bevel profile shape (1.5 = crown glass)         */
  chroma: 0.20,          /* R->B displacement spread at dispersion 100      */
  frostScale: 0.436,     /* Figma blur px -> CSS/SVG sigma (Bjango measured) */
  saturate: 1,           /* backdrop vibrancy                               */
  rimWidth: 1.5,         /* specular rim thickness, px                      */
  rimBlur: 0.4,          /* px of softening on the rim overlay              */
  edgeClamp: 0.92,       /* 0 disables; see note in buildMaps               */
  ridge: 3,              /* px of normal smoothing at the medial axis       */
  smooth: 0.6,           /* px of sub-pixel smoothing on the map            */
  oversample: 2,         /* SDF supersampling                               */
  pixelRatio: 1,         /* bake at 2 for a crisper rim on hidpi (4x cost)  */
  fallbackBlur: 0        /* px of plain blur for non-Chromium; 0 = none     */
};

function readOpts(el, over) {
  var o = {}, k;
  for (k in DEFAULTS) o[k] = DEFAULTS[k];
  var d = el.dataset;
  function num(name, key) { if (d[name] != null && d[name] !== '') o[key] = parseFloat(d[name]); }
  num('glassRefraction', 'refraction');
  num('glassDepth', 'depth');
  num('glassDispersion', 'dispersion');
  num('glassFrost', 'frost');
  num('glassLightAngle', 'lightAngle');
  num('glassLightIntensity', 'lightIntensity');
  num('glassSplay', 'splay');
  num('glassIor', 'ior');
  num('glassChroma', 'chroma');
  num('glassSaturate', 'saturate');
  num('glassRim', 'rimWidth');
  num('glassPixelRatio', 'pixelRatio');
  if (over) for (k in over) o[k] = over[k];
  return o;
}

function roundRectPath(w, h, r) {
  r = Math.min(r, Math.min(w, h) / 2);
  return 'M' + r + ' 0H' + (w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + w + ' ' + r +
         'V' + (h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (w - r) + ' ' + h +
         'H' + r + 'A' + r + ' ' + r + ' 0 0 1 0 ' + (h - r) +
         'V' + r + 'A' + r + ' ' + r + ' 0 0 1 ' + r + ' 0Z';
}

/* pull the outline squircle.js already computed; fall back to border-radius */
function outlineOf(el, W, H) {
  var m = (el.style.clipPath || '').match(/path\(\s*(?:evenodd,\s*)?["']([^"']+)["']/);
  return m ? m[1]
           : roundRectPath(W, H, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
}

function ownChild(el, cls) {
  for (var i = 0; i < el.children.length; i++)
    if (el.children[i].classList.contains(cls)) return el.children[i];
  return null;
}

function apply(el, over) {
  var o = readOpts(el, over);
  var W = Math.round(el.offsetWidth), H = Math.round(el.offsetHeight);
  if (!W || !H) return null;

  if (!SUPPORTED) { el.setAttribute('data-glass-mode', 'fallback'); return null; }
  var blocked = backdropBlocker(el);
  if (blocked) {
    el.setAttribute('data-glass-mode', 'blocked');
    if (global.console && console.warn) {
      console.warn('[glass] ancestor sets ' + blocked.why +
        ', which makes it a backdrop root — backdrop-filter on this element ' +
        'will see nothing. Element:', el, 'ancestor:', blocked.node);
    }
    return null;
  }

  var dpr = Math.max(1, o.pixelRatio);
  var pathD = outlineOf(el, W, H);
  if (dpr !== 1) {
    /* re-ask squircle.js at device resolution when we have it */
    var sq = global.CNVRT_SQUIRCLE;
    if (sq && el.getAttribute('data-squircle')) {
      var raw = el.getAttribute('data-squircle').trim().split(/\s+/).map(parseFloat);
      while (raw.length < 4) raw = raw.concat(raw);
      var sm = parseFloat(el.getAttribute('data-smoothing') || '0');
      pathD = sq.path(W * dpr, H * dpr, raw.slice(0, 4).map(function (v) { return v * dpr; }), sm);
    } else {
      pathD = roundRectPath(W * dpr, H * dpr,
        (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * dpr);
    }
  }

  var m = buildMaps({
    W: W, H: H, path: pathD, pixelRatio: dpr,
    refraction: Math.max(0, Math.min(1, o.refraction / 100)),
    depth: Math.max(1, o.depth),
    dispersion: Math.max(0, Math.min(1, o.dispersion / 100)),
    lightIntensity: Math.max(0, Math.min(1, o.lightIntensity / 100)),
    splay: Math.max(0, Math.min(1, o.splay / 100)),
    light: o.lightAngle * Math.PI / 180,
    ior: o.ior, edgeClamp: o.edgeClamp, ridge: o.ridge,
    smooth: o.smooth, rimWidth: o.rimWidth, oversample: o.oversample
  });

  var id = 'cnvrt-glass-' + (++uid);
  var g = document.createElementNS(NS, 'g');
  g.innerHTML = filterMarkup(id, m, {
    frost: Math.max(0, o.frost) * o.frostScale,
    dispersion: Math.max(0, Math.min(1, o.dispersion / 100)),
    chroma: o.chroma, saturate: o.saturate
  });
  var node = g.firstChild;
  ensureDefs().appendChild(node);

  if (el.__glass && el.__glass.node && el.__glass.node.parentNode)
    el.__glass.node.parentNode.removeChild(el.__glass.node);

  el.style.backdropFilter = 'url(#' + id + ')';
  el.style.webkitBackdropFilter = 'url(#' + id + ')';
  el.setAttribute('data-glass-mode', 'glass');

  /* specular rim as its own plus-lighter layer, not another filter pass:
     it does not have to be re-rasterised when refraction changes, and it
     avoids the sub-pixel artefacts of running it through the filter chain */
  var rim = ownChild(el, 'glass__spec');
  if (o.lightIntensity > 0) {
    if (!rim) {
      rim = document.createElement('span');
      rim.className = 'glass__spec';
      rim.setAttribute('aria-hidden', 'true');
      el.appendChild(rim);
    }
    rim.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:2;' +
      'background-image:url(' + m.spec + ');background-size:100% 100%;' +
      'mix-blend-mode:plus-lighter;' +
      (o.rimBlur ? 'filter:blur(' + o.rimBlur + 'px);' : '');
  } else if (rim) { rim.remove(); }

  el.__glass = { id: id, node: node, maps: m, opts: o };
  return el.__glass;
}

function destroy(el) {
  var g = el.__glass;
  if (!g) return;
  if (g.node && g.node.parentNode) g.node.parentNode.removeChild(g.node);
  var rim = ownChild(el, 'glass__spec');
  if (rim) rim.remove();
  el.style.backdropFilter = '';
  el.style.webkitBackdropFilter = '';
  el.removeAttribute('data-glass-mode');
  el.__glass = null;
}

var watched = [], ro = null, raf = 0;

function refreshAll() {
  for (var i = 0; i < watched.length; i++) {
    var el = watched[i];
    if (el.isConnected) apply(el, el.__glassOver);
  }
}

function init(sel, over) {
  var els = document.querySelectorAll(sel || '[data-glass]');
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    el.__glassOver = over || null;
    if (watched.indexOf(el) < 0) {
      watched.push(el);
      if (!ro && global.ResizeObserver) {
        ro = new ResizeObserver(function () {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(function () { setTimeout(refreshAll, 60); });
        });
      }
      if (ro) ro.observe(el);
    }
    apply(el, over);
  }
  return watched.length;
}

global.CNVRT_GLASS = {
  supported: SUPPORTED,
  init: init,
  apply: apply,
  destroy: destroy,
  refresh: refreshAll,
  defaults: DEFAULTS,
  backdropBlocker: backdropBlocker
};

/* squircle.js writes the clip-path we read, and card height depends on the
   real faces, so run after both */
function boot() {
  init();
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(function () { setTimeout(refreshAll, 0); });
}
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', boot);
else boot();

})(window);
