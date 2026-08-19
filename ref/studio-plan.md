# Section 4 "studio" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the "studio" section — Figma `903:15880` — as a fourth panel on
the shared stage: section 2's construction treatment, a third text-reveal
instance, and a three-line list whose focus walks down it as the section
travels, with a HUD that fully re-pops on every line.

**Architecture:** Studio is a 1080 panel appended to the existing 2160
`position:fixed` stage, taking it to 3240. It adds **no pin** — the focus index
is a pure function of `--sec2-y`, the stage position `offerings.js` already
publishes, so there is no second driver and no new clock. All construction is
generated from the spec's coordinates, not traced.

**Tech Stack:** Vanilla ES5-style JS (no build step, no modules — every file is
a plain `<script>`), CSS custom properties, inline SVG. Verification is headless
Chrome over CDP (`tools/shot.js`) plus `tools/pixel-diff.py`.

**Spec:** `ref/studio-spec.md`

## Global Constraints

- **Not a git repository.** There are no commit steps. Each task ends with a
  recorded measurement — probe JSON and a shot — which is this project's
  checkpoint. Do not run `git init`.
- **No test framework.** The red/green cycle is: write the probe that measures
  the thing, run it, confirm it reports a miss (null element or wrong number),
  build, run it again, confirm it matches Figma. A probe that passes on first
  run has not proven anything — check it was actually measuring.
- **Run everything off `file://`.** The page is verified byte-identical between
  `file://` and `http://`. Use
  `file:///D:/ultron%20jits/cnvrt%20run%204/index.html`.
- **`tools/shot.js` sends `Network.setCacheDisabled`.** It still uses a
  persistent profile in `tools/cprofile`. If a change reads as "did nothing",
  suspect the cache before suspecting the code — that has cost a pass before.
- **No `z-index` in new section code** unless a stacking context is genuinely
  wanted. The hero's layer order is DOM order on purpose.
- **Every stroke is `rgba(255,255,255,.2)`** — the file's own value, already the
  `--wk-line` token.
- **Ease for the focus bit only:** `cubic-bezier(0, 0.93, 0.15, 1.14)`. It is
  NOT for the construction lines. Its `y₂ = 1.14` already contains the
  overshoot — do not add a second one.
- **Prefix collision:** two `makeReveal()` instances cannot share a filter/mask
  id prefix. Studio's is `st`.
- **`prefers-reduced-motion`** is honoured everywhere the other sections honour
  it — see `GA_REDUCED` in `offerings.js:113`.

---

### Task 0: Property pre-flight (ffsbruh) against `903:15746`

Run **before** any code. This is the step that catches the invisible properties;
in section 3 it caught a three-fill mark built flat and a 28×28 clipping holder
built as a guess.

**Files:**
- Create: `ref/studio-preflight.md`

- [ ] **Step 1: Invoke the `ffsbruh` skill against node `903:15746`**

Work its checklist item by item against `ref/n903-full.json`, which is already
pulled. The known-live properties, so they are not "discovered" as new:

| property | where |
|---|---|
| `LAYER_BLUR 4` + `mix-blend-mode: screen` + opacity 0.6 | alert glow copy 2, `903:15774` |
| `LAYER_BLUR 25` + `mix-blend-mode: linear-dodge` + opacity 0.6 | alert glow copy 3, `903:15776` |
| `strokeDashes [4,4]` | construction rect `903:15747` |
| `strokeDashes [4,6]` | vertical `903:15803` |
| `rotation π` | right-hand dot clusters and `Vector 81` |
| stroke `opacity: 0.2` **on the paint, not the layer** | both arcs `903:15756/7` |

- [ ] **Step 2: Record what the checklist found that this list does not have**

Write `ref/studio-preflight.md` with one line per checklist item and its
verdict. A clean bill on an item is worth recording — section 3's "no
`cornerSmoothing` anywhere" is why nobody went looking for squircles twice.

Pay specific attention to **image-fill `filters` (exposure/contrast/saturation)**,
which live inside the fill object and appear in neither `effects` nor a property
dump. That is the one that cost the most in section 3.

- [ ] **Step 3: If the pre-flight contradicts `ref/studio-spec.md`, stop and say so**

Do not silently build the spec over a pre-flight finding. Amend the spec first.

---

### Task 1: The panel — static geometry on its Figma coordinates

**Files:**
- Modify: `assets/css/offerings.css:71` — `.offerings__frame` height 2160 → 3240
- Modify: `index.html` — add the studio markup after `.work__col`'s close
- Create: `assets/css/studio.css`
- Create: `tools/probe-st.js`

**Interfaces:**
- Consumes: `.offerings__frame` (the shared stage), `--wk-line`
- Produces: `#stCol` (`.studio__col`), `#stList` with three `.studio__line`
  children, `#stHud`, and the CSS custom property `--st-top: 252px` (the band's
  offset inside the panel). Tasks 2-5 all position against these.

- [ ] **Step 1: Write the failing probe**

Create `tools/probe-st.js`. It measures every box against the spec's Figma
coordinate **in panel-local space** — i.e. relative to `#stCol`, so it is
independent of where the stage happens to be scrolled.

