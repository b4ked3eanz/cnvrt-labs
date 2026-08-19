# Liquid Glass on the web — research findings

Reference implementation written and validated: **`C:\Users\niran\AppData\Local\Temp\claude\D--ultron-jits-cnvrt-run-4\68b5c647-1540-4ea4-b7ba-8992e7255d36\scratchpad\liquid-glass.html`** (self-contained demo + library).

---

## 1. The leading technique — your assumption is correct, with one important refinement

**Confirmed.** The state of the art is:

```
backdrop-filter: url(#glass)
   └─ <filter> feImage (baked displacement map) → feDisplacementMap
```

The refinement that separates the good implementations from the bad ones: **the displacement map should be computed from a signed distance field of the element's own rounded rect, not painted with gradients.** The gradient method (crossed linear ramps + `globalCompositeOperation:'difference'` + a blurred inset grey rect) is what most repos use, and it is visibly wrong at the corners — the X and Y ramps are independent, so the corner displacement direction is the vector sum of two axis ramps rather than the true outward normal, which produces a diagonal "pinch" at each corner. The SDF method gets the corner normal exactly right.

Two more things that are load-bearing and universally under-documented:

- **`color-interpolation-filters="sRGB"` is mandatory.** SVG filters default to linearRGB, which re-maps the map's neutral grey 128 to ~0.216 and injects a constant phantom displacement across the entire element. Every serious implementation sets this; several tutorials omit it and produce a permanently offset backdrop.
- **`backdrop-filter: url()` is Chromium-only.** Safari and Firefox accept the property, silently drop the SVG part, and leave a flat blur. This is [WebKit bug 245510](https://bugs.webkit.org/show_bug.cgi?id=245510) and is being standardised in [w3c/svgwg#1142](https://github.com/w3c/svgwg/issues/1142) (proposals include `in="BackdropGraphic"` and a dedicated `<feRefraction>`).

**Anti-pattern to avoid:** `feTurbulence` → `feDisplacementMap`. Several tutorials (WebTricks, ekino) present this as "liquid glass". It is organic wobble noise, not refraction — no edge concentration, no flat centre. It looks like heat haze.

---

## 2. Chromatic dispersion — per-channel displacement scale, not `feOffset`

`feOffset` per channel gives a uniform lateral shift across the whole element — physically wrong (dispersion must scale with the local bend, so it appears only at the rim). `feColorMatrix` splitting alone does nothing without separate displacements.

The correct graph is **three `feDisplacementMap` passes against the same map at staggered `scale` values, each isolated to one channel with `feColorMatrix`, recombined with `feBlend mode="screen"`**:

```xml
<feDisplacementMap in="pre" in2="map" scale="75.6" xChannelSelector="R" yChannelSelector="G" result="dispR"/>
<feColorMatrix in="dispR" type="matrix"
   values="1 0 0 0 0   0 0 0 0 0   0 0 0 0 0   0 0 0 1 0" result="cdispR"/>

<feDisplacementMap in="pre" in2="map" scale="84.0" xChannelSelector="R" yChannelSelector="G" result="dispG"/>
<feColorMatrix in="dispG" type="matrix"
   values="0 0 0 0 0   0 1 0 0 0   0 0 0 0 0   0 0 0 1 0" result="cdispG"/>

<feDisplacementMap in="pre" in2="map" scale="92.4" xChannelSelector="R" yChannelSelector="G" result="dispB"/>
<feColorMatrix in="dispB" type="matrix"
   values="0 0 0 0 0   0 0 0 0 0   0 0 1 0 0   0 0 0 1 0" result="cdispB"/>

<feBlend in="cdispR" in2="cdispG" mode="screen" result="cRG"/>
<feBlend in="cRG"    in2="cdispB" mode="screen"/>
```

Notes on this graph:

- Because the three inputs are channel-disjoint, `screen` is exactly additive recombination — `screen((r,0,0),(0,g,0)) = (r,g,0)`. `feComposite operator="arithmetic" k2="1" k3="1"` is equivalent; screen is the convention.
- **Ordering:** blue should get the *largest* scale (n_blue > n_red, so blue bends hardest). `rdev/liquid-glass-react` and `rizroze` both do it backwards (red strongest). Cosmetically similar, physically inverted.
- Cost: three passes triple the filter work. Chromium runs SVG filters on the GPU so this is essentially free; Safari runs them in software, which is a second reason it only ever gets one pass.
- **Pad your filter region for the dispersion.** The blue pass shifts `(1+k)×` further than the base, so the region must be `ceil(strength × (1+dispersion)) + 2` px larger on each side, or the blue channel samples transparent black and you get a dark fringe on the fringe.

---

## 3. Displacement map generation

Three families exist in the wild:

| Method | Used by | Quality |
|---|---|---|
| Hand-authored SVG gradients with `stopOpacity` ramps | Atlas Pup Labs | Poor — no real edge profile |
| Canvas gradient + `difference` + blurred inset grey roundRect | Jhey Tompkins → rizroze, deepika-builds | Good enough, wrong at corners, one-line cheap |
| **Per-pixel SDF evaluated on canvas → `ImageData`** | shuding, Kyant0 port, kube.io, Outpace | Correct — recommended |

### How to get "strong bend near the edges, flat in the centre"

You need two pieces:

**(a) A rounded-rect SDF and its gradient.** The SDF gives you `insideDist` (distance in from the edge); the gradient gives you the direction to displace. Crucially `|∇sd| = 1` everywhere, and in the corner arcs the gradient is radial from the arc centre — which is what makes corners bend like a lens instead of pinching.

**(b) A profile function of `insideDist` alone.** This is the key insight from the Outpace writeup: if the displacement magnitude depends only on the SDF value and is applied along `∇sd`, then the whole displacement field is the gradient of a scalar potential φ(sd) — it is **curl-free by construction**, so the map physically cannot crease, fold or tear at the corners. (Their code frames this as accumulating `phi[d] = phi[d-1] + bend(d)`; since `∇φ = φ'(sd)·∇sd` and `φ' = bend`, this reduces to "profile value along the gradient".)

For the profile itself, the physically-derived version models the surface as a **convex squircle dome** `y = (1-(1-x)^4)^(1/4)`, refracts a straight-down view ray through it with Snell's law at n=1.5, and takes the lateral deviation:

```js
const slope  = (1-x)**3 / (1 - (1-x)**4)**0.75   // x=0 at rim, x=1 at flat centre
const thetaI = Math.atan(slope)
const thetaT = Math.asin(Math.sin(thetaI) / 1.5) // Snell
const bend   = Math.sin(thetaI - thetaT)         // 1.0 at rim → 0.0 at centre
```

I verified this profile numerically: monotone decreasing, 1.000 at the rim, 0.734 at 5% depth, 0.313 at 20%, 0.000 at the centre. That steep-at-the-rim / flat-in-the-middle shape *is* the liquid glass look, and it falls out of the optics rather than being tuned.

Kyant0's simpler `circleMap(x) = 1 - sqrt(1 - x²)` is a good cheap substitute with the same shape.

**Encoding — and the bug almost everyone hits.** `feDisplacementMap` shifts by `scale × (channel/255 − 0.5)`, i.e. `±scale/2`. So if your peak displacement is `STR` px, the `scale` attribute must be **`2 × STR`** and you encode `byte = (0.5 + d/(2·STR)) × 255`. Encoding against `STR` instead of `2·STR` clips the rim to 0/255 and flattens exactly the region you care about. My first draft had this bug; a numeric sweep found it (`R = -104` at the edge). After the fix the map spans bytes 11–244 with zero out-of-range pixels. Kyant0's port gets this right (`const scale = Math.max(1, 2 * refractionAmount)`).

---

## 4. Named references, with judgements

**Primary writeups (read these):**

- **[kube.io — "Liquid Glass in the Browser"](https://kube.io/blog/liquid-glass-css-svg/)** — the origin article for the physics-based approach. Snell's law, four surface functions (convex circle / convex squircle / concave / lip), 127-sample ray simulation, normalisation, specular map. Best explanation of the theory. **Highest-quality article.**
- **[Outpace Studios — "Liquid glass for the web"](https://glass.outpacestudios.com/)** — the most current (2026) and most honest. Contributes the curl-free gradient-of-a-potential formulation and the cross-browser architecture. Marketing page for a closed engine, so no full source, but the ideas are the ones worth stealing.
- **[Aave — "Building Glass for the Web"](https://aave.com/design/building-glass-for-the-web)** — origin of "filter a copy, not the backdrop". Documents the WebKit gotchas: `feImage` silently refuses `data:` URIs (use `blob:`), Safari caches filter output by `id` so animated lenses need a fresh id every frame, Safari has a source-graphic size ceiling so clip the copy to the lens box. Also the four-fold-symmetry optimisation (compute one quadrant, mirror with negated X/Y).
- **[w3c/svgwg#1142](https://github.com/w3c/svgwg/issues/1142)** — standards state of play.
- **[LogRocket — "How to create Liquid Glass effects with CSS and SVG"](https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/)** — competent walkthrough of the kube.io graph. No dispersion.
- **[Smashing Magazine — SVG Displacement Filtering deep dive](https://www.smashingmagazine.com/2021/09/deep-dive-wonderful-world-svg-displacement-filtering/)** — pre-dates liquid glass, best reference for `feDisplacementMap` semantics themselves.

**Repos, ranked:**

| Repo | ★ | Verdict |
|---|---|---|
| [martin65536/liquid-glass-svg](https://github.com/martin65536/liquid-glass-svg) | 2 | **Best SVG code in existence.** Faithful port of Kyant0's AGSL shaders to canvas+SVG. Correct `2×` scale encoding, analytic SDF gradient, vibrancy matrix from `ColorFilter.kt`, cached maps, supersampled rim. Almost unknown. No dispersion. |
| [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) | 3.2k | The reference *math* everyone ports. Android/Compose, not web. |
| [shuding/liquid-glass](https://github.com/shuding/liquid-glass) | 1.1k | Clean SDF fragment-shader-in-JS, `roundedRectSDF` + `smoothStep`. The most-copied web snippet. No dispersion, no specular, fixed-position draggable demo only. Good bones. |
| [archisvaze/liquid-glass](https://github.com/archisvaze/liquid-glass) | 746 | Faithful reimplementation of kube.io's filter graph with live controls (IOR, bezel width, glass thickness, surface fn). Great for tuning parameters. Single HTML file. No dispersion. |
| [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) | 593 | WebGL2/WebGPU. Best *visual* fidelity available, but a different technology — needs the backdrop as a texture. |
| [AndrewPrifer/liquid-dom](https://github.com/AndrewPrifer/liquid-dom) | 2.4k | WebGPU + the experimental HTML-in-Canvas API (`chrome://flags/#canvas-draw-element`). Impressive, not shippable. |
| [deepika-builds/liquid-glass](https://github.com/deepika-builds/liquid-glass) | 235 | Best *gradient-method* implementation: 233 lines, correct sRGB, correct 3-pass dispersion, honest fallback, excellent README documenting the gotchas. Corner artifact inherent to the method. |
| [rizroze/liquid-glass](https://github.com/rizroze/liquid-glass) | 16 | Same technique as above (both credit Jhey Tompkins). Better filter-region padding maths. |
| [rdev/liquid-glass-react](https://github.com/rdev/liquid-glass-react) | 5.9k | **Most starred, do not copy.** Unmaintained since June 2025. Applies `filter: url()` to a warp layer rather than `backdrop-filter`, so it does not refract real backdrop content properly; the edge-mask machinery is a workaround for that. Its `shader-utils.ts` is a straight copy of shuding's. Its dispersion graph is worth reading as a reference — but the wiring around it is not. |
| [naughtyduk/liquidGL](https://github.com/naughtyduk/liquidGL), [ybouane/liquidglass](https://github.com/ybouane/liquidglass) | 825 / 385 | WebGL, DOM-snapshot based. Real optics, stale unselectable texture. |
| [samasante/liquid-glass](https://github.com/samasante/liquid-glass) | 477 | Implements the Aave/Outpace "refract a copy" cross-browser architecture in React. Worth reading if you need Safari/Firefox. |
| [jh3y CodePen "liquid glass"](https://codepen.io/jh3y/pen/EajLxJV) | — | Jhey Tompkins' original; source of the canvas-gradient map method the whole gradient family descends from. |

**npm:** `@developer-hub/liquid-glass`, `@liquidglass/react`, `liquid-glass-react` — all thin wrappers over one of the above; none add technique. Not worth a dependency.

---

## 5. Recommended implementation — complete working code

Synthesis of Kyant0/martin65536's SDF map + kube.io/Outpace's Snell profile + the 3-pass dispersion graph, applied through `backdrop-filter`. I could not screenshot it (browser extension unavailable in this session), but I validated by execution: profile monotonicity, unit-length SDF gradients at edges/corners/diagonals, encoded byte range 11–244 with **0** out-of-range pixels, max shift 38.5px within the 48px pad, every filter `in`/`in2` resolving to a defined `result`, and JS syntax.

### CSS

```css
.glass{
  position:relative; overflow:hidden; isolation:isolate;
  border-radius:44px;                            /* the JS reads this */
  background:linear-gradient(180deg,rgba(255,255,255,.10),rgba(255,255,255,.03));
  box-shadow:
    0 24px 60px rgba(0,0,0,.45),                 /* cast shadow    */
    inset 0 1px 1px rgba(255,255,255,.45),       /* top specular   */
    inset 0 -8px 20px rgba(255,255,255,.05),     /* bottom bounce  */
    inset 0 0 0 1px rgba(255,255,255,.14);       /* 1px glass edge */
}
/* Refraction is Chromium-only. Everyone else gets honest frost. */
@supports not (backdrop-filter: url(#x)){
  .glass{backdrop-filter:blur(16px) saturate(1.5);-webkit-backdrop-filter:blur(16px) saturate(1.5)}
}
@media (prefers-reduced-transparency: reduce){
  .glass{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:#1b1b20!important}
  .glass > .lg-rim{display:none}
}
```

### JS + SVG filter

```js
(function (global) {
"use strict";
var NS = "http://www.w3.org/2000/svg";
var uid = 0, defs = null;

/* ---------- signed distance field of a rounded rectangle -------------- */
/* Negative inside, 0 on the outline, positive outside. Centre origin.    */
function sdRoundRect(px, py, hw, hh, r) {
  var qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
  return Math.min(Math.max(qx, qy), 0)
       + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
/* Unit gradient of that SDF: points straight out of the surface.
   Radial in the corner arcs, axis-aligned along the straight edges —
   which is exactly what makes the corners bend correctly.              */
function gradSdRoundRect(px, py, hw, hh, r) {
  var qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
  var sx = px < 0 ? -1 : 1, sy = py < 0 ? -1 : 1;
  if (qx > 0 || qy > 0) {
    var gx = Math.max(qx, 0), gy = Math.max(qy, 0);
    var l = Math.hypot(gx, gy) || 1e-6;
    return [sx * gx / l, sy * gy / l];
  }
  return qx > qy ? [sx, 0] : [0, sy];
}

/* ---------- refraction profile across the bevel -----------------------
   Surface is a convex squircle dome:  y = (1 - (1-x)^4)^(1/4),
   x = 0 at the rim (surface vertical), x = 1 at the flat centre.
   A straight-down view ray hits it at incidence atan(slope); Snell it
   at `ior` and the lateral deviation is sin(thetaI - thetaT).
   Returns a LUT normalised to peak 1.                                  */
function refractionProfile(ior, N) {
  var p = new Float64Array(N + 1), mx = 0, i;
  for (i = 0; i <= N; i++) {
    var u = 1 - i / N;                              // 1 at rim, 0 at centre
    var slope = Math.pow(u, 3) / Math.pow(Math.max(1e-6, 1 - Math.pow(u, 4)), 0.75);
    var tI = Math.atan(slope);
    var tT = Math.asin(Math.min(1, Math.sin(tI) / ior));
    p[i] = Math.sin(tI - tT);
    if (p[i] > mx) mx = p[i];
  }
  if (mx > 0) for (i = 0; i <= N; i++) p[i] /= mx;
  return p;
}

/* ---------- bake the displacement + specular maps --------------------- */
function buildMaps(o) {
  var W = o.width, H = o.height, R = o.radius, BEZ = o.bevel,
      STR = o.strength,
      /* the blue pass shifts (1+dispersion) further, so pad for that */
      PAD = Math.ceil(STR * (1 + o.dispersion)) + 2;
  var CW = W + PAD * 2, CH = H + PAD * 2, hw = W / 2, hh = H / 2;
  /* feDisplacementMap shifts by scale*(channel/255 - 0.5), i.e. +/-scale/2.
     Peak shift must be STR, so the scale attribute is 2*STR and a byte of
     0 or 255 is the full excursion. Anything less clips the rim. */
  var SCALE = 2 * STR;
  var N = 512, prof = refractionProfile(o.ior, N);
  var gradR = Math.min(R * 1.5, Math.min(hw, hh));   // softens the corner normal
  var lx = Math.cos(o.light), ly = Math.sin(o.light);
  var stroke = Math.max(1, o.rimWidth);

  var dc = document.createElement("canvas"); dc.width = CW; dc.height = CH;
  var dctx = dc.getContext("2d"), dimg = dctx.createImageData(CW, CH);
  var sc = document.createElement("canvas"); sc.width = W; sc.height = H;
  var sctx = sc.getContext("2d"), simg = sctx.createImageData(W, H);

  for (var y = 0; y < CH; y++) {
    for (var x = 0; x < CW; x++) {
      var px = x - PAD - hw + 0.5, py = y - PAD - hh + 0.5;
      var inside = -sdRoundRect(px, py, hw, hh, R);
      var dx = 0, dy = 0;
      if (inside > 0 && inside < BEZ) {
        var g = gradSdRoundRect(px, py, hw, hh, gradR);
        var D = prof[(inside / BEZ * N) | 0] * STR;
        dx = D * g[0]; dy = D * g[1];      // sample OUTWARD -> rim compresses
        /* specular rim: bright where the bevel faces the light */
        if (inside < stroke && x >= PAD && y >= PAD && x < PAD + W && y < PAD + H) {
          var dot = Math.abs(g[0] * lx + g[1] * ly);
          var si = (((y - PAD) * W) + (x - PAD)) * 4;
          simg.data[si] = simg.data[si+1] = simg.data[si+2] = 255;
          simg.data[si+3] = Math.round(255 * Math.pow(dot, o.rimFalloff)
                                           * (1 - inside / stroke));
        }
      }
      var i = (y * CW + x) * 4;
      dimg.data[i]   = Math.max(0, Math.min(255, Math.round((0.5 + dx / SCALE) * 255)));
      dimg.data[i+1] = Math.max(0, Math.min(255, Math.round((0.5 + dy / SCALE) * 255)));
      dimg.data[i+2] = 128;
      dimg.data[i+3] = 255;
    }
  }
  dctx.putImageData(dimg, 0, 0);
  sctx.putImageData(simg, 0, 0);

  /* A sub-pixel blur on the map kills feDisplacementMap's stair-stepping
     (it point-samples the map — there is no supersampling). */
  if (o.smooth > 0) {
    var t = document.createElement("canvas"); t.width = CW; t.height = CH;
    var tc = t.getContext("2d");
    tc.filter = "blur(" + o.smooth + "px)";
    tc.drawImage(dc, 0, 0);
    dc = t;
  }
  return { map: dc.toDataURL(), rim: sc.toDataURL(),
           PAD: PAD, CW: CW, CH: CH, SCALE: SCALE };
}

/* ---------- the filter ------------------------------------------------ */
function ensureDefs() {
  if (defs) return defs;
  var svg = document.createElementNS(NS, "svg");
  /* width/height 0 keeps it live; display:none would stop feImage loading */
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  defs = document.createElementNS(NS, "defs");
  svg.appendChild(defs); document.body.appendChild(svg);
  return defs;
}

function filterMarkup(id, m, o) {
  var P = m.PAD, S = m.SCALE, k = o.dispersion;
  /* Blue refracts hardest (n_blue > n_red), so its scale is the largest. */
  var pass = function (name, scale, mat) {
    return '<feDisplacementMap in="pre" in2="map" scale="' + scale +
           '" xChannelSelector="R" yChannelSelector="G" result="' + name + '"/>' +
           '<feColorMatrix in="' + name + '" type="matrix" values="' + mat +
           '" result="c' + name + '"/>';
  };
  return '' +
  '<filter id="' + id + '" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse"' +
  ' x="' + (-P) + '" y="' + (-P) + '" width="' + m.CW + '" height="' + m.CH + '"' +
  /* LOAD-BEARING: filters default to linearRGB, which re-maps neutral grey
     128 and injects a constant phantom displacement across the element. */
  ' color-interpolation-filters="sRGB">' +
    '<feImage href="' + m.map + '" x="' + (-P) + '" y="' + (-P) + '"' +
    ' width="' + m.CW + '" height="' + m.CH + '" preserveAspectRatio="none" result="map"/>' +
    '<feColorMatrix in="SourceGraphic" type="saturate" values="' + o.saturate + '" result="sat"/>' +
    '<feGaussianBlur in="sat" stdDeviation="' + o.blur + '" result="pre"/>' +
    pass("dispR", (S * (1 - k)).toFixed(3), "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0") +
    pass("dispG", S.toFixed(3),             "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0") +
    pass("dispB", (S * (1 + k)).toFixed(3), "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0") +
    /* channels are disjoint, so screen == additive recombination */
    '<feBlend in="cdispR" in2="cdispG" mode="screen" result="cRG"/>' +
    '<feBlend in="cRG" in2="cdispB" mode="screen"/>' +
  '</filter>';
}

/* ---------- public API ------------------------------------------------ */
var supported = (function () {
  try { return CSS.supports("backdrop-filter", "url(#x)")
            || CSS.supports("-webkit-backdrop-filter", "url(#x)"); }
  catch (e) { return false; }
})();

function liquidGlass(el, opts) {
  var o = Object.assign({
    strength:    42,           // peak rim shift in px
    bevel:       34,           // width of the refracting band, px
    ior:         1.5,          // refractive index (1.5 = real glass)
    dispersion:  0.10,         // per-channel scale stagger; 0 = no fringe
    blur:        1.2,          // backdrop blur inside the glass, px
    saturate:    1.35,         // backdrop vibrancy
    smooth:      0.8,          // sub-pixel blur on the map (anti-stair-step)
    rimWidth:    2,            // specular rim thickness, px
    rimFalloff:  1.4,
    rimOpacity:  0.75,
    light:       -Math.PI / 4, // light direction (up-left)
    radius:      null,         // px; defaults to the element's border-radius
    fallbackBlur: 16
  }, opts || {});

  if (!supported) {
    var f = "blur(" + o.fallbackBlur + "px) saturate(" + o.saturate + ")";
    el.style.backdropFilter = f; el.style.webkitBackdropFilter = f;
    return { supported: false, refresh: function(){}, destroy: function(){
      el.style.backdropFilter = ""; el.style.webkitBackdropFilter = ""; } };
  }

  var id = "lg-" + (++uid), node = null, rim = null;

  function refresh() {
    var W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) return;
    var cs = getComputedStyle(el);
    var R = o.radius != null ? o.radius : (parseFloat(cs.borderTopLeftRadius) || 0);
    R = Math.min(R, Math.min(W, H) / 2);
    var m = buildMaps({ width:W, height:H, radius:R,
                        bevel:Math.min(o.bevel, Math.min(W,H)/2 - 1),
                        strength:o.strength, ior:o.ior, light:o.light,
                        dispersion:o.dispersion,
                        rimWidth:o.rimWidth, rimFalloff:o.rimFalloff,
                        smooth:o.smooth });

    var host = document.createElementNS(NS, "g");
    host.innerHTML = filterMarkup(id, m, o);
    if (node) node.remove();
    node = host.firstChild;
    ensureDefs().appendChild(node);

    el.style.backdropFilter = "url(#" + id + ")";
    el.style.webkitBackdropFilter = "url(#" + id + ")";

    if (!rim) {
      rim = document.createElement("div");
      rim.className = "lg-rim";
      rim.setAttribute("aria-hidden", "true");
      el.appendChild(rim);
    }
    rim.style.cssText =
      "position:absolute;inset:0;pointer-events:none;z-index:5;" +
      "background-image:url(" + m.rim + ");background-size:100% 100%;" +
      "mix-blend-mode:plus-lighter;opacity:" + o.rimOpacity + ";" +
      "filter:blur(" + (o.rimWidth / 3).toFixed(2) + "px)";
  }

  refresh();
  var t = 0;
  var ro = new ResizeObserver(function () {
    clearTimeout(t); t = setTimeout(refresh, 100);   // size changes only
  });
  ro.observe(el);

  return { supported: true, refresh: refresh, destroy: function () {
    ro.disconnect(); clearTimeout(t);
    if (node) node.remove(); if (rim) rim.remove();
    el.style.backdropFilter = ""; el.style.webkitBackdropFilter = "";
  }};
}

global.liquidGlass = liquidGlass;
})(window);

liquidGlass(document.querySelector(".glass"));
```

### Usage and tuning

```js
liquidGlass(el);                                          // 440×230 card defaults
liquidGlass(pill, { strength: 22, bevel: 18, rimWidth: 1.5 });  // small control
liquidGlass(el, { dispersion: 0 });                       // no prism fringe
liquidGlass(el, { ior: 1.9, bevel: 50 });                 // heavier, thicker glass
```

- `strength` 20–60 is the useful band; `bevel` roughly equal to `strength` reads as a thick pane, `bevel` ≫ `strength` as a shallow dome.
- Map generation is O(w×h) on the CPU and only needs to rerun on **size** changes — position/transform animation is free. Keep elements under ~800px per side.
- The rim highlight lives in CSS (`plus-lighter` overlay) rather than in the filter graph deliberately: it does not need to be re-rasterised when refraction parameters change, and it avoids the sub-pixel artifacts Aave reports from putting the specular pass through the Chromium filter chain.

### If you need Safari/Firefox

The only honest route is Aave's/Outpace's: **stop filtering the backdrop and filter a copy of it.** `feDisplacementMap` works everywhere through the ordinary `filter` property — only `backdrop-filter: url()` is Chromium-only. Render the backdrop a second time, counter-position that copy 1:1 under the lens, clip it to the lens box, and bend the copy; the real interactive DOM underneath is never filtered. Additional WebKit requirements: the map must arrive as a **`blob:` URL** (`feImage` silently refuses `data:` URIs), the filter needs a **fresh `id` on every rebuild** (Safari caches output by id and freezes on frame one), and run **one** displacement pass, not three (software filters, per-frame re-raster).

---

## Sources

- [kube.io — Liquid Glass in the Browser: Refraction with CSS and SVG](https://kube.io/blog/liquid-glass-css-svg/)
- [Outpace Studios — Liquid glass for the web](https://glass.outpacestudios.com/)
- [Aave — Building Glass for the Web](https://aave.com/design/building-glass-for-the-web)
- [w3c/svgwg issue #1142 — interoperable backdrop displacement/refraction](https://github.com/w3c/svgwg/issues/1142)
- [WebKit bug 245510 — backdrop-filter: url() with feDisplacementMap](https://bugs.webkit.org/show_bug.cgi?id=245510)
- [martin65536/liquid-glass-svg](https://github.com/martin65536/liquid-glass-svg) ([sdf.ts](https://raw.githubusercontent.com/martin65536/liquid-glass-svg/main/src/lib/liquid-glass/sdf.ts), [maps.ts](https://raw.githubusercontent.com/martin65536/liquid-glass-svg/main/src/lib/liquid-glass/maps.ts), [liquid-glass.tsx](https://raw.githubusercontent.com/martin65536/liquid-glass-svg/main/src/components/liquid-glass/liquid-glass.tsx))
- [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)
- [shuding/liquid-glass](https://github.com/shuding/liquid-glass)
- [archisvaze/liquid-glass](https://github.com/archisvaze/liquid-glass)
- [rdev/liquid-glass-react](https://github.com/rdev/liquid-glass-react)
- [deepika-builds/liquid-glass](https://github.com/deepika-builds/liquid-glass)
- [rizroze/liquid-glass](https://github.com/rizroze/liquid-glass)
- [samasante/liquid-glass](https://github.com/samasante/liquid-glass)
- [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio)
- [AndrewPrifer/liquid-dom](https://github.com/AndrewPrifer/liquid-dom)
- [jh3y CodePen — "liquid glass"](https://codepen.io/jh3y/pen/EajLxJV)
- [LogRocket — How to create Liquid Glass effects with CSS and SVG](https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/)
- [Smashing Magazine — A Deep Dive Into SVG Displacement Filtering](https://www.smashingmagazine.com/2021/09/deep-dive-wonderful-world-svg-displacement-filtering/)
- [Mozilla Connect — Support SVG filters in backdrop-filter](https://connect.mozilla.org/t5/ideas/support-svg-filters-in-backdrop-filter-for-advanced-glass/idi-p/98453)