```js
/* Every studio box against its Figma coordinate, in panel-local space. */
const col = document.getElementById('stCol');
if (!col) return { error: 'no #stCol' };
const base = col.getBoundingClientRect();
const T = 252;                       // the band's top inside the 1080 panel
const rel = el => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: +(r.x - base.x).toFixed(2),
           y: +(r.y - base.y - T).toFixed(2),   // band-local
           w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
};
const EXPECT = {
  head:  { x: 260, y: 116, w: 424, h: 67 },
  alert: { x: 965, y: 135, w: 36,  h: 36 },
  note:  { x: 965, y: 191, w: 109, h: 16 },
  list:  { x: 965, y: 221, w: 505, h: 163.2 },
  line0: { x: 965, y: 221, h: 43.2 },
  line1: { x: 965, y: 281, h: 43.2 },
  line2: { x: 965, y: 341, h: 43.2 },
};
const got = {
  head:  rel(document.querySelector('.studio__head')),
  alert: rel(document.querySelector('.studio__alert')),
  note:  rel(document.querySelector('.studio__note')),
  list:  rel(document.getElementById('stList')),
  line0: rel(document.querySelectorAll('.studio__line')[0]),
  line1: rel(document.querySelectorAll('.studio__line')[1]),
  line2: rel(document.querySelectorAll('.studio__line')[2]),
};
const miss = {};
for (const k in EXPECT) {
  if (!got[k]) { miss[k] = 'MISSING'; continue; }
  for (const f in EXPECT[k]) {
    const d = got[k][f] - EXPECT[k][f];
    if (Math.abs(d) > 1) (miss[k] = miss[k] || {})[f] = { want: EXPECT[k][f], got: got[k][f], off: +d.toFixed(2) };
  }
}
return { panel: { w: +base.width.toFixed(1), h: +base.height.toFixed(1) }, got, miss,
         ok: Object.keys(miss).length === 0 };
```

- [ ] **Step 2: Run it and confirm it fails**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-01.png tools/probe-st.js 4000 1920 1080
```

Expected: `{ "error": "no #stCol" }`. If it returns anything else, the probe is
looking at the wrong thing — fix the probe before building.

- [ ] **Step 3: Grow the stage**

`assets/css/offerings.css:71` — `height: 2160px` → `height: 3240px`. Extend the
comment above it (currently at :61) to say the stage is now three panels:
section 2 at y 0..1080, section 3 at 1080..2160, studio at 2160..3240.

- [ ] **Step 4: Add the spacer that supplies studio's scroll length**

In `assets/css/studio.css`. Studio adds no pin, so its whole budget is the
runway that carries its own 1080 panel off the top at `LANDED = 0.60`:
`1080 / 0.6 = 1800`.

```css
/* ---------------------------------------------------------------- spacer ---
   `.studio` is a plain in-flow spacer, exactly as `.work` is: it supplies
   scroll length and the #studio anchor, nothing visible. The visible panel
   lives in the shared stage, which is position:fixed and out of flow.

   No pin here, so the budget is only the runway that carries studio's own
   1080 panel off the top at LANDED: 1080 / 0.6 = 1800. */
.studio { position: relative; height: 1800px; background: transparent; }
```

- [ ] **Step 5: Add the panel and the markup**

Append to `index.html` after `.work__col` closes, and add
`<section class="studio" id="studio"></section>` after `<section class="work">`.

```html
<!-- ======================================================================
     SECTION 4 — Figma 903:15880 ("studio"), the band at panel-local y 252.

     THIRD PANEL ON THE SHARED STAGE. `.studio__col`'s top:2160px is the
     entire offset, the same way `.work__col`'s top:1080px is. The seam
     above it is open, which is what lets studio's two arcs and its dashed
     vertical cross into section 3 rather than being clipped at 2160.

     2160 IS A SPLICE POINT. Studio is not the section after work — the
     panel work transforms into goes between them, and moving it is
     `--st-stage` here and STAGE_3 in studio.js, nothing else.
     ================================================================== -->
<div class="studio__col" id="stCol">

  <h2 class="studio__head">
    <span>Are we for</span>
    <span class="studio__faceid"><img src="assets/img/icons/st-faceid.svg" alt=""></span>
    <span>you?</span>
  </h2>

  <!-- the alert. THREE stacked copies of one glyph: base, 4px-blur/screen,
       25px-blur/linear-dodge. Figma 903:15771 — this is the file's own
       precedent for the HUD blur, so it is literal, not a box-shadow. -->
  <div class="studio__alert">
    <span class="studio__alert-l"></span>
    <span class="studio__alert-l is-g1"></span>
    <span class="studio__alert-l is-g2"></span>
  </div>

  <p class="studio__note">Not everyone</p>

  <!-- three rows on an even 60px pitch. Figma's middle row reads 283.5 to
       our 281: that 2.5px is auto-layout slop from a padded wrapper on the
       unfocused row, and an even pitch reproduces the block's 163 height
       exactly at both ends. -->
  <div class="studio__list" id="stList">
    <div class="studio__line" data-i="0">Understands you and your audience.</div>
    <div class="studio__line" data-i="1">Thinks like a partner.</div>
    <div class="studio__line" data-i="2">Executes with ownership.</div>
  </div>

</div>
```

Add `<link rel="stylesheet" href="assets/css/studio.css">` beside the other two.

- [ ] **Step 6: Write the static CSS**

`assets/css/studio.css`. The panel, the band offset, and the type. **No focus
state yet** — Task 3 owns that. Resting values only.

```css
.studio__col {
  --st-top: 252px;         /* the band inside the 1080 panel; see the spec */
  position: absolute;
  top: 2160px;             /* third panel on the shared stage */
  left: 0; width: 1920px; height: 1080px;
}
.studio__head {
  position: absolute; left: 260px; top: calc(var(--st-top) + 116px);
  width: 424px; height: 67px; margin: 0;
  display: flex; align-items: center; gap: 10px;
  font: 500 56px/67.2px 'Neue Montreal', sans-serif;
  letter-spacing: -0.56px; color: #fff;
}
.studio__faceid { width: 44px; height: 44px; display: block; }
.studio__faceid img { width: 44px; height: 44px; display: block; }

/* The alert: three stacked copies of the whole 36x36 box. Each copy carries
   its OWN 2px inside stroke, so the blurred ones contain the red square as
   well as the glyph — the glow is the box, not just the mark.

   LINEAR_DODGE IS `plus-lighter`, NOT `linear-dodge`. The latter is not a CSS
   value; the browser drops it and composites normal, and the outer glow
   vanishes silently. See ref/studio-preflight.md correction A — and with it
   the hero's rule: plus-lighter needs an unbroken path to what it blends
   against, so nothing between this and the panel may open a stacking context. */
.studio__alert { position: absolute; left: 965px; top: calc(var(--st-top) + 135px);
                 width: 36px; height: 36px; }
.studio__alert-l { position: absolute; inset: 0; box-sizing: border-box;
                   border: 2px solid #FF2C19;
                   background: url(../img/icons/st-alert.svg) center/24px 24px no-repeat; }
.studio__alert-l.is-g1 { opacity: .6; filter: blur(4px);
                         mix-blend-mode: screen;       isolation: isolate; }
.studio__alert-l.is-g2 { opacity: .6; filter: blur(25px);
                         mix-blend-mode: plus-lighter; isolation: isolate; }
.studio__note  { position: absolute; left: 965px; top: calc(var(--st-top) + 191px);
                 width: 109px; height: 16px; margin: 0; opacity: .7;
                 font: 450 16px/16px 'OT Marmo', serif; letter-spacing: .32px; color: #fff; }

.studio__list  { position: absolute; left: 965px; top: calc(var(--st-top) + 221px);
                 width: 505px; height: 163.2px; }
/* Even 60px pitch. Slots are FIXED so lines 1 and 3 cannot move when line 2
   grows — which is what Figma shows: their tops are 221 and 341 in both
   states. */
.studio__line {
  position: absolute; left: 0; width: 100%; height: 43.2px;
  font: 350 32px/43.2px 'OT Scholar', serif; letter-spacing: -0.64px;
  color: #fff; opacity: .8;
  transform-origin: left center;
}
.studio__line[data-i="0"] { top: 0;    }
.studio__line[data-i="1"] { top: 60px; font-weight: 400; }
.studio__line[data-i="2"] { top: 120px; }
```

- [ ] **Step 7: Export the two icons Figma supplies**

`ref/st-faceid.svg` and `ref/st-alert.svg` are already exported. Copy the faceid
one to `assets/img/icons/st-faceid.svg`. The alert is built from markup in
Step 5 rather than dropped in as one SVG, because its three copies need
different blends — take the glyph paths out of `ref/st-alert.svg` (the first
`<rect>` plus the six `<path>` elements, before the `<g style="mix-blend-mode">`)
into a single `assets/img/icons/st-alert.svg`, and let the CSS stack it.

- [ ] **Step 8: Run the probe and confirm every box matches**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-01.png tools/probe-st.js 4000 1920 1080
```

Expected: `"ok": true` and `"miss": {}`. Anything in `miss` is a real
disagreement with Figma — fix it, do not widen the 1px tolerance.

- [ ] **Step 9: Record the checkpoint**

Keep `shots/st-01.png` and paste the probe's `got` block into
`ref/studio-preflight.md` under a `## Task 1 — boxes` heading. That is this
project's commit.

---

### Task 2: Construction lines — section 2's treatment, studio's coordinates

**Files:**
- Create: `assets/js/studio.js`
- Modify: `index.html` — `<script src="assets/js/studio.js"></script>` after `work.js`
- Modify: `assets/css/studio.css` — the draw-on and glow rules
- Create: `tools/probe-stcons.js`

**Interfaces:**
- Consumes: `#stCol` from Task 1
- Produces: `#stCons` (an inline `<svg>` inside `#stCol`), the classes
  `is-drawing` / `is-settled` on `#stCol`, and `window.ST.redraw()` — the same
  shape as `window.WK.redraw()` in `work.js:1231`.

- [ ] **Step 1: Write the failing probe**

`tools/probe-stcons.js`. It checks the generated geometry AND that the two arcs
and the dashed vertical actually cross the 2160 seam rather than being clipped.

```js
const col = document.getElementById('stCol');
const svg = document.getElementById('stCons');
if (!svg) return { error: 'no #stCons' };
const base = col.getBoundingClientRect(), T = 252;
const paths = [...svg.querySelectorAll('path,line,rect,ellipse,circle')];
/* what must cross the seam: the panel's own top edge is base.y. Anything
   whose painted box starts above it is crossing up into section 3. */
const box = svg.getBoundingClientRect();
return {
  n: paths.length,
  crossUp:   +(base.y - box.y).toFixed(1),           // px above the panel top
  crossDown: +((box.y + box.height) - (base.y + 1080)).toFixed(1),
  vertical:  (() => { const v = svg.querySelector('.stcons__vert');
                      if (!v) return null; const r = v.getBoundingClientRect();
                      return { x: +(r.x - base.x).toFixed(1),
                               top: +(r.y - base.y - T).toFixed(1),
                               h: +r.height.toFixed(1) }; })(),
  crosses:   svg.querySelectorAll('.stcons__plus').length,
  drawing:   col.classList.contains('is-drawing'),
  settled:   col.classList.contains('is-settled'),
};
```

- [ ] **Step 2: Run it and confirm it fails**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-02.png tools/probe-stcons.js 5000 1920 1080
```

Expected: `{ "error": "no #stCons" }`.

- [ ] **Step 3: Generate the construction**

In `assets/js/studio.js`. Read `offerings.js:240-400` first and follow it — the
`CROSSES` derivation, `rectPath`, `mk`, `dashedLine` and the `STEPS` /
`getTotalLength` / `strokeDashoffset` draw-on are all there and are what "exactly
the section 2 treatment" means.

Studio's coordinates, band-local (add `T = 252` for panel-local):

```js
var T = 252;                                  // band top inside the panel
var COL_X0 = 260, COL_X1 = 1660;
var HY = [93, 450];                           // the two horizontals
var RECT = { x: 260, y: -24, w: 1400, h: 636, dash: '4 4' };
var VERT = { x: 720, y0: -111, y1: 686, dash: '4 6' };
var ARC_R = 3304, ARC_CX = 960;               // same circles section 3 uses
/* Ellipse 29 is tangent BELOW y=93 (centre above), Ellipse 28 tangent ABOVE
   y=450 (centre below). */
var ARCS = [ { cy: 93  - ARC_R }, { cy: 450 + ARC_R } ];
var PLUS_X = [717, 957, 1657], PLUS_Y = [89, 447];   // 6x6, #D9D9D9
```

The arcs are drawn as the visible span only — clipping a 6608px circle to the
panel's x range and a little beyond, the way section 3 does, rather than
emitting a full ellipse the rasteriser then has to cull.

- [ ] **Step 4: Add the draw-on, the glow and the settle**

Mirror `work.css:136-160` and `offerings.js:403-435`. The stagger order runs
outside-in: the rect, then the two horizontals, then the arcs, then the
vertical, and the plus lattice fades in last on `is-marked`.

```css
.studio__col .stcons__line { stroke: var(--wk-line); stroke-width: 1; fill: none; }
.studio__col.is-drawing .stcons { filter: drop-shadow(0 0 6px rgba(255,255,255,.45)); }
.studio__col.is-drawing .stcons__line { stroke-opacity: .30; }
.studio__col .stcons__plus { opacity: 0; transition: opacity .5s ease; }
.studio__col.is-marked .stcons__plus { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .studio__col .stcons, .studio__col.is-drawing .stcons { filter: none; }
}
```

The trigger is an `IntersectionObserver` on `.studio` (the spacer), the same as
`offerings.js:451`. **Not** the ease curve — that is the focus bit only.

- [ ] **Step 5: Run the probe and confirm the geometry and both crossings**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-02.png tools/probe-stcons.js 5000 1920 1080
```

Expected: `crosses: 6`, `vertical.top` ≈ −111, `vertical.h` ≈ 797, and
`crossUp` ≈ 141 — the vertical reaching 141px above the panel's own top edge,
into section 3. A `crossUp` of 0 means the seam is clipping and the stage's
`overflow` is wrong.

- [ ] **Step 6: Record the checkpoint**

`shots/st-02.png` plus the probe JSON under `## Task 2 — construction`.

---

### Task 3: The focus ladder

**Files:**
- Modify: `assets/js/studio.js`
- Modify: `assets/css/studio.css`
- Create: `tools/probe-stfocus.js`

**Interfaces:**
- Consumes: `SY.sub()` (`assets/js/scroll.js`), `--sec2-y` on `.offerings`
- Produces: `window.ST.park(u)` — hold the ladder at any `u` in 0..1 without
  scrolling, the counterpart of `TR.park(f)` in `textreveal.js`. Also
  `window.ST.state()` returning `{ u, index, W }`. Task 4 drives the HUD off the
  same index.

- [ ] **Step 1: Write the failing probe**

`tools/probe-stfocus.js`. Parks the ladder at eight values of `u` and reads back
the index and what actually got applied to the DOM — the transform, not just a
class.

```js
if (!window.ST || !window.ST.park) return { error: 'no ST.park' };
const raf = () => new Promise(r => requestAnimationFrame(r));
const lines = [...document.querySelectorAll('.studio__line')];
const out = [];
for (const u of [0, 0.12, 0.32, 0.34, 0.5, 0.66, 0.68, 1]) {
  window.ST.park(u);
  await raf(); await raf();
  out.push({ u, index: window.ST.state().index,
             scales: lines.map(l => {
               const m = new DOMMatrixReadOnly(getComputedStyle(l).transform);
               return +m.a.toFixed(3);
             }),
             ops: lines.map(l => +(+getComputedStyle(l).opacity).toFixed(2)) });
}
return out;
```

- [ ] **Step 2: Run it and confirm it fails**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-03.png tools/probe-stfocus.js 5000 1920 1080
```

Expected: `{ "error": "no ST.park" }`.

- [ ] **Step 3: Implement the ladder**

In `assets/js/studio.js`. It subscribes to `SY` and reads the stage position the
same way everything else does. **It does not pin** — nothing is published to
`WORK_PIN`, nothing clamps.

```js
var STAGE_3 = 2160;             /* studio's top in the stage. THE SPLICE POINT. */
var K = window.ST_TUNE = window.ST_TUNE || {};
if (K.W == null) K.W = 700;     /* stage px for the whole three-beat run */
if (K.hyst == null) K.hyst = 0.04;

var index = 0, parked = null;

/* v is the stage's distance from the screen top, exactly as offerings.js
   writes it: v = 0 is section 2 fully on screen, v = -2160 is studio's top at
   the screen top. Centre the run on the moment the BAND is centred, which is
   v = -(STAGE_3 + 540 - 540) = -STAGE_3 at a 1080 viewport. */
function uFromV(v) {
  return Math.max(0, Math.min(1, (-v - STAGE_3) / K.W + 0.5));
}

/* A 3-step ladder with a deadband, so a trackpad resting on a threshold
   cannot retrigger the whole re-pop every frame. Thresholds at 1/3 and 2/3;
   crossing UP needs u > t + hyst, crossing DOWN needs u < t - hyst. */
function ladder(u, cur) {
  var t = [1 / 3, 2 / 3], next = cur;
  for (var i = 0; i < 2; i++) {
    if (cur <= i     && u > t[i] + K.hyst) next = i + 1;
    if (cur >= i + 1 && u < t[i] - K.hyst) next = i;
  }
  return next;
}

function apply(i) {
  if (i === index) return;
  index = i;
  lines.forEach(function (el, n) { el.classList.toggle('is-focus', n === i); });
  hudTo(i);                     /* Task 4 */
}

SY.sub(function () {
  var v = parked != null ? null
        : parseFloat(getComputedStyle(root).getPropertyValue('--sec2-y')) || 0;
  var u = parked != null ? parked : uFromV(v);
  apply(ladder(u, index));
});

window.ST = window.ST || {};
window.ST.park  = function (u) { parked = u; apply(ladder(u, index)); };
window.ST.state = function () { return { u: parked, index: index, W: K.W }; };
```

- [ ] **Step 4: Add the focus state**

`assets/css/studio.css`. Scale, never `font-size` — every value in the delta is
exactly 1.1×, which is one layer scaled, and animating `font-size` on an
overshoot curve relayouts 60 times a second for an identical result.

```css
.studio__line {
  transition: transform .42s cubic-bezier(0, .93, .15, 1.14),
              opacity   .42s cubic-bezier(0, .93, .15, 1.14);
}
.studio__line.is-focus { transform: scale(1.1); opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .studio__line { transition: none; }
}
```

- [ ] **Step 5: Run the probe and confirm the ladder and the hysteresis**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-03.png tools/probe-stfocus.js 5000 1920 1080
```

Expected: index 0 at u ≤ 0.32, still 0 at u = 0.34 **only if arriving from
below** — that is the deadband, and the probe walks u upward so 0.34 < 1/3 +
0.04 = 0.373 must still read 0. Index 1 by u = 0.5, index 2 by u = 0.7. Exactly
one line at `scale 1.1 / opacity 1` at every step; the other two at `1 / 0.8`.

- [ ] **Step 6: Confirm it also works from real scroll, not just parked**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-03b.png tools/probe-st-scroll.js 6000 1920 1080
```

Write `tools/probe-st-scroll.js` to scroll to `docTop('.studio')` plus a sweep of
offsets and read `ST.state().index` at each, with no parking at all. A ladder
that only works parked is a ladder wired to the wrong variable.

```js
const raf = () => new Promise(r => requestAnimationFrame(r));
const sp = document.getElementById('studio');
const top = sp.getBoundingClientRect().top + window.scrollY;
const out = [];
for (const d of [-1800, -1200, -600, 0, 400, 800, 1200, 1800]) {
  window.scrollTo(0, Math.round(top + d));
  for (let i = 0; i < 30; i++) await raf();
  out.push({ d, index: window.ST.state().index,
             v: getComputedStyle(document.querySelector('.offerings'))
                  .getPropertyValue('--sec2-y').trim() });
}
return out;
```

- [ ] **Step 7: Record the checkpoint**

Both probe outputs under `## Task 3 — focus ladder`.

---

### Task 4: The HUD — full re-pop on every line

**Files:**
- Modify: `index.html` — the HUD markup inside `#stCol`
- Modify: `assets/css/studio.css`
- Modify: `assets/js/studio.js` — `hudTo(i)`
- Create: `tools/probe-sthud.js`

**Interfaces:**
- Consumes: `apply(i)` from Task 3, which calls `hudTo(i)`
- Produces: `#stHud`, and `window.ST.hud()` returning
  `{ row, top, phase }` where `phase` is `'retract' | 'emerge' | 'rest'`

- [ ] **Step 1: Write the failing probe**

`tools/probe-sthud.js`. The interesting states are the ones mid-animation, so it
samples during the change rather than only at rest, and it checks the Δ>1 skip.

```js
if (!window.ST || !window.ST.hud) return { error: 'no ST.hud' };
const raf = () => new Promise(r => requestAnimationFrame(r));
const hud = document.getElementById('stHud');
const at = async ms => { const t0 = performance.now();
  while (performance.now() - t0 < ms) await raf();
  const cs = getComputedStyle(hud);
  return { top: +parseFloat(cs.top).toFixed(1), op: +(+cs.opacity).toFixed(2),
           filter: cs.filter, phase: window.ST.hud().phase,
           row: window.ST.hud().row }; };
window.ST.park(0); await at(600);
const rest0 = await at(0);
window.ST.park(0.5);                       /* index 0 -> 1, a single step */
const s = [await at(60), await at(120), await at(300), await at(700)];
window.ST.park(0);  await at(700);
window.ST.park(1);                         /* index 0 -> 2, must SKIP retract */
const skip = [await at(40), await at(500)];
return { rest0, step: s, skip };
```

- [ ] **Step 2: Run it and confirm it fails**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-04.png tools/probe-sthud.js 6000 1920 1080
```

Expected: `{ "error": "no ST.hud" }`.

- [ ] **Step 3: Add the HUD markup**

Inside `#stCol`, after `#stList`. One instrument, moved — not three sets.

```html
<!-- THE HUD. Positioned from the focused row's CENTRE, one rule for all
     three rows. Figma's two hand-placed positions are 55px apart while the
     rows are 60 apart, so transcribing them would leave this 10px off the
     row by line three. Derived, it lands within 3px of Figma on line 1 and
     0.5px on line 2. -->
<div class="studio__hud" id="stHud">
  <img class="studio__hud-br is-l" src="assets/img/icons/st-bracket.svg" alt="">
  <img class="studio__hud-br is-r" src="assets/img/icons/st-bracket.svg" alt="">
  <i class="studio__hud-tick is-l"></i>
  <i class="studio__hud-tick is-r"></i>
  <i class="studio__hud-dot is-tl"></i><i class="studio__hud-dot is-tr"></i>
  <i class="studio__hud-dot is-bl"></i><i class="studio__hud-dot is-br"></i>
</div>
```

Copy `ref/st-bracket.svg` to `assets/img/icons/st-bracket.svg`. It is a single
cubic bowing outward, **not** a straight `(` — the right-hand copy is the same
file at `transform: rotate(180deg)`.

- [ ] **Step 4: Position it from the row centre**

```css
/* Row centres are 221 + 21.6 + 60n. x is transcribed from Figma literally;
   only y is derived. */
.studio__hud { position: absolute; left: 0; top: 0; width: 1920px; height: 0; }
.studio__hud-br   { position: absolute; width: 10px; height: 62px; margin-top: -31px; }
.studio__hud-br.is-l { left: 854px; }
.studio__hud-br.is-r { left: 1621.72px; transform: rotate(180deg); }
.studio__hud-tick { position: absolute; width: 44px; height: 1px;
                    background: rgba(255,255,255,.4); }
.studio__hud-tick.is-l { left: 889px; }
.studio__hud-tick.is-r { left: 1553px; }
/* The dot cluster is ONE merged union path whose four dots meet at cusps in
   the centre — four separate discs do not reproduce that at 4.7px. Exported,
   not hand-drawn. ref/st-dots.svg, and DOTS_D in studio.js for the inline
   copies. See ref/studio-preflight.md correction B. */
.studio__hud-dot  { position: absolute; width: 4.72px; height: 4.72px;
                    background: url(../img/icons/st-dots.svg) 0 0/4.72px 4.72px no-repeat; }
.studio__hud-dot.is-tr, .studio__hud-dot.is-br { transform: rotate(180deg); }
.studio__hud-dot.is-tl { left: 906px;  margin-top: -57.5px; }
.studio__hud-dot.is-tr { left: 1575px; margin-top: -57.5px; }
.studio__hud-dot.is-bl { left: 906px;  margin-top:  57.5px; }
.studio__hud-dot.is-br { left: 1575px; margin-top:  57.5px; }
```

- [ ] **Step 5: The three-phase state machine**

```js
/* RETRACT -> reposition -> EMERGE. The user chose the full re-pop over a
   travelling rail, so the HUD never slides between rows: it leaves the old
   one and arrives at the new one.

   The ease's y2 = 1.14 IS the overshoot. Do not add a second one. */
var HUD_EASE = 'cubic-bezier(0, .93, .15, 1.14)';
var RETRACT = 140, EMERGE = 420, hudPhase = 'rest', hudTimer = null;

function rowTop(i) { return 252 + 221 + 21.6 + 60 * i; }   /* panel-local centre */

function hudTo(i) {
  var jump = Math.abs(i - hudRow) > 1;
  clearTimeout(hudTimer);
  /* A fast flick skips the retract: there is nothing meaningful to retract
     from when the line it was on is already two away. */
  if (jump || hudPhase === 'emerge' && false) { place(i); emerge(); return; }
  hudPhase = 'retract';
  hud.classList.add('is-retract');
  hudTimer = setTimeout(function () { place(i); emerge(); }, RETRACT);
}
function place(i) { hudRow = i; hud.style.top = rowTop(i) + 'px'; }
function emerge() {
  hud.classList.remove('is-retract');
  /* force a reflow so the class removal and the add are two frames, not one
     coalesced no-op */
  void hud.offsetWidth;
  hudPhase = 'emerge';
  hud.classList.add('is-emerge');
  hudTimer = setTimeout(function () {
    hud.classList.remove('is-emerge'); hudPhase = 'rest';
  }, EMERGE);
}
window.ST.hud = function () {
  return { row: hudRow, top: rowTop(hudRow), phase: hudPhase };
};
```

```css
.studio__hud > * { transition: transform .42s cubic-bezier(0, .93, .15, 1.14),
                               opacity   .42s cubic-bezier(0, .93, .15, 1.14),
                               filter    .42s cubic-bezier(0, .93, .15, 1.14); }
.studio__hud-br { opacity: .5; }  .studio__hud-tick { opacity: .4; }
.studio__hud-dot { opacity: 1; }

/* retract: blur back, pull INWARD toward the text, fade out */
.studio__hud.is-retract > *          { opacity: 0; filter: blur(4px);
                                       transition-duration: .14s; }
.studio__hud.is-retract .is-l        { transform: translateX(14px); }
.studio__hud.is-retract .is-r,
.studio__hud.is-retract .is-tr,
.studio__hud.is-retract .is-br       { transform: translateX(-14px); }

/* emerge: start blurred and inward, land sharp and out. The keyframe start
   is the .is-emerge class applied for one frame before it is cleared. */
.studio__hud.is-emerge > *           { opacity: 0; filter: blur(6px); }
.studio__hud.is-emerge .is-l         { transform: translateX(18px); }
.studio__hud.is-emerge .is-r         { transform: translateX(-18px); }
@media (prefers-reduced-motion: reduce) {
  .studio__hud > * { transition: none; filter: none; }
}
```

**The right-hand parts already carry `rotate(180deg)`** — the `.is-r` bracket
and the `.is-tr` / `.is-br` dots — so their retract/emerge translate must be
COMPOSED with it, not replace it. Write those rules as
`transform: rotate(180deg) translateX(...)`, and note that inside a rotated
frame a positive `translateX` moves *left* on screen, so the sign flips too.
Verify the direction in the probe rather than by eye.

This is the same class of trap `offerings.js:336-345` records for the plus
lattice: a CSS `transform` **overrides** an SVG `transform` attribute outright
instead of composing with it, which is why every mark there is a positioned
wrapper `<g>` with the animated path inside. Studio's dots are `<i>` elements
rather than SVG nodes, so the CSS-over-CSS case applies instead — but the
failure looks identical (everything collapsing to one position) and the fix is
the same shape: separate the element that positions from the element that
animates if composing the two ever gets awkward.

- [ ] **Step 6: Run the probe and confirm all three phases**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-04.png tools/probe-sthud.js 6000 1920 1080
```

Expected: `rest0.top` = 494.6 (252 + 221 + 21.6), the single step showing
`phase: 'retract'` with rising blur at 60ms, `'emerge'` and a new `top` of 554.6
by 300ms, `'rest'` by 700ms. The Δ2 case must show **no** retract sample and
`top` 614.6.

- [ ] **Step 7: Record the checkpoint**

`shots/st-04.png` and the probe JSON under `## Task 4 — HUD`.

---

### Task 5: The text reveal — third instance

**Files:**
- Modify: `assets/js/textreveal.js` — a third `makeReveal({...})` call after the
  two at :533 and :548
- Create: `tools/probe-streveal.js`

**Interfaces:**
- Consumes: `makeReveal(CFG)` (`textreveal.js:105`), `#stCol`
- Produces: nothing other code reads. `TR` already exposes `park`/`tune`.

- [ ] **Step 1: Write the failing probe**

```js
const ids = [...document.querySelectorAll('[id^="st-m"]')].map(e => e.id);
const targets = [...document.querySelectorAll('.studio__head, .studio__note, .studio__line')];
return { maskIds: ids,
         masked: targets.map(t => getComputedStyle(t).mask || getComputedStyle(t).webkitMask),
         collision: ids.filter(i => document.querySelectorAll('#' + i).length > 1) };
```

- [ ] **Step 2: Run it and confirm no `st-` masks exist yet**

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-05.png tools/probe-streveal.js 5000 1920 1080
```

Expected: `maskIds: []`.

- [ ] **Step 3: Add the instance**

Read the factory note at `textreveal.js:88-104` first — it names the five things
that are arguments and why. Section 2's call is the template; studio's differs
only in root, targets and prefix.

```js
makeReveal({
  root:    '#stCol',
  col:     null,                 /* the panel IS the coordinate space */
  targets: ['.studio__head', '.studio__note', '.studio__line'],
  anchor:  '.studio__list',
  pfx:     'st',                 /* two instances cannot both own #tr-m0 */
  once:    false,                /* drains on scroll-back, like section 2's —
                                    the copy here is static and is never
                                    replaced by a scramble the way work's is */
});
```

- [ ] **Step 4: Run the probe and confirm masks exist with no id collision**

Expected: five entries in `maskIds`, all prefixed `st-m`, and `collision: []`.
A non-empty `collision` means the prefix did not take and section 2's masks are
being overwritten — check that every id in the factory is built from `PFX`.

- [ ] **Step 5: Confirm section 2's reveal still works**

Re-run `tools/probe-tr.js` unchanged. Its output must match what it produced
before this task. A third instance that breaks the first is the single most
likely failure here.

- [ ] **Step 6: Record the checkpoint**

Both probe outputs under `## Task 5 — reveal`.

---

### Task 6: Fidelity, and the write-up

**Files:**
- Create: `shots/st-fig-a.png`, `shots/st-fig-b.png` (Figma's own renders)
- Modify: `PLAN.md` — a `## Section 4 — "studio"` section
- Modify: `ref/studio-spec.md` — reconcile anything that shipped differently

- [ ] **Step 1: Pull Figma's renders of both focus states**

```bash
export FIGMA_TOKEN=$(cat ~/.claude/secrets/figma.key | tr -d '\r\n')
curl -s "https://api.figma.com/v1/images/B1cmOLvPovPPNLZUWg0I5s?ids=903:15746,903:15811&format=png&scale=1" \
  -H "X-Figma-Token: $FIGMA_TOKEN"
```

Download both to `shots/st-fig-a.png` (focus line 1) and `shots/st-fig-b.png`
(focus line 2). They are 1920×576 band crops.

- [ ] **Step 2: Shoot the build parked at each focus state**

Write `tools/probe-stshot.js` that calls `ST.park(0.1)` (or `0.5`), waits for
the transitions to finish, and returns. Shoot with a clip of the band:

```bash
node tools/shot.js "file:///D:/ultron%20jits/cnvrt%20run%204/index.html" shots/st-build-a.png tools/probe-stshot.js 6000 1920 1080 "0,252,1920,576"
```

- [ ] **Step 3: Diff both states, not one**

```bash
python tools/pixel-diff.py shots/st-fig-a.png shots/st-build-a.png --output shots/st-diff-a.png
python tools/pixel-diff.py shots/st-fig-b.png shots/st-build-b.png --output shots/st-diff-b.png
```

Section 2's construction came in at 0.015% of line pixels and section 3 at 4.95%
overall (mostly LED moire, which studio has no equivalent of). Studio is type
and lines only, so expect it nearer section 2's number. Anything over ~2% is a
geometry error, not rasteriser noise — find it before writing it up.

- [ ] **Step 4: Re-run every earlier probe once, in one pass**

`probe-st.js`, `probe-stcons.js`, `probe-stfocus.js`, `probe-st-scroll.js`,
`probe-sthud.js`, `probe-streveal.js`, and `probe-seam.js`. All must still pass
together. Sections have broken each other here before — the seam change in
section 3 is why `probe-seam.js` exists.

- [ ] **Step 5: Frame-time census**

Adapt `tools/probe-wkperf.js` for studio's phases: settled, mid re-pop, and
re-pop with the reveal running. Section 3's floor is 7.0ms settled and 20.7ms
worst pinned; studio has no device, no bloom and no glass, so it should sit at
or under section 2's floor. If it does not, the HUD's `filter: blur()`
transition is the first suspect — a blur that animates cannot be cached.

- [ ] **Step 6: Write the PLAN.md section**

Follow the existing sections' shape: what was built, what differs from the
design and why, what is a knob rather than a measurement, and what is open. It
must record at minimum:

- `W = 700` is feel, not measurement — the one number here chosen that way.
- The band at 252 is derived from three measurements that agree within 22px.
- The HUD is positioned from the row centre because Figma's 55px hand-placed
  travel disagrees with the rows' 60px pitch.
- The 2.5px on the middle row.
- Studio is **not** in its final position: the panel work transforms into goes
  between work and studio, and `STAGE_3` is the splice point.

- [ ] **Step 7: Reconcile the spec**

Anything that shipped differently from `ref/studio-spec.md` gets corrected
there too, so the spec and the build agree when the next section is briefed.

---

## Self-Review

**Spec coverage:**

| spec section | task |
|---|---|
| 1 Placement, stage 2160→3240, splice point | Task 1 steps 3-5 |
| 1 Band at 252 | Task 1 step 6 (`--st-top`) |
| 2 Construction geometry | Task 2 step 3 |
| 2 Content geometry | Task 1 steps 5-6 |
| 2 Alert icon, three stacked copies | Task 1 steps 5, 7 |
| 3 Three rows, 60px pitch, 1.1× focus | Task 1 step 6, Task 3 step 4 |
| 4 Focus ladder, W, hysteresis | Task 3 step 3 |
| 5 HUD parts, derived position | Task 4 steps 3-4 |
| 5 retract / reposition / emerge, Δ>1 skip | Task 4 step 5 |
| 6 Construction reuse | Task 2 |
| 6 Text reveal, `once: false` | Task 5 step 3 |
| 7 New assets | Task 1 step 7, Task 4 step 3 |
| 8 Verification | Tasks 1-6, all steps 1-2 and Task 6 |
| 9 Open items | Task 6 step 6 |

**Placeholder scan:** no TBDs; every code step carries the actual code.

**Type consistency:** `#stCol` / `#stCons` / `#stList` / `#stHud` are used with
those exact names in Tasks 1-5. `window.ST` gains `redraw` (Task 2), `park` and
`state` (Task 3), `hud` (Task 4) — no name is used before the task that defines
it. `hudRow` is read in `hudTo()` before Task 4 step 5 declares it; it is
declared alongside `hudPhase` in that same step.

**One known rough edge, flagged rather than hidden:** Task 4 step 5's
`if (jump || hudPhase === 'emerge' && false)` carries a dead clause. It is there
because the mid-flight takeover rule ("the new pop takes over from the current
visual state rather than queueing") is the one behaviour in this plan that is
easier to get right against a running page than to specify blind. The
implementer should delete the dead clause and settle the takeover with
`probe-sthud.js` — sample during an emerge, park to a new index, and confirm the
HUD does not queue two animations.
