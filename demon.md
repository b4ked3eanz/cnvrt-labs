# DEMON.md — the salvage manifest

Working reference extracted from **cnvrt website run 3** (`index.html`, 13,783
lines, one file) so the five pieces below can be lifted into a new build
without going back to the monolith.

Every code block in here is a **verbatim byte copy** from source, cited as
`index.html:START-END`. Nothing is retyped, reformatted or summarised. Where a
value could not be confirmed against source it is marked `UNVERIFIED:`.

## Contents

0. [The adaptable form — retargeting every value to a different frame](#0-the-adaptable-form--retargeting-every-value-to-a-different-frame)
1. [The shader — hero shimmer / devour](#1-the-shader--hero-shimmer--devour)
2. [Work section → work item transition (the entrance)](#2-work-section--work-item-transition-the-entrance)
3. [Work → pricing switch (the exit / turn-out)](#3-work--pricing-switch-the-exit--turn-out)
4. [Footer — the entire HUD interaction flow](#4-footer--the-entire-hud-interaction-flow)
5. [Pricing cards](#5-pricing-cards)
6. [Foundations — scroll driver, unit system, tokens, asset manifest](#6-foundations--scroll-driver-unit-system-tokens-asset-manifest)
7. [Asset map — every file under `assets/`, and who uses it](#7-asset-map--every-file-under-assets-and-who-uses-it)
8. [The three.js fix — removing the remote dependency](#8-the-threejs-fix--removing-the-remote-dependency) — **done, built, verified**

**Read §0 and §6 first if you are porting.** §0 is the frame-retarget contract —
nothing in §1–§5 is safe to copy at a different frame size until you have read
it. §6 is `--u` and `window.SY`, which nothing runs without.

## The four things most likely to break a rebuild

1. **Never take shader values from `shader.html`.** The tuning harness carries
   its own defaults, and 43 of the 102 differ from what the site actually runs —
   several by more than an order of magnitude. §1(d) lists **only the shipped
   values**, read from `index.html:5545-5686` plus the two overrides at
   `5705-5706`. No harness value appears anywhere in this document, on purpose.
2. **There is no pricing section.** `index.html:2346`: *"THERE IS NO `.price`
   SECTION ANY MORE."* The work-exit's white frame **is** the pricing section and
   the cards are its children, so §3 and §5 are one mechanism, not two. `#pricing`
   is a zero-size `.wk-anchor` inside `.work` whose `top` is written by
   `remeasure()`.
3. **The unit system is width-driven only**, so the design overflows its clip on
   anything wider than 16:9. §0.3 gives the `contain`/`cover` tiers that fix it.
4. **three.js was a remote CDN dependency** in three places — the cards, the
   footer starfield and the glass ring — and it failed silently. **This is now
   fixed:** a vendored bundle is built and verified in `cnvrt run 4/vendor/`.
   See §8. Load order matters, so wire it before porting §5.

---

## Two constraints that shaped everything

### 1. The page must work opened straight off disk (`file://`)

On a `file://` page Chrome treats every local file as cross-origin. That single
constraint is behind nearly every odd decision in the source:

| What you'd normally write | What happens on `file://` | What run 3 does instead |
|---|---|---|
| `mask-image:url(x.svg)` | Blocked by CORS. A mask that fails to load resolves to **transparent black**, so the element vanishes — silently, no console error | inline the SVG as a `data:` URI |
| `texImage2D(…, imgFromDisk)` | **`SecurityError`**. WebGL hard-errors on a canvas a cross-origin image has touched (canvas2d only taints quietly) | load the asset from a `data:` URI |
| `fetch()` / `XHR` a local file | Blocked | classic `<script src>` — no CORS on those |
| `<img src>`, `<video src>` | Fine | — |

`data:` is the one local scheme that counts as same-origin. That is why
`assets/js/hud-frames.js` (284 KB of data URIs) exists, why the card masks are
inlined in the CSS rather than living in `assets/svg/`, and why the fonts are
inlined in `assets/fonts/fonts.css`.

**If you are rebuilding on a real dev server, most of this can be undone** —
data URIs can go back to being files. Decide that early, because it changes the
asset pipeline for §4 and §5 in particular.

### 2. `--u` is one Figma design pixel

```
--u : calc(100vw / 1920)      refined by JS to clientWidth so a scrollbar
                              cannot desync it
```

Everything is absolutely positioned at its literal Figma coordinate times
`--u`. Conversions applied throughout (verified against Figma's own SVG export,
which writes `stdDeviation = radius / 2`):

```
LAYER_BLUR      radius R  ->  filter: blur(R/2)
BACKGROUND_BLUR radius R  ->  backdrop-filter: blur(R/2)
DROP_SHADOW     radius R  ->  text-shadow blur R      (1:1)
cornerSmoothing ~1.0      ->  squircle path, NOT border-radius
```

**Known trap:** sections are `height:100vh` but the stage inside is
`1080 * --u` tall. On anything shorter than 16:9 the bottom of the design
overflows the clip. Anything that must stay visible has to escape the stage and
bottom-anchor to the *section*. This bit twice in run 3.

---

## Where each piece lives in the original

| § | Subsystem | CSS | HTML | JS |
|---|---|---|---|---|
| 1 | Hero shimmer / devour shader | `15-820` | `3943-4048` | `5300-5525` (phase 1), `5527-6693` (phase 2) + `shader.html` |
| 2 | Work entrance | `1511-2138` | `4279-4595` | `7427-8267` (relay), `8268-8958` (entrance) |
| 3 | Work → pricing exit | `2139-2342` | `4583-4595` | `8959-9782` |
| 4 | Footer HUD | `2408-2669` | `5017-5088` | `5089-5295` (starfield), `6695-7021` (lens) + `assets/js/hud-frames.js` |
| 5 | Pricing cards | `2261-2407` | `4487-4500` | `4596-4908` |
| 6 | Foundations | `14-335` | `7023-7085` | `4049-4157` (`window.SY`) |

Not extracted here (present in the original, out of scope for this pass):
offerings glass ring (`10284-12523`, three.js), section 2 (`9784-10279`), top
nav (`12526-13164`), side nav (`13166-13460`), vertical menu (`13462-13564`),
FAQ (`13566-13775`).

---


## 0. THE ADAPTABLE FORM — retargeting every value to a different frame

**Read this before copying a single number out of §1–§5.** Everything below is
authored against a 1920×1080 Figma frame. The values are correct, but they are
*expressed* in a form welded to that frame. This section is the translation
layer: what is already frame-agnostic, what is not, and the exact pattern to
make the rest of it so.

---

### 0.1 What run 3 already does

Two unit tiers, both real, both in the source.

`index.html:29-41`

```css
:root{
  /* One design pixel. The whole hero is authored in Figma's 1920px space and
     scaled from this single unit, so every measurement below is the literal
     number read off the Figma node. JS refines it to clientWidth so a vertical
     scrollbar (once more sections land) can't push --u out of sync. */
  --u: calc(100vw / 1920);

  /* The same unit, CAPPED at 1:1. Above a 1920 viewport this stops growing, so
     anything measured in it holds its design size instead of scaling up with
     the window. The footer re-declares --u as this for its whole DOM subtree:
     the reticle and the starfield there are screen-relative and want the room,
     the type does not. Nothing else uses it yet. */
  --ucap: min(1px, calc(100vw / 1920));
}
```

| Tier | Definition | Behaviour | Who uses it |
|---|---|---|---|
| `--u` | `calc(100vw / 1920)` | grows without limit; the picture scales | everything by default |
| `--ucap` | `min(1px, calc(100vw / 1920))` | identical to `--u` below 1920, frozen above it | `.hero__type` (`index.html:326-332`), `.ftr` (`2437`), the footer CTA (`2545`) |

The **subtree override** is the important trick, not the cap itself:

`index.html:326-332`

```css
.hero__type{
  position:absolute; top:0; left:50%;
  width:calc(1920 * var(--ucap));
  height:calc(1080 * var(--ucap));
  margin-left:calc(-960 * var(--ucap));
  --u: var(--ucap);
  pointer-events:none;
}
```

It re-declares `--u` as `--ucap` **for the whole subtree**, so every child keeps
the literal Figma coordinate it already had and simply stops growing. Nothing
below it needed rewriting. That is the mechanism to reuse: **swap the meaning of
`--u` at a subtree boundary rather than rewriting the children.**

The intent, stated at `index.html:307-311`: the type block is 1508.1×439 at
x=206 in a 1920 frame and *still* 1508.1×439, at x=1166, in a 3840 one —
identical size, re-centred — while the background plate goes 2404 → 4324. **On a
bigger monitor the type does not grow: the picture does.**

Explicitly **not** capped (`index.html:322-324`): the video, the shader
envelope, the vignette, the plus frame.

---

### 0.2 Where it breaks

From `README.md`:

> sections are `height:100vh` but the stage inside is `1080 * --u` tall. On
> anything shorter than 16:9 the bottom of the design overflows the clip.
> Anything that must stay visible has to escape the stage and bottom-anchor to
> the *section*. **This has bitten twice.**

The failure is structural, not a bug: `--u` is **width-driven only**. At 16:9 the
stage is exactly `100vh`. Taller viewport (narrower than 16:9) and the stage is
shorter than the section — fine, there is slack. Shorter viewport (wider than
16:9) and `1080 * --u > 100vh`, so the bottom of the design is clipped away.

Three places already patch around it by hand rather than by system:

```css
/* index.html:220 — floor the composition at the viewport so a tall viewport
   can never leave it short */
height:max(calc(1239 * var(--u)), 100vh);

/* index.html:2103 — clamp a design-space top between two design-space bounds
   with a vh term in the middle */
top:clamp(calc(969 * var(--u)), calc(100vh - 81 * var(--u)), calc(999 * var(--u)));

/* index.html:1534 — a pin offset that mixes design px and vh, so it is
   aspect-dependent by construction */
214 * var(--u) - 100vh
```

Every one is the same shape: *a design-space value that had to be reconciled
with a viewport-space value.* In the rebuild, give that reconciliation a name
instead of open-coding it three times.

---

### 0.3 The retarget contract

Make the design frame a **variable**, not a literal. Retargeting then means
editing two numbers.

```css
:root{
  /* THE DESIGN FRAME. Change these two and everything below follows.
     Run 3 hardcodes 1920 / 1080 in ~101 places; this is the fix. */
  --dw: 1920;              /* design frame width  in design px */
  --dh: 1080;              /* design frame height in design px */
  --dar: 1.777777;         /* --dw / --dh, PRECOMPUTED. CSS cannot divide two
                              unitless custom properties and reuse the result
                              as a ratio, so this is maintained by hand. */

  /* TIER 1 — PROPORTIONAL. Width-driven. The picture scales.
     This is run 3's --u with the literal replaced. */
  --u: calc(100vw / var(--dw));

  /* TIER 2 — CAPPED at 1:1. Type holds its authored size past the frame.
     This is run 3's --ucap. */
  --ucap: min(1px, calc(100vw / var(--dw)));

  /* TIER 3 — CONTAIN. The whole design frame always fits, both axes.
     THIS IS THE TIER RUN 3 IS MISSING and the reason it breaks below 16:9.
     Use for any stage that must never clip its own bottom edge. */
  --ufit: min(calc(100vw / var(--dw)), calc(100vh / var(--dh)));

  /* TIER 4 — COVER. The design frame always fills; overflow accepted.
     Use for backdrops: video, shader envelope, vignette, starfield. */
  --ucov: max(calc(100vw / var(--dw)), calc(100vh / var(--dh)));
}
```

Pick the tier per element by what the element *is*:

| The element is… | Tier | Why |
|---|---|---|
| a backdrop that may crop (video, shader, starfield, vignette) | `--ucov` | must fill; crop is intended |
| a stage whose bottom edge carries content (work panel, pricing frame, footer column) | `--ufit` | must never clip; letterbox is intended |
| type, buttons, HUD chrome, anything with a legible minimum | `--ucap` | must not grow past authored size |
| everything else | `--u` | proportional is the default and is usually right |

Apply a tier the way run 3 does — at a subtree boundary, by re-declaring `--u`:

```css
.stage    { --u: var(--ufit); }   /* every child keeps its Figma number */
.backdrop { --u: var(--ucov); }
.type     { --u: var(--ucap); }
```

**Centring under `--ufit`** — a contained stage needs re-centring, because
`--ufit` leaves slack on one axis:

```css
.stage{
  --u: var(--ufit);
  position:absolute;
  left:50%; top:50%;
  width:  calc(var(--dw) * var(--u));
  height: calc(var(--dh) * var(--u));
  transform:translate(-50%,-50%);
}
```

---

### 0.4 The cover-math pattern, and the trap in it

`index.html:230-246`. The best-engineered geometry in the file, and the one
pattern worth copying verbatim.

```css
/* cover math: width must satisfy w >= 100vw AND w/ar >= 100vh. */
.hero__media{
  --mw: max(calc(2404 * var(--u)), 100vw, calc(100vh * var(--video-ar)));
  --mh: calc(var(--mw) / var(--video-ar));
  position:absolute;
  left:50%; top:50%;
  width:var(--mw);
  height:var(--mh);
  --tvu: calc(var(--mw) * 0.00051665);
```

Two ideas:

**1. Height is DERIVED from width, never `max()`'d independently.** The source
comment says why (`index.html:240-243`): *"two independent `max()` calls can each
pick a different branch and silently break the aspect ratio — which would unweld
the `.tv` overlay."* If you take one rule from this whole section, take this
one: **compute one axis, derive the other.**

**2. Overlays anchor to their own box as a pure fraction, not to the page.**
`--tvu` is one still-pixel expressed as a fraction of `--mw`, so the TV overlay
stays welded to the video at every viewport size — which a % of the *hero* could
never do, since cover crops a different amount on each axis as the aspect
changes (`index.html:224-228`).

> `UNVERIFIED:` the constant `0.00051665` = 1/1935.4, but the comment at
> `index.html:247-248` calls the still "1920×1083", and 1/1920 = 0.00052083 — a
> 0.81% disagreement. Either the still is 1935px wide or the constant carries a
> deliberate nudge. Re-derive it against the real asset before reusing it.

Also frame-coupled, `index.html:71-73`:

```css
  /* hero.mp4 is 3832x2164 — NOT the 1920x1083 of the Figma still. The overlay
     box below is driven off this, so replacing the clip means updating it. */
  --video-ar: 1.770795;
```

3832/2164 = 1.770795 ✓. **Swap the clip, update this number.**

---

### 0.5 Scroll budgets are already adaptable — mostly

Every scroll distance in §1–§5 is authored in `vh`, which is viewport-relative
and therefore already frame-agnostic. Examples: `EXITV = 480` (vh the turn-out to
pricing takes, `index.html:9562`), the black section at `130vh`, the per-segment
budgets in §2.

The exception is any expression that **mixes design px with vh**, like
`214 * var(--u) - 100vh` (`index.html:1534`). Those are aspect-dependent: the
design-px term scales with *width*, the vh term with *height*, so the difference
between them changes as the aspect ratio does. Wherever you find one, pick a
space and convert fully:

```css
/* aspect-dependent (run 3) */
top: calc(214 * var(--u) - 100vh);

/* design-space, aspect-independent: express the vh term in design units */
top: calc((214 - var(--dh)) * var(--u));       /* = -866 * --u at 1080 */

/* viewport-space, aspect-independent: express the design term in vh */
top: calc(19.81vh - 100vh);                    /* 214/1080 = 19.81% */
```

One space per expression, and stay in it. The mixed form is only ever correct at
exactly one aspect ratio.

---

### 0.6 Porting checklist, by value type

| Value type | Frame-agnostic already? | What to do |
|---|---|---|
| `cubic-bezier(…)`, durations, delays | **yes** | copy verbatim, never touch |
| easing coefficients in JS | **yes** | copy verbatim |
| colours, opacities, blend modes | **yes** | copy verbatim |
| scroll budgets in `vh` | **yes** | copy verbatim |
| GLSL uniforms that are normalized (0–1 or `uv`-space) | **yes** | copy verbatim |
| GLSL uniforms in **pixels** | **no** | divide by resolution at upload, or pass `u_res` and normalize in-shader |
| `calc(N * var(--u))` | **proportional** | keep, but pick the right tier per §0.3 |
| literal `1920` / `1080` | **no** | replace with `var(--dw)` / `var(--dh)` |
| `aspect-ratio: A / B` (e.g. `index.html:1662` — `1044 / 733.7762`) | **yes** | copy verbatim; ratios are frame-free |
| mixed design-px + `vh` | **no** | convert fully into one space per §0.5 |
| `transform-origin` in design px (`index.html:2161`) | **no** | convert to `%` of the element, which is frame-free |
| canvas / FBO sizes in device px | **no** | derive from `clientWidth/Height × DPR` at resize |
| asset intrinsic sizes (§7) | **n/a** | facts about files, not layout |

`index.html:2161` deserves a call-out because the source deliberately chose the
frame-coupled form: *"The origin is in design px, NOT percentages, because the
panel is 100vh…"*. That reasoning holds **only** while the panel is exactly
`100vh` **and** the aspect is 16:9. Under a `--ufit` stage the panel has a known
design height, so the percentage form becomes correct and portable — convert it.

---

### 0.7 The one-line summary

> Run 3 is authored in a single width-driven unit against a fixed 1920×1080
> frame, with a hand-patched cap tier and three open-coded reconciliations where
> design space met viewport space. Keep the unit-per-subtree mechanism, make the
> frame a variable, add the `contain` and `cover` tiers it is missing, and
> convert every mixed design-px/vh expression into one space. Everything else —
> curves, durations, colours, normalized shader uniforms, vh budgets — ports
> unchanged.

---


## 1. THE SHADER — hero shimmer / devour

### a) What the effect is

A single bright, uneven, warm-white line rises up the viewport and eats the hero
from the bottom. Below the line is flat black (floored at `#141414`); above it is
untouched video. The only thing that blends the two is a band of beige torn-paper
crumbs sitting on the boundary — no haze layer, no dissolve gradient, no motes.
The shader never samples the video: `#env` is a transparent WebGL canvas
composited over a DOM `<video>`, so "video showing through" is only ever a hole
where the shader's alpha is low.

Two structural ideas stop it reading as a layer sliding upward.

**1. The boundary is a resistance field thresholded by a rising front, not a
height field `y = edge(x)`.** A single-valued frontier gives every column exactly
one boundary and can only sweep. Here a static screen-space noise field `rn =
devField(dq)` is added to the pixel's own y:

```
R  = fc.y - bias + devAmp * (rn - 0.5)
dR = R - BASE                     // BASE is the front, scroll-driven
```

Nothing in the field moves; only `BASE` does. Because resistance has local minima
at many heights, the black opens as islands ahead of the main front, sends fingers
up between them, and closes holes behind it. `devAmp = 0` collapses `R` to
`fc.y - bias` and reproduces the old sweeping line exactly, so the parameter runs
continuously between the two behaviours. Islands detach once
`devAmp * |d(rn)/dy| > 1`, i.e. roughly once `devAmp` passes twice
`devScale * devAspect`.

**2. The crumb field is static in screen space; the front sweeps through it.**
The particle lookup uses `py = mix(fc.y, fc.y - BASE, partAnchor)`. At
`partAnchor = 0` the field is pinned to the viewport and the tear travels across
it. Anchoring to `BASE` tows the whole texture up the screen as a rigid slab —
that was the original bug (PICKUP.md §"Bugs already fixed", item 6: measured
cross-correlation peaks at shift 0 with `partAnchor: 0` against shift 38 with
`partAnchor: 1`, over a step where the edge travelled 38px). Shipped value is
`0.56`, i.e. deliberately part-way, not the 0 the docs argue for — see §d.

The shipped envelope is not free-running. The front is **welded to section 2's
top edge**, `HERO_GAP() = partDown * 2.5` design px above it, so the shimmer takes
exactly as long as `.sec2` takes to rise. `p` is derived from the same quantity
the front is, so the creep taper, the jump sawtooth and the lead/lag stay in step
with the visible boundary.

**Files.** `index.html` lines 5527–6693 is the shipped subsystem. `shader.html`
(1680 lines, 91,012 bytes) is the standalone tuning harness — same GLSL, 98
sliders plus a curve widget, `localStorage` key `cnvrt.line.v2`. `SHADER.md` is
the application guide, `PICKUP.md` the rationale.

**Assets.** `assets/video/hero.mp4` — 24,105,060 bytes, **3832 × 2164**
(read out of the `tkhd` box; display width/height 3832.0 × 2164.0, AR
1.7707948243992606, which is the `--video-ar: 1.770795` in `:root`). It is the
only asset this subsystem needs. Nothing else is loaded — no textures, no images,
no noise maps: every field is generated in GLSL from hashes, and the single
texture is a 256×1 `LUMINANCE` LUT built in JS.

**External dependencies: none.** No CDN import, no three.js. Raw WebGL 1 on a
canvas context, plus one optional extension, `OES_standard_derivatives`.

### b) Vertex shader

Verbatim, `index.html:5720-5722`:

```js
var VERT =
  'attribute vec2 a_position;' +
  'void main(){ gl_Position = vec4(a_position, 0.0, 1.0); }';
```

which is, as GLSL:

```glsl
attribute vec2 a_position;
void main(){ gl_Position = vec4(a_position, 0.0, 1.0); }
```

It is identical in `shader.html:610-612`. The geometry is a single
oversized triangle — `new Float32Array([-1,-1, 3,-1, -1,3])`, drawn with
`gl.drawArrays(gl.TRIANGLES, 0, 3)` — bound to attribute location `0` via
`gl.bindAttribLocation(prog, 0, 'a_position')`. There is no projection, no
uniform in the vertex stage at all; everything is done per fragment against
`gl_FragCoord`.

### c) Fragment shader

The whole payload. Verbatim from `index.html:5725-6345` — the body of the
template literal opened at `index.html:5724` (`var FRAG = ` + backtick) and closed
at `index.html:6346` (backtick + `;`). It is **byte-identical to
`shader.html:615-1226`** except for the last statement: the harness writes
`gl_FragColor = vec4(max(rgb, vec3(0.0)), a) * u_prog.y;`, the shipped page
floors the black at `#141414` with `vec3(0.078431) * a`. That is the one and only
difference between the two files' GLSL (verified by `diff`).

Precisely: the harness body is **612** lines, the shipped body **621**. `diff`
reports exactly one hunk — harness line 611 (`shader.html:1225`) is replaced by
ten lines: nine of new comment justifying the floor, plus the changed statement.
No other byte differs. So the exact delta is "one changed line **and** its
nine-line comment", not "one changed line". Both are reproduced in the block
below.

Backticks must never appear inside this block — it is a JS template literal and a
stray backtick in a comment terminates the file. `SHADER.md` records that this
broke the file three times.

```glsl
#extension GL_OES_standard_derivatives : enable
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec4 u_scene;   // resX, resY, time, base(px)
uniform vec4 u_prog;    // p, alpha, grainRate, dither
uniform vec4 u_line;    // lineW, lineBright, glowW, glowBright
uniform vec4 u_thick;   // thickVar, thickFreq, thickSpeed, lineOff
uniform vec4 u_ridge;   // amp, freq, drift, fine
uniform vec4 u_sway;    // amp, freq, speed, warm
uniform vec4 u_lead;    // amp, freq, evolve, cellJitter
uniform vec4 u_jump;    // lagMax, rate, cellFreq, snap
uniform vec4 u_part1;   // size, rad, thr, aa
uniform vec4 u_part2;   // warp, warpScale, drift, wander
uniform vec4 u_part3;   // reachUp, reachDown, densUp, densDown
uniform vec4 u_part4;   // bright, lit, litW, anchor
uniform vec4 u_part5;   // clump, clumpScale, tearAmp, tearScale
uniform vec4 u_part6;   // paperR, paperG, paperB, edgeAA
uniform vec4 u_part7;   // filmGrain, cellBlend, jumpClump, -
uniform vec4 u_part8;   // partGlow, partGlowW, partOpac, partOpacVar
uniform vec4 u_part9;   // creepTaper, sizeVar, reachVar, reachScale
uniform vec4 u_part10;  // overLine, scatter, stretch, amount
uniform vec4 u_part11;  // coreW, coreAmt, -, -
uniform vec4 u_dev;     // devAmp, devScale, devAspect, devDrift
uniform vec4 u_part12;  // opacProx, tintR, tintG, tintB
uniform vec4 u_pers;    // lean, leanDist, trailStretch, anticipate
uniform vec4 u_ab;      // abPx, glowBoost, abPow, -
uniform vec4 u_p2;      // size2, amount2, -, -
uniform sampler2D u_curve;  // density falloff, x = distance/reach

#define RES  u_scene.xy
#define TIME u_scene.z
#define BASE u_scene.w
#define PROG u_prog.x

float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }

float hash21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// QUINTIC interpolation, not the usual cubic. Cubic value noise is only C1 —
// its second derivative jumps at every lattice line, and on a large smooth
// gradient that shows up as faint diamond-shaped creases. Quintic is C2 and
// costs one extra multiply. This is a large part of why the dissolve reads as
// smooth material rather than as noise.
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  return mix(mix(hash21(i),           hash21(i+vec2(1,0)), u.x),
             mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y);
}

float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03 + vec2(17.0, 9.2); a *= 0.5; }
  return v;
}

// The devour field. Deliberately NOT fbm(): in a standard fbm every octave
// carries the same amplitude-to-wavelength ratio, so every octave contributes
// equally to the gradient and the thresholded boundary comes out fractally
// spiky — at devAmp/devScale near 3 that showed as thin vertical spears
// shooting out of the band. Dropping persistence well below the lacunarity
// (0.34 against 2.11) lets the base octave own the shape while the finer ones
// only roughen it, which is what gives broad organic lobes that still have
// detail on their edges.
float devField(vec2 p){
  float v = 0.0, a = 0.62;
  for (int i = 0; i < 4; i++){
    v += a*noise(p);
    p = p*2.11 + vec2(7.3, 3.9);
    a *= 0.34;
  }
  return v/0.927;
}

float grainHash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// How far one cell is running behind, at scroll position p.
//
// The sawtooth is the whole mechanism. It ramps up — that is the cell falling
// steadily further behind — and then discharges over the last "snap" of its
// cycle, which is the leap forward onto the cell in front. Being fract() of p
// it is monotonic in scroll and therefore perfectly reversible.
//
// The phase is drawn partly from a noise that is SMOOTH in cell index, so
// neighbouring cells sit at similar points in their cycle and wrap together.
// Purely random per-cell phases would only ever move one cell at a time; the
// reference moves ~8% of the width at once.
float lagAt(float cell, float p, float clump, float rate, float snap){
  float ph  = mix(hash11(cell*1.37 + 0.7), noise(vec2(cell*0.22, 3.7)), clump);
  float saw = fract(p*rate + ph);
  return saw - smoothstep(1.0 - snap, 1.0, saw);
}

void main(){
  vec2  fc = gl_FragCoord.xy;
  float x  = fc.x;
  float t  = TIME;
  float p  = PROG;

  // ======================================================= the boundary ===

  // --- the big silhouette. Its second fbm axis is time, so the shape morphs
  //     in place instead of sliding past. Reference drift is near zero.
  float rx = x * u_ridge.y / RES.x;
  float rt = t * u_ridge.z;
  float r1 = fbm(vec2(rx, rt)) - 0.5;
  float r2 = fbm(vec2(rx*3.3 + 19.0, rt*0.7 + 7.0)) - 0.5;
  float ridge = (r1*2.0 + r2*u_ridge.w) * u_ridge.x;

  // --- the sway. Small and very slow — the whole point is that you should
  //     not be able to catch it moving, only notice that it has moved.
  float wx   = x * u_sway.y / RES.x;
  float sway = (fbm(vec2(wx + 41.0, t*u_sway.z)) - 0.5) * 2.0 * u_sway.x;

  // --- taper. Lead and lag must vanish at both ends: at p=0 nothing may
  //     poke above the fold, and at p=1 every column has to be flush or a
  //     lagging stretch leaves a permanent sliver of video at the top.
  //
  //     But a plain 4p(1-p) is only near 1 around p=0.5 and spends most of the
  //     scroll near zero, which suppresses the differential exactly where you
  //     are looking — that is what made the whole envelope read as one rigid
  //     slab sliding up. Raising it to a FRACTIONAL power keeps it near 1
  //     across the middle and still lands on exactly 0 at both ends, so
  //     closure at p=1 is preserved for free (0^k is 0 for any k > 0).
  float taper = pow(4.0 * p * (1.0 - p), max(u_part9.x, 0.05));

  // --- lead / lag. The second noise axis is p, so the pattern of who is
  //     ahead reshuffles as you scroll — a stretch that is leading now falls
  //     behind later. That continuous reshaping is 'developing' rather than
  //     'translating'; measured, the shape changes 0.39px per 1px travelled.
  float lead = (fbm(vec2(x*u_lead.y/RES.x*4.0, p*u_lead.z)) - 0.5)
               * 2.0 * u_lead.x * taper;

  // --- the leap. One sawtooth per cell gives BOTH behaviours: the ramp is
  //     the uneven creep, because neighbouring cells sit at different points
  //     in their cycle, and the discharge is the leap forward onto the cell
  //     ahead. fract() of p keeps it monotonic and perfectly reversible.
  float cf = x * u_jump.z / RES.x;
  cf += u_lead.w * (noise(vec2(cf*0.6, 11.0)) - 0.5);
  float sn = clamp(u_jump.w, 0.02, 0.90);

  // Cells must be BLENDED, not sampled with floor(). Taking one cell's lag per
  // pixel gives every cell boundary a vertical cliff — a hard step where two
  // neighbours happen to sit at different points in their cycle. Real material
  // does not do that, and on screen it reads as the line being chopped into
  // separate bars.
  //
  // So sample the two nearest cell CENTRES and blend across. cellBlend sets how
  // much of the gap is spent transitioning: small keeps each patch flat with a
  // quick shoulder between them, large makes the whole thing one continuous
  // undulation with no patches left at all.
  float gcen = cf - 0.5;
  float ci   = floor(gcen);
  float bw   = clamp(u_part7.y, 0.02, 0.5);
  float wB   = smoothstep(0.5 - bw, 0.5 + bw, fract(gcen));
  float lag  = u_jump.x * taper * mix(
      lagAt(ci,       p, u_part7.z, u_jump.y, sn),
      lagAt(ci + 1.0, p, u_part7.z, u_jump.y, sn), wB);

  // --- fine raggedness. The fbm silhouette carries 450-1800px lobes; a torn
  //     edge also has structure at a few pixels, and without it the boundary
  //     under the crumbs is a smooth curve no amount of crumbs will disguise.
  float ts   = max(u_part5.w, 1.0);
  float tear = u_part5.z * (noise(vec2(x/ts, t*0.05))
                          + 0.5*noise(vec2(x/ts*2.7 + 9.0, t*0.04)) - 0.75);

  // ============================================================== devour ===
  // The boundary is NOT a height field any more. y = edge(x) gives every
  // column exactly one boundary, and a single-valued frontier can only ever
  // read as a line sweeping upward however hard it wobbles — that is why no
  // amount of ridge/sway/lead/lag tuning stopped it feeling like a layer
  // moving up.
  //
  // Instead: a RESISTANCE field, static in screen space, thresholded by a
  // front that rises with scroll. Nothing in the field ever moves; only the
  // threshold does. Because resistance has local minima at many heights, the
  // black opens as islands ahead of the main front, sends fingers up between
  // them, and closes the holes behind. That is devouring rather than
  // translating, and it is not reachable from a height field at all.
  //
  // devAmp is the whole character. At 0 the noise term vanishes, R is exactly
  // fc.y - bias, and this reduces to the old sweeping line — so the slider
  // runs continuously from the previous behaviour to full devouring. Islands
  // detach once devAmp * |d(rn)/dy| exceeds 1, i.e. roughly once devAmp passes
  // twice the field's vertical wavelength.
  vec2  dq = vec2(x / max(u_dev.y, 8.0),
                  fc.y / max(u_dev.y * u_dev.z, 8.0)) + u_dev.w * t;
  float rn = devField(dq);

  // The silhouette still biases the front, so ridge / sway / lead / lag / the
  // leap all keep working exactly as tuned — they warp the front now instead
  // of BEING the front.
  float bias = ridge + sway + lead - lag + tear;
  float R    = fc.y - bias + u_dev.x * (rn - 0.5);
  float dR   = R - BASE;

  // dl is dR corrected by the VERTICAL gradient only, and that distinction is
  // the whole thing.
  //
  // Raw dR fails where the field flattens in y: dR/dy is 1 + devAmp*drn/dy,
  // and at devAmp near twice the vertical wavelength that reaches zero, so R
  // stops changing down a whole column and the entire vertical run sits inside
  // the band - a streak of crumbs pouring downward.
  //
  // But dividing by the FULL gradient length(dFdx, dFdy) is worse: where the
  // field is steep in x it shrinks dl and drags genuinely distant pixels into
  // the band, which draws thin vertical spears instead. dFdx must not enter.
  // The band is measured vertically, so only dFdy belongs here, clamped so
  // neither a flat nor a near-vertical patch can run away.
#ifdef GL_OES_standard_derivatives
  float gy = clamp(abs(dFdy(R)), 0.45, 2.2);
#else
  float gy = 1.0;
#endif
  float dl = dR / gy;                // >0 not yet eaten, <0 devoured

  // ================================================== the paper particles ===
  // Beige torn-paper crumbs. They are the ONLY blend: they thin upward into
  // the video and downward into the black, and nothing else softens the edge.
  // No dissolve zone, no haze, no motes.
  //
  // The field is a SUM of per-seed kernels over the 3x3 neighbourhood, not a
  // nearest-seed distance. Summing is what makes crumbs COMBINE: when two
  // seeds wander close their kernels overlap, the sum clears the threshold in
  // the gap between them, and the pair reads as one torn piece until they
  // part again. A nearest-seed (Voronoi) field can never do that — every cell
  // keeps its own wall no matter how close the seeds get.
  //
  // The lookup is then DOMAIN-WARPED before thresholding, and that is what
  // makes the edges tear. The kernels are radial, so unwarped every crumb is
  // a rounded blob; Voronoi would instead give dead-straight polygon walls,
  // which reads as shattered glass. Paper tears fibrous, so the warp wants to
  // be fine in scale and strong in amount.

  // SCREEN SPACE, not boundary space. Anchoring the field to the moving edge
  // tows the whole texture up the viewport as a rigid slab, and the effect
  // reads as a layer sliding instead of the black enveloping. The frontier
  // has to sweep THROUGH a field that stays where it is. partAnchor exists
  // only so that is audible on a slider rather than asserted here.
  // The band is a TRAIL, not a symmetric halo: below the line is the wake the
  // shimmer has already passed through, above it is the gathering that runs
  // ahead of it. partDown therefore reaches much further than partUp, and the
  // crumbs are STRETCHED along the direction of travel — round crumbs read as
  // scattered dust, vertically drawn-out ones read as something the line left
  // behind. Dividing py compresses the field vertically, which elongates the
  // crumbs on screen by the same factor.
  float py  = mix(fc.y, fc.y - BASE, u_part4.w);
  float psz = max(u_part1.x, 1.0);

  // PERSONALITY. Without these the crumbs only emanate: one isotropic field
  // sampled symmetrically either side of the boundary, so nothing about a
  // crumb knows the line is travelling anywhere.
  //
  // LEAN - the field lookup is pulled toward the line, harder the further out
  // you are, so crumbs read as leaning into it rather than sitting where they
  // happened to fall. Shifting the LOOKUP rather than the crumbs themselves
  // keeps it free: no extra samples, and the shapes stay intact instead of
  // smearing the way a post-hoc displacement would.
  float sideS = (dl >= 0.0) ? 1.0 : -1.0;
  float lean  = u_pers.x * sideS * min(abs(dl)/max(u_pers.y, 1.0), 1.0);

  // TRAIL - crumbs behind the front stretch along the direction it came from,
  // so the wake streaks while the gathering ahead stays compact. Asymmetry is
  // the whole point: equal treatment either side is what reads as emanation.
  float strt  = max(u_part10.z, 0.05) * (dl < 0.0 ? (1.0 + max(u_pers.z, 0.0)) : 1.0);

  vec2  pp  = vec2(x, (py + lean)/strt)/psz;

  vec2  wq  = pp * u_part2.y;
  pp += (vec2(noise(wq), noise(wq + 31.7)) - 0.5) * u_part2.x;

  vec2  pi  = floor(pp), pf = fract(pp);
  float rad = max(u_part1.y, 0.05);
  float fld = 0.0;
  // the nearest seed also stands in as a crumb IDENTITY. Crumbs are emergent
  // here — a merged pair has no single owner — but the nearest seed is stable
  // enough to hang per-crumb opacity variation on.
  float nd = 1e9, nid = 0.0;
  for (int j = -1; j <= 1; j++){
    for (int i = -1; i <= 1; i++){
      vec2  nb = vec2(float(i), float(j));
      vec2  sd = hash22(pi + nb);
      float ph = hash21(pi + nb + 5.1) * 6.28318;
      // each seed on its own slow ellipse, wandering in place
      vec2  o  = sd + u_part2.w * vec2(sin(t*u_part2.z + ph),
                                       cos(t*u_part2.z*0.83 + ph*1.7));
      // every seed gets its OWN radius. With one shared radius every crumb
      // comes out the same size and the band reads as uniform pebbledash;
      // varying it is what gives a spread of big and small torn pieces.
      float rk = max(rad * mix(1.0 - u_part9.y, 1.0 + u_part9.y,
                               hash21(pi + nb + 31.7)), 0.05);
      // every seed also gets its own WEIGHT. One seed per cell at full
      // strength is a regular lattice however hard the seeds wander — the
      // spacing is still even on average, which is the last place uniformity
      // hides. Weighting them down at random opens genuine voids and lets
      // clusters happen, the way torn paper actually breaks up.
      float wk = mix(1.0, hash21(pi + nb + 7.7), clamp(u_part10.y, 0.0, 1.0));
      float d  = length(nb + o - pf);
      if (d < nd){ nd = d; nid = hash21(pi + nb + 19.3); }
      // NOT smoothstep(rk, 0.0, d) — reversed edges are undefined in GLSL ES
      // and ANGLE is exactly where that would bite.
      fld += wk * (1.0 - smoothstep(0.0, rk, d));
    }
  }

  // The spatial envelope: 1 at the line, exactly 0 at partUp / partDown, so
  // past the reach there are no crumbs at all — that is what keeps the black
  // clean and the video untouched. partFall shapes it: 1 spreads them evenly
  // across the band, higher packs them against the line and dissolves them
  // away from it.
  // ====================================== the particle envelope ===
  // ONE quantity drives everything about a crumb - how many there are, how
  // densely they pack, how opaque they are and how lit: how close it is to
  // the shimmer line. That is the algorithm.
  //
  // The reach is a 2D FIELD, not a fixed distance per side. A fixed partUp /
  // partDown lays a ribbon of even thickness above and below the boundary,
  // which is exactly the uniform look; sampling a field in x AND y makes the
  // band patchy - deep here, shallow there, ragged in between.
  //
  // The two sides read DIFFERENT fields, so a stretch trailing far behind
  // does not also reach far ahead. Below is the WAKE the shimmer has passed
  // through, above is the gathering running AHEAD of it, and which of the two
  // is long varies along the boundary instead of being pinned by the two
  // sliders alone.
  float upR = max(u_part3.x, 1.0);
  float dnR = max(u_part3.y, 1.0);
  float rsc = max(u_part9.w, 8.0);
  // Sampled ANISOTROPICALLY - it varies three times slower in y than in x.
  // An isotropic field makes the reach change as fast going down through the
  // band as it does along it, and that draws faint vertical streaks out of
  // the boundary. The reach is a property of position ALONG the edge, so it
  // should barely change across the band depth.
  vec2  rq  = vec2(x/rsc, fc.y/(rsc*3.0));
  float rnA = devField(rq + 31.7);   // ahead of the line
  float rnW = devField(rq + 77.3);   // the wake behind it
  float rv  = clamp(u_part9.z, 0.0, 1.0);
  float rvn = (dl >= 0.0) ? rnA : rnW;
  float rch = max(((dl >= 0.0) ? upR : dnR)
                  * mix(1.0 - rv, 1.0 + rv, rvn), 1.0);

  // PROXIMITY. 1 against the line, 0 at the reach, shaped by the panel curve.
  float prox = texture2D(u_curve, vec2(clamp(abs(dl)/rch, 0.0, 1.0), 0.5)).r;

  // clumping still says WHERE they gather, so they arrive in drifts
  // devField, NOT a single noise() octave. One octave of value noise is
  // lattice aligned, and at partClump near 1 that grid shows straight through
  // as soft axis-aligned rectangles of density scattered across the band.
  // Folding octaves breaks the alignment.
  float pcl = devField(vec2(x, py)*u_part5.y + vec2(t*0.03, t*0.02));
  float env = clamp(prox * mix(1.0, 0.25 + 1.7*pcl, u_part5.x), 0.0, 1.0);

  // ANTICIPATION - a gathering just AHEAD of the front, denser than the plain
  // falloff gives. Material piling up before it is taken, rather than the band
  // being only debris left behind. Multiplied by prox so it cannot resurrect
  // crumbs out past the reach.
  if (dl > 0.0){
    float ad = (abs(dl) - upR*0.18)/max(upR*0.16, 1.0);
    env = clamp(env + u_pers.w * exp(-ad*ad) * prox, 0.0, 1.0);
  }

  // Kill the faint tail. Past the dense zone the crumbs that still clear the
  // threshold are sparse AND half transparent, and a scatter of barely-there
  // specks over clean video reads as dirt, not paper. Below this floor they
  // vanish outright rather than fading out - a clean end to the band beats a
  // long dirty one. Smoothstepped so nothing pops as the front advances.
  env *= smoothstep(u_part11.z, u_part11.z + 0.10, prox);

  float fd = fld * env;

  // The smoothstep width tracks the field's own screen-space gradient, so the
  // edge comes out exactly partAA PIXELS wide at any crumb size, density or
  // warp setting. This is the whole reason it stops looking like pixels: a
  // fixed threshold width is correct at one scale and quantises at every other.
#ifdef GL_OES_standard_derivatives
  float pw = max(fwidth(fd), 1e-4) * max(u_part1.w, 0.10) * 0.5;
#else
  float pw = 0.06 * max(u_part1.w, 0.10);
#endif
  // The per-side AMOUNT acts on the THRESHOLD, not on the field. Scaling the
  // field by it looks equivalent and is not: the field's mean is only about
  // 0.3*pi*rad^2, so a small amount drives the effective threshold hyperbolic
  // and the slider goes dead below roughly 0.3 — which is exactly how
  // partDensUp at 0.14 produced no crumbs above the line whatsoever. Mapping
  // it into a bounded threshold band keeps the whole travel of the slider live.
  float amt = clamp((dl >= 0.0) ? u_part3.z : u_part3.w, 0.0, 1.0);
  // partAmount DIVIDES the threshold, so it is one global lever over how many
  // crumbs there are - 2 is roughly twice as many, 0.5 is half. The two side
  // amounts bias it above and below the line.
  float thr = max(u_part1.z, 0.02) * mix(2.60, 0.80, amt)
            / clamp(u_part10.w, 0.05, 4.0);

  // PACK them against the line. This drops the threshold LOCALLY rather than
  // laying a smooth band over the top. A smooth band is not particles - the
  // ask is for particles so densely packed they read as almost solid, which
  // means crumbs that swell until they touch, not a stripe of flat paper.
  //
  // Local is the whole point: the earlier finding still holds that lowering
  // partThr globally raises the tail faster than the line and just flattens
  // the band. Confined to partCore px either side, the tail never sees it.
  //
  // Its width rides the same unevenness as the reach so it does not read as a
  // stripe ruled along the boundary.
  float coreW = max(u_part11.x, 0.5) * mix(1.0, 0.35 + 1.30*rvn, u_part9.z);
  float nearL = 1.0 - smoothstep(0.0, coreW, abs(dl));
  thr *= mix(1.0, 0.10, nearL * clamp(u_part11.y, 0.0, 1.0));

  // the env gate is insurance only: if partAA is wound far up, pw can exceed
  // thr and leak coverage into a region that should have none.
  float part = smoothstep(thr - pw, thr + pw, fd)
             * smoothstep(0.0, 0.02, env);

  // ================================================ second crumb layer ===
  // Independent seeds at their own scale, unioned with the first.
  //
  // This is the ONLY way to genuinely add more crumbs once the first layer
  // saturates. partAmount lowers a threshold, and past the point where the
  // field already clears it nearly everywhere, lowering it further adds
  // nothing at all - the coverage is capped by the field, not the threshold.
  // A second seed population is new material.
  //
  // It shares the envelope, the lean and the trail stretch, so it belongs to
  // the same band and the same motion; only its grid and amount are its own.
  // Running it at a different partSize2 also mixes crumb sizes, which reads as
  // more variety rather than simply more of the same thing.
  float psz2 = max(u_p2.x, 1.0);
  vec2  pp2  = vec2(x + 137.0, (py + lean)/strt)/psz2 + 53.7;
  vec2  wq2  = pp2 * u_part2.y;
  pp2 += (vec2(noise(wq2 + 5.5), noise(wq2 + 61.3)) - 0.5) * u_part2.x;
  vec2  pi2  = floor(pp2), pf2 = fract(pp2);
  float fld2 = 0.0;
  for (int j = -1; j <= 1; j++){
    for (int i = -1; i <= 1; i++){
      vec2  nb = vec2(float(i), float(j));
      vec2  sd = hash22(pi2 + nb + 9.1);
      float ph = hash21(pi2 + nb + 23.7) * 6.28318;
      vec2  o  = sd + u_part2.w * vec2(sin(t*u_part2.z + ph),
                                       cos(t*u_part2.z*0.83 + ph*1.7));
      float rk = max(rad * mix(1.0 - u_part9.y, 1.0 + u_part9.y,
                               hash21(pi2 + nb + 41.3)), 0.05);
      float wk = mix(1.0, hash21(pi2 + nb + 17.9), clamp(u_part10.y, 0.0, 1.0));
      fld2 += wk * (1.0 - smoothstep(0.0, rk, length(nb + o - pf2)));
    }
  }
  float fd2  = fld2 * env;
  float thr2 = thr / clamp(u_p2.y, 0.05, 6.0);
#ifdef GL_OES_standard_derivatives
  float pw2 = max(fwidth(fd2), 1e-4) * max(u_part1.w, 0.10) * 0.5;
#else
  float pw2 = 0.06 * max(u_part1.w, 0.10);
#endif
  part = max(part, smoothstep(thr2 - pw2, thr2 + pw2, fd2)
                 * smoothstep(0.0, 0.02, env));


  // ====================================================== the white line ===
  // Thickness varies strongly along the length — the reference line is thick
  // in places and nearly gone in others, and an even one reads as a stroke
  // rather than as a shimmer.
  float tv = 0.28 + u_thick.x * noise(vec2(x*u_thick.y/RES.x, t*u_thick.z + 41.0));
  float w  = max(u_line.x * tv, 0.35);
  float dc = dl - u_thick.w;               // offset to the light side
  float gw   = max(u_line.z, 1.0);

  // CHROMATIC ABERRATION, on the line and nowhere else. The three channels are
  // drawn at slightly different offsets, so the line itself fringes - warm on
  // one edge, cool on the other. Nothing outside the line width is touched.
  //
  // That is the difference from every earlier attempt: those spread a wide
  // field across the crumb band and gated it, which is why they came out as
  // patches. This is bounded by w and gw, so it can only ever live on the line.
  //
  // Keyed to tv, the line own thickness, through a pow - exponential, so the
  // fringe and the glow boost appear only where it genuinely fattens and are
  // absent everywhere else without needing a threshold.
  float tN   = clamp((tv - 0.28)/max(u_thick.x, 0.01), 0.0, 1.0);
  float tE   = pow(tN, max(u_ab.z, 0.05));
  float abp  = u_ab.x * tE;
  vec3  dcC  = vec3(dc + abp, dc, dc - abp);
  vec3  core = exp(-dcC*dcC/(w*w)) * u_line.y;
  vec3  glow = exp(-dcC*dcC/(gw*gw)) * u_line.w * (1.0 + u_ab.y*tE);

  // ============================================================ composite ===
  // Measured off assets/video/hero.mp4: the TV's core clips to pure white,
  // but the light it throws - the top 5% of pixels, averaged over 10 frames -
  // is #B6A68D, normalised (1.000, 0.912, 0.772). Warmer than the 0.955/0.885
  // this used to assume.
  vec3 tint  = mix(vec3(1.0), vec3(u_part12.y, u_part12.z, u_part12.w), u_sway.w);
  vec3 paper = vec3(u_part6.x, u_part6.y, u_part6.z);

  // The black: a hard, anti-aliased edge. edgeAA is ANTI-ALIASING, not a
  // blend zone — a pixel either side of it and the black is fully opaque.
  // Everything that softens this boundary is crumbs sitting on top of it.
  float maskA = clamp(0.5 - dl/max(u_part6.w, 0.30), 0.0, 1.0);

  // Crumbs catch the line's light, which is what gives the bright rim right
  // at the tear while the far ones stay flat beige.
  vec3  pcol = paper * (u_part4.x + u_part4.y*pow(prox, max(u_part4.z, 0.05)));

  // Premultiplied: rgb carries colour*coverage and alpha carries coverage, so
  // a crumb is opaque paper wherever it covers and the video shows through
  // untouched wherever it does not.
  //   below, no crumb -> rgb 0, a 1  -> pure black
  //   below, a crumb  -> beige on black
  //   above, no crumb -> a 0         -> video untouched
  //   above, a crumb  -> beige over the video
  // Crumbs carry their OWN opacity, independent of the line. partLit only
  // brightens them by proximity; without this there is no way to make a crumb
  // itself semi-transparent. partOpacVar gives each one its own value off the
  // nearest seed, so some sit back and they stop reading as one flat sheet.
  // Per-crumb opacity variation applies to the CRUMBS, and partOpacVar of 1
  // means opk averages 0.5 - every crumb half transparent, which is why the
  // band never read as dense however hard the count was pushed.
  // OPACITY follows proximity too, not just the count. Without this a crumb
  // at the far end of the wake is as solid as one against the line, and the
  // band stops on an edge of full-strength paper instead of fading out.
  float opk = clamp(u_part8.z * (1.0 - u_part8.w*nid), 0.0, 1.0)
            * mix(1.0, prox, clamp(u_part12.x, 0.0, 1.0));
  float op  = part * opk;

  float a   = maskA + op*(1.0 - maskA);
  vec3  rgb = pcol * op;

  // A soft halo hugging each crumb, taken from the SAME field just below the
  // threshold — so it follows that crumb's own resolution: a half-formed crumb
  // glows faintly, a solid one fully. Additive, so it lifts rgb without
  // raising alpha and reads as paper catching light, not as a fatter crumb.
  float halo = smoothstep(thr*(1.0 - clamp(u_part8.y, 0.02, 0.95)), thr, fd);
  rgb += paper * halo * u_part8.x * opk;

  // The line stays ADDITIVE — it raises rgb without raising alpha, which
  // under premultiplied blending is a true add over the video rather than a
  // lerp toward white that would flatten it.
  //
  // But it is attenuated where a crumb covers it, so crumbs sit IN FRONT of
  // the line instead of the line painting cleanly over the top of them. That
  // is what breaks the rim up and lets the band overlap it — and it is also
  // how the reference rim gets to be thick in places and nearly gone in
  // others without the thickness slider doing all the work.
  // Occlusion is driven by the CRUMBS only, never by the solid core. If the
  // core occluded the line too, then turning it up would bury the shimmer
  // under a band of flat paper - the core is meant to sit under the tear, not
  // in front of it.
  // The shimmer is NOT a separate stroke laid over the band. lineDissolve
  // multiplies it by the crumb field itself, so it exists only where paper
  // exists and breaks up exactly where the paper does - the same material,
  // lit, rather than a line floating on top of it.
  //
  // At 0 it is the old continuous stroke and partOverLine does its old job of
  // letting crumbs occlude it. Those two are opposite ideas - occluded BY the
  // crumbs versus made OF them - so the occlusion fades out as the dissolve
  // comes in, and they can never both be half-applied at once.
  float lDis = clamp(u_part11.w, 0.0, 1.0);
  float lm   = mix(1.0, part, lDis)
             * (1.0 - part*opk*clamp(u_part10.x, 0.0, 1.0)*(1.0 - lDis));
  rgb += tint * (core + glow) * lm;

  // GLARE. A wide soft bloom, but only where the line actually piles up - it
  // is gated on tv, the line's own thickness term, so it blooms at the thick
  // bright stretches and is absent where the shimmer thins to nothing. An
  // ungated bloom is just a haze along the whole edge, which is the thing that
  // was explicitly rejected. Additive like the rest of the line, so it lifts
  // the video rather than painting over it, and it is NOT occluded by crumbs:
  // glare is light in the air, it does not sit behind paper.
  // The gate reads the thickness at a QUARTER of thickLobes, not at tv itself.
  // thickLobes is tuned for a 4px stroke - at that wavelength (38px across a
  // 760px frame at 20 lobes) a bloom 2*glareW tall changes gate value faster
  // than it is tall, and every step stamps a soft RECTANGLE along the edge.
  // Slowing the gate makes its features wider than the bloom is tall. devField
  // rather than noise() for the same reason: one octave is lattice aligned.
  // Gate on the FIELD directly, in 0..1, not on the derived thickness. tv is
  // 0.28 + thickVar*noise, so any absolute threshold silently depends on
  // thickVar - and devField folds octaves, so it clusters near its mean and
  // rarely reaches the 1.0 a raw noise() gate was calibrated against. Setting
  // it in field units means glareThick reads as "the top (1 - x) of the
  // thickness range" whatever thickVar is doing.


  float gt = floor(t * u_prog.z);
  // Grain and dither belong to the crumb band ONLY. Gating them by distance
  // is what leaves the solid black mathematically untouched — turning the
  // sliders down cannot do it, because the band wants them and the black
  // must not have them.
  float band = 1.0 - smoothstep(0.0, max(upR, dnR), abs(dl));
  rgb += (grainHash(fc + gt) - 0.5) * u_part7.x * band;

  // Dither the ALPHA as well. The dissolve is a long ramp across near-black,
  // exactly where 8-bit output bands into contours, and grain on rgb cannot
  // fix a stepped alpha.
  a = clamp(a + (grainHash(fc + gt + 7.7) - 0.5) * u_prog.w * band, 0.0, 1.0);

  // The devoured region hands off to a section filled #141414, so the black it
  // writes is floored there rather than at 0. This is the ONE value changed
  // from the harness, and it is deliberately here rather than as a filter over
  // the canvas: a filter lifts every pixel, which flattens the shimmer line's
  // contrast against the black and washes the glow out. A floor only moves
  // pixels that were already darker than it, so the line, its halo and every
  // crumb are bit-identical to before.
  // Scaled by a because the blend is premultiplied — at a=0 the floor is 0 and
  // fully transparent pixels stay untouched.
  gl_FragColor = vec4(max(rgb, vec3(0.078431) * a), a) * u_prog.y;
}
```

### d) Complete uniform / parameter table

Every parameter is a JS number in `DEFAULTS` (`index.html:5545-5685`, 102 keys)
packed into one of 24 `vec4` uniforms plus a sampler. There are no scalar
uniforms: **every entry below is a `float`, a component of a `uniform vec4`**,
except `u_curve` which is a `sampler2D`. The packing is fixed by the block of
`gl.uniform4f` calls in `draw()` (`index.html:6635-6662`).

`*s` in the slot column means the value is multiplied by `pxScale` (render px per
CSS px) before upload — everything measured in px does this so a crumb is the
same physical size on a retina display. `/s` means it divides by it (`partClumpSc`
is per-px, so it inverts). `partAA` is deliberately **not** scaled: it is already
in real device pixels via `fwidth()`.

Uniform slots that carry no parameter: `u_scene = (cv.width, cv.height, t, base)`,
`u_prog.x = p`, `u_prog.y = alpha`, and the four padding zeros in `u_part7.w`,
`u_ab.w`, `u_p2.z`, `u_p2.w`.

**Every value below is the value this build actually ships** — read straight
from `index.html`. The tuning harness's own defaults are deliberately not
reproduced anywhere in this document; they differ from the shipped build in 43
of 102 parameters and quoting them would be a trap. The min/max/step columns
are each knob's legal RANGE, taken from `SPEC` in `shader.html:471-606` — a
range is a property of the parameter, not a value.

**scroll & motion**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `env` | -- | 0.88 | 0.40 / 8.00 / 0.01 | vh of scroll the whole envelope takes. Written to --env; nothing in index.html CSS reads it (the front is welded to .sec2 instead). |
| `smoothScroll` | -- | 0.24 | 0.01 / 1.00 / 0.01 | How fast the envelope chases the scrollbar. 1 = take SY.y straight. OVERRIDDEN to 1 at index.html:5706. |
| `ease` | -- | 1.01 | 0.40 / 2.50 / 0.01 | pow() on raw scroll progress before it becomes p. >1 starts slow. |
| `heroPar` | -- | 0.3 | 0.00 / 1.00 / 0.01 | Hero creep as a multiple of scroll. OVERRIDDEN to 0.10 at index.html:5705. |
| `slackBot` | -- | 206 | 0 / 400 / 1 | px the line starts below the fold. Feeds the `below` margin, which the shipped draw() computes and deliberately does NOT apply. |
| `slackTop` | -- | 62 | 0 / 500 / 1 | px it overshoots the top at p=1. Same: computed, not applied in the shipped path. |
| `fadeLen` | -- | 34 | 0 / 80 / 1 | vh of scroll over which alpha ramps to 0 once raw hits 1. |

**hero & vignette**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `compH` | -- | 111.54 | 100 / 160 / 0.01 | vh composition height (Figma 1239/1080). Shipped applyCss() does NOT write --comp-h; hero geometry comes from --u. |
| `mediaZoom` | -- | 0.9754 | 0.80 / 2.00 / 0.0001 | Video zoom inside the composition. Not written by shipped applyCss(); .hero__media derives its box from --video-ar. |
| `vigTop` | -- | 105.5 | 55 / 120 / 0.1 | vh where the vignette fade starts. Written to --vig-top on :root. |
| `vigDepth` | -- | 1 | 0.00 / 1.00 / 0.01 | Vignette strength; multiplies every stop buildVig() emits. 0 removes it. |

**the silhouette**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `ridgeAmp` | u_ridge.x `*s` | 54 | 0 / 260 / 1 | px half-amplitude of the big fbm silhouette that biases the front. |
| `ridgeLobes` | u_ridge.y | 1.1 | 0.50 / 9.00 / 0.05 | Big lobes across the width (x frequency of the ridge fbm). |
| `ridgeFine` | u_ridge.w | 0.44 | 0.00 / 1.50 / 0.01 | Weight of the second, finer ridge octave. |
| `ridgeDrift` | u_ridge.z | 0 | 0.000 / 0.200 / 0.001 | Rate the ridge shape morphs (the fbm second axis is time). 0 = frozen. |

**sway - the idle animation**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `swayAmp` | u_sway.x `*s` | 77 | 0 / 120 / 1 | px amplitude of the idle breathing added to the front. |
| `swayLobes` | u_sway.y | 1.8 | 0.50 / 16.0 / 0.10 | Sway lobes across the width. |
| `swaySpeed` | u_sway.z | 0.054 | 0.000 / 1.000 / 0.002 | Roughly 1/period in seconds of the sway. |

**develop - lead / lag / leap**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `creepTaper` | u_part9.x | 0.05 | 0.05 / 1.00 / 0.01 | Power on the 4p(1-p) taper that gates lead and lag; clamped to >= 0.05. Low keeps creep alive across the whole scroll and still lands on exactly 0 at both ends. |
| `leadAmp` | u_lead.x `*s` | 65 | 0 / 400 / 1 | px a stretch runs ahead of or behind the travel line. |
| `leadLobes` | u_lead.y | 3.25 | 0.50 / 12.0 / 0.05 | Width of a leading/lagging stretch (x frequency, multiplied by 4.0 inside the shader). |
| `leadEvolve` | u_lead.z | 1.3 | 0.00 / 12.0 / 0.05 | How much the lead pattern reshuffles across p (the noise second axis is p). |
| `lagMax` | u_jump.x `*s` | 68 | 0 / 400 / 1 | px a cell falls behind before it discharges forward. THE leap size. |
| `jumpRate` | u_jump.y | 5.9 | 0.00 / 14.0 / 0.05 | Sawtooth cycles per cell over the whole scroll. |
| `jumpCells` | u_jump.z | 7 | 1.00 / 40.0 / 0.25 | Cells across the width. |
| `jumpSnap` | u_jump.w | 0.215 | 0.02 / 0.90 / 0.005 | Share of the cycle the leap takes; clamped 0.02..0.90 in GLSL. |
| `jumpClump` | u_part7.z | 0.6 | 0.00 / 1.00 / 0.01 | How much of a cell phase comes from a noise smooth in cell index, so neighbours leap as one patch. |
| `cellJitter` | u_lead.w | 0.08 | 0.00 / 1.50 / 0.01 | Irregularity of the cell boundaries. |
| `cellBlend` | u_part7.y | 0.325 | 0.02 / 0.50 / 0.005 | Blend width between the two nearest cell centres; clamped 0.02..0.5. Near 0 gives vertical cliffs at every boundary. |

**the white line**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `lineW` | u_line.x `*s` | 4.6 | 0.3 / 30.0 / 0.1 | px core half-width of the shimmer, before the thickness term. |
| `lineBright` | u_line.y | 0.96 | 0.00 / 2.50 / 0.01 | Core brightness, additive. |
| `lineOff` | u_thick.w `*s` | 3 | -20 / 20 / 0.5 | px offset of the line to the light side (subtracted from dl). |
| `glowW` | u_line.z `*s` | 12 | 1 / 160 / 1 | px glow half-width; clamped to >= 1. |
| `glowBright` | u_line.w | 0.16 | 0.00 / 1.20 / 0.005 | Glow brightness, additive. |
| `thickVar` | u_thick.x | 1.36 | 0.00 / 28.0 / 0.01 | Amplitude of the thickness noise. Half-width is lineW*(0.28 + thickVar*noise), so this sets the top of the range while the thin end stays at 0.28*lineW. |
| `thickLobes` | u_thick.y | 20 | 0.50 / 60.0 / 0.5 | How often the thickness changes along the line. |
| `thickSpeed` | u_thick.z | 0.815 | 0.00 / 2.00 / 0.005 | How fast the thickness shimmers in time. |
| `warm` | u_sway.w | 0.51 | 0.00 / 1.00 / 0.01 | Mix from pure white toward tintR/G/B. |
| `tintR` | u_part12.y | 1 | 0.00 / 1.00 / 0.002 | Shimmer tint red. |
| `tintG` | u_part12.z | 0.912 | 0.00 / 1.00 / 0.002 | Shimmer tint green. |
| `tintB` | u_part12.w | 0.772 | 0.00 / 1.00 / 0.002 | Shimmer tint blue. |
| `abAmt` | u_ab.x `*s` | 6 | 0.00 / 20.0 / 0.1 | px chromatic aberration on the line at its thickest. |
| `abBoost` | u_ab.y | 15 | 0.00 / 40.0 / 0.1 | Extra glow at the thickest stretches, applied as (1.0 + boost*tE). |
| `abPow` | u_ab.z | 2.8 | 0.20 / 8.00 / 0.05 | Exponent concentrating both onto the thick stretches; clamped to >= 0.05. |

**the torn edge**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `edgeAA` | u_part6.w `*s` | 8 | 0.50 / 24.0 / 0.10 | px width of the black mask edge. Anti-aliasing, not a blend zone; clamped to >= 0.30. |
| `tearAmp` | u_part5.z `*s` | 5 | 0 / 40 / 0.5 | px fine raggedness added to the silhouette. |
| `tearScale` | u_part5.w `*s` | 107 | 4 / 160 / 1 | px wavelength of that raggedness; clamped to >= 1. |

**devour**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `devAmp` | u_dev.x `*s` | 345 | 0 / 900 / 5 | px the resistance field warps the front. THE character control; 0 reduces the whole thing to a plain sweeping line. |
| `devScale` | u_dev.y `*s` | 210 | 20 / 600 / 5 | px horizontal wavelength of the resistance field; clamped to >= 8. |
| `devAspect` | u_dev.z | 0.75 | 0.20 / 4.00 / 0.05 | Vertical stretch of that field; the y divisor is devScale*devAspect, clamped to >= 8. |
| `devDrift` | u_dev.w | 0.025 | 0.00 / 0.40 / 0.005 | Rate the resistance field itself evolves (added to both lookup axes as devDrift*t). |

**particles - amount, size, shape**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `partAmount` | u_part10.w | 4 | 0.05 / 12.0 / 0.05 | THE global amount lever; DIVIDES the threshold, clamped 0.05..4. |
| `partThr` | u_part1.z | 1.47 | 0.05 / 1.60 / 0.01 | Field threshold, against a field whose mean is about 0.3*pi*partRad^2; clamped to >= 0.02. |
| `partScatter` | u_part10.y | 1 | 0.00 / 1.00 / 0.01 | Random per-seed weight; opens genuine voids in what is otherwise an even lattice. |
| `partSize` | u_part1.x `*s` | 1.75 | 1.5 / 24.0 / 0.25 | px seed spacing of the main crumb grid; clamped to >= 1. Crumbs come out roughly half this. |
| `partSizeVar` | u_part9.y | 1 | 0.00 / 1.00 / 0.01 | Per-seed radius spread; each radius is rad*mix(1-var, 1+var, hash). |
| `partRad` | u_part1.y | 0.7 | 0.20 / 1.40 / 0.01 | Kernel radius in cells; clamped to >= 0.05. Above 0.5 neighbours overlap and merge. |
| `partWarp` | u_part2.x | 1.6 | 0.00 / 1.60 / 0.01 | Domain-warp amount on the seed lookup before thresholding. This is what tears the edges. |
| `partWarpSc` | u_part2.y | 2.56 | 0.20 / 4.00 / 0.02 | Warp frequency, in cells. Above about 1 it shreds below crumb scale. |
| `partAA` | u_part1.w | 4 | 0.20 / 4.00 / 0.05 | px crumb edge softness in REAL device pixels via fwidth; clamped to >= 0.10. NOT multiplied by pxScale. |
| `partSize2` | u_p2.x `*s` | 9 | 1.5 / 24.0 / 0.25 | px seed spacing of the SECOND crumb layer; clamped to >= 1. |
| `partAmount2` | u_p2.y | 0 | 0.00 / 6.00 / 0.05 | Amount of the second layer; divides thr, clamped 0.05..6. At 0 the clamp makes thr2 = 20*thr, so the layer contributes nothing. |

**particles - reach and falloff**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `partUp` | u_part3.x `*s` | 100 | 0 / 500 / 2 | px the crumbs reach up into the video (base reach ahead of the front); clamped to >= 1. |
| `partDown` | u_part3.y `*s` | 116 | 0 / 500 / 2 | px they reach down into the black (the wake); clamped to >= 1. Also drives HERO_GAP = partDown*2.5. |
| `partDensUp` | u_part3.z | 1 | 0.00 / 1.00 / 0.01 | Amount bias above the line; maps into the threshold band mix(2.60, 0.80, amt). |
| `partDensDn` | u_part3.w | 1 | 0.00 / 1.00 / 0.01 | Amount bias below the line, same mapping. |
| `partReachVar` | u_part9.z | 1 | 0.00 / 1.00 / 0.01 | How uneven the band depth is along the width; also modulates coreW. |
| `partReachSc` | u_part9.w `*s` | 655 | 20 / 900 / 5 | px wavelength of that unevenness; clamped to >= 8 and sampled anisotropically (y divided by rsc*3.0). |
| `curveX1` | u_curve LUT | 0 | no slider (dragged on the curve widget) | Falloff-curve bezier handle 1 x. Baked into the 256x1 u_curve LUT by uploadCurve(), never read by GLSL directly. |
| `curveY1` | u_curve LUT | 0.22127403846153845 | no slider (dragged on the curve widget) | Falloff-curve bezier handle 1 y. |
| `curveX2` | u_curve LUT | 0.8450704225352113 | no slider (dragged on the curve widget) | Falloff-curve bezier handle 2 x. |
| `curveY2` | u_curve LUT | 0 | no slider (dragged on the curve widget) | Falloff-curve bezier handle 2 y. |
| `partCore` | u_part11.x `*s` | 200 | 0 / 200 / 1 | px either side of the tear where the threshold is dropped locally so crumbs pack solid; clamped to >= 0.5. |
| `partCoreAmt` | u_part11.y | 1 | 0.00 / 1.00 / 0.01 | How hard they pack there; 1 drops the local threshold to a tenth. |
| `partFloor` | u_part11.z | 0.1 | 0.00 / 0.60 / 0.005 | prox below which crumbs vanish outright (smoothstep over floor .. floor+0.10). |
| `lineDissolve` | u_part11.w | 1 | 0.00 / 1.00 / 0.01 | Multiplies the line by the crumb field so the shimmer is made OF the paper; also fades partOverLine out as it comes in. |
| `partOverLine` | u_part10.x | 1 | 0.00 / 1.00 / 0.01 | How much a crumb occludes the line under it. Fades out as lineDissolve comes in. |

**particles - spread, drift, anchor**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `partClump` | u_part5.x | 0.95 | 0.00 / 1.00 / 0.01 | How strongly crumbs gather into devField drifts. |
| `partClumpSc` | u_part5.y `/s` | 0.014 | 0.002 / 0.080 / 0.001 | Clump-field frequency, per px. Divided by pxScale on upload. |
| `partDrift` | u_part2.z | 1.2 | 0.00 / 1.20 / 0.005 | Rate each seed wanders on its own slow ellipse. |
| `partWander` | u_part2.w | 0.85 | 0.00 / 0.90 / 0.01 | How far a seed wanders, in cells. |
| `partAnchor` | u_part4.w | 0.56 | 0.00 / 1.00 / 0.01 | 0 = the crumb field is screen-space and the front sweeps through it; 1 = it rides the edge. |
| `partStretch` | u_part10.z | 0.25 | 0.20 / 5.00 / 0.05 | Vertical elongation of the crumb lookup; clamped to >= 0.05. |
| `persLean` | u_pers.x `*s` | 35 | 0 / 200 / 1 | px the crumb LOOKUP is pulled toward the line, growing with distance. |
| `persLeanD` | u_pers.y `*s` | 90 | 4 / 400 / 2 | px distance over which that lean reaches full; clamped to >= 1. |
| `persTrail` | u_pers.z | 0.55 | 0.00 / 3.00 / 0.05 | Extra vertical stretch applied only below the front; MULTIPLIES partStretch. |
| `persAnticip` | u_pers.w | 0.22 | 0.00 / 1.00 / 0.01 | A gaussian gathering just ahead of the front, centred at 0.18*upR with width 0.16*upR. |

**particles - colour, light, opacity**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `paperR` | u_part6.x | 0.6 | 0.00 / 1.00 / 0.005 | Paper red. |
| `paperG` | u_part6.y | 0.59 | 0.00 / 1.00 / 0.005 | Paper green. |
| `paperB` | u_part6.z | 0.49 | 0.00 / 1.00 / 0.005 | Paper blue. |
| `partBright` | u_part4.x | 0.98 | 0.00 / 2.00 / 0.01 | Base crumb brightness away from the line. |
| `partLit` | u_part4.y | 2 | 0.00 / 2.00 / 0.01 | Extra crumb brightness by proximity to the line. |
| `partLitW` | u_part4.z | 4.7 | 0.10 / 6.00 / 0.05 | Exponent on prox for that lighting; clamped to >= 0.05. |
| `partOpacProx` | u_part12.x | 1 | 0.00 / 1.00 / 0.01 | How much crumb opacity follows prox. |
| `partOpac` | u_part8.z | 1 | 0.00 / 1.00 / 0.01 | The crumbs own opacity, independent of the line. |
| `partOpacVar` | u_part8.w | 1 | 0.00 / 1.00 / 0.01 | Per-crumb opacity variation keyed off the nearest seed id: opk = partOpac*(1 - var*nid). |
| `partGlow` | u_part8.x | 0.23 | 0.00 / 1.50 / 0.01 | Soft halo per crumb, taken from the same field just below the threshold. |
| `partGlowW` | u_part8.y | 0.72 | 0.02 / 0.95 / 0.01 | How far that halo reaches past the crumb edge; clamped 0.02..0.95. |

**render**

| param | uniform slot | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|---|
| `filmGrain` | u_part7.x | 0 | 0.000 / 0.200 / 0.001 | Film-grain amplitude on rgb, gated to the crumb band only. |
| `grainRate` | u_prog.z | 18 | 0 / 60 / 1 | Hz the grain/dither seed re-randomises, via floor(t*rate). 0 = static. |
| `dither` | u_prog.w | 0.01 | 0.000 / 0.050 / 0.001 | Alpha dither amplitude, gated to the crumb band only. |
| `pxBudget` | -- | 6 | 0.50 / 12.0 / 0.10 | Megapixels rendered before upscaling; sets the resize() downscale factor k. |

#### Two shipped overrides applied AFTER `DEFAULTS`

`index.html:5705-5706`, verbatim:

```js
P.heroPar      = 0.10;
P.smoothScroll = 1;
```

So the effective shipped values are `heroPar = 0.10` (not the 0.3 in `DEFAULTS`)
and `smoothScroll = 1` (not 0.24). `smoothScroll >= 1` makes `sk = 1` in `draw()`,
which is the harness's own escape hatch: `smoothY` becomes a straight take of
`SY.y`. `SY` has already eased, and two smoothers in series compound.

#### Non-parameter constants in the shipped block

| constant | value | source | what it does |
|---|---|---|---|
| `HERO_DARK` | `0.62` | `index.html:5709` | ceiling of `--hero-dark`; how dark the un-devoured hero gets by `raw = 1` |
| `HERO_GAP()` | `P.partDown * 2.5` = `116 * 2.5` = **290** design px | `index.html:6384` | how far the front leads `.sec2`'s top edge. Constant, deliberately not ramped |
| `CURVE_N` | `256` | `index.html:6388` | width of the falloff LUT texture |
| curve resample `N` | `1024` | `index.html:6398` | bezier samples taken before resampling into the 256-entry LUT |
| vignette stops | `25` (`i = 0..24`) | `index.html:6419` | smootherstep ramp built by `buildVig()` |
| time wrap | `1200` s | `index.html:6601` | `t = ((now - start)/1000) % 1200` |
| DPR clamp | `2` | `index.html:6519` | `Math.min(window.devicePixelRatio \|\| 1, 2)` |
| black floor | `0.078431` (= 20/255 = `#141414`) | `index.html:6344` | the only GLSL value changed from the harness |
| `HERO_T()` fallbacks | `159` travel, `0` dwell | `index.html:5715-5716` | used if `--hero-travel` / `--hero-dwell` fail to parse |

#### Where shipped values contradict the docs

- `partAnchor: 0.56`. `SHADER.md` and `PICKUP.md` both say leave it at 0, with a
  measurement backing it. The shipped page runs 0.56, so the crumb field is
  56% anchored to the moving front. This is a deliberate divergence, not a
  regression note anywhere in the file — **UNVERIFIED: no comment in `index.html`
  explains it.**
- `grainRate: 18`. `SHADER.md` says "0 is static and static is what reads as
  elegant". Shipped is 18 Hz.
- `partDrift: 1.2` and `partWander: 0.85` are at or near their slider maxima
  (`1.20` and `0.90`); `PICKUP.md` argues both belong near 0.1.
- Eleven parameters ship pegged at a slider endpoint: `partAA 4` (max 4.00),
  `partWarp 1.6` (max 1.60), `partDrift 1.2` (max 1.20), `partSizeVar 1`,
  `partReachVar 1`, `partScatter 1`, `partOverLine 1`, `partOpacVar 1`,
  `partCore 200` (max 200), `partLit 2` (max 2.00), `creepTaper 0.05` (min 0.05).
  A slider touched at that end cannot move further; `verify-shader.py` exists to
  catch a default sitting *outside* its range, which none of these do.
- `partAmount2: 0` with a GLSL clamp of `0.05..6`: `thr2 = thr / 0.05 = 20*thr`,
  so the second crumb layer is off. It still costs its full 3×3 kernel loop —
  the branch is not skipped.

#### d-gen. GENERATED CHECKSUM — the shipped values, parsed not transcribed

Parsed mechanically from `index.html:5545-5685` (`DEFAULTS`; 5545 is the first
key, 5685 is the closing `};`) plus the two
overrides at `index.html:5705-5706`. Ranges come from the `SPEC` block in
`shader.html:471+`, which is only a source of each knob's legal range — no
harness *values* appear anywhere in this document.

If a number here disagrees with the hand-written table above, trust this one.


**scroll & motion**

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `env` | `0.88` | 0.40 / 8.00 / 0.01 | vh of scroll for the whole envelope |
| `smoothScroll` | `1` ← overridden at `index.html:5705-5706` (`DEFAULTS` says 0.24) | 0.01 / 1.00 / 0.01 | how fast the envelope chases the scrollbar. 1 = instant. Low lags further behind the wheel and settles more slowly. Damped frame-rate independently, so it feels the same at 60Hz and 120Hz |
| `ease` | `1.01` | 0.40 / 2.50 / 0.01 | travel curve. >1 starts slow, <1 starts fast |
| `heroPar` | `0.1` ← overridden at `index.html:5705-5706` (`DEFAULTS` says 0.3) | 0.00 / 1.00 / 0.01 | hero drift as a multiple of scroll. 0 = pinned, 1 = normal scroll |
| `slackBot` | `206` | 0 / 400 / 1 | px the line sits below the fold at p=0 |
| `slackTop` | `62` | 0 / 500 / 1 | px it overshoots the top at p=1. Raise it if a sliver of video survives at the end |
| `fadeLen` | `34` | 0 / 80 / 1 | vh for the shader to fade out once p=1 |

**hero & vignette**

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `compH` | `111.54` | 100 / 160 / 0.01 | vh — composition height. Figma: 1239/1080 = 114.72 |
| `mediaZoom` | `0.9754` | 0.80 / 2.00 / 0.0001 | video zoom inside the composition. Figma: 1.0952 |
| `vigTop` | `105.5` | 55 / 120 / 0.1 | vh of the composition where the fade starts. 100 = exactly the fold |
| `vigDepth` | `1` | 0.00 / 1.00 / 0.01 | vignette strength. 0 removes it completely |

**silhouette**

> The big shape. Reference: 157px peak-to-trough, power at 450-1800px wavelengths — a few broad lobes, not a jagged ridge.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `ridgeAmp` | `54` | 0 / 260 / 1 | px half-amplitude of the big shape |
| `ridgeLobes` | `1.1` | 0.50 / 9.00 / 0.05 | big lobes across the width |
| `ridgeFine` | `0.44` | 0.00 / 1.50 / 0.01 | weight of the second, finer octave |
| `ridgeDrift` | `0` | 0.000 / 0.200 / 0.001 | how fast the big shape morphs. The reference is nearly still |

**sway — idle animation**

> Measured dominant period 12.7 SECONDS. The line breathes in place: as a body it moves 5px while single columns wobble 9.5px.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `swayAmp` | `77` | 0 / 120 / 1 | px amplitude of the breathing |
| `swayLobes` | `1.8` | 0.50 / 16.0 / 0.10 | lobes across the width. Higher = the wobble is more local |
| `swaySpeed` | `0.054` | 0.000 / 1.000 / 0.002 | roughly 1/period in seconds. 0.08 = a 12.7s cycle, matching the reference. 0 = frozen |

**develop — lead & lag**

> Stretches run ahead or behind instead of the line sliding rigidly. Measured spread: 0.65x to 1.39x of the mean rate. If the envelope reads as one slab moving up, it is leadAmp/lagMax being small against the total travel, and creepTaper flattening them at the ends.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `creepTaper` | `0.05` | 0.05 / 1.00 / 0.01 | power on the 4p(1-p) taper that lets lead and lag live. 1 = the old curve, alive only around p=0.5 and rigid at both ends. 0.4-0.5 keeps the creep alive across nearly the whole scroll. It still hits exactly 0 at p=0 and p=1, so the frame always closes |
| `leadAmp` | `65` | 0 / 400 / 1 | px a stretch runs ahead of or behind the travel line |
| `leadLobes` | `3.25` | 0.50 / 12.0 / 0.05 | how wide a leading/lagging stretch is |
| `leadEvolve` | `1.3` | 0.00 / 12.0 / 0.05 | how much the lead pattern reshuffles across the scroll. 0 = one fixed shape that just translates |

**develop — the leap**

> Each cell lags further and further behind, then discharges forward and merges with the one ahead. Reference: leaps in 6.2% of frames, ~8% of the width at a time, p99.9 lurch 89.6px.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `lagMax` | `68` | 0 / 400 / 1 | px a cell falls behind before it leaps. THE leap size |
| `jumpRate` | `5.9` | 0.00 / 14.0 / 0.05 | leaps per cell over the whole scroll. 0 = no leaping, just lag |
| `jumpCells` | `7` | 1.00 / 40.0 / 0.25 | cells across the width. Few = big patches leap together |
| `jumpSnap` | `0.215` | 0.02 / 0.90 / 0.005 | share of the cycle the leap takes. Small = a sharp snap, large = a smooth surge |
| `jumpClump` | `0.6` | 0.00 / 1.00 / 0.01 | how much neighbouring cells share a phase and leap as one patch |
| `cellJitter` | `0.08` | 0.00 / 1.50 / 0.01 | irregularity of the cell boundaries, so patches are not evenly spaced |
| `cellBlend` | `0.325` | 0.02 / 0.50 / 0.005 | softness between neighbouring cells. Near 0 gives hard vertical cliffs at every boundary; near 0.5 blends the patches away into one continuous undulation |

**the white line**

> Drawn additively — it raises rgb without raising alpha, so it glows over the video instead of painting over it. Reference peak: luma 239 against a 216 page, 3px to the light side.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `lineW` | `4.6` | 0.3 / 30.0 / 0.1 | px core half-width |
| `lineBright` | `0.96` | 0.00 / 2.50 / 0.01 | core brightness |
| `lineOff` | `3` | -20 / 20 / 0.5 | px offset. Positive pushes the line to the light side, as in the reference |
| `glowW` | `12` | 1 / 160 / 1 | px glow half-width |
| `glowBright` | `0.16` | 0.00 / 1.20 / 0.005 | glow brightness |
| `thickVar` | `1.36` | 0.00 / 28.0 / 0.01 | how uneven the thickness is, and the MAX thickness cap with it - the line half-width is lineW*(0.28+thickVar*noise), so this sets the top of that range while the thin end stays at 0.28*lineW. 0 = a perfectly even line |
| `thickLobes` | `20` | 0.50 / 60.0 / 0.5 | how often the thickness changes along the line |
| `thickSpeed` | `0.815` | 0.00 / 2.00 / 0.005 | how fast the thickness shimmers |
| `warm` | `0.51` | 0.00 / 1.00 / 0.01 | how far the shimmer is pushed from pure white toward the tint below. 0 = pure white |
| `tintR` | `1` | 0.00 / 1.00 / 0.002 | shimmer tint red. Measured off the TV in hero.mp4 - its core clips to white but the light it throws is #B6A68D, normalised 1.000 |
| `tintG` | `0.912` | 0.00 / 1.00 / 0.002 | shimmer tint green. Measured 0.912 |
| `tintB` | `0.772` | 0.00 / 1.00 / 0.002 | shimmer tint blue. Measured 0.772 - this is where the warmth of the TV light lives |

**render**

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `filmGrain` | `0` | 0.000 / 0.200 / 0.001 | film grain over the black |
| `grainRate` | `18` | 0 / 60 / 1 | hz grain refresh. ANY nonzero value re-randomises the dither that many times a second, which is temporal noise on every crumb edge no matter how slowly the seeds drift. 0 = static, and static is what reads as elegant |
| `dither` | `0.01` | 0.000 / 0.050 / 0.001 | alpha dither. Kills banding — set to 0 to see what it fixes |
| `pxBudget` | `6` | 0.50 / 12.0 / 0.10 | megapixels rendered before upscaling. HIGH = smooth. Drop it only if fps sags |

**devour**

> How the black EATS the hero. The boundary is a resistance field thresholded by a rising front, not a line y(x) — a height field gives every column one boundary and can only ever read as a layer sliding up. devAmp 0 reproduces that old behaviour exactly, so the slider runs continuously from sweeping line to full devouring.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `devAmp` | `345` | 0 / 900 / 5 | px how hard the field warps the front. THE character control. 0 = a sweeping line. Islands start detaching ahead of the front once this passes roughly twice devScale*devAspect |
| `devScale` | `210` | 20 / 600 / 5 | px horizontal wavelength of the field. Small = it eats in many small bites, large = broad slow lobes |
| `devAspect` | `0.75` | 0.20 / 4.00 / 0.05 | vertical stretch of the field. Above 1 gives tall fingers reaching up; below 1 gives wide flat sheets |
| `devDrift` | `0.025` | 0.00 / 0.40 / 0.005 | slow evolution of the field itself. 0 is dead static and is the default on purpose — the front moves, the field must not, or the translation comes back |

**the torn edge**

> The black itself. A hard anti-aliased edge, NOT a ramp - everything that softens the boundary is the paper crumbs sitting on top of it. Below this edge the black is mathematically untouched.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `edgeAA` | `8` | 0.50 / 24.0 / 0.10 | px width of the black edge. Small = crisp. This is anti-aliasing, not a blend zone |
| `tearAmp` | `5` | 0 / 40 / 0.5 | px fine raggedness on the silhouette. 0 = a smooth curve under the crumbs |
| `tearScale` | `107` | 4 / 160 / 1 | px wavelength of that raggedness. Low = fibrous, high = wavy |

**PARTICLES - amount**

> HOW MANY. partAmount is the single global lever, use it first. partThr is the same axis but finer, and partScatter changes the count by opening voids rather than by shrinking everything evenly.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partAmount` | `4` | 0.05 / 12.0 / 0.05 | THE amount lever - but MEASURED, coverage saturates at 38.8% by 6 and 11 does nothing beyond that, while distinct crumb COUNT FALLS the whole way (8.9 at 0.6 down to 4.3 at 11) because they merge into each other. For more PARTICLES go DOWN, not up. 0.4 gives about 20 crumbs per scanline against 4 at 11 |
| `partThr` | `1.47` | 0.05 / 1.60 / 0.01 | field threshold, against a field whose mean is about 0.3*pi*partRad^2. Same axis as partAmount but finer. Low floods them into a sheet, high thins them to dust |
| `partScatter` | `1` | 0.00 / 1.00 / 0.01 | random per-seed weight. One seed per cell is an even lattice however far they wander, and this opens real voids and clusters. THE randomness lever |

**PARTICLES - size and shape**

> HOW BIG, and what shape. partSize is the master size control, everything else here varies or distorts it.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partSize2` | `9` | 1.5 / 24.0 / 0.25 | px SECOND crumb layer - a whole independent seed grid unioned with the first. This is the only way to add more crumbs once the first layer saturates, because partAmount only lowers a threshold and cannot exceed what the field can deliver. A different size here also mixes crumb sizes |
| `partAmount2` | `0` | 0.00 / 6.00 / 0.05 | amount of the second layer. OFF by default: measured at every scale from 5 to 20px it REDUCES distinct crumb count (20 per scanline down to 10.6-15.2) because it fills the gaps between layer-1 crumbs and merges them rather than adding separate ones. Useful only if you want coverage rather than count |
| `partSize` | `1.75` | 1.5 / 24.0 / 0.25 | px PARTICLE SIZE. Below about 4 the crumbs stop reading as paper and turn into fine noise, whatever the coverage says. Seed spacing, crumbs come out roughly half of it. Reference crumbs are 1-4px, so 4-6 here |
| `partSizeVar` | `1` | 0.00 / 1.00 / 0.01 | per-crumb size spread. 0 makes every crumb the same size and the band reads as uniform pebbledash, high gives a mix of big and small torn pieces |
| `partRad` | `0.7` | 0.20 / 1.40 / 0.01 | kernel radius in cells, how FAT each crumb is for a given size. Above 0.5 neighbours overlap and MERGE, which is what combines them into bigger torn pieces |
| `abAmt` | `6` | 0.00 / 20.0 / 0.1 | px CHROMATIC ABERRATION of the shimmer line, at its thickest. The three channels draw at different offsets so the line itself fringes. Bounded by the line width - it can never spread into the crumb band the way the old glare did |
| `abBoost` | `15` | 0.00 / 40.0 / 0.1 | extra GLOW where the line is thickest, on the same exponential curve as the aberration. Applied as 1 + boost, so 7 is an 8x glow at the peak and 1x everywhere the line is thin |
| `abPow` | `2.8` | 0.20 / 8.00 / 0.05 | how sharply both concentrate on the thick stretches. High = only the very fattest parts fringe and bloom, and it fades to nothing elsewhere without any threshold |
| `persLean` | `35` | 0 / 200 / 1 | px how far the crumbs lean TOWARD the shimmer line, growing with distance. 0 leaves them sitting where they fell, which is what reads as plain emanation |
| `persLeanD` | `90` | 4 / 400 / 2 | px distance over which that lean reaches full. Short = only the far crumbs lean, long = the whole band leans gently |
| `persTrail` | `0.55` | 0.00 / 3.00 / 0.05 | extra vertical stretch BEHIND the front only. NOTE it MULTIPLIES partStretch - 2.1 here with partStretch 1.2 gives crumbs 3.7x taller than wide, which reads as vertical smear rather than paper. Keep the product under about 2. Equal treatment either side is what reads as emanation |
| `persAnticip` | `0.22` | 0.00 / 1.00 / 0.01 | a gathering just AHEAD of the front - material piling up before it is taken, rather than the band being only debris left behind |
| `partStretch` | `0.25` | 0.20 / 5.00 / 0.05 | vertical elongation. 1 = round, BELOW 1 SQUASHES crumbs flat and they read as dust, higher draws them out along the direction the line travels so the band reads as a trail rather than as dust sitting there |
| `partWarp` | `1.6` | 0.00 / 1.60 / 0.01 | domain warp. 0 = round blobs. High = torn fibrous edges. This is what makes them paper and not dust |
| `partWarpSc` | `2.56` | 0.20 / 4.00 / 0.02 | warp frequency in cells. Above about 1 it shreds each crumb at SUB-CRUMB scale, which reads as noise; below 1 the raggedness is on the scale of the crumb itself, which reads as torn paper |
| `partAA` | `4` | 0.20 / 4.00 / 0.05 | px edge softness in REAL pixels, held constant by fwidth at any size or warp. THE anti-pixel lever |

**PARTICLES - ABOVE the line**

> The gathering that runs AHEAD of the shimmer, over the video. Keep partUp shorter than partDown or the trail reads as a symmetric halo instead of a wake.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partUp` | `100` | 0 / 500 / 2 | px how far the crumbs reach UP into the video |
| `partDensUp` | `1` | 0.00 / 1.00 / 0.01 | crumb amount above the line, biasing partAmount |

**PARTICLES - BELOW the line (the wake)**

> The trail the shimmer has already passed through, over the black. This is the long side. Past partDown the black is mathematically clean.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partDown` | `116` | 0 / 500 / 2 | px how far they reach DOWN into the black |
| `partDensDn` | `1` | 0.00 / 1.00 / 0.01 | crumb amount below the line, biasing partAmount |

**PARTICLES - falloff curve**

> HOW DENSE at the shimmer line, and HOW IT DISSOLVES OUT. Drag the two handles. Left edge is the line itself, right edge is partUp / partDown. Top is fully dense, bottom is gone. A flat start then a steep drop keeps the crumbs packed against the line; a long shallow tail dissolves them out slowly.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|

**@curve**

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partCore` | `200` | 0 / 200 / 1 | px how far either side of the line the crumbs are PACKED - the threshold is dropped locally so they swell until they touch. This is the only way to get high density at the line; lowering partThr globally raises the tail faster and just flattens the band |
| `lineDissolve` | `1` | 0.00 / 1.00 / 0.01 | makes the shimmer DISSOLVE INTO the particles instead of being a separate stroke over them - it is multiplied by the crumb field, so it exists only where paper exists and breaks up exactly where the paper does. 0 = the old continuous line, and partOverLine goes back to letting crumbs occlude it instead |
| `partFloor` | `0.1` | 0.00 / 0.60 / 0.005 | proximity below which crumbs vanish OUTRIGHT instead of fading. Past the dense zone the survivors are sparse and half transparent, and that scatter reads as dirt on clean video - a clean end to the band beats a long dirty one. 0 restores the old faded tail |
| `partCoreAmt` | `1` | 0.00 / 1.00 / 0.01 | how hard they pack in that zone. 1 drops the local threshold to a tenth, so crumbs merge into near-solid paper. 0 removes it |

**PARTICLES - spread and randomness**

> How the band is distributed across its depth and along its length. Every constant here shows up as a stripe, which is why each one has a variation control next to it.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partClump` | `0.95` | 0.00 / 1.00 / 0.01 | how strongly crumbs gather into drifts. HIGH VALUES ARE THE PATCH CAUSE - near 1 the density swings hard in partClumpSc-sized blobs and reads as dirty patches rather than as gathering |
| `partClumpSc` | `0.014` | 0.002 / 0.080 / 0.001 | per px. Low = broad drifts, high = tight clusters |
| `partReachVar` | `1` | 0.00 / 1.00 / 0.01 | how uneven the band DEPTH is along the width. 0 = a stripe of constant thickness following the line, which is half of why it reads uniform |
| `partReachSc` | `655` | 20 / 900 / 5 | px wavelength of that unevenness. Low = the depth changes every few crumbs, high = long deep and shallow stretches |

**PARTICLES - drift and anchor**

> The idle life. The reference field holds 0.98 correlation at 0.5s and 0.78 at 4s, so this wants to be slow.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `partDrift` | `1.2` | 0.00 / 1.20 / 0.005 | how fast each seed wanders in place. HIGH VALUES READ AS NOISE JITTER, not as material - the reference field holds 0.98 correlation at 0.5s and 0.78 at 4s, so this belongs near 0.1, not near 1 |
| `partWander` | `0.85` | 0.00 / 0.90 / 0.01 | how far a seed wanders, in cells. Large = crumbs sweep past each other and merge often |
| `partAnchor` | `0.56` | 0.00 / 1.00 / 0.01 | 0 = the field STAYS PUT and the edge sweeps through it. 1 = it rides the edge, which reads as the whole layer sliding up. Leave at 0 |

**PARTICLES - colour, light and opacity**

> Reference paper is #DAD9CF. Keep partBright low and partLit high, that is what makes brightness a function of distance from the line instead of one flat tone.

| param | shipped value | legal range (min / max / step) | what it does |
|---|---|---|---|
| `paperR` | `0.6` | 0.00 / 1.00 / 0.005 | paper red. Reference #DAD9CF is 0.855 |
| `paperG` | `0.59` | 0.00 / 1.00 / 0.005 | paper green. Reference 0.851 |
| `paperB` | `0.49` | 0.00 / 1.00 / 0.005 | paper blue. Reference 0.812, the warmth is here. Lower is more yellow, higher is the reference warm grey |
| `partBright` | `0.98` | 0.00 / 2.00 / 0.01 | base crumb brightness, away from the line. Keep this LOW so partLit does the work |
| `partLit` | `2` | 0.00 / 2.00 / 0.01 | extra brightness by PROXIMITY to the line. This is what makes near crumbs bright and the far wake dim |
| `partLitW` | `4.7` | 0.10 / 6.00 / 0.05 | falloff exponent for that lighting against proximity. 1 = linear, higher confines the brightening to crumbs right against the line |
| `partOpacProx` | `1` | 0.00 / 1.00 / 0.01 | how much crumb OPACITY follows distance to the line, on top of the count thinning out. 0 leaves a crumb at the far end of the wake as solid as one against the line |
| `partOpac` | `1` | 0.00 / 1.00 / 0.01 | the crumbs OWN opacity. partLit only brightens them by proximity, this is what makes a crumb itself semi-transparent |
| `partOpacVar` | `1` | 0.00 / 1.00 / 0.01 | per-crumb variation of that opacity, keyed off the nearest seed, so some crumbs sit back |
| `partGlow` | `0.23` | 0.00 / 1.50 / 0.01 | soft halo per crumb, taken from the field just below the threshold so it follows that crumb own opacity |
| `partGlowW` | `0.72` | 0.02 / 0.95 / 0.01 | how far the halo reaches past the crumb edge. High = a broad bloom that bridges neighbouring crumbs |
| `partOverLine` | `1` | 0.00 / 1.00 / 0.01 | how much a crumb occludes the shimmer line underneath it. 0 = the line paints cleanly over every crumb, high = crumbs sit in front and break the rim up |

**no slider in the harness — value only**

| param | shipped value |
|---|---|
| `curveX1` | `0` |
| `curveY1` | `0.22127403846153845` |
| `curveX2` | `0.8450704225352113` |
| `curveY2` | `0` |

**Totals:** 102 parameters ship, 98 with a documented range, 4 without.

Parameters sitting exactly on a range endpoint in the shipped build:

- `smoothScroll` = `1` (max); `vigDepth` = `1` (max); `ridgeDrift` = `0` (min); `creepTaper` = `0.05` (min); `tintR` = `1` (max); `filmGrain` = `0` (min); `partScatter` = `1` (max); `partAmount2` = `0` (min); `partSizeVar` = `1` (max); `partWarp` = `1.6` (max); `partAA` = `4` (max); `partDensUp` = `1` (max); `partDensDn` = `1` (max); `partCore` = `200` (max); `lineDissolve` = `1` (max); `partCoreAmt` = `1` (max); `partReachVar` = `1` (max); `partDrift` = `1.2` (max); `partLit` = `2` (max); `partOpacProx` = `1` (max); `partOpac` = `1` (max); `partOpacVar` = `1` (max); `partOverLine` = `1` (max)

A knob pegged at an endpoint cannot be pushed further in that direction — if
you are retuning, that is where you will need to widen the range first.

---

### e) The JS driver

Three blocks, in source order.

#### e1. Guard, `DEFAULTS`, overrides, `HERO_T()` — `index.html:5527-5718`

The block opens with a hard guard — `index.html:5541-5543`, verbatim:

```js
(function(){
var cvEl = document.getElementById('env');
if (!cvEl || !cvEl.getContext) return;
```

`DEFAULTS` in full — `index.html:5545-5685`, verbatim:

```js
var DEFAULTS = {
  /* ---- scroll & motion ------------------------------------------------- */
  env:         0.88,   //     vh of scroll the whole envelope takes
  smoothScroll:0.24,   //     how fast the envelope chases the scrollbar.
                       //     1 = instant, no smoothing. Frame-rate independent
  ease:        1.01,   //     travel curve; >1 starts slow
  heroPar:     0.3,   //     hero drift, as a multiple of scroll
  slackBot:    206,     // px  how far below the fold the line starts
  slackTop:    62,     // px  how far past the top it overshoots at p=1
  fadeLen:     34,     // vh  scroll for the shader to fade out after p=1

  /* ---- hero & vignette ------------------------------------------------- */
  compH:       111.54, // vh  composition height — Figma 1239/1080
  mediaZoom:   0.9754, //     video zoom inside the composition
  vigTop:      105.5,  // vh  where the fade starts. 100 = exactly the fold
  vigDepth:    1,   //     0 removes the vignette completely

  /* ---- the silhouette -------------------------------------------------- */
  ridgeAmp:    54,     // px  half-amplitude of the big shape (ref ptp ~157)
  ridgeLobes:  1.1,   //     big lobes across the width
  ridgeFine:   0.44,   //     weight of the second, finer octave
  ridgeDrift:  0,  //     how fast the big shape morphs. Very slow.

  /* ---- the sway — the idle animation ----------------------------------- */
  swayAmp:     77,     // px  amplitude of the breathing
  swayLobes:   1.8,   //     lobes across the width
  swaySpeed:   0.054,  //     ~1/period. 0.08 = the reference's 12.7s cycle

  /* ---- develop: lead / lag / jump -------------------------------------- */
  creepTaper:  0.05,   //     power on the taper. Low = creep stays alive across
                       //     the whole scroll instead of only near p=0.5
  leadAmp:     65,     // px  how far a stretch runs ahead of or behind
  leadLobes:   3.25,   //     width of a leading/lagging stretch
  leadEvolve:  1.3,   //     how much the lead pattern changes across p
  lagMax:      68,    // px  how far a cell falls behind before it leaps
  jumpRate:    5.9,   //     leaps per cell over the whole scroll
  jumpCells:   7,   //     cells across the width
  jumpSnap:    0.215,   //     share of the cycle the leap takes. Small = sharp
  jumpClump:   0.6,   //     how much neighbours leap together, as a patch
  cellJitter:  0.08,   //     irregularity of the cell boundaries
  cellBlend:   0.325,   //     softness between cells. 0 = vertical cliffs

  /* ---- the white line -------------------------------------------------- */
  lineW:       4.6,    // px  core half-width
  lineBright:  0.96,   //     core brightness (additive)
  lineOff:     3,    // px  offset to the light side. Reference: 3px
  glowW:       12,     // px  glow half-width
  glowBright:  0.16,   //     glow brightness (additive)
  thickVar:    1.36,   //     how uneven the thickness is
  thickLobes:  20,    //     how often the thickness changes along the line
  thickSpeed:  0.815,   //     how fast the thickness shimmers
  warm:        0.51,   //     0 = pure white, 1 = the tint below

  /* ---- the torn edge --------------------------------------------------- */
  edgeAA:      8,   // px  width of the black's anti-aliased edge. Not a ramp
  tearAmp:     5,    // px  fine raggedness on the silhouette itself
  tearScale:   107,     // px  wavelength of that raggedness

  /* ---- the paper particles — THE ONLY BLEND ---------------------------- */
  partSize2:   9,   // px  SECOND crumb layer, its own seed grid. A whole
                       //     new population, not a re-threshold of the first
  partAmount2: 0,   //     its amount. 0 switches the layer off
  partSize:    1.75,    // px  seed spacing. Crumbs come out roughly half this
  partRad:     0.7,   //     kernel radius in cells. >0.5 lets neighbours merge
  partThr:     1.47,   //     field threshold, against a mean of ~0.3*pi*rad^2.
                       //     Graded by eye against the reference: 0.48 packs the
                       //     crumbs into a speckled mass, 0.70 separates them
                       //     into readable torn pieces
  partAA:      4,   // px  edge softness, in real pixels. THE anti-pixel lever
  partWarp:    1.6,   //     domain warp. 0 = round blobs, high = torn fibres
  partWarpSc:  2.56,   //     warp frequency, in cells. High = finer raggedness
  partDrift:   1.2,   //     how fast each seed wanders. Reference is very slow
  partWander:  0.85,   //     how far it wanders, in cells
  partUp:      100,     // px  how far the crumbs reach up into the video
  partDown:    116,     // px  how far they reach down into the black
  partDensUp:  1,   //     crumb density above the line
  partDensDn:  1,   //     crumb density below the line
  partClump:   0.95,   //     how strongly crumbs gather into drifts
  partClumpSc: 0.014,  //     per px. 0.012 -> ~80px drifts
  partAnchor:  0.56,   //     0 = field stays put (correct), 1 = rides the edge
  paperR:      0.6,  //     the paper. Reference #DAD9CF = 218,217,207
  paperG:      0.59,  //
  paperB:      0.49,  //
  partBright:  0.98,   //     overall crumb brightness
  partSizeVar: 1,   //     per-crumb size spread. 0 = every crumb identical
  partReachVar:1,   //     how uneven the band depth is across the width
  partReachSc: 655,    // px  wavelength of that unevenness
  abAmt:       6,    // px  chromatic aberration on the line at its thickest
  abBoost:     15,   //     extra glow there, on the same exponential curve
  abPow:       2.8,   //     how sharply both concentrate on the thick parts
  persLean:    35,     // px  how far crumbs lean TOWARD the shimmer line
  persLeanD:   90,     // px  distance over which that lean reaches full
  persTrail:   0.55,   //     extra vertical stretch BEHIND the front only
  persAnticip: 0.22,   //     a gathering just ahead of the front
  partStretch: 0.25,   //     vertical elongation. Crumbs streak along the
                       //     direction the line travels, so the band below
                       //     reads as a wake rather than as scattered dust
  devAmp:      345,    // px  how hard the resistance field warps the front.
                       //     0 = the old sweeping line exactly. Islands start
                       //     detaching around twice the vertical wavelength
  devScale:    210,    // px  horizontal wavelength of that field
  devAspect:   0.75,   //     vertical stretch. >1 makes tall fingers
  devDrift:    0.025,   //     slow evolution. 0 = dead static, which is the
                       //     point — the front moves, the field never does
  partCore:    200,     // px  how far the paper stays SOLID either side of the
                       //     tear before it granulates into crumbs
  partCoreAmt: 1,
  partFloor:   0.1,
  lineDissolve:1,   //     the shimmer is made OF the crumbs, not laid over
                       //     them. 0 = the old separate continuous stroke   //     proximity below which crumbs vanish outright.
                       //     Stops the far tail reading as dirt on the video   //     how solid that core is. 0 removes it entirely
  curveX1:     0,   //     the falloff curve, dragged in the panel. Handles of
  curveY1:     0.22127403846153845,   //     a cubic bezier from (0,1) at the line to (1,0) at
  curveX2:     0.8450704225352113,   //     the reach. These defaults reproduce the old
  curveY2:     0,   //     partFall 1.65 shape almost exactly
  partAmount:  4,   //     THE amount lever. Divides the threshold. Measured
                       //     covered area: 0.5 -> 0.47x, 2.0 -> 1.44x. It
                       //     compresses at the top as coverage saturates
  partScatter: 1,   //     random per-seed weight. Opens voids and clusters
                       //     in what is otherwise an even lattice of seeds
  partOverLine:1,   //     how much a crumb occludes the shimmer line it
                       //     sits on. 0 = the line paints cleanly over them
  partOpacProx:1,   //     how much crumb OPACITY follows proximity to the
                       //     line. 0 = every crumb equally solid to the edge
  tintR:       1,  //     the shimmer's colour. Measured off the TV's own
  tintG:       0.912,  //     light in hero.mp4: #B6A68D normalised. `warm`
  tintB:       0.772,  //     is still the mix from pure white toward it
  partOpac:    1,   //     the crumbs' OWN opacity, independent of the line
  partOpacVar: 1,   //     per-crumb variation of it, so they are not a sheet
  partGlow:    0.23,   //     soft halo per crumb, following its own opacity
  partGlowW:   0.72,   //     how far that halo reaches past the crumb edge
  partLit:     2,   //     extra brightness where the line lights them. High
                       //     values blow the crumbs to white and lose the beige
  partLitW:    4.7,   //     reach of that lighting, as a multiple of glowW

  /* ---- render ---------------------------------------------------------- */
  filmGrain:   0,  //     film grain over the black
  grainRate:   18,     // hz  grain refresh; 0 = static
  dither:      0.01,  //     alpha dither — kills banding
  pxBudget:    6    // Mpx rendered before upscaling. High = smooth
};
```

and everything between `DEFAULTS` and `VERT` — `index.html:5687-5718`, verbatim:

```js
var P = {};
for (var k in DEFAULTS) P[k] = DEFAULTS[k];

/* The shader runs on the harness's own numbers. env and fadeLen were briefly
   shortened here to make the envelope finish before offerings covered it; that
   is no longer even the right question, because the front is now welded to
   offerings' own top edge and takes exactly as long as offerings takes to
   arrive. Everything measured against the reference footage is left alone.

   Two deviations, both requested rather than retuned:

   heroPar 0.30 -> 0.10   the hero creeps at 10%.

   smoothScroll -> 1      no damping. Smooth scrolling is going in globally
                          later, and two smoothers in series would compound.
                          1 is the harness's own escape hatch — the loop already
                          reads >= 1 as "take window.scrollY straight" — so this
                          disables it without touching the draw code. */
P.heroPar      = 0.10;
P.smoothScroll = 1;

/* How dark the un-devoured hero gets by the end of the envelope. */
var HERO_DARK = 0.62;

/* The hand-off point, in px: where phase 1 ends and the shimmer begins. Read
   off the same --hero-travel the state loop uses, so the two cannot drift. */
function HERO_T(){
  var cs = getComputedStyle(hero);
  var t  = parseFloat(cs.getPropertyValue('--hero-travel')) || 159;
  var d  = parseFloat(cs.getPropertyValue('--hero-dwell'))  || 0;
  return (t + d)/100 * window.innerHeight;   // settle THEN dwell, then the shimmer
}
```

`hero` is declared later with `var`, so it is hoisted; `HERO_T()` is only ever
called from inside `draw()`, well after assignment.

#### e2. The driver — `index.html:6348-6692`, verbatim and complete

This is GL setup, the LUT texture, `buildVig()`, `applyCss()`, `resize()`, the
RAF loop, the `p` mapping, and the `data-off` / `visibilitychange` handoff.

```js
var cv    = cvEl;
var hero  = document.getElementById('hero');
var comp  = document.getElementById('comp');
var vigEl = document.getElementById('vig');
/* z-index 2, one above .off's 1. Two jobs: .off's opaque background can no
   longer cut into this section's exit, and this panel becomes the CURTAIN that
   hides OFFERINGS while it gets itself pinned. See both drivers. */

/* Section 2 — the front rides above its top edge. This used to read '.off',
   because OFFERINGS was section 2. It is not any more: .sec2 sits between the
   hero and it. Nothing about the shader changed here — this is what KEEPS it
   unchanged. Left pointing at .off, the front would have ridden above a section
   several thousand px further down and the hero would never have been eaten. */
var offEl = document.querySelector('.sec2') || document.querySelector('.off');
var offTopDoc = 0;
function measureOffTop(){ offTopDoc = offEl ? docTop(offEl) : 0; }
measureOffTop();
addEventListener('resize', measureOffTop, { passive: true });

/* How far the shimmer band leads section 2's top edge, in design px. CONSTANT —
   it does not ramp, and that is the fix for the last visible seam.

   Section 2 clips the canvas, so any crumb sitting below its top edge is sheared
   off along it. Crumbs reach partDown beneath the line and partReachVar lets
   that vary up to roughly double, so the lead has to be about 2.5x partDown for
   none of them to cross.

   This used to ramp 40 -> 290 over the first third of the run, on the idea that
   the gap should open small and grow. That put the lead at 40 for the one moment
   it mattered most — the shader's first frames, where the wake immediately ran
   150px past the edge and got cut. The seam was worst exactly when it was most
   visible.

   A large constant lead costs nothing to look at: the strip between the front
   and the section is filled with the shader's own black, and that black is the
   section's colour to the byte, so it is not a visible region at all. */
function HERO_GAP(){ return P.partDown * 2.5; }
var gl    = cv.getContext('webgl', { alpha:true, antialias:false, depth:false });
if (!gl){ console.warn('[line] no webgl — hero runs without the envelope'); return; }

var CURVE_N  = 256;
var curveTex = null;
var curveBuf = new Uint8Array(CURVE_N);

function curveAt(t){
  var m = 1 - t;
  return [3*m*m*t*P.curveX1 + 3*m*t*t*P.curveX2 + t*t*t,
          m*m*m + 3*m*m*t*P.curveY1 + 3*m*t*t*P.curveY2];
}
function uploadCurve(){
  var N = 1024, xs = new Float32Array(N+1), ys = new Float32Array(N+1), i;
  for (i = 0; i <= N; i++){ var b = curveAt(i/N); xs[i] = b[0]; ys[i] = b[1]; }
  var j = 0;
  for (var k = 0; k < CURVE_N; k++){
    var x = k/(CURVE_N-1);
    while (j < N-1 && xs[j+1] < x) j++;
    var span = xs[j+1] - xs[j];
    var f = span > 1e-9 ? (x - xs[j])/span : 0;
    var y = ys[j] + (ys[j+1] - ys[j])*f;
    curveBuf[k] = Math.max(0, Math.min(255, Math.round(y*255)));
  }
  if (!curveTex || !gl) return;
  gl.bindTexture(gl.TEXTURE_2D, curveTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, CURVE_N, 1, 0,
                gl.LUMINANCE, gl.UNSIGNED_BYTE, curveBuf);
}

function smootherstep(x){ return x*x*x*(x*(x*6-15)+10); }

function buildVig(){
  var stops = [];
  for (var i = 0; i <= 24; i++){
    var x = i/24;
    stops.push('rgba(0,0,0,' + (smootherstep(x)*P.vigDepth).toFixed(4) +
               ') ' + (x*100).toFixed(1) + '%');
  }
  vigEl.style.background = 'linear-gradient(to bottom,' + stops.join(',') + ')';
}

function applyCss(){
  var r = document.documentElement.style;
  /* --comp-h / --media-z / --vig-top are NOT written here. In the harness the
     hero was a bare 100vh box the shader owned; here the hero geometry comes
     from the two Figma frames through --u, and letting the shader stamp its
     own numbers over that would silently undo the state work. Only the
     envelope lengths still belong to the shader. */
  r.setProperty('--vig-top', P.vigTop + 'vh');
  r.setProperty('--env',     P.env);
  r.setProperty('--fade',    P.fadeLen);
  buildVig();
}

function compile(type, src, label){
  var s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    console.error('[line] ' + label + ':', gl.getShaderInfoLog(s));
  return s;
}

/* The harness bootstrapped itself here and reported failure into a panel
   element that does not exist in this page. Both jobs are done at the tail of
   this block instead — leaving this in ran boot() a SECOND time, which quietly
   started a second rAF loop and a second GL program on the same canvas. */

function boot(){
  // fwidth() in the particle threshold needs this. Without it the shader still
  // compiles — the #ifdef falls back to a fixed width — but crumb edges stop
  // being a constant number of pixels wide once you move partSize.
  var deriv = gl.getExtension('OES_standard_derivatives');
  if (!deriv) console.warn('[line] no OES_standard_derivatives — crumb AA is approximate');

  var prog = gl.createProgram();
  var vs = compile(gl.VERTEX_SHADER, VERT, 'vert');
  var fs = compile(gl.FRAGMENT_SHADER, FRAG, 'frag');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'a_position');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    console.error('[line] link:', gl.getProgramInfoLog(prog));
  gl.deleteShader(vs); gl.deleteShader(fs);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  var U = {};
  ['scene','prog','line','thick','ridge','sway','lead','jump',
   'part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','dev','part12','pers','ab','p2']
    .forEach(function(n){ U[n] = gl.getUniformLocation(prog, 'u_' + n); });

  // The falloff curve lives in a 256x1 LUMINANCE texture rather than being
  // solved per pixel. Newton-solving a bezier for y-of-x in the fragment
  // shader would cost ~50 ops on every one of several million pixels, to
  // evaluate something that only changes when a handle is dragged.
  curveTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, curveTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_curve'), 0);
  uploadCurve();

  var pxScale = 1, start = performance.now(), raf = 0;
  // Smooth scroll. smoothY chases window.scrollY instead of the shader reading
  // it raw, so the envelope eases rather than tracking the wheel one-to-one.
  //
  // Damped frame-rate INDEPENDENTLY: a flat per-frame lerp of 0.24 settles
  // twice as fast on a 120Hz display as on 60Hz, so the feel would change with
  // the monitor. 1 - (1-k)^(dt*60) gives the same settling time everywhere.
  //
  // This does not break the no-accumulated-state rule: the shape is still a
  // pure function of p, and p is still a pure function of smoothY. Only the
  // POSITION lags - scrolling back up retraces the identical silhouette.
  var smoothY = null, lastT = 0;
  var heroOff = false;

  function resize(){
    var cssW = cv.clientWidth  || window.innerWidth;
    var cssH = cv.clientHeight || window.innerHeight;
    var dpr  = Math.min(window.devicePixelRatio || 1, 2);
    var rw = Math.max(1, Math.round(cssW*dpr));
    var rh = Math.max(1, Math.round(cssH*dpr));
    var k  = Math.min(1, Math.sqrt(P.pxBudget*1e6 / Math.max(1, rw*rh)));
    var w  = Math.max(1, Math.round(rw*k));
    var h  = Math.max(1, Math.round(rh*k));
    if (cv.width !== w || cv.height !== h){
      cv.width = w; cv.height = h;
      gl.viewport(0, 0, w, h);
    }
    pxScale = w/Math.max(cssW, 1);
  }

  function draw(now){
    resize();
    var s  = pxScale;
    var vh = window.innerHeight;

    // Scroll is read here rather than in a listener, so it lands on the same
    // frame as the render — scrubbed, and fully reversible.
    if (smoothY === null) smoothY = SY.y;
    var dt = lastT ? Math.min((now - lastT)/1000, 0.1) : 1/60;
    lastT  = now;
    var sk = P.smoothScroll >= 1 ? 1
           : 1 - Math.pow(1 - Math.max(P.smoothScroll, 0.001), dt*60);
    /* SY.y, not window.scrollY. P.smoothScroll is 1 so sk is 1 and this is a
       straight take — the damping the harness could do itself is deliberately
       off, because SY has already done it and two smoothers in series compound.
       That is exactly what the note on P.smoothScroll anticipated. */
    smoothY += (SY.y - smoothY) * sk;

    /* The front RIDES SECTION 2, HERO_GAP design px ahead of it.

       Section 2 rises at normal scroll speed and the shimmer sits just above
       its top edge the whole way up, so the black between them is always
       exactly HERO_GAP deep and section 2's own background continues straight
       out of it. That strip is the gap you see when the effect starts, and the
       black overtakes it and eats the hero as the pair travel up.

       What this replaces is only WHERE the front is. Every look parameter is
       the harness's own and untouched — an earlier pass anchored the front like
       this and ALSO threw away ease and the taper, which desynced everything
       downstream of p from the visible boundary and is what made it look wrong.
       p is derived from the same quantity the front is, so the creep taper, the
       jump sawtooth and the lead/lag all stay in step with it.

       env no longer sets the duration; section 2's own rise does, which is the
       point of welding them. ease still shapes p. */
    /* Derived from the eased value against the cached layout top rather than
       read off the rect, so the front rides where section 2 APPEARS to be, not
       where the raw scrollbar says it is. Reading the rect here would weld the
       shimmer to native scroll while the section it rides is eased — the two
       would separate by exactly the smoothing lag. */
    var offTop = offEl ? (offTopDoc - smoothY) : vh;
    var frontY = offTop - HERO_GAP()*(hero.clientWidth/1920);
    var raw    = Math.min(1, Math.max(0, 1 - frontY/vh));
    var p      = Math.pow(raw, P.ease);


    // Travel. The margins have to clear the WHOLE construction, not just the
    // line: the crumbs reach partDown below it and partUp above, the
    // silhouette is ragged by tearAmp, and a stretch can run leadAmp ahead or
    // lagMax behind. The lead/lag terms used to be left out because the old
    // taper had squashed them to nothing by the time p reached either end;
    // with creepTaper holding them alive much closer to the ends they have to
    // be carried in the margins or a lagging stretch shows a sliver near p=1.
    // devAmp warps the front by +/- half its value, so the sweep has to clear
    // that too or the last islands never close at p=1.
    var creep = (P.leadAmp + P.lagMax)*0.6 + P.devAmp*0.5;
    var below = (P.slackBot + P.ridgeAmp + P.tearAmp + P.partDown + creep)*s;
    var above = (P.slackTop + P.ridgeAmp + P.tearAmp + P.partUp  + creep)*s;
    /* Straight onto the front's own row. gl_FragCoord has y=0 at the BOTTOM of
       the canvas, so a boundary at canvas row frontC sits (cssH - frontC) up.

       The harness's above/below margins are computed just above and are NOT
       applied. They existed to guarantee a free-running front cleared the whole
       construction at both ends of its sweep; this front is pinned to a real
       edge instead, and displacing it by a margin would unpin it from the very
       thing it is welded to. */
    var base  = (vh - frontY)*s;


    var t = ((now - start)/1000) % 1200;

    var alpha = 1;
    if (raw >= 1 && P.fadeLen > 0)
      alpha = 1 - Math.min(1, Math.max(0, (-frontY)/(P.fadeLen*vh)));

    var off = (raw >= 1 && alpha <= 0);
    if (off !== heroOff){ heroOff = off; hero.setAttribute('data-off', off ? '1' : '0'); }

    /* Phase 2. The panel has released by now and would otherwise scroll away at
       100%; pushing it back down by (1 - heroPar) of the distance leaves it
       creeping up at heroPar instead.

       The panel is position:fixed for the whole of phase 2 (see the CSS note),
       so this is not a correction against anything — it IS the motion. Hence
       heroPar directly, negative, rather than the (1 - heroPar) push-back the
       in-flow version needed.

       RAW scrollY, never the damped copy: this is the hero's position, and it
       should sit where the scroll actually is rather than where the eased value
       is still catching up to. Driving it from smoothY made it drift after the
       wheel stopped.

       The veil is separate and free to ride the eased progress, because nothing
       is registered against it. It is the part of the hero the black has NOT
       reached yet losing its light. */
    /* Was RAW scrollY on the grounds that this is the hero's own position and
       should sit where the scrollbar is. That was right when nothing else was
       eased; now that the front and section 2 both ride SY, raw here would make
       the hero creep at a different rate to the thing eating it. One value. */
    var creepY = Math.max(0, smoothY - HERO_T());
    hero.style.setProperty('--hero-creep', (-creepY*P.heroPar).toFixed(2) + 'px');
    hero.style.setProperty('--hero-dark',  (raw*HERO_DARK).toFixed(4));

    gl.uniform4f(U.scene, cv.width, cv.height, t, base);
    gl.uniform4f(U.prog,  p, alpha, P.grainRate, P.dither);
    gl.uniform4f(U.line,  P.lineW*s, P.lineBright, P.glowW*s, P.glowBright);
    gl.uniform4f(U.thick, P.thickVar, P.thickLobes, P.thickSpeed, P.lineOff*s);
    gl.uniform4f(U.ridge, P.ridgeAmp*s, P.ridgeLobes, P.ridgeDrift, P.ridgeFine);
    gl.uniform4f(U.sway,  P.swayAmp*s, P.swayLobes, P.swaySpeed, P.warm);
    gl.uniform4f(U.lead,  P.leadAmp*s, P.leadLobes, P.leadEvolve, P.cellJitter);
    gl.uniform4f(U.jump,  P.lagMax*s, P.jumpRate, P.jumpCells, P.jumpSnap);
    // Everything measured in px scales by the device ratio so a crumb is the
    // same physical size on a retina display; partAA is already in real device
    // pixels via fwidth, so it must NOT be scaled. partClumpSc is per px, so
    // it divides rather than multiplies.
    gl.uniform4f(U.part1, P.partSize*s, P.partRad, P.partThr, P.partAA);
    gl.uniform4f(U.part2, P.partWarp, P.partWarpSc, P.partDrift, P.partWander);
    gl.uniform4f(U.part3, P.partUp*s, P.partDown*s, P.partDensUp, P.partDensDn);
    gl.uniform4f(U.part4, P.partBright, P.partLit, P.partLitW, P.partAnchor);
    gl.uniform4f(U.part5, P.partClump, P.partClumpSc/s, P.tearAmp*s, P.tearScale*s);
    gl.uniform4f(U.part6, P.paperR, P.paperG, P.paperB, P.edgeAA*s);
    gl.uniform4f(U.part7, P.filmGrain, P.cellBlend, P.jumpClump, 0);
    gl.uniform4f(U.part8, P.partGlow, P.partGlowW, P.partOpac, P.partOpacVar);
    gl.uniform4f(U.part9, P.creepTaper, P.partSizeVar, P.partReachVar, P.partReachSc*s);
    gl.uniform4f(U.part10, P.partOverLine, P.partScatter, P.partStretch, P.partAmount);
    gl.uniform4f(U.part11, P.partCore*s, P.partCoreAmt, P.partFloor, P.lineDissolve);
    gl.uniform4f(U.dev,   P.devAmp*s, P.devScale*s, P.devAspect, P.devDrift);
    gl.uniform4f(U.part12, P.partOpacProx, P.tintR, P.tintG, P.tintB);
    gl.uniform4f(U.pers,   P.persLean*s, P.persLeanD*s, P.persTrail, P.persAnticip);
    gl.uniform4f(U.ab,     P.abAmt*s, P.abBoost, P.abPow, 0);
    gl.uniform4f(U.p2,     P.partSize2*s, P.partAmount2, 0, 0);

    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    /* Phase 1 is 159vh during which this shader contributes NOTHING — p is 0,
       the front is still below the viewport and every fragment discards. It
       would still pay for a full-screen pass at pxBudget Mpx on every frame of
       the whole settle. Clearing and skipping the draw is safe because the
       canvas is transparent by construction, not by what was last drawn: the
       same is true once alpha has reached 0 past the fade. */
    if (p > 0 && alpha > 0) gl.drawArrays(gl.TRIANGLES, 0, 3);


    raf = requestAnimationFrame(draw);
  }

  raf = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'visible'){ if (!raf) raf = requestAnimationFrame(draw); }
    else if (raf){ cancelAnimationFrame(raf); raf = 0; }
  });
  window.addEventListener('resize', resize);
}

applyCss();
boot();
/* boot() builds the curve texture from whatever P holds at the time, so the
   re-upload only matters if P is edited afterwards. Kept because the harness
   needed it and the ordering trap is easy to reintroduce. */
uploadCurve();
})();
```

#### e3. Reading the driver — what drives what

**GL context.** `cv.getContext('webgl', { alpha:true, antialias:false, depth:false })`.
If it fails the block `return`s and the hero simply runs without the envelope.
Blending is `gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)` —
**premultiplied alpha**. That is what makes the additive line a true add over the
video rather than a lerp toward white. `OES_standard_derivatives` is requested;
without it the `#ifdef` fallbacks take over — `gy = 1.0` (`index.html:5955`) and
`pw = 0.06 * max(u_part1.w, 0.10)` (`index.html:6120`, and again for the second
crumb layer at `index.html:6192`), i.e. `0.06 * max(partAA, 0.10)` and not
`0.06 * partAA` — and
crumb AA stops being a constant number of pixels.

**Geometry.** One buffer, `[-1,-1, 3,-1, -1,3]`, `STATIC_DRAW`, attribute location
0, three vertices. Nothing is ever re-uploaded.

**The only texture.** `curveTex`, `CURVE_N = 256` × 1, `gl.LUMINANCE`,
`UNSIGNED_BYTE`, `LINEAR/LINEAR`, `CLAMP_TO_EDGE` on both axes,
`gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)`, bound to `gl.TEXTURE0` and wired with
`gl.uniform1i(gl.getUniformLocation(prog, 'u_curve'), 0)`. There is no FBO, no
render target, no readback anywhere in this subsystem — one pass, straight to the
default framebuffer.

**No seed or noise textures.** Every field — `hash11`, `hash21`, `hash22`,
`noise` (quintic), `fbm` (5 octaves, gain 0.5, lacunarity 2.03, offset
`vec2(17.0, 9.2)`), `devField` (4 octaves, gain 0.34, lacunarity 2.11, offset
`vec2(7.3, 3.9)`, normalised `/0.927`), `grainHash` — is computed in the shader.

**The curve LUT.** `curveAt(t)` evaluates a cubic bezier from (0,1) to (1,0) with
handles `(curveX1, curveY1)` and `(curveX2, curveY2)`. `uploadCurve()` samples it
at 1025 points, then resamples y-of-x into the 256-entry `Uint8Array` by walking
the x array, and uploads. It is called once inside `boot()` and once again after
`boot()` returns — the second call is a no-op unless `P` was edited afterwards,
and is kept only because the ordering trap (`boot()` builds the texture from
whatever `P` holds at the time) is easy to reintroduce.

**`buildVig()`** writes an inline `linear-gradient(to bottom, …)` onto `#vig` with
25 stops at `i/24`, each `rgba(0,0,0, smootherstep(x) * vigDepth)` to 4 decimals
and a position `(x*100)` to 1 decimal. `smootherstep(x) = x*x*x*(x*(x*6-15)+10)`.

**`applyCss()`** writes only three custom properties, to
`document.documentElement.style`: `--vig-top` (`P.vigTop + 'vh'`), `--env`
(`P.env`), `--fade` (`P.fadeLen`), then calls `buildVig()`. It deliberately does
NOT write `--comp-h`, `--media-z` — the hero geometry comes from the two Figma
frames through `--u`, and stamping the shader's own numbers over it would undo the
state work.

**`resize()`**, every frame, before anything else:

```
cssW = cv.clientWidth  || window.innerWidth
cssH = cv.clientHeight || window.innerHeight
dpr  = min(devicePixelRatio || 1, 2)
rw   = round(cssW*dpr),  rh = round(cssH*dpr)
k    = min(1, sqrt(pxBudget*1e6 / (rw*rh)))       // pxBudget = 6 Mpx
w    = round(rw*k),      h  = round(rh*k)
cv.width/height and gl.viewport only touched when they actually change
pxScale = w / max(cssW, 1)
```

`pxScale` is the `s` every px-denominated parameter is multiplied by on upload.

**How `p` is computed.** This is the one structural change from the harness.

```
smoothY += (SY.y - smoothY) * sk         // sk = 1 because P.smoothScroll = 1
offTop  = offTopDoc - smoothY            // .sec2's top, in eased viewport coords
frontY  = offTop - HERO_GAP() * (hero.clientWidth / 1920)
raw     = clamp(1 - frontY/vh, 0, 1)
p       = pow(raw, P.ease)               // ease = 1.01
base    = (vh - frontY) * s              // straight onto the front's own row
alpha   = raw >= 1 ? 1 - clamp((-frontY)/(P.fadeLen*vh), 0, 1) : 1
```

`offTopDoc = docTop(.sec2)` is cached at startup and refreshed on `resize`, so the
front rides where section 2 *appears* to be under the eased scroll value, not
where the raw scrollbar says. `HERO_GAP()` is scaled by `hero.clientWidth/1920`,
converting design px to CSS px. `gl_FragCoord` has y=0 at the bottom, so a
boundary at canvas row `frontC` sits `(cssH - frontC)` up — hence `base = (vh -
frontY)*s`.

The harness `below`/`above` margins are still computed in the shipped `draw()`:

```
creep = (leadAmp + lagMax)*0.6 + devAmp*0.5
below = (slackBot + ridgeAmp + tearAmp + partDown + creep)*s
above = (slackTop + ridgeAmp + tearAmp + partUp  + creep)*s
```

and then **deliberately not applied** — they exist to let a free-running front
clear the whole construction at both ends of its sweep, and this front is pinned
to a real edge instead. The harness's own mapping, for comparison
(`shader.html:1402-1424`), is
`span = max(1, env*vh)`, `raw = clamp(smoothY/span, 0, 1)`,
`base = -below + (cv.height + above + below)*p`,
`alpha = 1 - clamp((smoothY - span)/(fadeLen*vh), 0, 1)`.

**What the loop publishes each frame**, before the uniform block:

```js
hero.style.setProperty('--hero-creep', (-creepY*P.heroPar).toFixed(2) + 'px');
hero.style.setProperty('--hero-dark',  (raw*HERO_DARK).toFixed(4));
```

with `creepY = max(0, smoothY - HERO_T())`. `--hero-creep` is negative, so
`.hero__panel` — which is `position:fixed` for the whole page — is pushed *up* at
10% of the post-handoff scroll. `--hero-dark` runs 0 → 0.62 and drives the flat
black veil on `.hero__panel::after`.

**`data-off` handoff.** `off = (raw >= 1 && alpha <= 0)`. On a transition,
`hero.setAttribute('data-off', off ? '1' : '0')`, and CSS
`.hero[data-off="1"]{visibility:hidden;}` retires the hero. It is set only once
the envelope has finished AND faded, because before that the hero is the thing
being devoured and must stay visible under the canvas.

**Draw gating.** `if (p > 0 && alpha > 0) gl.drawArrays(gl.TRIANGLES, 0, 3);` —
`gl.clearColor(0,0,0,0)` and `gl.clear()` still run every frame. Phase 1 is
159vh + 45vh dwell during which this shader contributes nothing; skipping the draw
is safe because the canvas is transparent by construction.

**`visibilitychange`** cancels the RAF when hidden and restarts it when visible;
`resize` is also bound to `window`.

**Startup order at the tail of the block** (`index.html:6686-6692`):
`applyCss(); boot(); uploadCurve();`. The harness's own self-bootstrap inside
`boot()` was removed — leaving it in ran `boot()` a second time, starting a second
RAF loop and a second GL program on the same canvas.

#### e4. Phase 1, which hands off to phase 2 — `index.html:5300-5525`

Phase 2 does not own the first 159vh. `HERO — state 1 settles into state 2` runs
Figma `501:2838 → 501:2748` over `--hero-travel: 159` vh, then `--hero-dwell: 45`
vh of dead scroll, and only then does `HERO_T()` place the shimmer's origin.
Numbers that matter to the handoff:

- progress `raw = (SY.y - heroTop)/travel`, clamped; `travel = --hero-travel/100 *
  innerHeight`, re-measured on `resize`; `heroTop = docTop(hero)`.
- easing `bezier(0.35, 0.54, 0.29, 0.98)`, solved by **bisection, 24 iterations**
  (Newton divides by ~0 at t=0 when x1 = 0).
- three moving layers only. Media delta `hx 0.375, hy -0.362, hr -5.28994,
  hsx 1.1365475, hsy 1.1359365` about the shared centre; roundframe `rx 0.2216,
  ry 0.2202, rr -111.1961, rs 4.440330`; plus frame `px 0.0001, py 0.0010,
  pr -42.9411, ps 3.091265` about their own centres.
- `ORN_LAG = 0.22` — the plus frame runs on a clock compressed to `p/(1 - 0.22)`
  so it lands early; the roundframe uses the full run.
- `SPIN_ROUND = -2`, `SPIN_PLUS = +1` whole turns added back on top of Figma's
  mod-360 rotation.
- HUD lens on the two ornaments: `HUD_BLUR = 2.2`, `HUD_CA = 1.6`, `HUD_WARP = 12`,
  all scaled by `k = 1 - EASE(p)` and detached entirely (`filter:none`) once
  `k <= 0.004`. `#heroRound` does not exist in this document, so every access is
  null-guarded.
- `plusPath.setAttribute('stroke-width', (1/ps).toFixed(5))` — a presentation
  attribute, not CSS, so it is unambiguously user units under the transform.
- Under `prefers-reduced-motion: reduce`, `p = 1` unconditionally: the hero lands
  settled and never scrubs.

Phase 1 writes `--hx --hy --hr --hsx --hsy` on `#heroMedia`, `--rx --ry --rr --rs`
on `#heroRound`, `--px --py --pr --ps` on `#heroPlus`. Phase 2 touches none of
them. The only shared quantity is `--hero-travel` / `--hero-dwell`, which both
read off the `.hero` rule so they cannot drift.

### f) Minimum DOM and minimum CSS to host it

`SHADER.md:30-42` gives the minimum DOM, verbatim:

```html
<section class="hero" id="hero">
  <div class="hero__comp" id="comp">
    <div class="hero__media">
      <video class="hero__bg" src="…/hero.mp4" autoplay muted loop playsinline></video>
    </div>
    <div class="hero__vig" id="vig" aria-hidden="true"></div>
  </div>
</section>

<div class="pin" id="pin"></div>      <!-- scroll room, no content -->
<section class="black">…</section>     <!-- 130vh of flat black -->

<canvas id="env"></canvas>             <!-- fixed, full viewport, on top -->
```

and `SHADER.md:51-79` the minimum CSS, verbatim:

```css
.hero{ position:fixed; inset:0; overflow:hidden; z-index:0; background:#000 }
.hero[data-off="1"]{ visibility:hidden }   /* JS sets this past p=1 */

.hero__comp{
  position:absolute; top:0; left:0;
  width:100%; height:var(--comp-h);
  transform:translate3d(0, calc(-1 * var(--hero-y)), 0);
  will-change:transform;
  overflow:hidden;
}
.hero__media{
  --mw: max(100vw, calc(var(--comp-h) * var(--ar)));
  --mh: max(var(--comp-h), calc(100vw / var(--ar)));
  position:absolute; left:50%; top:50%;
  width:var(--mw); height:var(--mh);
  transform:translate(-50%,-50%) scale(var(--media-z));
}
.hero__bg{ position:absolute; inset:0; width:100%; height:100%;
           object-fit:cover; object-position:center; pointer-events:none }
.hero__vig{ position:absolute; left:0; right:0; top:var(--vig-top); bottom:0;
            pointer-events:none }

.pin{ position:relative; pointer-events:none;
      height:calc((var(--env) * 100 + var(--fade)) * 1vh) }

.black{ position:relative; z-index:1; height:130vh; background:#000 }

#env{ position:fixed; inset:0; width:100%; height:100%;
      display:block; pointer-events:none; z-index:2 }
```

#### What is wrong with that, measured against index.html

`SHADER.md` describes the **harness**, and five things in it are false of the
shipped page. Where they disagree I trust `index.html`, because it is the code
that runs and `SHADER.md` is dated to the harness (`shader.html` and `SHADER.md`
share a timestamp; `index.html` is five days newer).

| SHADER.md says | index.html does | why |
|---|---|---|
| `#pin` is required, and five IDs total | there is **no `#pin`** and no `#env`/`#fade` CSS consumer | the front is welded to `.sec2`'s top edge, so `.sec2` rising *is* the duration. `--env` and `--fade` are still written to `:root` by `applyCss()` and read by nothing — dead writes |
| `.black` — 130vh of flat `#000` | `.sec2` (`height:100vh`, `z-index:2`) then `.off` (`z-index:1`, `background:#141414`) | the devoured region hands off to a `#141414` section, which is why the shader floors its black at `vec3(0.078431)` instead of 0 |
| `.hero{ position:fixed; inset:0 }` | `.hero` is a tall scroll section, `height:calc((159 + 45 + 100) * 1vh)`; `.hero__panel` is the fixed 100vh viewport | the panel is fixed for BOTH phases so there is no sticky release to mistime and nothing for the creep to fight |
| `--comp-h`, `--media-z`, `--ar` written by `applyCss()`, `--hero-y` by `draw()` | `applyCss()` writes only `--vig-top`, `--env`, `--fade`; the composition is sized off `--u` and `--video-ar`; the creep is `--hero-creep` on `.hero`, consumed by `.hero__panel` | the two Figma states own the hero geometry; the shader must not stamp over it |
| `#env{ … z-index:2 }`, above everything | `#env` carries **no z-index**; it is clipped by `.sec2` purely because it precedes it in source order | an earlier version lifted it and clipped with `inset()`, which drew a hard full-width horizontal edge across the hero |

One further stale claim is inside `index.html` itself: the `#env` comment at
`index.html:183-192` says the canvas and section 2 "share one fill (#000)". They
do not — `.sec2__panel` and `.off` are both `#141414`, and so is the shader's
floor. The *code* is consistent; the *comment* is stale.

#### The corrected minimum, verbatim from index.html

DOM — `index.html:3950-3967`:

```html
<section class="hero" id="hero">
 <div class="hero__panel">

  <div class="hero__comp" id="comp">
    <div class="hero__media" id="heroMedia">
      <video class="hero__bg" src="assets/video/hero.mp4"
             autoplay muted loop playsinline preload="auto"></video>

      <!-- covers the logo morphing inside the TV; welded to the video, not the viewport -->
      <div class="tv" aria-hidden="true">
        <img class="tv__mark"    src="assets/svg/tv-logo.svg"      alt="">
        <img class="tv__glow"    src="assets/svg/tv-logo-glow.svg" alt="">
        <img class="tv__panel-a" src="assets/svg/tv-panel-a.svg"   alt="">
        <img class="tv__panel-b" src="assets/svg/tv-panel-b.svg"   alt="">
      </div>
    </div>
    <div class="hero__vig" id="vig" aria-hidden="true"></div>
  </div>
```

The type block and the plus frame sit in between and belong to phase 1, not to
the shader. The panel and the section then close, and the canvas follows —
`index.html:4041-4047`:

```html
 </div>
</section>

<!-- The shimmer/devour canvas. Placed HERE and nowhere else: being before the
     next section in source order is what puts it behind that section, which is
     what clips it. -->
<canvas id="env" aria-hidden="true"></canvas>
```

The only element the shader itself *requires* out of that is `#env`, `#hero`,
`#vig`, and something matching `.sec2` (falling back to `.off`). `#comp` is
fetched at `index.html:6350` and never used again — dead in the shipped block,
left over from the harness where it carried `--hero-y`. `#heroMedia` and
`#heroPlus` belong to phase 1, not to the shader.

CSS. The tokens first — `index.html:29-34`:

```css
:root{
  /* One design pixel. The whole hero is authored in Figma's 1920px space and
     scaled from this single unit, so every measurement below is the literal
     number read off the Figma node. JS refines it to clientWidth so a vertical
     scrollbar (once more sections land) can't push --u out of sync. */
  --u: calc(100vw / 1920);
```

`index.html:71-74`:

```css
  /* hero.mp4 is 3832x2164 — NOT the 1920x1083 of the Figma still. The overlay
     box below is driven off this, so replacing the clip means updating it. */
  --video-ar: 1.770795;
}
```

The hero scene — `index.html:95-126`:

```css
/* Figma: 'hero frame' 1920x1080, clipsContent = true.
   isolation:isolate reproduces the frame boundary so every mix-blend-mode
   child composites against the video below it and nothing outside the hero. */
/* The hero is now a SCROLL SCENE. Figma 'hero frame state 1' (501:2838) settles
   into 'hero frame state 2' (501:2748); both are 1920x1239 with the 100vh line
   at y=1080. Only three layers actually move — the video box, the roundframe
   and the plus frame. Every other element is at identical coordinates in the
   two frames and simply sits still while they travel.

   --hero-travel is the single source of truth for how long that takes. The
   scroll loop reads it off this rule rather than carrying its own copy, so the
   section height and the progress denominator cannot drift apart. 250 = the
   settle advances at 63% of normal speed, so it spends 100/0.63 = 159vh of
   scroll. */
.hero{
  --hero-travel:159;
  /* Dead scroll between the state settle finishing and the shimmer starting.
     Nothing moves through it — the hero just sits at state 2. It exists because
     the two phases butting straight up against each other read as a stumble:
     the eye is still following the settle when the front appears. It also gives
     the creep somewhere to begin from rest rather than from the tail of the
     previous motion. */
  --hero-dwell:45;
  position:relative;
  width:100%;
  /* travel (state 1 -> state 2) + one viewport for the panel. Nothing is
     reserved for the envelope: the shader is scoped to the hero now, so the
     next section simply rises over it on the normal hand-off instead of having
     to wait for the effect to finish. No gap between the sections. */
  height:calc((var(--hero-travel) + var(--hero-dwell) + 100) * 1vh);
  background:#000;
}
```

The pinned panel and the creep — `index.html:127-151`:

```css
/* The pinned viewport. Everything that used to live on .hero is here now: this
   is the 1920x1080 frame boundary, and isolation:isolate reproduces it so every
   mix-blend-mode child composites against the video below it and nothing
   outside the hero. */
.hero__panel{
  position:fixed; top:0; left:0;
  width:100%;
  height:100vh;
  min-height:calc(560 * var(--u));
  overflow:hidden;
  isolation:isolate;
  background:#000;
}

/* ---- phase 2: the shader envelope --------------------------------------
   Once the state animation lands, the sticky panel releases and would scroll
   away at 100% like any other section. Pushing it back DOWN by (1 - heroPar)
   of the distance travelled leaves it creeping up at heroPar instead, without
   taking it out of flow or pinning it again. Offerings below is untouched and
   still rises at full speed, so it closes on the hero and overlaps it — which
   is what sells the hero being left behind rather than merely moving slowly.

   Written by the shader's draw loop, so it lands on the same frame as the
   render and cannot tear against the envelope. */
.hero__panel{transform:translateY(var(--hero-creep, 0px));}
```

The veil and the retire — `index.html:169-181`:

```css
/* The part of the hero the black has NOT reached yet, losing its light. A flat
   veil and not filter:brightness(), because the shimmer line is drawn on the
   canvas ABOVE this and brightness would crush that too. */
.hero__panel::after{
  content:'';
  position:absolute; inset:0;
  background:#000;
  opacity:var(--hero-dark, 0);
  pointer-events:none;
}
/* set once the envelope has finished AND faded — before that the hero is still
   the thing being devoured and has to stay visible under the canvas */
.hero[data-off="1"]{visibility:hidden;}
```

The canvas — `index.html:183-198`:

```css
/* The shader canvas: fixed, full viewport, and BEHIND section 2 by plain source
   order — it sits before that section in the DOM and carries no z-index, like
   everything else in this file.

   Section 2 is what clips it, and that is the point rather than a limitation.
   The two now share one fill (#000), so the section's top edge cuts the shader
   off invisibly and the effect reads as emerging upward out of it. There is no
   artificial cut line any more: an earlier version lifted this above everything
   and clipped it with inset(), which put a hard full-width horizontal edge
   across the hero wherever that clip landed. */
#env{
  position:fixed; inset:0;
  width:100%; height:100%;
  display:block;
  pointer-events:none;
}
```

The vignette — `index.html:200-210`:

```css
/* The vignette, on the shader's own geometry rather than a re-derived one:
   --vig-top is written by applyCss() straight from P.vigTop, and buildVig()
   fills it with the same 25-stop smootherstep ramp the harness uses. Guessing
   at this from the Figma band put it in a different place and the bottom of
   the frame did not match. */
.hero__vig{
  position:absolute; left:0; right:0;
  top:var(--vig-top, 105.5vh);
  bottom:0;
  pointer-events:none;
}
```

The composition — `index.html:212-221`:

```css
/* ------------------------------------------------------------ composition ---
   The Figma frame is 1239 tall against a 100vh line at 1080, so the design runs
   159 design px PAST the fold — the band the video keeps filling once the frame
   extends beyond it. Floored at 100vh so a viewport taller than 16:9 can never
   leave the composition short of the panel it sits in. */
.hero__comp{
  position:absolute; left:0; top:0;
  width:100%;
  height:max(calc(1239 * var(--u)), 100vh);
}
```

The media box — `index.html:223-273`:

```css
/* ---------------------------------------------------------------- media ---
   The video and the TV-screen overlay live in ONE box that is exactly the
   object-fit:cover rectangle. Because the box carries the video's own aspect
   ratio, the overlay can be positioned as a plain % of it and will stay welded
   to the TV at every viewport size — which a % of the *hero* could never do,
   since cover crops a different amount on each axis as the aspect changes.

   cover math: width must satisfy w >= 100vw AND w/ar >= 100vh. */
/* State 2 (501:2749) puts the video box at 2404x1357 @ (-242,-59) inside the
   1920x1239 frame — dead centre, so it reduces to a centred box and the state
   transform below only ever has to scale and spin it about its own middle.

   Width is the max of the design box and the two cover terms; height is DERIVED
   from it rather than max'd independently, because two independent max() calls
   can each pick a different branch and silently break the aspect ratio — which
   would unweld the .tv overlay. */
.hero__media{
  --mw: max(calc(2404 * var(--u)), 100vw, calc(100vh * var(--video-ar)));
  --mh: calc(var(--mw) / var(--video-ar));
  position:absolute;
  left:50%; top:50%;
  width:var(--mw);
  height:var(--mh);
  /* one design px of the 1920x1083 still that the overlay was drawn against.
     A pure fraction of the box, so it survives the box changing size. */
  --tvu: calc(var(--mw) * 0.00051665);

  /* State 1 -> state 2, written by the scroll loop. The defaults ARE state 2,
     so the settled hero is correct before a single frame has run.

     Both frames' relativeTransform matrices reduce to a delta about the shared
     centre. s2's centre is (960,619.5) — the exact middle of the frame — and
     s1's works out to (984.375,619.138), so the whole move is a 1.1365x zoom
     and a 5.29deg spin with a 24px nudge, not a reposition. Rotating about the
     centre rather than the top-left is what lets one transform cover both. */
  --hx:0; --hy:0; --hr:0; --hsx:1; --hsy:1;
  transform:
    translate(-50%,-50%)
    translate(calc(var(--hx) * var(--u)), calc(var(--hy) * var(--u)))
    rotate(calc(var(--hr) * 1deg))
    scale(var(--hsx), var(--hsy));
}

/* Figma: 'Frame 1820556622 1' 1920x1083, IMAGE fill scaleMode=FILL.
   Swapped for the kling 62 render per brief. */
.hero__bg{
  position:absolute; inset:0;
  width:100%; height:100%;
  object-fit:cover; object-position:center;
  pointer-events:none;
}
```

What the front rides, and what clips the canvas — `index.html:888-922`:

```css
.sec2{
  position:relative;
  /* Figma's 48, used as-authored now the real NeueBit is embedded.
     Unitless because every use multiplies it by --u. */
  --s2-fs:48;
  /* NO background here — it lives on .sec2__panel alone, and only there.
     518:4553's fill is still #141414, it is just painted one element in.
     The panel is the curtain: it fades and then hides to hand the screen to
     OFFERINGS. With a second opaque box on the SECTION at z-index 2, hiding the
     panel revealed nothing at all — the section's own background went on
     covering offerings and the screen stayed black. One black, on the thing
     that fades. The section's tail is covered by .off's background, which sits
     under it and is the same colour. */
  /* One viewport, full stop. The driver no longer writes this — the section
     used to be 100vh plus the distance the slow stretch owed back, and both
     that stretch and the arithmetic behind it are gone. */
  height:100vh;
}
/* The 1920x1080 frame itself. clipsContent on 518:4553, and that clip is load
   bearing twice: it shears the fixed shader canvas along this section's top
   edge (the reason #env sits before it in source order), and it cuts the
   bottom foreground pair, which Figma runs 9.5px past the frame on purpose. */
.sec2__panel{
  position:relative;
  height:100vh;
  /* Sticky, and the compositor handles it — that is the whole point. It holds
     the panel against the scroll in the same frame as the scroll, so script is
     left writing only the slow creep on top. See the driver. */
  position:sticky;
  top:0;
  overflow:hidden;
  isolation:isolate;
  background:#141414;
  will-change:transform;
}
```

`index.html:997`:

```css
.sec2{ z-index:2; }   /* above .off — see the drivers */
```

And the section the black hands off to — `index.html:1014-1028`:

```css
.off{
  position:relative;
  /* Clears #env, exactly as .sec2's own z:1 does. Without it this section
     paints UNDER the fixed shader canvas, and the canvas is opaque black over
     the stretch just after section 2 — which is what the long "gap" between the
     two sections actually was. Not dead scroll: the whole composition was
     already there, mid-rise, behind the envelope. Proved by hiding #env, which
     brought back the offerings block AND the nav in the same frame. */
  z-index:1;
  background:#141414;
  /* Fallback only. The driver overwrites this with vh + U_END once it has
     integrated the speed curve — the section has to be exactly long enough to
     pay back everything the slowed stretch borrows. See the driver. */
  height:330vh;
}
```

### g) Integration contract

#### DOM the shader JS reaches for

| lookup | source line | bound to | used for |
|---|---|---|---|
| `document.getElementById('env')` | `index.html:5542` | `cvEl` / `cv` | the WebGL canvas. Missing or `getContext`-less → the whole block returns |
| `document.getElementById('hero')` | `index.html:6349` | `hero` | `getComputedStyle` for `--hero-travel` / `--hero-dwell`; writes `--hero-creep`, `--hero-dark`, `data-off`; reads `.clientWidth` for the design-px scale |
| `document.getElementById('comp')` | `index.html:6350` | `comp` | **nothing — dead reference** |
| `document.getElementById('vig')` | `index.html:6351` | `vigEl` | `buildVig()` writes `.style.background` |
| `document.querySelector('.sec2') \|\| document.querySelector('.off')` | `index.html:6361` | `offEl` | `docTop(offEl)` → `offTopDoc`; the front rides this element's top edge |

Class names the CSS side needs: `.hero`, `.hero__panel`, `.hero__comp`,
`.hero__media`, `.hero__bg`, `.hero__vig`, `.sec2`, `.sec2__panel`, `.off`.
Attribute: `data-off` on `#hero`, values `"0"` / `"1"`.

#### CSS custom properties

| property | written by | on | read by |
|---|---|---|---|
| `--vig-top` | `applyCss()` `index.html:6434` | `document.documentElement` | `.hero__vig{ top: var(--vig-top, 105.5vh) }` `index.html:207` |
| `--env` | `applyCss()` `index.html:6435` | `document.documentElement` | **nothing in index.html** — the harness's `.pin` height consumed it |
| `--fade` | `applyCss()` `index.html:6436` | `document.documentElement` | **nothing in index.html** — same |
| `--hero-creep` | `draw()` `index.html:6632` | `#hero` | `.hero__panel{ transform: translateY(var(--hero-creep, 0px)) }` `index.html:151` |
| `--hero-dark` | `draw()` `index.html:6633` | `#hero` | `.hero__panel::after{ opacity: var(--hero-dark, 0) }` `index.html:176` |
| `--hero-travel` | CSS `index.html:110` (`159`) | `.hero` | read by `HERO_T()` `index.html:5715` **and** by phase 1's `measureTravel()` `index.html:5436`; also sets `.hero` height |
| `--hero-dwell` | CSS `index.html:117` (`45`) | `.hero` | read by `HERO_T()` `index.html:5716`; also sets `.hero` height |
| `--u` | CSS `index.html:34` | `:root` | `.hero__comp` height, `.hero__media` box, `.hero__panel` min-height |
| `--video-ar` | CSS `index.html:73` (`1.770795`) | `:root` | `.hero__media` `--mw` / `--mh` |
| `--mw`, `--mh`, `--tvu` | CSS `index.html:240-249` | `.hero__media` | derived, local to the media box |
| `--hx --hy --hr --hsx --hsy` | phase 1 | `#heroMedia` | `.hero__media` transform. Phase 2 never touches them |
| `--rx --ry --rr --rs` | phase 1 | `#heroRound` (absent in this document) | `.hero__round` transform |
| `--px --py --pr --ps` | phase 1 | `#heroPlus` | `.hero__plus` transform |
| `--ucap` | CSS `index.html:41` | `:root` | not used by this subsystem |

#### What drives it, and what it publishes

**Driven by `window.SY`** (`index.html:4087-4132`) — the page's single eased
scroll value. `SY.y` is read directly inside `draw()` rather than through
`SY.sub()`, so it lands on the same frame as the render. `SY` eases at
`EASE = 0.14` per 60Hz frame, frame-rate-independently via
`y += (t - y) * (1 - Math.pow(1 - EASE, dt*60))`, snapping when `|t - y| < 0.05`
px, and drops to `EASE = 1` (no smoothing) under `prefers-reduced-motion: reduce`.
The shader's own `smoothScroll` is forced to 1 precisely so it does not smooth a
second time.

**Also depends on `docTop(el)`** (`index.html:4053-4055`), the shared
`getBoundingClientRect().top + window.scrollY` helper defined in the `SY` script
block. That block must run before this one.

**Publishes**: the `#env` canvas contents; `--hero-creep` and `--hero-dark` on
`#hero`; `data-off` on `#hero`. Nothing else on the page reads `--env` or
`--fade`. No global is exported — the whole thing is an IIFE.

**Ordering requirements**: `SY` (`index.html:4049`) → `.sec2` must exist in the
DOM before `measureOffTop()` runs at `index.html:6364` → `#env` must precede
`.sec2` in source order so `.sec2`'s `z-index:2` clips it → `applyCss()` before
`boot()` before the final `uploadCurve()`.

### h) Performance notes

**Canvas sizing and DPR clamp.** `resize()` runs at the top of every frame and is
the only thing that touches `cv.width` / `cv.height`, and only when the computed
size actually changes. DPR is clamped to `2`. On top of that the render target is
capped by a **pixel budget of 6 megapixels**: `k = min(1, sqrt(6e6/(rw*rh)))`, so
a 2560×1440 CSS viewport at DPR 2 (14.7 Mpx) renders at `k ≈ 0.638`, i.e. about
3266×1837, and is upscaled by the browser on presentation. `pxScale = w/cssW` then
converts every px-denominated parameter into render pixels so the effect keeps its
physical size at any budget.

**What is throttled or skipped.**

- The draw call is gated: `if (p > 0 && alpha > 0)`. Through the whole 159vh
  settle plus the 45vh dwell, and again once the fade completes, the shader clears
  and does nothing else. The `resize()`, the scroll read and the ~24 `uniform4f`
  calls still run — they are trivial next to a 6 Mpx fragment pass.
- `visibilitychange` cancels the RAF entirely when the tab is hidden and restarts
  it on return.
- `measureOffTop()` runs once at startup and on `resize` only. `docTop()` forces
  layout, so it is deliberately kept out of the frame path — `offTop` is computed
  from the cached `offTopDoc` minus `smoothY`.
- The curve LUT is uploaded twice at startup and never again.
- Nothing is uploaded per frame except uniforms. No FBOs, no readback, no
  `getParameter` in the loop.
- `SY` itself stops its RAF loop the moment the eased value catches the real one,
  so a settled page costs nothing.

**Costs that are NOT avoided.** The fragment shader runs two full 3×3 seed loops
(main crumb layer plus the second layer) on every pixel, plus four `devField`
evaluations (`rn`, `rnA`, `rnW`, `pcl`) each folding 4 octaves of quintic value
noise, plus `fbm` (5 octaves) three times for ridge/sway/lead. The second crumb
layer is off (`partAmount2: 0`) but its loop still executes — there is no branch
around it.

**Reduced motion.** The shader block contains **no** `prefers-reduced-motion`
query at all — verified: no `matchMedia` and no `prefers-reduced` string anywhere
in `index.html:5527-6693`. What reduced motion actually changes upstream:

- `SY` sets `EASE = 1`, so `SY.y` tracks `window.scrollY` exactly and the shimmer
  becomes hard-scrubbed rather than eased. It still runs.
- Phase 1 (`index.html:5328`) pins `p = 1`, so the hero lands settled at state 2
  and never scrubs its entrance, and the HUD lens filter is never attached.
- No CSS `@media (prefers-reduced-motion: reduce)` block in `index.html` touches
  `.hero`, `.hero__panel`, `#env` or `.hero__vig`.

So under reduced motion the devour effect still plays in full, driven by raw
scroll. **UNVERIFIED whether that is intentional** — nothing in the file says.

**Failure modes, all soft.** No `#env` or no 2D/GL context → the block returns and
the hero simply never gets devoured. `getContext('webgl')` returns null → same,
with `console.warn('[line] no webgl — hero runs without the envelope')`. No
`OES_standard_derivatives` → `console.warn`, and the two `#ifdef` fallbacks take
over. Shader compile or link failure → `console.error` with the info log, and the
program is used anyway (there is no bail-out), which would render nothing.

### i) Every other shader on the page

Four WebGL contexts run on this page in total: `#env` (this one), two pricing
cards, and the footer starfield. The offerings glass ring adds a fifth
*offscreen* renderer whose output is copied into a 2D canvas.

#### i1. Pricing — iridescent wave-grid ripple — `index.html:4596-4908`

`<script type="module">`. Imports **`https://esm.sh/three@0.185.1`** dynamically;
on failure it warns `[prwave]` and the cards stay as flat SVG. Renders an
`InstancedMesh` of `BoxGeometry(CW, CH, CD)` cubes — `PITCH = 10.6`,
`CW = PITCH - 0.18`, `CD = PITCH*KZ - 0.18` with `KZ = 1/cos(TILT)`, `CH = 26`, tilt `26°`, orthographic camera — one
grid per card canvas (`.price__cv` inside `#prCards`). A pointer trail of up to
`MAXT = 64` entries is uploaded as an RGBA `FloatType` `DataTexture` and sampled
**in the vertex shader**; each cube's top vertices displace by a gaussian window
on the expanding wavefront times `cos(uWaveFreq * relDist)`, averaged by
`totalWeight` rather than summed. Colour is `hsv2rgb` keyed off wave height, and
a hand-rolled three-level bloom (`d: 2/4/8`, radii `1.0/1.5/2.2`) is added back.

Key uniforms: `uTrailTexture`, `uTrailCount`, `uWaveSpeed` (`SPEED = 105`),
`uWaveFreq` (`FREQ = 0.0686`), `uWaveWidth` (`WIDTH = 52.5`), `uFadeTime`
(`FADE = 2.0`), `uAmplitude` (`AMP = 15`), `uMaxHeight` (`MAXH = 15`), `uJitter`
(`JIT = 3.5`), `uGlow` (`2.0`), `uTintPow` (`2.6`), `uDepth` (`0.55`), `uSide`
(`0.38`), `uColorBase`, `uTime`, `uTimeV`. Injected via `onBeforeCompile` into
`MeshPhongMaterial` at `#include <common>` / `<begin_vertex>` / `<color_fragment>`
/ `<emissivemap_fragment>`. Full source is covered elsewhere in this document.

#### i2. Footer — starfield / hyperwarp — `index.html:5089-5295`

`<script type="module">`, same dynamic import of
**`https://esm.sh/three@0.185.1`**; on failure it warns `[stars]` and returns.
One `InstancedBufferGeometry` quad, `RawShaderMaterial`, `AdditiveBlending`,
clear colour `0x141414`. Star count is density-derived:
`N = clamp(round(innerWidth*innerHeight/1450), 700, 2600)`. Depth is never
stored — it is derived per frame from one scalar:
`zc = uDepth - mod(aPos.z + uDist, uDepth)`, so a single uniform advances the
whole field and recycles stars at the far plane. Dot and streak are the same
capsule SDF: the head is the star at its current depth, the tail the same star
`uStreak` further away, so at `uStreak = 0` the capsule collapses to a circle and
there is no mode switch.

Constants: `DEPTH = 60`, `NEAR = 1.0`, `FOCAL = 900`, `SPREAD = 2.6`,
`CALM = 4.5`, `WARP = 75`, `SHUTTER = 0.045` s. Key uniforms: `uDist`, `uStreak`
(`= speed * SHUTTER * pow(w, 1.6)`), `uWarp`, `uDepth`, `uNear`, `uFocal`,
`uRadius` (`0.038`), `uRes`, `uScl` (viewport size relative to 1920×1080),
`uCentre` (stays `(0,0)` — the vanishing point is the canvas centre). Perspective
is done by hand (`px = xy * focal / z`) because the shader needs both projections.
Full source is covered elsewhere in this document.

#### i3. Offerings — glass ring — `index.html:10284-12523`

`<script type="module">`, three.js again. It never draws the refraction. It
renders a **displacement map**: an offscreen pass whose fragment colour encodes,
around 0.5 in R and G, the screen-space offset a refracted ray walks crossing the
glass. That is copied into a 2D canvas, fed to an SVG `feImage`, read by three
`feDisplacementMap` primitives at three scales (the chromatic split), and the
chain is applied through `backdrop-filter` so it bends **live DOM** — an `<h2>` in
OffBit that stays selectable. A second, visible pass draws the glass itself
(fresnel, bevel specular, rim, bloom) composited `SCREEN`.

The geometry is a 440×440 Figma vector (`VB = 440`, two evenodd paths, gradient
axis `GRAD0 = [165, 35]` → `GRAD1 = [295, 440]`) run through `SVGLoader` and
extruded. Because the object only translates as it scrolls, the map is generated
once per parameter change, not per frame. The header comment (`index.html:10321-10322`)
says this is why `spin` ships at 0 and why the re-encode is throttled; there is no
`spin` key left in the shipped block, and `rotZ` was removed outright
(`index.html:10476`) — UNVERIFIED: the comment is ahead of the code here.

Materials and their uniforms (all `ShaderMaterial` on one shared `uni` object):
- encode pass `matEnc`: `uIor`, `uThick`, `uRange`, `uSignX`, `uSignY`, `uWarp`,
  `uCamD`, `uDome`, `uLimit`, `uBack` (sampler2D), `uRes`
- lit pass `matLit`: `uLight`, `uTintA`, `uTintB`, `uSpecI`, `uSpecP`, `uFresI`,
  `uFresP`, `uRimI`, `uRimP`, `uTintAmt`, plus `uCamD`, `uAbsorb`, `uDome`,
  `uIor`, `uTirI`, `uTintI`
- back/`BackSide` pass: `uCamD`; edge pass (`DoubleSide`): `uEdgeW`, `uDome`,
  `uIor`
- vertex head shared by all: `uG0`, `uG1`, `uHalf`

DOM it needs: `.off__glass--refract`, `.off__glass--film`, `.off__glass--plate`,
`.off__glass--cv`, `.off`; it writes `--gmask` onto the section. Under
`prefers-reduced-motion: reduce` the CSS at `index.html:1505-1508` drops the
`backdrop-filter` and hides `.off__glass--cv` entirely, leaving the flat film
Figma draws anyway. Chrome resolves `url(#…)` inside `backdrop-filter`; Safari and
Firefox drop the `url()` and keep the blur, which degrades to frosted glass with
the lit pass still on top. Full source is covered elsewhere in this document.


## 2. WORK SECTION → WORK ITEM TRANSITION (the entrance)

Figma `529:4787` *work showcase latest* (layout) and `529:4786` *work animation*
(the entrance — four poses of the piece, one per frame). Everything below is read
out of `index.html`. The supporting `.md` files — and some of the in-file
comments — are stale in several places. Every one found is flagged inline where
it matters, and indexed here so nothing gets rebuilt off a wrong number:

| where | what it says | what actually ships |
|---|---|---|
| `README.md:508`, `README.md:903` | `.work` margin-top is `calc(214 * var(--u) - 250vh)` | `index.html:1576` ships `margin-top:-128vh` |
| `README.md:980` | `.work__rule` fades in "at 72% of the entrance" | `0.72` is the EASED `e`; through `FLY` that is `t = 0.23687`, i.e. **23.7%** of the entrance's scroll |
| `index.html:8236` (comment) | the three flight bakes are "3273x2564 each" | measured **1735x1263** (r, c) and **868x632** (soft) |
| `index.html:8284-8287` (comment) | "Uniform Catmull-Rom through the four knots at t = 0, 1/3, 2/3, 1" | **no spline ships.** `setPose` is a straight two-knot lerp `P0 -> P1` on one parameter `e`; the comment three paragraphs down (8301-8310) is the one that describes the shipped code |
| `index.html:1626-1628` (comment) | "the still's own .3s opacity transition fades it in" | **no `transition` is declared on `.work__still`.** The `is-pre` clear is a one-frame pop |
| `index.html:1677-1679` (comment) | "both are drawn through the 200ms crossfade and neither pops" | **there is no crossfade.** The `is-settled` swap is a hard cut in one frame — the paragraph at 1706-1725 in the same file explains why, and it is the current one |
| `index.html:8254` (comment) | the scramble curve is "cubic-bezier(0, 1.03, 0, .99) at 1400ms" | the curve is right; the duration is not — `var DUR = 4000` on `index.html:8266` |

**Where the code lives**

| block | lines | what |
|---|---|---|
| JS `docTop()` + `SY` (page-level) | `index.html:4049-4132` | the ONLY scroll listener on the page and the eased value the entrance subscribes to. Reproduced verbatim in 2.4 — the entrance cannot run without it |
| CSS `.off` / `.off__panel` | `index.html:1014-1049` | the section the entrance overlaps by 128vh, and the sticky panel whose range that overlap is measured against |
| CSS `WORK SHOWCASE` | `index.html:1511-2138` | the whole layout block, `.work` through `.work__rule` |
| CSS `THE EXIT` | `index.html:2139-2342` | `.work__exit`, `.work__lens`, `.work__seed` — owned by the exit part, but the entrance's DOM sits inside them |
| HTML `<section class="work">` | `index.html:4279-4594` | the section |
| JS work module opens | `index.html:8207` | `(function () { var sec = document.querySelector('.work'); …` |
| JS the entrance | `index.html:8268-8958` | poses, `FLY`, the lens LUT + panel, `setPose`, scramble, line folding, strip wipe, `show()` |
| JS the exit | `index.html:8959-9552` | not this part |
| JS the timeline / `measure()` / `remeasure()` | `index.html:9553-9782` | the scroll→progress mapping that drives `setPose` |
| JS offerings driver (what hands scroll off) | `index.html:7431-8065` (driver `7444-7985`, tuning panel `7987-8064`) | `.off` speed curves, pre-roll, section height |

The whole work section is **one sticky viewport and one scroll timeline**:

```
[ entrance 240 ][ logo 90 ][ 001 135 ][ 002 135 ][ 003 135 ][ 004 135 ][ 005 135 ][ turn out 480 ]  = 1485vh
```

`ENTER = 240` is this part. Nothing here runs on a clock — scroll position IS the
timeline, and scrolling back retraces the flight.

---

### 2.1 Structure — the DOM tree of `.work`

```
section.work#work                         margin-top:-128vh, z-index:2, background #141414
├─ div.work__panel                        position:sticky top:0, height:100vh, overflow:hidden, isolation:isolate, background #141414
│  └─ div.work__lens#wkLens               VIEWPORT-fixed lens layer (exit only). left/top -12.5%, 125%x125%, opaque #141414
│     └─ div.work__exit#wkExit            the exit's 180deg turn wrapper. inset:0, then re-inset to 10%/80% by `.work__lens > .work__exit`
│        ├─ div.work__frame               the 1920x765 design box. left:0 top:0 width:100% height:calc(765 * var(--u))
│        │  └─ div.work__pose#wkPose      *** THE ONE ELEMENT THE ENTRANCE TRANSFORMS ***
│        │     │                          left:50% top:59.37136% width:54.375% aspect-ratio 1044/733.7762
│        │     │                          transform-origin:50% 50%; will-change:transform
│        │     ├─ div.work__tv#wkTv       the LIVE piece. visibility:hidden until `.work.is-settled`
│        │     │  ├─ img.work__tvimg      assets/img/work-panel.png   (chassis / LED sheet)
│        │     │  ├─ div.work__glow.work__glow--far#wkGlowA    baked alpha-mask glow plate, opacity .4, mix-blend-mode:screen
│        │     │  ├─ div.work__glow.work__glow--near#wkGlowB   baked alpha-mask glow plate, mix-blend-mode:screen
│        │     │  ├─ div.work__screen#wkScreen                 991.3417x518.5657 of the TV, radius 2.2895*--u, overflow:hidden, background #000
│        │     │  │  └─ div.work__pic#wkPic                    the picture ONLY (the exit clips this, not the screen)
│        │     │  │     ├─ div.work__slide.work__slide--logo   CARD 0.  --slide:#FF4E0C  --shot:linear-gradient(180deg,#FF5409,#FF3907)
│        │     │  │     │  ├─ img.work__mark                   assets/svg/work-screen-mark.svg
│        │     │  │     │  └─ b                                "CNVRT LABS", visually hidden (screen readers only)
│        │     │  │     ├─ div.work__slide  --slide:#AAB0B4 --shot:url(assets/img/work/01.jpg)  <b>ABACOR</b>
│        │     │  │     ├─ div.work__slide  --slide:#6D959E --shot:url(assets/img/work/02.jpg)  <b>SUPERREACH</b>
│        │     │  │     ├─ div.work__slide  --slide:#838784 --shot:url(assets/img/work/03.jpg)  <b>SIGMA CITY</b>
│        │     │  │     ├─ div.work__slide  --slide:#748B91 --shot:url(assets/img/work/04.jpg)  <b>TOKENRAIN</b>
│        │     │  │     ├─ div.work__slide  --slide:#878C9E --shot:url(assets/img/work/05.jpg)  <b>HIGGSFIELD</b>
│        │     │  │     └─ div.work__wipe#wkWipe               empty in source; JS appends 26 <i> strips at module time
│        │     │  ├─ img.work__grid        assets/img/work-grid.png, opacity .7, mix-blend-mode:plus-lighter
│        │     │  ├─ span.work__piece      piece-glow vector, copy 1 (inline SVG data-URI mask over var(--piece, #FF5826))
│        │     │  └─ span.work__piece      piece-glow vector, copy 2 (identical — the Figma SCREEN pair 529:4853)
│        │     └─ div.work__still          *** THE FLIGHT. drawn INSTEAD of .work__tv for the whole entrance ***
│        │        │                        left:-33.11407% top:-46.33385% width:166.22804% height:172.07491%
│        │        │                        isolation:isolate; pointer-events:none
│        │        ├─ img.work__still__ch.work__still__ch--r    assets/img/work-still-r.webp    (R channel only)
│        │        ├─ img.work__still__ch.work__still__ch--c    assets/img/work-still-c.webp    (G+B, mix-blend-mode:plus-lighter)
│        │        └─ img.work__still__soft                     assets/img/work-still-soft.webp (pre-blurred defocus plate, opacity 0)
│        ├─ div.work__meta#wkMeta          the 1400 copy row. opacity:0 / translateY(16u) until `.work.is-live`
│        │  ├─ div.work__col.work__col--idx   └─ div.work__num#wkNum      "001"
│        │  ├─ div.work__col.work__col--head  └─ h2.work__head#wkHead
│        │  ├─ div.work__col.work__col--body
│        │  │  ├─ div.work__tags#wkTags     two flex rows of <span>; JS reaches `#wkTags span` (four of them)
│        │  │  ├─ p.work__desc#wkDesc
│        │  │  └─ div.work__acts
│        │  │     ├─ a.work__view[href="#project"]  three img.work__view__shape (--g1 blur 15u @ .7 screen,
│        │  │     │                                  --g2 blur 2u screen, plain), span.work__view__tab,
│        │  │     │                                  span.work__view__num "[V]", span.work__view__label "VIEW PROJECT"
│        │  │     └─ div.work__nav          button.p#wkPrev "< PREV", span.s "/", button.n#wkNext "NEXT >"
│        │  └─ div.work__col.work__col--meta  div.work__date#wkDate, div.work__url#wkUrl
│        ├─ div.work__rule#wkScr          THE SCROLLER, Figma 538:6046. Two identical <div> layers
│        │                                (crisp, then the same at .7 / screen / blur 5u for the bloom), each =
│        │                                img(assets/svg/work-tick.svg, 20x11) + span > i,i,i
│        │                                opacity:0 until `.work.is-landed` (e > 0.72)
│        └─ div.work__seed#wkSeed         the exit's white frame — img.work__seed__img#wkSeedImg + div.work__seed__cards
│           └─ div.work__seed__cards > div.price__cards#prCards > 2x div.price__card
│                                         ^^ THE PRICING CARDS, index.html:4487-4500 — owned by the exit/pricing part
├─ svg.work__lensdef                      filter#wkLensFx (exit viewport lens) + filter#wkTextFx (copy-row glass)
└─ div.wk-anchor#pricing                  zero-size; remeasure() writes its `top`
```

**Layer roles, in the order that matters to the entrance**

- `.work` — the section box. `margin-top:-128vh` is the ONLY lever on how early
  the entrance runs, because it moves the pin and the timeline starts at the pin.
  `z-index:2` is mandatory with it: the overlap puts this box inside `.off`'s, and
  `.off` carries `z-index:1` and an opaque `#141414` background.
- `.work__panel` — `position:sticky; top:0; height:100vh; overflow:hidden`. The pin.
  The entrance runs ONLY while this is pinned. Its `overflow:hidden` is what would
  clip the flight while the box is still a growing strip, which is why
  `.work.is-pre` blanks the still until the pin lands.
- `.work__lens` / `.work__exit` — the exit's two wrappers. Static during the
  entrance (`filter` is `none`, transform is identity); the entrance never writes them.
- `.work__frame` — the 1920x765 design box the TV is a fraction of.
- `.work__pose#wkPose` — the single element the entrance transforms. One transform
  string per frame; nothing below it re-lays out.
- `.work__tv#wkTv` — the live piece. `visibility:hidden` for the whole flight, so
  the 26 wipe strips, both glow plates, the LED grid and both blurred piece vectors
  are out of the render tree while the piece is at 6.85x.
- `.work__still` — the flight: three flat opaque images, plus-lighter recombination,
  one cross-dissolve. No filters, no masks, no blend surfaces at any scale.

**Where the pricing cards sit:** `index.html:4487-4500`, inside
`.work__seed__cards`, inside `.work__seed#wkSeed`, which is the LAST child of
`.work__exit` (DOM order is the only z-order in that subtree, and the frame has to
cover the piece). They are inside the work section's DOM but belong to the
exit / pricing part; nothing in the entrance touches them.

#### The real HTML, verbatim

`index.html:4279-4486` — section open through the white frame's own image:

```html
<section class="work" id="work">

  <div class="work__panel">

    <!-- ---- THE EXIT WRAPPER ----
         Everything in the panel turns as one body for the hand-off to pricing:
         180deg clockwise and a 1.398x zoom about the SCREEN's centre, with the
         screen closing to a hairline at 90deg and the white frame growing out
         of that hairline over the second 90deg.

         It has to be a wrapper and not #wkPose. #wkPose carries the entrance
         and its transform string is rewritten wholesale every frame; and it
         holds only the TV, while the copy row and the rule are its siblings.

         The pivot is the SCREEN's centre, not the TV's. Those are 75.552
         design px apart (the screen sits 39.70% down the TV, not 50%), and the
         difference is not cosmetic: pivoting on the TV would swing the picture
         through a 105px arc on the way to 90deg, so the hairline it closes to
         would not be where the white frame is born. Every keyframe in Figma
         533:5596 solves against the screen centre and none against the TV.

         The panel keeps its overflow:hidden and does NOT turn, so the clip
         stays square to the viewport while the contents rotate inside it. -->
    <!-- ---- THE LENS ----
         A lens belongs to the VIEWPORT, not to the thing being filmed, so it
         cannot live on .work__exit: that element turns, and the warp would
         turn with it — the "edges" would be the content's edges, sweeping
         round the screen. This layer sits between the panel and the turn and
         never moves, so the filter's coordinate space IS the viewport.

         It is painted #141414 on purpose. A barrel warp samples from further
         OUT than it draws, so the outermost rim has no source and comes back
         transparent; over the panel's identical #141414 that rim is invisible.
         It also makes the source opaque everywhere, which is what lets the
         three colour channels be recombined by plain addition. -->
    <div class="work__lens" id="wkLens">
      <div class="work__exit" id="wkExit">
        <!-- THE BIG FRAME — Figma 'screen', 1920x765, flush to the top of the
             viewport and full width. The TV is a fraction OF THIS BOX (54.375% of
             its width, centre parked 59.37% down), so it scales with the frame
             rather than with anything else on the page, and every part inside the
             TV is in turn a fraction of the TV. That is what lets the entrance be
             one transform on one element with no re-layout anywhere. -->
        <div class="work__frame">
          <div class="work__pose" id="wkPose">

            <!-- Order matters: the live piece is FIRST so the still sits ON TOP of
                 it. Cross-fading two opaque layers by moving both opacities dips in
                 the middle — at t=0.5 the composite is 0.75 image + 0.25 background,
                 a visible darkening, which is the "quick fade" as it settled. With
                 the destination rendered underneath at full opacity and only the
                 still fading out over it, every intermediate frame is
                 a*S + (1-a)*LIVE, and S and LIVE are the same picture — so there is
                 nothing to see at any point in the fade.

                 THE FLIGHT IS A FLAT IMAGE. work-still-*.webp is the settled piece —
                 panel, both glow plates, the orange screen, the mark, the LED grid
                 and the piece-glow vectors — baked onto the section's own #141414,
                 so it can be drawn with plain compositing and its edges disappear
                 into the ground. The live piece below is visibility:hidden until it
                 lands, which is what actually buys the frame rate: while this is on
                 screen there are no masks, no blend modes, no 15000px glow plate and
                 no 26 wipe strips being composited at 6x.
                 THERE IS NOT ONE FILTER LEFT IN THE FLIGHT. The chromatic split is
                 two pre-split bakes — one holding only R, one only G and B — pushed
                 apart and added back with plus-lighter; the channels are disjoint,
                 so at offset 0 they sum to exactly the original image. The defocus
                 is a third, pre-blurred bake cross-dissolved over them. Three image
                 draws and one additive blend, at any scale. -->
          <div class="work__tv" id="wkTv">
            <img class="work__tvimg" src="assets/img/work-panel.png" alt="" aria-hidden="true">
            <!-- glow plates: above the bezel, below the slide -->
            <div class="work__glow work__glow--far"  id="wkGlowA" aria-hidden="true"></div>
            <div class="work__glow work__glow--near" id="wkGlowB" aria-hidden="true"></div>
            <div class="work__screen" id="wkScreen">
              <!-- THE PICTURE, and only the picture. The exit shuts this to zero
                   width, NOT .work__screen: the screen owns the black background
                   and the 2.2895 corner, and clipping it takes those away too, so
                   the closing picture uncovers work-panel.png underneath - a light
                   grey LED sheet, still lit by the glow plates. The screen reads as
                   opening onto the chassis instead of switching off. Clipping this
                   wrapper closes the picture onto the screen own black, which is
                   what Figma 533:5479 shows at 90deg. -->
              <div class="work__pic" id="wkPic">
                <!-- CARD 0 — the orange logo screen. It is an ordinary slide, which is
                     the whole point: the logo -> 001 handover then runs through the
                     same strip wipe as every other handover, for free. -->
                <div class="work__slide work__slide--logo"
                     style="--slide:#FF4E0C; --shot:linear-gradient(180deg,#FF5409,#FF3907)">
                  <img class="work__mark" src="assets/svg/work-screen-mark.svg" alt="" aria-hidden="true">
                  <b>CNVRT LABS</b>
                </div>
                <!-- --shot is the picture, --slide is that picture's own mean colour
                     (the glow plates read it, so the bezel spill tracks the work) -->
                <div class="work__slide" style="--slide:#AAB0B4; --shot:url(assets/img/work/01.jpg)"><b>ABACOR</b></div>
                <div class="work__slide" style="--slide:#6D959E; --shot:url(assets/img/work/02.jpg)"><b>SUPERREACH</b></div>
                <div class="work__slide" style="--slide:#838784; --shot:url(assets/img/work/03.jpg)"><b>SIGMA CITY</b></div>
                <div class="work__slide" style="--slide:#748B91; --shot:url(assets/img/work/04.jpg)"><b>TOKENRAIN</b></div>
                <div class="work__slide" style="--slide:#878C9E; --shot:url(assets/img/work/05.jpg)"><b>HIGGSFIELD</b></div>
                <!-- strips for the card-to-card wipe, above the slides -->
                <div class="work__wipe" id="wkWipe" aria-hidden="true"></div>
              </div>
            </div>
            <img class="work__grid" src="assets/img/work-grid.png" alt="" aria-hidden="true">
            <!-- the piece glow, two stacked copies on the asset -->
            <span class="work__piece" aria-hidden="true"></span>
            <span class="work__piece" aria-hidden="true"></span>
          </div>

            <div class="work__still" aria-hidden="true">
              <img class="work__still__ch work__still__ch--r" src="assets/img/work-still-r.webp" alt="">
              <img class="work__still__ch work__still__ch--c" src="assets/img/work-still-c.webp" alt="">
              <img class="work__still__soft" src="assets/img/work-still-soft.webp" alt="">
            </div>

          </div>
        </div>


        <!-- THE 1400 FRAME — four columns, 225 / 460 / 460 / 225, gap 10, tops
             aligned. Widths are fixed and heights are free, so a longer headline or
             a third line of copy grows the column DOWNWARD instead of reflowing the
             row. It stays 1400 at every width; only --u scales it.
             Hidden until the logo card hands over to 001. -->
        <div class="work__meta" id="wkMeta">

          <div class="work__col work__col--idx">
            <div class="work__num" id="wkNum">001</div>
          </div>

          <div class="work__col work__col--head">
            <h2 class="work__head" id="wkHead">PRODUCT LAUNCH FOR THE LEADING AI NATIVE SOFTWARE FOR ACCOUNTANTS.</h2>
          </div>

          <div class="work__col work__col--body">
            <div class="work__tags" id="wkTags">
              <div><span>&lt;PRODUCT&gt;</span><span>&lt;LAUNCH VIDEO&gt;</span></div>
              <div><span>&lt;WEBSITE&gt;</span><span>&lt;GTM&gt;</span></div>
            </div>
            <p class="work__desc" id="wkDesc">NO COMPROMISE MARKETING WEBSITES THAT CONVEY YOUR VISION OF THE BRAND TO YOUR AUDIENCE&gt;</p>
            <div class="work__acts">
              <a class="work__view" href="#project">
                <img class="work__view__shape work__view__shape--g1" src="assets/svg/view-union.svg" alt="" width="146" height="32" aria-hidden="true">
                <img class="work__view__shape work__view__shape--g2" src="assets/svg/view-union.svg" alt="" width="146" height="32" aria-hidden="true">
                <img class="work__view__shape" src="assets/svg/view-union.svg" alt="" width="146" height="32" aria-hidden="true">
                <span class="work__view__tab" aria-hidden="true"></span>
                <span class="work__view__num">[V]</span>
                <span class="work__view__label">VIEW PROJECT</span>
              </a>
              <div class="work__nav">
                <button class="p" id="wkPrev">&lt; PREV</button>
                <span class="s">/</span>
                <button class="n" id="wkNext">NEXT &gt;</button>
              </div>
            </div>
          </div>

          <div class="work__col work__col--meta">
            <div class="work__date" id="wkDate">June, 2026</div>
            <div class="work__url"  id="wkUrl">https://abacor.com</div>
          </div>

        </div>

        <!-- 529:4860 — tick + three rules, all 1px #FF5638 @ .5, on y=1009. The
             group is DOUBLED: crisp, then the same again at .7 on SCREEN with
             blur 10 (-> CSS 5) for the bloom. Building only the crisp half loses
             the glow entirely. -->
        <!-- THE SCROLLER, Figma 538:6046. One of them, and it is never at rest
             anywhere you can see it: it starts below the frame, sweeps up through
             the copy and then the picture, and leaves out of the top. Between
             handovers there is none on screen at all - the gap between two of
             them IS the gap between two picture transforms. -->
        <div class="work__rule" id="wkScr" aria-hidden="true">
          <div><img src="assets/svg/work-tick.svg" alt="" width="20" height="11"><span><i></i><i></i><i></i></span></div>
          <div><img src="assets/svg/work-tick.svg" alt="" width="20" height="11"><span><i></i><i></i><i></i></span></div>
        </div>

        <!-- ---- THE WHITE FRAME ----
             Figma 533:5504 'new frame': white, 20px radius, clips its content.
             Born as the screen's own box collapsed to a hairline and grown from
             there, so it reads as the thing the screen turned into rather than a
             panel that arrived. It is LAST in the panel because DOM order is the
             only z-order in this subtree, and it has to cover the piece.

             It rides the wrapper, so at 180deg it is upside down — which for a
             rectangle is the same picture. That is why nothing has to counter-
             rotate it.

             The box below is its rect at 180deg solved backwards from the Figma
             render: 1733x977 on screen at (94,32) of a 1920x1080 viewport. -->
        <div class="work__seed" id="wkSeed" aria-hidden="true">
          <img class="work__seed__img" id="wkSeedImg" src="assets/img/work-seed.webp" alt="">

          <!-- ---- THE PRICING CARDS ----
               They live IN the frame. The frame's growing clip-path is the mask,
               so they cannot get outside it while it is still opening and there
               is no second mask to keep in step.

               The wrapper turns 180deg to cancel the exit's own turn, exactly as
               the picture above does, so everything below is authored upright in
               the 1920 design's px. See .work__seed__cards for where the offsets
               come from.

               data-top/-bot are the card SVG's own fill stops; the wave grid
               reads them so its background and cube base tone are the card
               itself and not an approximation of it. -->
          <div class="work__seed__cards">
```

`index.html:4487-4500` is the two `.price__card` elements. Verbatim, for tree
completeness only — they belong to the exit / pricing part:

```html
            <div class="price__cards" id="prCards">
              <div class="price__card">
                <img src="assets/svg/card-top.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#2F2F2F" data-bot="#272727" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-top-edge.svg" alt="" aria-hidden="true">
              </div>
              <div class="price__card">
                <img src="assets/svg/card-bot.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#272727" data-bot="#181818" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-bot-edge.svg" alt="" aria-hidden="true">
              </div>
            </div>
          </div>
        </div>
```

`index.html:4501-4594` — the rest of the section, closing the seed / exit /
lens / panel, then the two SVG filter defs and the `#pricing` anchor:

```html

      </div>
    </div>

  </div>

  <!-- ---- THE LENS FILTER ----
       Three effects off one radial map, all zero at the centre and strongest
       at the edges, all driven by scroll rather than by a transition.

       FOV WARP     one feDisplacementMap. The map is generated on a canvas at
                    init (R = x displacement, G = y, both radial and growing
                    with r^2) and stretched over the filter region, so the
                    falloff is elliptical — full strength at the middle of
                    every edge, which is what a viewport lens wants.
       ABERRATION   the same map read THREE times at three scales, one per
                    channel, recombined by addition. Three reads is what makes
                    it radial: a flat feOffset gives a directional fringe, and
                    a lens does not have one.
       EDGE BLUR    one blur, composited back through a second generated map
                    whose ALPHA is the radial ramp — so the centre keeps the
                    sharp copy and only the rim takes the soft one.

       color-interpolation-filters="sRGB" is load-bearing. The default is
       linearRGB and it silently shifts every colour in the section.

       Alpha is summed three times and clamps to 1, which is exact here only
       because .work__lens is opaque — see its comment above. -->
  <svg class="work__lensdef" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="wkLensFx" x="-6%" y="-6%" width="112%" height="112%"
            color-interpolation-filters="sRGB">
      <feImage id="wkLensMap" result="MAP" preserveAspectRatio="none"/>
      <feDisplacementMap id="wkLensG" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WG"/>
      <feDisplacementMap id="wkLensR" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WR"/>
      <feDisplacementMap id="wkLensB" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WB"/>
      <feColorMatrix in="WR" result="CR" type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="WG" result="CG" type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="WB" result="CB" type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
      <feComposite in="CR"  in2="CG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="CRG"/>
      <feComposite in="CRG" in2="CB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="RGB"/>
      <feGaussianBlur id="wkLensBlur" in="RGB" stdDeviation="0" result="SOFT"/>
      <feImage id="wkLensMask" result="MASK" preserveAspectRatio="none"/>
      <feComposite in="SOFT" in2="MASK" operator="in" result="EDGE"/>
      <feMerge>
        <feMergeNode in="RGB"/>
        <feMergeNode in="EDGE"/>
      </feMerge>
    </filter>

    <!-- ---- THE COPY ROW'S OWN GLASS ----
         The viewport lens above is radial and zero at the centre; this one
         belongs to the TEXT and travels with it, so it is a straight directional
         split plus a defocus. A lens really does have both: the radial fringe
         from the glass, and a directional one from the subject moving across it.

         feBlend mode="screen", NOT the arithmetic composite the viewport lens
         uses. That one is only exact because .work__lens is opaque; the copy row
         is text on nothing, so its alpha has to compose properly instead of
         being summed to 3 and clamped. Over a near-black section screen is the
         same picture and gets the alpha right. -->
    <filter id="wkTextFx" x="-25%" y="-25%" width="150%" height="150%"
            color-interpolation-filters="sRGB">
      <feOffset id="wkTxR" in="SourceGraphic" dx="0" dy="0" result="TR"/>
      <feOffset id="wkTxB" in="SourceGraphic" dx="0" dy="0" result="TB"/>
      <feColorMatrix in="TR" result="TCR" type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="SourceGraphic" result="TCG" type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="TB" result="TCB" type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
      <feBlend in="TCR" in2="TCG" mode="screen" result="TRG"/>
      <feBlend in="TRG" in2="TCB" mode="screen" result="TRGB"/>
      <feGaussianBlur id="wkTxBlur" in="TRGB" stdDeviation="0"/>
    </filter>
  </svg>

  <!-- ---- WHERE #pricing NOW POINTS ----
       The pricing section stopped being a section of its own, but three links
       still name it: the hero side list, the top nav and the footer column. A
       zero-size anchor inside .work carries the id instead, and remeasure()
       writes its `top` to the scroll offset the turn-out actually completes at.

       It cannot be a CSS constant. The timeline maps scroll to progress as
       p = (scrollY - wkTop) / (wkH - innerHeight), so the document offset that
       lands on e = 1 is (wkH - innerHeight) - and that depends on the viewport
       height, not just on the section's own vh. -->
  <div class="wk-anchor" id="pricing" aria-hidden="true"></div>
</section>
```

---

### 2.2 FULL CSS — the `WORK SHOWCASE` block, verbatim

`index.html:1511-2138`, in source order, complete, including the long-form
comments (they carry the derivations for the magic numbers) and both base64 glow
masks. Rule index first so you can find a selector inside the dump:

| line | selector |
|---|---|
| 1576 | `.work` |
| 1579 | `.wk-anchor` |
| 1580 | `.work__panel` |
| 1629 | `.work.is-pre .work__still` |
| 1643 | `.work__frame` |
| 1658 | `.work__pose` |
| 1667 | `.work__tv` |
| 1680 | `.work__still` |
| 1691-1692 | `.work__still__ch, .work__still__soft` |
| 1698 | `.work__still__ch--c` |
| 1704 | `.work__still__soft` |
| 1726-1729 | `.work__tv` / `.work__still` / `.work.is-settled …` (the hard-cut swap) |
| 1730 | `.work__tvimg` |
| 1748 | `.work__piece` |
| 1764-1765 | `.work__screen, .work__grid` |
| 1770 | `.work__screen` |
| 1779 | `.work__pic` |
| 1786 | `.work__slide` |
| 1795 | `.work__slide.is-on` |
| 1801 | `.work__mark` |
| 1811 | `.work__slide b` |
| 1868 | `.work__glow` |
| 1877-1882 | `.work__glow--far` (base64 PNG alpha mask, 545x427, on lines 1880/1881) |
| 1883-1887 | `.work__glow--near` (base64 PNG alpha mask, 1083x610, on lines 1885/1886) |
| 1890 | `.work__grid` |
| 1912 | `.work__wipe` |
| 1913 | `.work__wipe i` |
| 1937 | `.work__meta` |
| 1946 | `.work.is-live .work__meta` |
| 1959-1960 | `.work__ln`, `.work__ln:empty` |
| 1962-1966 | `.work__col`, `--idx`, `--head`, `--body`, `--meta` |
| 1968 | `.work__num` |
| 1973 | `.work__head` |
| 1984 | `.work__tags > div` |
| 1987 | `.work__tags span` |
| 1995 | `.work__desc` |
| 2001 | `.work__acts` |
| 2008 | `.work__view` |
| 2013 | `.work__view__shape` |
| 2018-2019 | `.work__view__shape--g1` / `--g2` |
| 2021 | `.work__view__tab` |
| 2029-2036 | `.work__view__num` / `.work__view__label` |
| 2040-2055 | `.work__nav` and its buttons |
| 2058-2064 | `.work__date`, `.work__url` |
| 2101 | `.work__rule` |
| 2112 | `.work.is-landed .work__rule` |
| 2115-2137 | `.work__rule` internals |

```css
/* =====================================================================
   WORK SHOWCASE — Figma 529:4787 'work showcase latest' (layout) and
   529:4786 'work animation' (the entrance).
   Two boxes and nothing else: a full-width 1920x765 frame holding the TV,
   and a 1400-wide four-column row of copy underneath it.
   ===================================================================== */
/* margin-top is the section STARTING EARLIER, and it is half of a pair — the
   other half is the 600px the trigger moves back in setPose's neighbour, read
   straight off this declaration so the two cannot drift. Moving the trigger
   alone would only burn timeline: nothing of this section can be seen before
   its box enters the viewport, so an earlier trigger with the box where it was
   just means the piece is further along the first time you see it. Pulling the
   box up by the same amount keeps every relationship inside the section
   identical and shifts the whole handover earlier against offerings.

   z-index 2 is required with it, matching .sec2. The 600px overlap puts this
   section's box inside .off's, and .off carries z-index 1 and an opaque
   background — without this the work panel would be painted over for the whole
   overlap and the piece would simply not be there. At 2 the panel's black
   advances up the screen over offerings exactly as it already did, 600px
   sooner. It also lifts the section above #env, which the notes have wanted
   for a while. */
/* margin-top is the section starting EARLY, and it is exact rather than a
   round number: 214*--u - 100vh puts .work's top edge on the viewport top at
   precisely the scroll where offerings' first headline line, CNVRTLABS,
   touches it (the line sits 214 design px below .off__panel's top — 495/201 for
   the block, +13 for the line). So the panel PINS on that frame, which is what
   actually makes the animation start there: the timeline runs from the pin,
   because before the pin the panel is a growing strip and a 6.85x piece cannot
   be seen through it.

   -600px was the ceiling while this panel was opaque — any earlier and its
   black wiped the headline on the way out. It is transparent and lightening
   over the run-in now, see below, so the ceiling is gone.

   z-index 2 matches .sec2 and is required: the overlap puts this box inside
   .off's, and .off carries z-index 1 and an opaque background. */
/* OVERLAP — how far this section starts before offerings' box ends, and the
   only lever on how early the entrance runs. It is a negative margin rather than
   a change to .off's height so nothing inside offerings is touched: its own
   scroll mapping, speeds and integration are untouched, the box that follows it
   just starts sooner.

   128 is measured, and two earlier guesses at it were both wrong in instructive
   ways.

   The first reasoned from design-px offsets inside the panel and produced "about
   7vh of slack" — it ignored how far the panel itself had already slid. Sampling
   instead, against .work's own top, showed ~1050px of genuinely dead scroll:
   offerings gone, .work not yet on screen, the piece frozen at 6.85x.

   The second closed all of it by measuring against .off__list, and clipped the
   headline. THE LIST IS NOT THE LAST THING OUT. It overtakes the panel — that
   overtake is the whole point of vList > vPanel — so it leaves FIRST, and
   .off__line--4 is what is still on screen after it has gone. Measured against
   the line instead:

       d      line4Bot   workTop   clipped
       -300      257       300       no      <- last clean frame
       -200      206       200       6px
          0       72         0      72px
       +88        ~0                          <- the line finally clears

   So the pin has to land at d = +88, not at 0. 128vh puts it at about +118,
   ~25px clear of the line. Past ~131 it starts cutting the headline again. */
.work{position:relative; z-index:2; margin-top:-128vh; background:#141414;}
/* the #pricing target. Zero-size, and remeasure() writes its `top` — see the
   markup comment at the bottom of the section. */
.wk-anchor{position:absolute; left:0; width:0; height:0; pointer-events:none;}
.work__panel{
  position:sticky; top:0; height:100vh; overflow:hidden;
  isolation:isolate; background:#141414;
}
/* ---- the run-in edge ----
   .work is already ABOVE .off — z-index 2 against its 1 — so the cut you see
   while the piece is arriving is not stacking order, it is this panel's own
   overflow:hidden. Over the run-in the panel's box top sits partway down the
   screen (214px of it showing at e=0, growing to the full viewport as it pins),
   and the still's glow gets guillotined along that line.

   Over the run-in the section drops BOTH the clip and its own opacity, and
   lightens instead. The flight is an opaque plate with #141414 baked into it —
   which is exactly what makes it cheap — so simply unclipping it would blank
   the headline. Under `lighten` that baked ground stops mattering: it is the
   same #141414 as everything behind it, so max() leaves it alone, the glow wins
   wherever it is brighter than the backdrop, and offerings' cream headline
   (#FFF1E9) wins over the glow. The piece rises through the leaving headline
   instead of wiping it.

   mix-blend-mode has to be on .work ITSELF, not on the still. .work carries a
   z-index, .work__panel an isolation and .work__pose a transform — three
   stacking contexts between the still and the page — so a blend down there
   composites against the panel and never reaches offerings.

   ONE TRAP ALREADY PAID FOR HERE. The flight was re-baked with a coverage map
   so the clip could be dropped, and the map shipped as a GREYSCALE webp — which
   has no alpha channel, so the mask resolved to opaque and did nothing, and what
   rendered was raw unpremultiplied colour: a saturated orange field clipped at
   1.0. If that route is taken again the coverage must live in an ALPHA channel
   or the rule needs mask-mode:luminance — and it needs looking at in a browser,
   not just a round-trip check. */
/* While the piece is still far away the section LIGHTENS instead of covering.
   It pins ~500px before offerings' headline reaches the top, and an opaque panel
   there would wipe that headline off the screen. max(#141414, #141414) is
   identity, so the section's own black is a no-op against everything behind it;
   the glow wins wherever it is brighter; and the cream headline (#FFF1E9) wins
   over the glow. The headline finishes leaving THROUGH the arriving glow.
   No transparency involved — the root is #000, not #141414, so going transparent
   would leak a darker band past .off's box.
   NOT SHIPPED. A mix-blend-mode on .work makes the whole section a blended
   group, which takes it off the pure-composited-transform path and re-rasters
   the subtree every frame — the exact opposite of what the entrance needs. The
   panel simply covers offerings as it arrives, which is what a section handover
   looks like anyway. If the headline must survive the arrival, the cheap way is
   an alpha channel on the flight, not a blend on the section. */
/* Before the panel pins its box is only a strip, so the flight would be cut
   along a moving edge. Nothing is drawn until it is pinned; the still's own .3s
   opacity transition fades it in on the frame the animation starts. */
.work.is-pre .work__still{opacity:0; visibility:hidden;}

/* The transparency machinery is GONE, and with it the flight's alpha channel,
   the mask on .work__still and the ground plate that closed the seam it opened.
   That whole apparatus existed to let this section pin BEFORE offerings had
   finished leaving. It cost a masked render surface at every scale, and it was
   also where the faint orange outline came from.
   The section is opaque again and simply arrives after offerings. OVERLAP below
   is the one knob. */
/* No invented bloom here. The room light is Figma's own two glow plates
   below — a hardcoded orange radial was standing in for them, which also
   meant it could not follow the screen colour. */

/* ---- the big frame: full width, flush to the top of the viewport ---- */
.work__frame{
  position:absolute; left:0; top:0;
  width:100%; height:calc(765 * var(--u));
}

/* ---- the LED panel ----
   Sized as a FRACTION OF THE FRAME (1044/1920 = 54.375% wide) rather than in
   design px, and anchored by its CENTRE, because the centre is the one point
   all four entrance poses share — a rotated layer's top-left moves even when
   the piece is only enlarging in place. Everything inside is a fraction of
   the TV in turn, so the entrance is one transform on one element: nothing
   below re-lays out, and the blurs scale with it exactly as Figma scales them
   with the node.
   The transform here is the settled pose, so a TV that never gets a scroll
   frame is still correct. */
.work__pose{
  position:absolute;
  left:50%; top:59.37136%;             /* 454.191 / 765 */
  width:54.375%;                       /* 1044 / 1920 */
  aspect-ratio:1044 / 733.7762;
  transform-origin:50% 50%;
  transform:translate(-50%,-50%);
  will-change:transform;
}
.work__tv{position:absolute; inset:0;}

/* ---- the flight image, and the swap ----
   Box is the plate padded by 4 sigma of the far glow on every side, which is
   exactly where that glow reaches zero — so the still's own edges are pure
   #141414 over a #141414 section and cannot be seen, at any scale or rotation.
   That is the whole reason it can be a flat opaque rectangle.

   visibility, not just opacity, on both sides of the swap: an opacity:0 element
   is still in the render tree and Chrome is not obliged to skip painting it,
   and skipping the live subtree's paint is the entire point. The 0s visibility
   transition is delayed only on the outgoing side, so both are drawn through
   the 200ms crossfade and neither pops. */
.work__still{
  position:absolute;
  /* 2.5 sigma of padding, not 4. At 2.5 the far glow is at 0.006 of peak, which
     is invisible over a #141414 section, and the box is 41% smaller in area —
     which is 41% less surface at every scale the piece is drawn at. At 6.85x,
     four sigma was a 12,800 x 10,000 box. */
  left:-33.11407%; top:-46.33385%;
  width:166.22804%; height:172.07491%;
  isolation:isolate;                 /* keeps plus-lighter off the page behind */
  pointer-events:none;
}
.work__still__ch,
.work__still__soft{position:absolute; inset:0; width:100%; height:100%;}
/* plus-lighter, not screen: the two bakes hold disjoint channels, so adding
   them is exact rather than approximate, and plus-lighter is the one blend the
   compositor can do without reading back a backdrop. */
/* the two offsets and the defocus opacity are written straight onto these
   three elements by setPose — see the note there. */
.work__still__ch--c{mix-blend-mode:plus-lighter;}
/* the defocus: an opaque pre-blurred copy faded in over the pair. Its sigma is
   baked in DESIGN px, so on screen it scales with the piece — ~18px at the
   6.07x start, resolving as the piece approaches, which is what a defocus does.
   Cross-dissolving to a blurred plate rather than running blur() is the whole
   reason there is no filter surface here at any scale. */
.work__still__soft{opacity:0;}

/* THE SWAP IS A HARD CUT, in one frame, and it has to be.

   It was a fade. Two versions, both wrong, and the second is the subtle one:

   Cross-dissolving both opacities DIPS — at the halfway point the composite is
   0.75 of the picture plus 0.25 of the background, a visible darkening.

   Fading only the still out over a live piece already at full opacity fixes the
   dip and introduces a PULSE. The still is masked, so wherever its alpha is
   below 1 — which is the whole glow — the result is a*A*C + (1-a*A)*LIVE. Its
   colour was solved to be composited against the GROUND, not against an already
   rendered copy of itself: A*C + (1-A)*g = R, so substituting LIVE for g adds
   (1-A)*(R-g), about 18/255 through the glow. The glow adds to itself for the
   length of the fade.

   There is no fade that avoids both. Any frame with both layers drawn double
   counts the glow, because the still's alpha is a real coverage map and the
   thing behind it is the same piece. So they are never drawn together: one
   frame the still, the next the live piece. They agree to ~2/255 and the piece
   is perfectly still at that moment, so the cut has nothing to show. */
.work__tv                   {visibility:hidden;}
.work__still                {visibility:visible;}
.work.is-settled .work__tv  {visibility:visible;}
.work.is-settled .work__still{visibility:hidden;}
.work__tvimg{position:absolute; inset:0; width:100%; height:100%;}

/* The lens used to live here, as drop-shadow pairs on .work__tvimg,
   .work__screen and .work__grid. It moved onto the still: the live layers are
   not drawn at all while the piece is travelling, and drop-shadow is useless on
   the still anyway because that image is opaque — its alpha is a rectangle, so
   the "fringe" would be a rectangle too. */

/* 529:4853 'Vector 67'/'Vector 68' — two stacked copies, SCREEN, LAYER_BLUR
   4.5789 -> 2.2895. These are the piece glow: small glowy vectors sitting ON
   the asset, not a halo around it. Painted as a mask over a solid fill instead
   of the baked SVG so the colour can follow the screen; the SVG's own alpha
   ramp still shapes the falloff.
   The box is the node's own 29.7632x28.6184 at (835.0852, 558.6308) of the TV.
   The old build drew it in a 34x33 box for a 26x25 node, which with
   `center/contain` does not pad the mask — it SCALES it, so the glow shipped
   31% oversized and 2px off centre. A CSS blur expands its own paint region;
   it never needed the room. */
.work__piece{
  position:absolute;
  left:79.98901%; top:76.13134%;
  width:2.85088%; height:3.90014%;
  background:var(--piece, #FF5826);
  -webkit-mask:url("data:image/svg+xml,%3Csvg%20width=%2234%22%20height=%2233%22%20viewBox=%220%200%2034%2033%22%20fill=%22none%22%20xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg%20style=%22mix-blend-mode:screen%22%3E%3Cpath%20d=%22M15.5%207H4V29L30%2024.5V6L16.5%204L15.5%207Z%22%20fill=%22url(%23paint0_linear_433_3486)%22/%3E%3C/g%3E%3Cdefs%3E%3ClinearGradient%20id=%22paint0_linear_433_3486%22%20x1=%2217%22%20y1=%224%22%20x2=%2217%22%20y2=%2229%22%20gradientUnits=%22userSpaceOnUse%22%3E%3Cstop%20stop-color=%22%23FF5926%22/%3E%3Cstop%20offset=%221%22%20stop-color=%22%23FF8226%22%20stop-opacity=%220%22/%3E%3C/linearGradient%3E%3C/defs%3E%3C/svg%3E") center/contain no-repeat;
  mask:url("data:image/svg+xml,%3Csvg%20width=%2234%22%20height=%2233%22%20viewBox=%220%200%2034%2033%22%20fill=%22none%22%20xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg%20style=%22mix-blend-mode:screen%22%3E%3Cpath%20d=%22M15.5%207H4V29L30%2024.5V6L16.5%204L15.5%207Z%22%20fill=%22url(%23paint0_linear_433_3486)%22/%3E%3C/g%3E%3Cdefs%3E%3ClinearGradient%20id=%22paint0_linear_433_3486%22%20x1=%2217%22%20y1=%224%22%20x2=%2217%22%20y2=%2229%22%20gradientUnits=%22userSpaceOnUse%22%3E%3Cstop%20stop-color=%22%23FF5926%22/%3E%3Cstop%20offset=%221%22%20stop-color=%22%23FF8226%22%20stop-opacity=%220%22/%3E%3C/linearGradient%3E%3C/defs%3E%3C/svg%3E") center/contain no-repeat;
  mix-blend-mode:screen;
  filter:blur(calc(2.29 * var(--u)));
  pointer-events:none;
  transition:background .5s var(--ease);
}

/* 529:4848 'Frame 1820556610' — the screen itself, 991.3417x518.5657 at
   (26.3286, 32.0527) of the TV, r 2.2895. The glow plates and the LED grid
   share exactly this box, so they are one rule. */
.work__screen,
.work__grid{
  position:absolute;
  left:2.521897%; top:4.368179%;
  width:94.956101%; height:70.670881%;
}
.work__screen{
  border-radius:calc(2.2895 * var(--u));
  overflow:hidden;
  background:#000;
}
/* The picture, and only the picture — the slides and the 26 wipe strips. Same
   box as .work__screen, so nothing re-lays out; it exists purely so the exit
   has something to shut that is not also carrying the screen's black and its
   corner. See the comment on the element. */
.work__pic{position:absolute; inset:0;}
/* 529:4856 'screen item (replacable)'.
   Two custom props per slide, deliberately: --shot is the picture, --slide is
   that picture's own mean colour. show() reads backgroundColor to drive the
   glow plates and --piece, so the room light tracks the artwork instead of a
   brand colour. Card 0 puts the orange gradient in --shot and its mean in
   --slide, so it needs no special case anywhere in the JS. */
.work__slide{
  position:absolute; inset:0;
  display:grid; place-items:center;
  background-color:var(--slide);
  background-image:var(--shot,none);
  background-size:cover;
  background-position:center;
  opacity:0; visibility:hidden;
}
.work__slide.is-on{opacity:1; visibility:visible;}
/* 529:4858 — the mark on the logo card, 118x92 of a 991.34x518.57 screen.
   PINNED to the Figma offset, not grid-centred. Its node sits 1.0 x 0.64 design
   px off the screen's exact middle, which is invisible on its own — but the
   flight image bakes the Figma position, and a 1px shift of a hard black shape
   on bright orange is the single largest error in the still-to-live swap. */
.work__mark{
  position:absolute;
  left:43.94357%;                    /* 435.6714 / 991.3417 */
  top:41.00258%;                     /* 212.6445 / 518.5657 */
  width:11.903007%; height:17.741118%;
  pointer-events:none;
}
/* The flat-colour stand-in needed the project name burned on the screen. The
   picture carries the work now and the name still reads in the copy row, so
   this stays for screen readers only. */
.work__slide b{
  position:absolute; width:1px; height:1px;
  overflow:hidden; clip-path:inset(50%); white-space:nowrap;
}
/* 529:4851 / 529:4852 — the two glow plates. They sit ABOVE the panel photo
   and BELOW the slide, so all that shows is the spill around the screen; that
   spill is what lights the bezel. Deliberately NOT inside .work__screen, which
   clips.
   LAYER_BLUR 297.6316 and 22.8947 -> 148.8158 / 11.4474 by the usual halving.
   Read off 529:4851/4852 directly — deriving them by ratio from the first
   entrance frame put them at 133.3 / 10.3, which is 10% short. Cross-check:
   they are the old 912-space build's 260/20 times the 1.14474 the whole piece
   grew by, so the two numbers agree from both directions.
   SCREEN, not plus-lighter: the bezel has bright metal highlights, and
   screen(.9,.5)=.95 where plus clips to 1 and blows them out. The grid can use
   plus-lighter because LINEAR_DODGE *is* additive; these cannot.
   --glowc is re-keyed per card from the screen's own colour, so the room light
   follows the work instead of staying locked to the orange of the logo card. */
/* THE BLUR IS PRE-BAKED. Both plates were `filter:blur()` and that was the
   whole performance problem: a CSS blur is rasterised at the DEVICE resolution
   the element is currently drawn at, so while the piece flies in at 6x the far
   plate is a ~900px-radius Gaussian over a ~6000x4400 surface, recomputed on
   every scroll frame. Nothing else in the section is within an order of
   magnitude of that.

   What the plate actually IS, though, is a flat colour times a blurred
   rectangle — `show()` overwrites `background` with the card's own mean colour,
   so the gradient never survives to paint. A blurred rectangle is a fixed
   shape. So it is baked once, offline, as an ALPHA MASK over a solid fill:
   identical output by construction (colour C at alpha = blur(rect) is exactly
   what blurring a solid C rect produces), one texture read per pixel instead of
   a Gaussian, resolution-independent at every scale, and the colour still
   follows the artwork because the fill is still `--glowc`.

   The far mask is 545x427 (a 149px blur has nothing above that spatial
   frequency to lose — measured against a full-resolution blur it is under one
   output level everywhere once the 0.4 opacity is applied); the near one is
   full-size 1083x610 and therefore exact, because at quarter size its halo
   edge drifted 10/255 and that is a visible ring. Their boxes are the
   plate padded by 4 sigma on every side, which is where the blur's spill went
   before. Note the far mask peaks at alpha 233, not 255: the plate is only 519
   tall against a 149 sigma, so a real blur never reaches full opacity in the
   middle either.

   They are data: URIs, not files, and that is not optional — on a file:// page
   a mask-image that fails CORS resolves to transparent black and the element
   vanishes with no console error. Same reason as .work__piece above.

   SCREEN, not plus-lighter: the bezel has bright metal highlights, and
   screen(.9,.5)=.95 where plus clips to 1 and blows them out. The grid can use
   plus-lighter because LINEAR_DODGE *is* additive; these cannot.

   Radii are Figma's LAYER_BLUR 297.6316 and 22.8947 -> 148.8158 / 11.4474 by
   the usual halving, read off 529:4851/4852 directly. Deriving them by ratio
   from the first entrance frame gave 133.3 / 10.3, which is 10% short.
   Cross-check: they are the old 912-space build's 260/20 times the 1.14474 the
   whole piece grew by, so the two routes agree. */
.work__glow{
  position:absolute;
  background:var(--glowc, #FF4E0C);
  mix-blend-mode:screen;
  pointer-events:none;
  -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat;
  -webkit-mask-size:100% 100%;   mask-size:100% 100%;
  transition:background .5s var(--ease);
}
.work__glow--far{
  left:-54.49560%; top:-76.75506%; width:208.99120%; height:232.91735%;
  opacity:.4;
  -webkit-mask-image:url("data:image/png;base64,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");
          mask-image:url("data:image/png;base64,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");
}
.work__glow--near{
  left:-1.86403%; top:-1.87206%; width:103.72806%; height:83.15136%;
  -webkit-mask-image:url("data:image/png;base64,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ETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAIHYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYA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");
          mask-image:url("data:image/png;base64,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ETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAIHYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAACAiB0AAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAROwAAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAIGIHAAAAQMQOAAAAgIgdAAAAABE7AAAAgIgdAAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAAETsAAAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAACBiBwAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAAAROwAAAAAidgAAAABE7AAAAACI2AEAAABE7AAAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAAAgYgcAAABAxA4AAACAiB0AAAAAETsAAAAAInYAAAAAETsAAAAAInYAAAAAROwAAAAAiNgBAAAAELEDAAAAiNgBAAAAELEDAAAAIGIHAAAAQMQOAAAAgIgdAAAAQMQOAAAAgIgdAAAAABE7AAAAACJ2AAAAABE7AAAAACJ2AAAAAETsAAAAAIjYAQAAABCxAwAAAIjYAQAAABCxAwAAACBiBwAAAEDEDgAAAICIHQAAAEDEDgAAAICIHQAAAAAROwAAAAAidgAAAABE7AAAAAAidgAAAABE7AAAAACI2AEAAAAQsQMAAACI2AEAAAAQsQMAAAAgYgcAAABAxA4AAACAiB0AAABAxA4AAACAiB0AAAAAETsAAAAAInYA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");
}

/* 529:4859 — the LED grid, LINEAR_DODGE @ .7, sits OVER the screen content */
.work__grid{
  opacity:.7; mix-blend-mode:screen; mix-blend-mode:plus-lighter;
  pointer-events:none;
}
/* The broken-row boot fill is GONE — 26 shutter elements that assembled the
   screen in scattered bands the first time the panel appeared. It read as a
   second, near-identical copy of the card-to-card wipe and it cost 26 nodes
   each carrying two transitions, on the one frame the section is busiest.
   The card-to-card wipe below is the one that stays. */

/* --- strip wipe, scrubbed by scroll ---------------------------------------
   The incoming screen lands in horizontal strips, bottom to top, driven by
   scroll position rather than by a clock — so the front tracks the wheel and
   retreats if you scroll back. Each strip SNAPS: opacity is only ever 0 or 1,
   never interpolated. The boundary tears because each strip's crossing point
   carries a random offset, and that raggedness is the entire effect.

   No transition here on purpose. The strips are built once and JS flips only
   the ones whose state actually changed on a given scroll frame, so timing
   lives entirely in the scroll position. An animated mask would instead mean
   rebuilding a 26-stop gradient every frame.
   Sits above the slides, per DOM order. */
.work__wipe{position:absolute; inset:0; pointer-events:none;}
.work__wipe i{
  position:absolute; left:0; width:100%;
  background-size:calc(991.3417 * var(--u)) calc(518.5657 * var(--u));
  background-repeat:no-repeat;
  /* Closed by default: inset 100% from the top leaves zero height. Each strip
     opens upward from its own BOTTOM edge as the front reaches it, which is the
     direction the front travels — so a part-open strip is always flush with the
     filled strip beneath it. Opening from the centre instead left an unfilled
     sliver under every partial strip, cutting it loose from the solid region and
     reading as broken floating lines rather than an advancing edge.
     clip-path rather than scaleY or an animated height, because the element's
     geometry never changes: the picture underneath is uncovered without being
     squashed and without any background-position compensation. */
  clip-path:inset(100% 0 0 0);
}

/* ---- the 1400 row -------------------------------------------------------
   Figma 529:4805, a plain horizontal auto-layout: 225 / 460 / 460 / 225 with
   a 10 gap, tops aligned. flex-start on the cross axis is the whole "frames
   can extend downward" requirement — every column is fixed in WIDTH and free
   in HEIGHT, so a longer headline pushes its own column down and leaves the
   other three where they are.
   Hidden until the logo card hands over to 001; the entrance shows the TV and
   nothing else. */
.work__meta{
  position:absolute;
  left:calc(260 * var(--u)); top:calc(765 * var(--u));
  width:calc(1400 * var(--u));
  display:flex; align-items:flex-start; gap:calc(10 * var(--u));
  opacity:0; transform:translateY(calc(16 * var(--u)));
  pointer-events:none;
  transition:opacity .7s var(--ease), transform .7s var(--ease);
}
.work.is-live .work__meta{opacity:1; transform:none; pointer-events:auto;}
/* THE FROZEN LINES. The copy is re-rendered as one block per VISUAL line so the
   scroller can change them one at a time as it crosses them.

   `display:block` IS LOAD-BEARING, and losing it is not subtle: <i> is inline by
   default and the line elements are appended with no whitespace between them, so
   without this the browser runs them back into one string with the word boundary
   at every fold missing - REAL TIME TOKEN ANALYTICS / WITHOUT... comes out as
   'ANALYTICSWITHOUT' - and then re-wraps the result. Blocks are also what stops
   the browser re-folding a sentence while the randomiser is rewriting its letters
   sixty times a second, and what gives each line a box for the scroller to cross.
   <i> rather than <span> so the existing '#wkTags span' query keeps meaning what
   it meant. */
.work__ln{display:block; font-style:normal;}
.work__ln:empty{min-height:1em;}

.work__col{flex:0 0 auto;}
.work__col--idx {width:calc(225 * var(--u));}
.work__col--head{width:calc(460 * var(--u));}
.work__col--body{width:calc(460 * var(--u));}
.work__col--meta{width:calc(225 * var(--u)); text-align:right;}

.work__num{
  height:calc(64 * var(--u));
  font:700 calc(80 * var(--u))/calc(64 * var(--u)) 'OffBit Trial',monospace;
  letter-spacing:-.01em; color:#FFF1E9; opacity:.4; white-space:nowrap;
}
.work__head{
  margin:0;
  font:700 calc(32 * var(--u))/calc(32 * var(--u)) 'OffBit Trial',monospace;
  letter-spacing:-.01em; color:#FFF1E9;
}
/* Rows are flowed, not absolutely pinned. Figma's x offsets come off
   hand-sized text boxes that are ~6px wider than the glyphs actually measure,
   so pinning to them let the second tag collide with the first once the real
   text ran long. The 8 gap is the true Figma gap between them; the two rows
   are explicit because the column is wide enough to fit all four on one line
   and letting them wrap would silently collapse the pair. */
.work__tags > div{
  display:flex; gap:calc(8 * var(--u)); height:calc(24 * var(--u)); align-items:center;
}
.work__tags span{
  height:calc(24 * var(--u));
  font:500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.09em; color:#FFAF2F; white-space:nowrap;
  /* 529:4813 carries TWO drop shadows, not one — 6 at .7 over 14 at .4 */
  text-shadow:0 0 calc(6 * var(--u)) rgba(255,177,53,.7),
              0 0 calc(14 * var(--u)) rgba(255,154,53,.4);
}
.work__desc{
  margin:calc(14 * var(--u)) 0 0;
  font:500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.09em; color:#FFF1E9; opacity:.7;
}
/* 529:4818 — 449 wide, right-aligned in the 460 column, space-between */
.work__acts{
  margin:calc(40 * var(--u)) 0 0 calc(11 * var(--u));
  width:calc(449 * var(--u)); height:calc(24 * var(--u));
  display:flex; align-items:center; justify-content:space-between;
}
/* VIEW PROJECT — Figma 529:4819. Same three-layer union recipe as CONTACT but
   in #272BFF, plus a detached 6x25 tab. */
.work__view{
  position:relative; flex:0 0 auto;
  width:calc(145 * var(--u)); height:calc(24 * var(--u));
  text-decoration:none;
}
.work__view__shape{                     /* union: node 144.6x30.2 @ (0,-2), 0.5 export gutter */
  position:absolute;
  left:calc(-0.5 * var(--u)); top:calc(-2.5 * var(--u));
  width:calc(146 * var(--u)); height:calc(32 * var(--u));
}
.work__view__shape--g1{opacity:.7; mix-blend-mode:screen; filter:blur(calc(15 * var(--u)));}
.work__view__shape--g2{mix-blend-mode:screen; filter:blur(calc(2 * var(--u)));}
/* Rectangle 40027 — 6x25, r2, stroke #272BFF@.5, fill #272BFF@.08 */
.work__view__tab{
  position:absolute;
  left:calc(-12 * var(--u)); top:calc(1 * var(--u));
  width:calc(6 * var(--u)); height:calc(25 * var(--u));
  border-radius:calc(2 * var(--u));
  border:calc(1 * var(--u)) solid rgba(39,43,255,.5);
  background:rgba(39,43,255,.08);
}
.work__view__num,
.work__view__label{
  position:absolute; top:0; height:calc(24 * var(--u));
  font:500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.06em; color:#fff; white-space:nowrap;
}
.work__view__num  {left:calc(6  * var(--u)); width:calc(23  * var(--u));}
.work__view__label{left:calc(33 * var(--u)); width:calc(106 * var(--u));}
/* laid out, not pinned — Figma has a 15 gap either side of the slash. Pinning
   left the slash sitting on top of PREV as soon as the rendered text differed
   from the node width. */
.work__nav{
  flex:0 0 auto;
  display:flex; align-items:center; gap:calc(15 * var(--u));
  height:calc(24 * var(--u));
  font:600 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.09em; color:#FFF1E9;
}
.work__nav button{
  height:calc(24 * var(--u));
  background:none; border:0; padding:0; cursor:pointer; color:inherit;
  font:inherit; letter-spacing:inherit; opacity:.7; white-space:nowrap;
  transition:opacity .2s var(--ease);
}
.work__nav button:hover{opacity:1}
.work__nav button:disabled{opacity:.3; cursor:default}
.work__nav .s{opacity:.7}

/* right column — date at the top, url 82 down, both flush right */
.work__date,
.work__url{
  height:calc(24 * var(--u));
  font:500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.09em; color:#FFF1E9; opacity:.7; white-space:nowrap;
}
.work__url{margin-top:calc(58 * var(--u));}

/* 529:4860 — tick + three rules, 1px #FF5638 @ .5, on y=1009 of the 1080
   stage. It used to travel vertically as a scroll indicator; the restructure
   puts the copy row where it used to sweep, so it sits still now.

   It is the one thing in this section that has to escape the stage. The stage
   is 1080 * --u tall and a 1902x983 window only has room for 1061 * --u of it,
   so a plain top:1009 puts the rule 8px below the fold on an ordinary laptop —
   it would never once be seen. clamp() reads outside-in: sit 71 above the
   bottom of the VIEWPORT, but never lower than the Figma y and never higher
   than 30 under the copy row, which is where it would otherwise collide on a
   wide, short window. At exactly 1920x1080 all three agree on 1009. */
/* ---- THE SCROLLER, Figma 538:6046 ----------------------------------------
   FULL WIDTH. In Figma it is pinned left 12 / right 32 of the 1940 artboard,
   but the inside is a real auto-layout built to absorb whatever width it is
   given, so it is authored here at 100% and the flex does the rest. That is
   also why it is a flex row and not three absolutely-placed bars any more:
   only the MIDDLE line is a fixed 1394.853; the two short ones are `flex:1`
   and share whatever is left over. At 1920 they come out at 240 each, which
   is what the old hard-coded numbers were.

   The measurements, off the 1:1 render rather than off codegen:

   - y 1009 in the artboard, so 999 in the viewport - the artboard carries the
     usual 10px inset. It was at 1009 here, ten low.
   - the tick's own flex box is 21.147 wide but the ARTWORK is 20, and it
     carries margin-right -16, so its advance is 5.147 and the lines start
     there. Authored as the 20 the svg actually is, with the margin folded to
     -14.853 so the advance still lands on 5.147.
   - work-tick.svg already has opacity="0.8" on its path. The rule used to set
     opacity:.8 on the img as well, which shipped it at 0.64.
   - the lines are ZERO-height boxes centred in the 11px band with their stroke
     drawn on the -1 inset, so the stroke's BOTTOM edge sits on the band's
     centre line: 4.5..5.5, not 5.5..6.5. `margin-bottom:1u` puts it there,
     because flex centres the margin box, not the element.
   - the middle run is DASHED - 173 of them, pitch 8.015, dash 4.657. */
.work__rule{
  position:absolute; left:0;
  top:clamp(calc(969 * var(--u)), calc(100vh - 81 * var(--u)), calc(999 * var(--u)));
  width:100%; height:calc(11 * var(--u));
  pointer-events:none;
  /* only the LAST of the four entrance frames carries the rule, and it is right
     that way round: a lone tick and three hairlines sitting at the bottom of an
     otherwise empty frame read as something left behind. It arrives with the
     piece, not with the copy. */
  opacity:0; transition:opacity .5s var(--ease);
}
.work.is-landed .work__rule{opacity:1;}
/* two identical layers, the second one blurred and screened over the first for
   the bloom. Building only the crisp half loses the glow entirely. */
.work__rule > div{position:absolute; inset:0; display:flex; align-items:center;}
.work__rule > div + div{opacity:.7; mix-blend-mode:screen; filter:blur(calc(5 * var(--u)));}
.work__rule img{
  flex:0 0 auto;
  width:calc(20 * var(--u)); height:calc(11 * var(--u));
  margin-right:calc(-14.853 * var(--u));
}
.work__rule > div > span{
  flex:1 0 0; min-width:0;
  display:flex; align-items:center; gap:calc(8 * var(--u));
}
.work__rule i{
  height:calc(1 * var(--u));
  margin-bottom:calc(1 * var(--u));
  background:#FF5638; opacity:.5; display:block;
}
.work__rule i:nth-of-type(1),
.work__rule i:nth-of-type(3){flex:1 0 0; min-width:0;}
.work__rule i:nth-of-type(2){
  flex:0 0 calc(1394.853 * var(--u));
  background:repeating-linear-gradient(90deg,
    #FF5638 0 calc(4.66 * var(--u)), transparent calc(4.66 * var(--u)) calc(8.015 * var(--u)));
}

```

#### Adjacent CSS the entrance depends on, outside 1511-2138

`index.html:34`, `index.html:41`, `index.html:49` — the tokens every `calc()` above resolves against:

```css
  --u: calc(100vw / 1920);
```
```css
  --ucap: min(1px, calc(100vw / 1920));
```
```css
  --ease: cubic-bezier(.22,.61,.36,1);
```

`--u` is re-written by JS on every resize to `document.documentElement.clientWidth / 1920` (`index.html:7431-7443`), so it tracks real content width, not `100vw` including the scrollbar gutter.

`index.html:393-395` — what `wk-solo` does (the class `measure()` writes on `<html>`):

```css
html.wk-solo .logo,
html.wk-solo .ticker,
html.wk-solo .nav{opacity:0; pointer-events:none;}
```

`index.html:1014-1028` — `.off`, the section the entrance overlaps by 128vh:

```css
.off{
  position:relative;
  /* Clears #env, exactly as .sec2's own z:1 does. Without it this section
     paints UNDER the fixed shader canvas, and the canvas is opaque black over
     the stretch just after section 2 — which is what the long "gap" between the
     two sections actually was. Not dead scroll: the whole composition was
     already there, mid-rise, behind the envelope. Proved by hiding #env, which
     brought back the offerings block AND the nav in the same frame. */
  z-index:1;
  background:#141414;
  /* Fallback only. The driver overwrites this with vh + U_END once it has
     integrated the speed curve — the section has to be exactly long enough to
     pay back everything the slowed stretch borrows. See the driver. */
  height:330vh;
}
```

`index.html:1029-1049` — `.off__panel`, the sticky panel whose range the 128vh
overlap is measured against. It is the other half of the handoff arithmetic in
2.5, so it is reproduced here rather than left as a citation:

```css
.off__panel{
  position:relative;
  height:100vh;
  /* Sticky, and NOT to hold anything still. The compositor cancels the scroll
     in the same frame as the scroll, which leaves script writing only the slow
     creep on top — the same division of labour section 2 landed on. Cancelling
     the whole scroll from script instead means a main-thread transform racing a
     compositor scroll, and every late frame shows the full scroll through. */
  position:sticky;
  top:0;
  overflow:hidden;
  isolation:isolate;
  /* NO background. .off itself paints #141414 and its box never moves, so this
     was a redundant second opaque layer — but a MOVING one, because the drift
     is written here. Across the pre-roll the panel box rides up above the
     section and its background goes with it, landing exactly on section 2's
     last line: measured at 0px clearance, touching, with any longer pre-roll
     tipping it into covering live text. Dropping it removes the failure mode
     and lets the pre-roll extend as far as the motion needs. */
  will-change:transform;
}
```

`index.html:2167-2171` and `index.html:2194-2200` — the two wrappers the entrance's DOM lives inside. They
are inert during the entrance (`.work__exit` transform is identity, `.work__lens`
`filter` is `none`, until `setExit()` writes them), but they define the boxes every
percentage inside resolves against:

```css
.work__exit{
  position:absolute; inset:0;
  transform-origin:calc(960 * var(--u)) calc(378.638615 * var(--u));
}
.work.is-exiting .work__exit{will-change:transform;}
```
```css
.work__lens{
  position:absolute;
  left:-12.5%; top:-12.5%; width:125%; height:125%;
  background:#141414;
}
.work__lens > .work__exit{left:10%; top:10%; width:80%; height:80%; right:auto; bottom:auto;}
.work__lensdef{position:absolute; width:0; height:0; overflow:hidden;}
```

---

### 2.3 The poses of the piece

#### What Figma has, and what actually ships

Every figure comes off the frame's own `relativeTransform`, NOT its bounding box:
three of the four poses are rotated, and a rotated group's `absoluteBoundingBox`
is not its size (`README.md:583` records the start frame reporting 8349x8732 for a
layer that is 7151x5026; the in-code comment at `index.html:8273-8275` quotes
7448x6283 for 6341x4457). `size` and `relativeTransform` only appear in the Figma
REST payload with `&geometry=paths`. Neither bbox figure is used by any shipped
code path — they are cautionary notes. UNVERIFIED: the two bbox figures disagree
with each other and I cannot resolve which frame each refers to without the Figma
file.

`index.html:8288-8290` and `index.html:8292-8317` — all five poses as written:

| node | role | scale `s` | rotation `r` | centre `(cx, cy)` in the 1920x765 frame's design space |
|---|---|---|---|---|
| **531:4875** | **shipped START, `P0`** | **6.85005** | **-52.3279 deg** | **(1919.529, 5776.186)** |
| **529:4845** | **shipped END, `P1`** | **1.00000** | **0.0000 deg** | **(960.000, 454.191)** |
| 511:3672 | dropped middle (kept in source, never interpolated) | 4.20751 | -16.3403 deg | (1308.907, 2197.248) |
| 511:3709 | dropped middle (kept in source, never interpolated) | 1.77326 | -7.7538 deg | (1004.954, 996.525) |
| 529:4770 | superseded start (kept in source, not used) | 6.07354 | -19.0583 deg | (1667.218, 4916.398) |

`HOME_X = P1.cx = 960`, `HOME_Y = P1.cy = 454.191` (`index.html:8290`).

**Only two knots are on the shipped path.** The four Figma poses are nowhere near
one straight line — measured against each channel's own range, pose 2 is 37%
through the SCALE, 14% through the ROTATION, 51% through x and 61% through y. A
uniform Catmull-Rom through all four accelerates and decelerates three separate
times on the way down, and that read as the piece hunting for a frame. What ships
lerps P0 to P1 on ONE parameter `e`, every channel, so every edge of the rotated
bounding box is monotone (checked numerically: 4000 samples through the real
bezier, every one of top, bottom, left, right, scale and rotation monotone, no
reversal). The two middles are therefore NOT keyframes of the shipped animation
and do not lie on it: at the `e` where the shipped scale equals 4.20751
(`e = 0.45171`) the shipped rotation is -28.70 deg, not the -16.3403 deg of node
511:3672.

The start pose is a LATER Figma frame than the original. Rotated 52 degrees the
piece's own glow spans an axis-aligned box tall enough to reach past the top of
the viewport at `e = 0`, where the old 6.07354 / -19.0583 pose left it 70-odd
design px short of the fold. That is what puts something on screen from the very
first frame instead of a black opening stretch.

#### The per-frame writes, as functions of `e`

`index.html:8515-8602`, `setPose(e)`:

```
s  = 6.85005 + (1.00000 - 6.85005) * e               // scale
r  = -52.3279 + (0.0000 - -52.3279) * e              // rotate, deg
dx = 1919.529 + (960.000 - 1919.529) * e - 960.000   // design px
dy = 5776.186 + (454.191 - 5776.186) * e - 454.191   // design px

#wkPose.style.transform =
  'translate(-50%,-50%) translate(calc(<dx.toFixed(2)> * var(--u)),calc(<dy.toFixed(2)> * var(--u)))'
  + ' rotate(<r.toFixed(3)>deg) scale(<s.toFixed(5)>)'
```

Read right to left: scale, then rotate about the piece's own centre, then move the
centre, then the `-50%` that put the centre on the anchor in the first place.
Offsets stay in `--u`, not px, so a resize needs no recompute. The string is
compared against `lastPose` and written only when it changes.

**There is no drift term.** The panel is sticky, so before it pins it rides up
with the document; an earlier build subtracted `(wkTop - scrollY)` to hold the
piece still, and that cannot be made smooth — the panel is moved by the
COMPOSITOR, instantly, and this transform is written by SCRIPT, a frame late, so
the pair resolves at `visual = -y(N-1) - deltaScrollY(N)`, the raw per-frame
scroll delta added back in. So the animation runs only while the panel is PINNED.
Starting earlier is bought by pinning earlier — `margin-top` on `.work` — never by
cancelling a motion.

The lens, same function, written **directly on three elements** (never as a custom
property on `.work`: a custom property there invalidates style for the copy row,
six slides and 26 wipe strips on every scroll frame — measured 0.63 ms/frame vs
0.052 ms/frame for three direct writes):

```
a  = lensAt(e)                                          // 1 at e=0, 0 at e=1
if (a < 0.004) a = 0
ca = (LP.ca * a / s).toFixed(3)                         // LP.ca = 52 screen px at full
bl = LP.blur * a                                        // LP.blur = 1.00

softEl.style.visibility = bl > 0 ? 'visible' : 'hidden' // .work__still__soft
softEl.style.opacity    = bl.toFixed(3)
chREl.style.transform   = 'translateX('  + ca + 'px)'   // .work__still__ch--r
chCEl.style.transform   = 'translateX(-' + ca + 'px)'   // .work__still__ch--c
```

All three writes are gated on `Math.abs(a - lastFx) > 0.004`.

The split is authored in SCREEN px and **divided by the current scale** before it
reaches CSS, so it is constant on screen whether the piece is at 6.85x or 1x —
aberration belongs to the glass, not to how big the subject is. The defocus is the
opposite: its sigma is baked into `work-still-soft.webp` at 5.2 DESIGN px
(`SOFT_SIGMA` in `tools/bake-work-still.py`), so it scales with the piece; `blur`
here is only how far that plate is cross-dissolved in. There is no runtime
`filter()` anywhere in the flight.

The falloff `lensAt` is a cubic bezier through a `new Float32Array(258)` LUT —
257 sampled entries at `i/256` for `i = 0..256`, resampled from a 512-point
parametric walk of the bezier, plus `LUT[257] = LUT[256]` so the lerp inside
`lensAt` (`LUT[i] + (LUT[i+1] - LUT[i]) * (f - i)`) never reads past the end, endpoints pinned
at (0,1) and (1,0), handles `LD = { ca: 52, blur: 1.00, x1: 0.756, y1: 1.000,
x2: 0.703, y2: 0.474 }` (`index.html:8347`). `x2 < x1` — the handles cross;
`dx/dt` stays positive across the whole curve (minimum 0.61 at t = 0.8), so x is
still monotonic and the LUT resample holds. It is a HOLD-THEN-DROP: handle 1 at
y = 1.000 keeps both effects at full through most of the flight and handle 2 pulls
them off sharply near the end, so the lens reads as a property of the piece being
far away rather than as a fade. Persisted under `localStorage` key
`cnvrt.wklens.v1`. The documented pre-panel defaults `(0.250, 0.600) (0.650,
0.050)` were a numeric fit to the old `(1-e)^1.6`, rms 0.0012 — they are NOT what
ships.

#### The four frames, and every checkpoint between them

`t` is entrance-local progress, `t = vh / ENTER` with `ENTER = 240`;
`e = FLY(t)` with `FLY = bezier(0.31, 0.66, 0.02, 0.99)` (`index.html:8321`).
`FLY` replaced `cubic-bezier(0.23, 0.59, 0.29, 0.98)`; both are strong ease-outs,
this one holds a little more of the travel through the first third and has a
flatter tail. Rows marked \* are the shipped Figma knots; rows marked \*\* are the two
thresholds the code actually branches on (`e > 0.72`, and the `a < 0.004` lens
snap); every other row is computed from the formulas above, not read from source.
All rows were recomputed against the real `bezier()` bisection solver and the
real 512-sample -> 257-entry LUT resample, not against the closed-form bezier.

| `t` | scroll into entrance | `e = FLY(t)` | scale | rotation (deg) | `dx` (design px) | `dy` (design px) | lens `a` | soft opacity | split `ca` (screen px) |
|---|---|---|---|---|---|---|---|---|---|
| **0.000 \*** | 0 vh | 0.00000 | **6.85005** | **-52.328** | **+959.53** | **+5321.99** | 1.000 | 1.000 | 7.591 |
| 0.050 | 12 vh | 0.11594 | 6.17180 | -46.261 | 848.28 | 4704.97 | 0.995 | 0.995 | 8.387 |
| 0.100 | 24 vh | 0.25766 | 5.34272 | -38.845 | 712.30 | 3950.73 | 0.974 | 0.974 | 9.483 |
| 0.140 | 33.6 vh | 0.39768 | 4.52359 | -31.518 | 577.94 | 3205.54 | 0.928 | 0.928 | 10.668 |
| 0.200 | 48 vh | 0.62270 | 3.20720 | -19.743 | 362.03 | 2007.96 | 0.749 | 0.749 | 12.144 |
| **0.23687 \*\*** | **56.85 vh** | **0.72000** | **2.63801** | **-14.652** | **268.67** | **1490.16** | **0.592** | **0.592** | **11.672** |
| 0.250 | 60 vh | 0.74608 | 2.48547 | -13.287 | 243.65 | 1351.38 | 0.538 | 0.538 | 11.265 |
| 0.3333 | 80 vh | 0.85203 | 1.86562 | -7.743 | 141.98 | 787.48 | 0.292 | 0.292 | 8.134 |
| 0.400 | 96 vh | 0.89869 | 1.59267 | -5.301 | 97.21 | 539.18 | 0.188 | 0.188 | 6.127 |
| 0.500 | 120 vh | 0.94136 | 1.34304 | -3.068 | 56.27 | 312.08 | 0.102 | 0.102 | 3.950 |
| 0.600 | 144 vh | 0.96688 | 1.19373 | -1.733 | 31.78 | 176.24 | 0.055 | 0.055 | 2.417 |
| 0.6667 | 160 vh | 0.97825 | 1.12723 | -1.138 | 20.87 | 115.75 | 0.036 | 0.036 | 1.653 |
| 0.750 | 180 vh | 0.98815 | 1.06934 | -0.620 | 11.37 | 63.08 | 0.019 | 0.019 | 0.936 |
| 0.800 | 192 vh | 0.99234 | 1.04484 | -0.401 | 7.35 | 40.79 | 0.012 | 0.012 | 0.616 |
| 0.850 | 204 vh | 0.99547 | 1.02650 | -0.237 | 4.35 | 24.11 | 0.007 | 0.007 | 0.369 |
| **0.89459 \*\*** | **214.70 vh** | **0.99751** | 1.01458 | -0.130 | 2.39 | 13.26 | **0 (snap)** | **0** | **0** |
| 0.900 | 216 vh | 0.99771 | 1.01339 | -0.120 | 2.20 | 12.18 | **0** | **0** | **0** |
| **0.98352** | **236.04 vh** | **0.99980** | **1.00117** | -0.011 | 0.19 | 1.07 | 0 | 0 | 0 |
| **1.000 \*** | 240 vh | 0.9999999982 | **1.00000** | **0.000** | **0.00** | **0.00** | 0 | 0 | 0 |

Every channel is a straight lerp in `e`, so "pose 2" and "pose 3" of the Figma
sequence have no privileged `t`. The four *visual* beats of the shipped entrance
are the four states below, and they are what the class flags cut it into:

| beat | window in `t` | window in scroll | what the piece is doing |
|---|---|---|---|
| **1. off-screen approach** | `t < 0` (i.e. `scrollY < wkTop`) | before the pin | `.work.is-pre` — `.work__still` is `opacity:0; visibility:hidden`. Nothing is drawn; the panel box is still a strip. The clear is a HARD POP, not a fade — see the correction below. |
| **2. the flight** | `0 <= t < 0.23687` | 0 to 56.85 vh | scale 6.85005 -> 2.63801, rotation -52.328 -> -14.652 deg, centre travels 959.53 -> 268.67 in x and 5321.99 -> 1490.16 in y. Lens at full then dropping 1.000 -> 0.592. Glow already past the top of the viewport at `t = 0`; the bezel clears the fold ~14% in. |
| **3. the landing** | `0.23687 <= t < 0.98352` | 56.85 to 236.04 vh | `.work.is-landed` — `.work__rule` fades in over `.5s var(--ease)`. Scale 2.63801 -> 1.00117, rotation -14.652 -> -0.011 deg. Lens resolves to exactly 0 at **`t = 0.894589`** (`e = 0.997508`, the `a < 0.004` snap — 214.70 nominal vh, 200.24 real vh) and `.work__still__soft` goes `visibility:hidden` there. |
| **4. the settle / hard cut** | `t >= 0.98352` | 236.04 to 240 vh | `.work.is-settled` — one frame: `.work__still` off, `.work__tv` on. Scale 1.00117, about one pixel off final, nothing moving. Then 4 vh of the piece exactly at its settled pose before the logo-card segment begins. |

The two flags, both guarded so a `classList` write is not done per frame
(`index.html:8598-8601` — `var set` on 8598, its toggle on 8599, `var land` on
8600, its toggle on 8601):

| flag | test in source | fires at | effect |
|---|---|---|---|
| `.work.is-landed` | `var land = e > 0.72;` | **`t` = 0.23687, i.e. 56.85 vh of 240** | `.work.is-landed .work__rule{opacity:1;}` (`index.html:2112`) over the element's own `transition:opacity .5s var(--ease)`. Only the LAST of the four Figma frames carries the rule; a lone tick and three hairlines at the bottom of an otherwise empty frame read as something left behind. **`README.md:980` says "at 72% of the entrance" — that is wrong. 0.72 is the eased `e`, reached 23.7% of the way through the entrance's scroll.** |
| `.work.is-settled` | `var set = (1 - e) < 2e-4;` | **`t` = 0.98352, i.e. 236.04 vh of 240** | `.work.is-settled .work__tv{visibility:visible;}` + `.work.is-settled .work__still{visibility:hidden;}` (`index.html:1728-1729`). Scale at that frame is **1.00117**. Threshold rather than `e >= 1` because `FLY` is solved by bisection and returns 0.9999998, never exactly 1. The swap is tied to the TRAVEL, not to the lens: it used to be `a === 0`, which fired at scale 1.124 while the piece was still visibly moving. |

`.work.is-pre` is the third state and is NOT driven by `e`. It is
`scrollY < wkTop` — RAW scroll, not `SY.y`, because it tracks a compositor-driven
sticky position — and it sets
`.work.is-pre .work__still{opacity:0; visibility:hidden;}` (`index.html:1629`).
**CORRECTION — there is no `.3s` transition.** The CSS comment at
`index.html:1626-1628` says "the still's own .3s opacity transition fades it in
on the frame the animation starts", and README.md repeats it, but no `transition`
is declared on `.work__still` anywhere in `1511-2138` (the only `transition`
declarations in the whole block are on `.work__piece` 1758, `.work__glow` 1875,
`.work__meta` 1944, `.work__nav button` 2051 and `.work__rule` 2110). What ships
is a HARD POP: on the frame `is-pre` clears, `.work__still` goes from
`opacity:0; visibility:hidden` to `opacity:1; visibility:visible` in one frame.
It is invisible in practice because at `e = 0` the piece is at 6.85x with the
lens at full, so almost the entire viewport is the flight's own #141414 ground —
but anyone rebuilding this and expecting a fade will not get one.

**The swap is a hard cut, in one frame, and it has to be.** Cross-dissolving both
opacities dips: at the halfway point the composite is 0.75 picture + 0.25
background. Fading only the still out over a live piece already at full opacity
fixes the dip and introduces a PULSE — the still is a real coverage map, so
wherever its alpha is below 1 (the whole glow) the result is
`a*A*C + (1-a*A)*LIVE`, and its colour was solved against the GROUND
(`A*C + (1-A)*g = R`), so substituting `LIVE` for `g` adds `(1-A)*(R-g)`, about
18/255 through the glow. There is no fade that avoids both, so the two layers are
never drawn together. They agree to about 2/255 and the piece is perfectly still
at that moment, so the cut has nothing to show.

---

### 2.4 FULL JS — the entrance, verbatim

Four blocks, in source order.

**(1) `index.html:8207-8267` — the module opens: the section, the card data, every
element handle, the up-front `decode()` of the three flight bakes, and the
`bezier()` solver both `EASE` and `FLY` come from.**

```js
(function () {
  var sec = document.querySelector('.work');
  if (!sec) return;

  var ITEMS = [
    { n: '001', url: 'https://abacor.com',      date: 'June, 2026',      tags: ['<PRODUCT>', '<LAUNCH VIDEO>', '<WEBSITE>', '<GTM>'],
      head: 'PRODUCT LAUNCH FOR THE LEADING AI NATIVE SOFTWARE FOR ACCOUNTANTS.',
      desc: 'NO COMPROMISE MARKETING WEBSITES THAT CONVEY YOUR VISION OF THE BRAND TO YOUR AUDIENCE>' },
    { n: '002', url: 'https://superreach.io',   date: 'April, 2026',     tags: ['<PRODUCT>', '<WEBSITE>', '<BRANDING>', '<GTM>'],
      head: 'OUTBOUND ENGINE REBUILT AROUND AGENTS INSTEAD OF SEQUENCES.',
      desc: 'A PRODUCT SURFACE THAT MAKES AUTOMATED OUTREACH FEEL DELIBERATE RATHER THAN MASS SENT>' },
    { n: '003', url: 'https://sigmacity.xyz',   date: 'February, 2026',  tags: ['<BRANDING>', '<WEBSITE>', '<LAUNCH VIDEO>', '<GTM>'],
      head: 'A CITY SIM STUDIO THAT NEEDED TO READ AS A PLATFORM.',
      desc: 'IDENTITY, SITE AND LAUNCH FILM BUILT IN ONE PASS SO NOTHING DRIFTED BETWEEN SURFACES>' },
    { n: '004', url: 'https://tokenrain.app',   date: 'November, 2025',  tags: ['<PRODUCT>', '<WEBSITE>', '<GTM>', '<BRANDING>'],
      head: 'REAL TIME TOKEN ANALYTICS WITHOUT THE DASHBOARD SPRAWL.',
      desc: 'DENSE DATA HELD IN A LAYOUT THAT STAYS LEGIBLE AT A GLANCE AND REWARDS A SECOND LOOK>' },
    { n: '005', url: 'https://higgsfield.ai',   date: 'September, 2025', tags: ['<LAUNCH VIDEO>', '<PRODUCT>', '<WEBSITE>', '<GTM>'],
      head: 'GENERATIVE VIDEO TOOLING AIMED AT PEOPLE WHO ACTUALLY SHIP.',
      desc: 'POSITIONING AND CRAFT TUNED SO THE TOOL READS AS A STUDIO INSTRUMENT NOT A TOY>' }
  ];

  var slides = [].slice.call(sec.querySelectorAll('.work__slide'));   // [0] is the logo card
  var wipeEl = document.getElementById('wkWipe');
  var tvEl   = document.getElementById('wkPose');
  var softEl = sec.querySelector('.work__still__soft');
  var chREl  = sec.querySelector('.work__still__ch--r');
  var chCEl  = sec.querySelector('.work__still__ch--c');

  /* DECODE THE FLIGHT UP FRONT. The three bakes are 3273x2564 each — about 33MB
     of bitmap apiece once decoded — and a plain <img> defers that until the
     first frame it actually has to paint, which is the first frame of the
     entrance. That is the hitch on the first scroll through. decode() moves the
     work to load time, where nothing is animating. It resolves off the main
     thread and the catch is required: a decode can reject if the element is
     re-sourced or detached, and an unhandled rejection here would be noise. */
  [chREl, chCEl, softEl].forEach(function (im) {
    if (im && im.decode) im.decode().catch(function () {});
  });
  var num = document.getElementById('wkNum'), head = document.getElementById('wkHead');
  var desc = document.getElementById('wkDesc'), url = document.getElementById('wkUrl');
  var date = document.getElementById('wkDate');
  // the spans, NOT #wkTags.children — those are the two flex rows, and
  // scrambling into a row would replace its spans with raw text
  var tags = [].slice.call(document.querySelectorAll('#wkTags span'));
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The Figma curve for the scramble, cubic-bezier(0, 1.03, 0, .99) at 1400ms.
     Solved by bisection rather than Newton: with x1 = x2 = 0 the slope at t=0
     is zero, so Newton divides by ~0 on the first step and never converges. */
  function bezier(x1, y1, x2, y2) {
    function at(t, a, b) { var u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; }
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) { t = (lo + hi) / 2; if (at(t, x1, x2) < x) lo = t; else hi = t; }
      return at(t, y1, y2);
    };
  }
  var EASE = bezier(0, 1.03, 0, 0.99);
  var DUR = 4000;

```


**(2) `index.html:8268-8602` — the poses, `FLY`, the whole lens LUT and its
shift-backtick tuning panel, and `setPose()`.**

```js
  /* ====================== the entrance ======================================
     Figma 529:4786 'work animation' — four poses of the piece, one per frame.

     Every figure comes off the frame's own relativeTransform, NOT its bounding
     box: three of the four poses are rotated, and a rotated group's
     absoluteBoundingBox is not its size (frame 1 reports 7448x6283 for a layer
     that is 6341x4457). cx/cy are the CENTRE in the big frame's design space,
     because the centre is the only anchor all four share — turning about the
     top-left instead swings the piece through an arc on its way to a pose it
     was always going to land in.

     They are NOT four points on one straight path, which is why this needs a
     spline and not a lerp from first to last: measured against the total range,
     pose 2 is 37% of the way through the SCALE, 14% through the ROTATION, 51%
     through x and 61% through y. Rotation lags the zoom by design.

     Uniform Catmull-Rom through the four knots at t = 0, 1/3, 2/3, 1. Checked
     for overshoot on every channel: all four are monotone across the last
     segment, so the piece cannot undershoot past its settled pose and bounce
     back — which a spline through a decelerating sequence very easily does. */
  var P0 = { s: 6.85005, r: -52.3279, cx: 1919.529, cy: 5776.186 };   // 531:4875
  var P1 = { s: 1.00000, r:   0.0000, cx:  960.000, cy:  454.191 };   // 529:4845
  var HOME_X = P1.cx, HOME_Y = P1.cy;

  /* The start pose is 531:4875, a LATER frame than the original 529:4770 — the
     piece now comes in at 6.85x and 52 degrees rather than 6.07x and 19, from
     further right and further down. That is what puts something on screen from
     the very first frame: rotated 52 degrees the piece's own glow spans an
     axis-aligned box tall enough to reach past the top of the viewport at e=0,
     where the old pose left it 70-odd design px short of the fold.
     The superseded original, for the record:
         529:4770   s 6.07354   r -19.0583   centre (1667.218, 4916.398)

     THE TWO MIDDLE FRAMES ARE NOT INTERPOLATED THROUGH. Kept here because they
     cost real work to derive and someone will want them again:
         511:3672   s 4.20751   r -16.3403   centre (1308.907, 2197.248)
         511:3709   s 1.77326   r  -7.7538   centre (1004.954,  996.525)
     A spline forced through them changes velocity at every knot, and the four
     poses are nowhere near one straight path — pose 2 is 37% through the scale,
     14% through the rotation, 51% through x and 61% through y — so hitting all
     four means accelerating and decelerating three separate times on the way
     down. That is what read as the piece hunting for a frame. Start pose to end
     pose on one monotone curve is smooth by construction.

     What the middles were buying was an early arrival, by front-loading the y
     travel. The 531:4875 start pose pays that back instead: 52 degrees of
     rotation makes the piece's own glow span a bounding box that already
     reaches past the top of the viewport at e=0, so there is no black opening
     stretch to compensate for. */

  /* The easing reference. It replaced cubic-bezier(0.23, 0.59, 0.29, 0.98);
     both are strong ease-outs, this one holds a little more of the travel
     through the first third and has a flatter tail. */
  var FLY = bezier(0.31, 0.66, 0.02, 0.99);

  /* ---- THE LENS, AND ITS TUNING PANEL --------------------------------------
     Chromatic split and defocus while the piece is travelling, both resolving to
     nothing as it lands. Backtick opens the panel, same key as OFFERINGS; this
     one sits top-LEFT so the two do not collide.

     The split offset is authored in SCREEN pixels and DIVIDED BY THE CURRENT
     SCALE before it reaches CSS, so it stays constant on screen whether the
     piece is 6.85x or 1x. That is what a real lens does — aberration belongs to
     the glass, not to how big the subject is.

     The defocus is the opposite. Its sigma is BAKED into work-still-soft.webp at
     5.2 design px, so it scales with the piece; `blur` here is how far that
     plate is cross-dissolved in, 0..1. To change the sigma itself, edit
     SOFT_SIGMA in tools/bake-work-still.py and re-run it — there is no runtime
     blur to turn up, and that is deliberate: a real filter() on this subtree was
     the single largest thing making the entrance stutter.

     THE CURVE is how both amounts fall to zero, dragged rather than typed. A
     single power (it was `(1-e)^EFX_POW`) is only ever one family of shapes.
     Endpoints are pinned: (0,1) is the start of the flight at full effect, (1,0)
     is settled at nothing. Only the two handles move, exactly like a CSS
     cubic-bezier. Defaults (0.250, 0.600) (0.650, 0.050) were fitted to the old
     `^1.6` numerically, rms 0.0012 — so the panel opens on what is already
     there and nothing changes until a handle is dragged.

     Evaluated through a 257-entry LUT rather than solved per frame: a bezier is
     parametric in t and we need y-of-x, and resampling once when a handle moves
     sidesteps the inversion entirely. */
  var LKEY = 'cnvrt.wklens.v1';
  /* Tuned on the panel. The curve is a HOLD-THEN-DROP: handle 1 at y=1.000
     keeps both effects at full through most of the flight, and handle 2 pulls
     them off sharply near the end, so the lens reads as a property of the piece
     being far away rather than as a fade. Note x2 < x1 — the handles cross —
     which is legal here: dx/dt stays positive across the whole curve (checked;
     minimum 0.61 at t=0.8), so x is still monotonic and the LUT resample holds. */
  var LD = { ca: 52, blur: 1.00, x1: 0.756, y1: 1.000, x2: 0.703, y2: 0.474 };
  var LP = {}; for (var lk in LD) LP[lk] = LD[lk];
  try {
    var lsv = JSON.parse(localStorage.getItem(LKEY) || '{}');
    for (var lk2 in LD) if (typeof lsv[lk2] === 'number') LP[lk2] = lsv[lk2];
  } catch (e) {}
  function lsave() { try { localStorage.setItem(LKEY, JSON.stringify(LP)); } catch (e) {} }

  var LUT = new Float32Array(258);
  function buildLUT() {
    var S = 512, xs = new Float64Array(S + 1), ys = new Float64Array(S + 1), i, t, u;
    for (i = 0; i <= S; i++) {
      t = i / S; u = 1 - t;
      xs[i] = 3 * u * u * t * LP.x1 + 3 * u * t * t * LP.x2 + t * t * t;
      ys[i] = u * u * u + 3 * u * u * t * LP.y1 + 3 * u * t * t * LP.y2;   // end y = 0
    }
    var j = 0;
    for (i = 0; i <= 256; i++) {
      var x = i / 256;
      while (j < S - 1 && xs[j + 1] < x) j++;
      var sp = xs[j + 1] - xs[j];
      LUT[i] = ys[j] + (ys[j + 1] - ys[j]) * (sp > 1e-9 ? (x - xs[j]) / sp : 0);
    }
    LUT[257] = LUT[256];
  }
  buildLUT();
  function lensAt(e) {
    if (e <= 0) return 1;
    if (e >= 1) return 0;
    var f = e * 256, i = f | 0;
    return LUT[i] + (LUT[i + 1] - LUT[i]) * (f - i);
  }

  var lensBox = null, lensCv = null, lensDrag = -1;
  function lensPaint() {
    if (!lensCv) return;
    var w = lensCv.width, h = lensCv.height, c = lensCv.getContext('2d');
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#0d0d0d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#242424'; c.lineWidth = 1;
    for (var g = 1; g < 4; g++) {
      c.beginPath(); c.moveTo(g / 4 * w, 0); c.lineTo(g / 4 * w, h); c.stroke();
      c.beginPath(); c.moveTo(0, g / 4 * h); c.lineTo(w, g / 4 * h); c.stroke();
    }
    var P0 = [0, 0], P3 = [w, h];
    var H1 = [LP.x1 * w, (1 - LP.y1) * h], H2 = [LP.x2 * w, (1 - LP.y2) * h];
    c.strokeStyle = '#3a3a3a';
    c.beginPath(); c.moveTo(P0[0], P0[1]); c.lineTo(H1[0], H1[1]); c.stroke();
    c.beginPath(); c.moveTo(P3[0], P3[1]); c.lineTo(H2[0], H2[1]); c.stroke();
    c.strokeStyle = '#FF5638'; c.lineWidth = 2; c.beginPath();
    for (var i = 0; i <= 256; i++) {
      var x = i / 256 * w, y = (1 - LUT[i]) * h;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
    c.fillStyle = '#FF5638';
    [H1, H2].forEach(function (H) {
      c.beginPath(); c.arc(H[0], H[1], 4.5, 0, 6.284); c.fill();
    });
  }
  function lensHandleAt(mx, my) {
    var w = lensCv.width, h = lensCv.height;
    var d1 = Math.hypot(mx - LP.x1 * w, my - (1 - LP.y1) * h);
    var d2 = Math.hypot(mx - LP.x2 * w, my - (1 - LP.y2) * h);
    if (Math.min(d1, d2) > 16) return -1;
    return d1 <= d2 ? 1 : 2;
  }
  var LSPEC = [
    ['ca',   0, 60,   0.5,  'chromatic split  (screen px at full)'],
    ['blur', 0,  1,   0.01, 'defocus mix      (of the baked 5.2px)']
  ];
  function lensMake() {
    lensBox = document.createElement('div');
    lensBox.style.cssText = 'position:fixed;left:12px;top:12px;z-index:99999;' +
      'background:rgba(10,10,10,.92);border:1px solid #333;padding:10px 12px;' +
      'font:11px/1.5 monospace;color:#FFF1E9;width:268px;backdrop-filter:blur(6px)';
    var html = '<div style="opacity:.6;margin-bottom:6px">WORK LENS &nbsp;`&nbsp;to hide</div>';
    LSPEC.forEach(function (r) {
      html += '<label style="display:block;margin:5px 0">' +
        '<span style="display:flex;justify-content:space-between">' +
        '<em style="font-style:normal;opacity:.7">' + r[4] + '</em>' +
        '<b id="wl_v_' + r[0] + '">' + LP[r[0]] + '</b></span>' +
        '<input type="range" id="wl_r_' + r[0] + '" min="' + r[1] + '" max="' + r[2] +
        '" step="' + r[3] + '" value="' + LP[r[0]] + '" style="width:100%"></label>';
    });
    html += '<div style="opacity:.6;margin:9px 0 4px">falloff &nbsp;' +
      '<span style="opacity:.55">(0,1) start &rarr; (1,0) settled</span></div>' +
      '<canvas id="wl_cv" width="244" height="150" ' +
      'style="display:block;border:1px solid #2a2a2a;cursor:grab"></canvas>' +
      '<div id="wl_h" style="opacity:.55;margin-top:4px"></div>' +
      '<div style="margin-top:8px"><button id="wl_reset" ' +
      'style="font:11px monospace;padding:3px 8px">reset</button> ' +
      '<span id="wl_live" style="opacity:.6"></span></div>';
    lensBox.innerHTML = html;
    document.body.appendChild(lensBox);
    lensCv = lensBox.querySelector('#wl_cv');

    LSPEC.forEach(function (r) {
      var inp = lensBox.querySelector('#wl_r_' + r[0]);
      inp.addEventListener('input', function () {
        LP[r[0]] = +inp.value;
        lensBox.querySelector('#wl_v_' + r[0]).textContent = inp.value;
        lsave(); lastFx = -1; measure();
      });
    });
    function hread() {
      lensBox.querySelector('#wl_h').textContent =
        'handles  ' + LP.x1.toFixed(3) + ', ' + LP.y1.toFixed(3) +
        '   ' + LP.x2.toFixed(3) + ', ' + LP.y2.toFixed(3);
    }
    function pt(ev) {
      var b = lensCv.getBoundingClientRect();
      return [(ev.clientX - b.left) * lensCv.width / b.width,
              (ev.clientY - b.top) * lensCv.height / b.height];
    }
    lensCv.addEventListener('pointerdown', function (ev) {
      var p = pt(ev); lensDrag = lensHandleAt(p[0], p[1]);
      if (lensDrag > 0) { lensCv.setPointerCapture(ev.pointerId); lensCv.style.cursor = 'grabbing'; }
    });
    lensCv.addEventListener('pointermove', function (ev) {
      if (lensDrag < 0) return;
      var p = pt(ev);
      var x = Math.min(1, Math.max(0, p[0] / lensCv.width));
      var y = Math.min(1, Math.max(0, 1 - p[1] / lensCv.height));
      if (lensDrag === 1) { LP.x1 = x; LP.y1 = y; } else { LP.x2 = x; LP.y2 = y; }
      buildLUT(); lensPaint(); hread(); lsave(); lastFx = -1; measure();
    });
    function up() { lensDrag = -1; lensCv.style.cursor = 'grab'; }
    lensCv.addEventListener('pointerup', up);
    lensCv.addEventListener('pointercancel', up);

    lensBox.querySelector('#wl_reset').addEventListener('click', function () {
      for (var k in LD) LP[k] = LD[k];
      LSPEC.forEach(function (r) {
        lensBox.querySelector('#wl_r_' + r[0]).value = LP[r[0]];
        lensBox.querySelector('#wl_v_' + r[0]).textContent = LP[r[0]];
      });
      buildLUT(); lensPaint(); hread(); lsave(); lastFx = -1; measure();
    });
    buildLUT(); lensPaint(); hread();
  }
  function lensLive(e, a) {
    if (!lensBox) return;
    lensBox.querySelector('#wl_live').textContent =
      'e ' + e.toFixed(3) + '  ->  ' + a.toFixed(3);
  }
  addEventListener('keydown', function (e) {
    /* SHIFT-backtick. Plain backtick belongs to the glass ring now — it is the
       only panel still being tuned, and this one was opening on top of it
       every time. Matched on e.code because with shift held e.key is '~'. */
    if (e.code !== 'Backquote' || !e.shiftKey || e.metaKey || e.ctrlKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (lensBox) { lensBox.remove(); lensBox = null; lensCv = null; } else lensMake();
  });

  var lastPose = '', landed = false, settled = false, lastFx = -1;
  function setPose(e) {
    /* ONE parameter for every channel. There was a front-loaded curve on the
       travel for a while — e*(2-e) — to get the piece over the fold sooner, and
       it caused exactly the fault it looked like it was fixing: with the centre
       nearly home while the piece is still 2x wide, the TOP EDGE crosses the top
       of the viewport and then comes back DOWN as the piece shrinks. It read as
       the piece overshooting out of the top.

       On a single parameter every edge is monotone, and that is provable rather
       than eyeballed. Substituting the two poses:
       With 52 degrees of rotation in play the edges that matter are those of
       the ROTATED bounding box, so this is checked numerically rather than
       algebraically — 4000 samples through the real bezier, every one of top,
       bottom, left, right, scale and rotation monotone, no reversal anywhere.
       That is what stops the piece drifting past the top of the frame and
       being pulled back, which is what a front-loaded travel curve did. */
    var s  = P0.s  + (P1.s  - P0.s ) * e,
        r  = P0.r  + (P1.r  - P0.r ) * e,
        dx = P0.cx + (P1.cx - P0.cx) * e - HOME_X,
        dy = P0.cy + (P1.cy - P0.cy) * e - HOME_Y;
    /* Order matters and reads right-to-left: scale then rotate about the piece's
       own centre, then move the centre, then the -50% that put the centre on the
       anchor in the first place. Offsets stay in --u rather than px so a resize
       needs no recompute. */
    /* NO DRIFT TERM. There was one — the panel is sticky, so before it pins it
       rides up with the document, and the piece was pulled back down by
       (wkTop - scrollY) to hold it still. It cannot be made smooth, and the SY
       note at the top of this file says why in as many words: the panel is moved
       by the COMPOSITOR, instantly, and this transform is written by SCRIPT, a
       frame late, so the pair resolves at

           visual = -y(N-1) - deltaScrollY(N)

       — the raw per-frame scroll delta, the very thing the smoothing exists to
       remove, added back in and changing every frame. That is the jitter. It is
       not a tuning problem; the note records it being built twice and bouncing
       both times, and this was the third.

       So the animation only runs while the panel is PINNED, where it does not
       move with the document at all and there is nothing for a script value to
       race. Starting earlier is bought by pinning earlier — margin-top on .work
       — never by cancelling a motion. */
    var str = 'translate(-50%,-50%) '
            + 'translate(calc(' + dx.toFixed(2) + ' * var(--u)),calc('
            + dy.toFixed(2) + ' * var(--u))) rotate(' + r.toFixed(3) + 'deg) scale(' + s.toFixed(5) + ')';
    if (str !== lastPose) { lastPose = str; tvEl.style.transform = str; }

    /* Off the dragged curve, not a power. Snapped to zero below 0.004: FLY is
       solved by bisection and returns 0.9999998, never exactly 1, so without the
       snap the effect would sit at a fraction of a pixel forever. */
    var a = lensAt(e);
    if (a < 0.004) a = 0;
    lensLive(e, a);
    if (Math.abs(a - lastFx) > 0.004) {
      lastFx = a;
      /* WRITTEN DIRECTLY ON THE THREE ELEMENTS, not as custom properties on
         .work. A custom property set on the section invalidates style for its
         whole subtree — the copy row, six slides, 26 wipe strips — on every
         scroll frame, to move three images. Three direct style writes touch
         three elements. */
      var ca = (LP.ca * a / s).toFixed(3);
      /* visibility, not just opacity 0: an opacity-0 layer is still a layer the
         compositor carries, and this one is a full-size image over two others.
         The ramp is front-loaded, so it sits at zero for most of the entrance. */
      var bl = LP.blur * a;
      softEl.style.visibility = bl > 0 ? 'visible' : 'hidden';
      softEl.style.opacity  = bl.toFixed(3);
      chREl.style.transform = 'translateX(' + ca + 'px)';
      chCEl.style.transform = 'translateX(-' + ca + 'px)';
    }
    /* Both flags are guarded rather than toggled unconditionally: setPose runs
       on every scroll frame and a classList write per frame is a style
       invalidation per frame. is-settled drops the filter chain entirely once
       there is nothing left to draw — leaving it on at amount 0 still costs
       three render surfaces for the whole rest of the section. */
    /* THE SWAP IS TIED TO THE TRAVEL, NOT TO THE LENS. It used to be `a === 0`,
       which was fine while the lens ramp was slow — but at EFX_POW 1.6 the
       amount reaches zero at scale 1.124, so the still was being replaced by the
       live piece while the piece was still visibly moving, and any difference
       between them showed. e is the thing that has to be finished.
       Threshold rather than e >= 1: FLY is solved by bisection and returns
       0.9999998, never exactly 1. At 2e-4 the swap lands at scale 1.0012, about
       a pixel off final, with nothing moving. */
    var set = (1 - e) < 2e-4;
    if (set !== settled) { settled = set; sec.classList.toggle('is-settled', set); }
    var land = e > 0.72;
    if (land !== landed) { landed = land; sec.classList.toggle('is-landed', land); }
  }
```


**(3) `index.html:8603-8958` — everything the entrance hands over to: the
advance-matched scramble, the frozen line folds, the 26-strip scroll-scrubbed
wipe, and `show()`. Included because `measure()` calls into all of it in the same
frame as `setPose()`, and because the entrance's last frame is what unblocks it.**

```js

  /* ---- advance-matched scramble (same reasoning as the CONTACT label: MD
     Thermochrome is proportional, so a random glyph would reflow the block) ---- */
  var CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function scramble(el, text, dur) {
    if (reduced) { el.textContent = text; return; }
    var cs = getComputedStyle(el);
    var probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;top:-9999px;left:-9999px';
    probe.style.fontFamily = cs.fontFamily; probe.style.fontSize = cs.fontSize;
    probe.style.fontWeight = cs.fontWeight; probe.style.letterSpacing = cs.letterSpacing;
    document.body.appendChild(probe);
    function w(c) { probe.textContent = c; return Math.round(probe.getBoundingClientRect().width * 100); }
    var byChar = {}; CH.split('').forEach(function (c) { byChar[c] = w(c); });
    var pool = text.split('').map(function (ch) {
      if (!/[A-Z0-9]/.test(ch)) return null;            // punctuation/space never swaps
      var tw = w(ch), p = CH.split('').filter(function (c) { return byChar[c] === tw; });
      return p.length ? p : null;
    });
    probe.remove();
    cancelAnimationFrame(el._sr);
    // No clearing pass — the randomiser runs straight over the outgoing text and
    // the resolve front sweeps left to right, on the Figma curve.
    var t0 = performance.now(), n = text.length;
    (function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var front = EASE(p) * n;                 // eased reveal front, not linear
      var out = '', done = true;
      for (var i = 0; i < n; i++) {
        if (i < front || !pool[i]) out += text[i];
        else { out += pool[i][(Math.random() * pool[i].length) | 0]; done = false; }
      }
      el.textContent = out;
      if (p < 1) el._sr = requestAnimationFrame(tick);
      else el.textContent = text;
    })(t0);
  }

  /* ---- the copy, frozen into lines --------------------------------------
     A line is not something the text has. It is something the browser invents
     when it runs out of width, and it invents a different one for every card:
     005 folds into three lines broken at 'TOOLING / WHO / SHIP.', 001 into three
     broken at 'THE / SOFTWARE / ACCOUNTANTS.'. So "the line the scroller just
     crossed" has no partner on the other side unless the breaks are worked out
     for BOTH strings first and then frozen.

     lineFold() asks the browser where it would break a given string in a given
     box, by laying the string in and reading one rect per line off a Range, then
     binary-searching the character offset where each rect starts. Nine elements,
     once per pair - never per frame.

     After that each line is its own block, so the randomiser can rewrite a line's
     letters without the sentence re-folding underneath it, and each block has a
     y for the scroller to cross. */
  var LINE_HYST = 4;                    // design px of slack at the crossing
  var lineSets = [];                    // {el, y, from, to, state}
  var linePairKey = '';

  function lineFold(el, text) {
    if (!text) return [''];
    el.textContent = text;
    var node = el.firstChild;
    if (!node) return [text];
    var r = document.createRange();
    r.selectNodeContents(el);
    var rects = r.getClientRects();
    if (rects.length < 2) return [text];
    var out = [], start = 0, i, lo, hi, mid, top, rr;
    for (i = 1; i < rects.length; i++) {
      top = rects[i].top; lo = start; hi = text.length;
      while (lo < hi) {
        mid = (lo + hi) >> 1;
        r.setStart(node, mid); r.setEnd(node, Math.min(mid + 1, text.length));
        rr = r.getBoundingClientRect();
        if (rr.top < top - 1) lo = mid + 1; else hi = mid;
      }
      out.push(text.slice(start, lo)); start = lo;
    }
    out.push(text.slice(start));
    /* LEADING whitespace only. The trailing space at a fold is what separates the
       last word of one line from the first of the next, and a block collapses it
       at the end of a line anyway - so keeping it costs nothing and means the
       words stay apart even if these ever stop being blocks. */
    return out.map(function (x) { return x.replace(/^\s+/, ''); });
  }

  /* Every element whose copy changes, with the accessor for a card's text. */
  var COPY = [
    [function () { return num; },  function (d) { return d.n; }],
    [function () { return head; }, function (d) { return d.head; }],
    [function () { return desc; }, function (d) { return d.desc; }],
    [function () { return url; },  function (d) { return d.url; }],
    [function () { return date; }, function (d) { return d.date; }]
  ];
  for (var tq = 0; tq < 4; tq++) (function (n) {
    COPY.push([function () { return tags[n]; }, function (d) { return d.tags[n]; }]);
  })(tq);

  function textFor(c, get) { return c >= 1 && c <= ITEMS.length ? get(ITEMS[c - 1]) : ''; }

  /* Lay a card's copy in with no animation and no lines to cross. */
  function setLines(c) {
    linePairKey = ''; lineSets = [];
    COPY.forEach(function (p) {
      var el = p[0](); if (!el) return;
      el.textContent = textFor(c, p[1]);
    });
  }

  /* Freeze both cards' folds into blocks, and record where each line sits so the
     scroller has something to cross. Once per pair, like rollPair. */
  function linePair(from, to, y) {
    var key = from + '>' + to;
    if (key === linePairKey) return;
    linePairKey = key;
    lineSets = [];
    var panel = sec.querySelector('.work__panel').getBoundingClientRect();
    var U = parseFloat(getComputedStyle(document.documentElement)
                       .getPropertyValue('--u')) || innerWidth / 1920;
    COPY.forEach(function (p) {
      var el = p[0](); if (!el) return;
      var a = lineFold(el, textFor(from, p[1]));
      var b = lineFold(el, textFor(to, p[1]));
      var n = Math.max(a.length, b.length), i;
      el.textContent = '';
      var made = [];
      for (i = 0; i < n; i++) {
        var ln = document.createElement('i');
        ln.className = 'work__ln';
        ln.textContent = a[i] || '';                 // starts on the OUTGOING card
        el.appendChild(ln); made.push(ln);
      }
      /* State comes from where the scroller ALREADY is, not from zero, and the
         text is written straight in rather than scrambled to. A rebuild - a
         resize mid-sweep, or any other reason the fold has to be redone - is
         then silent instead of restarting every line the front had passed. */
      for (i = 0; i < n; i++) {
        var ly = (made[i].getBoundingClientRect().top - panel.top) / U;
        var past = y != null && y <= ly;
        made[i].textContent = past ? (b[i] || '') : (a[i] || '');
        lineSets.push({ el: made[i], from: a[i] || '', to: b[i] || '',
                        state: past ? 1 : 0, y: ly });
      }
    });
  }

  /* Fire on the way up, un-fire on the way back down. The scramble is a 4s rAF
     and cannot be scrubbed, so reversing re-runs it toward the outgoing string -
     the same thing show() used to do at the crossover, one line at a time. */
  function paintLines(y) {
    for (var i = 0; i < lineSets.length; i++) {
      var L = lineSets[i];
      if (!L.state && y <= L.y - LINE_HYST) { L.state = 1; scramble(L.el, L.to, DUR); }
      else if (L.state && y >= L.y + LINE_HYST) { L.state = 0; scramble(L.el, L.from, DUR); }
    }
  }

  /* ---- scroll-scrubbed strip wipe -------------------------------------------
     Each card holds for HOLD of its own segment; the remaining scroll drives the
     front bottom-to-top into the next card, so the wipe tracks the wheel and
     reverses when you scroll back. Nothing here runs on a clock, which is also
     why there is no direction flag — scrubbing backwards retreats the front for
     free.

     NW is 26 and the strips are NOT a uniform pitch: heights are drawn per
     transition between HMIN and HMAX times the mean, so the front advances in
     uneven increments, and that unevenness is where the irregularity comes from
     rather than from shuffling the order.

     The trade is between a torn edge and a broken one, and the lever is strip
     HEIGHT rather than how many are open at once. Every part-open strip anchors
     its fill to its own bottom edge, which is the top of the strip below; while
     that lower strip is still filling, its unfilled remainder shows through as a
     gap, and the gap is therefore proportional to strip height. OVER breaks that
     coupling: each strip's element is extended below its own slot by OVER of its
     height with background-position still keyed to the slot, so the extra area
     shows the picture continuing rather than a repeat, and because fills run
     bottom-up it lands exactly in the gap. Do not push OVER to 1 — at full
     coverage the filled regions merge into one mass and the tear disappears
     along with the gaps. */
  var NW = 26, HOLD = 0.45, EXPO_K = 4, GROW = 0.18, OVER = 0.5;
  var HMIN = 0.45, HMAX = 2.2;
  var SCREEN_H = 518.5657;                     // design px, 529:4848
  var stripEls = [], thresh = [], growS = [], stripG = [], pairKey = '', baseIdx = -1;

  for (var w0 = 0; w0 < NW; w0++) {
    var wel = document.createElement('i');
    // geometry is assigned per transition in rollPair(); strips start closed, so
    // their layout before the first roll is never seen
    wipeEl.appendChild(wel);
    stripEls.push(wel); stripG.push(0); thresh.push(0); growS.push(GROW);
  }

  /* Normalised exponential in-out.
     The textbook easeInOutExpo uses K=10, which is so steep that scrubbing it
     reads as a jump-cut in the middle with dead scroll either side. K=4 keeps
     the exponential character but spreads the movement across the whole gesture.
     Normalising by the value at x=0 matters: raw, f(0) is 2^-K/2, which lands
     the bottom strips before you have scrolled at all. */
  var EXPO_A = Math.pow(2, -EXPO_K) / 2;
  function expoInOut(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var raw = x < 0.5 ? Math.pow(2, EXPO_K * (2 * x - 1)) / 2
                      : 1 - Math.pow(2, -EXPO_K * (2 * x - 1)) / 2;
    return (raw - EXPO_A) / (1 - 2 * EXPO_A);
  }

  /* Re-roll the tear once per pair, never per frame — jitter recomputed on a
     scroll frame would make the edge shimmer while you hold still. */
  function rollPair(to) {
    var key = baseIdx + '>' + to;
    if (key === pairKey) return;
    pairKey = key;
    var cs = getComputedStyle(slides[to]);
    var img = cs.backgroundImage, col = cs.backgroundColor;
    // r*r biases the draw toward the short end, so most strips are modest and a
    // few come out markedly taller rather than everything landing mid-range
    var wts = [], sum = 0, s, r;
    for (s = 0; s < NW; s++) {
      r = Math.random();
      wts[s] = HMIN + (HMAX - HMIN) * r * r;
      sum += wts[s];
    }

    /* Laid out from the bottom up, the direction the front travels. A strip's
       threshold is just how much of the screen sits below it, which makes the
       order strictly monotonic: the strip below always begins opening before
       the strip above it, so nothing can leapfrog its neighbours.
       Its opening time scales with its own height too, so the edge advances at
       a roughly constant speed in pixels — otherwise a tall strip would snap
       fully open in the time a sliver takes and visually overtake it. */
    var acc = 0;
    for (s = NW - 1; s >= 0; s--) {
      var h = wts[s] / sum;                        // this strip's share of the height
      thresh[s] = acc;
      growS[s] = Math.min(0.55, Math.max(GROW * 0.4, GROW * h * NW));
      var el = stripEls[s];
      el.style.top = ((1 - acc - h) * 100).toFixed(4) + '%';
      // extended below its slot by OVER of its own height, so its first sliver
      // of fill lands in the gap the strip below has not closed yet
      el.style.height = (h * (1 + OVER) * 100 + 0.15).toFixed(4) + '%';
      // background-size is the whole screen, so each strip slides its copy up to
      // expose its own band. Precomputed — a percentage would resolve against
      // (image - strip), which is not an offset.
      el.style.backgroundPosition =
        '0 calc(' + (-SCREEN_H * (1 - acc - h)).toFixed(3) + ' * var(--u))';
      el.style.backgroundColor = col;
      el.style.backgroundImage = img;
      acc += h;
    }

    /* Monotonic START order is not enough to stop a strip overtaking. Scaling
       each grow window by height makes those windows much wider than the gap
       between neighbouring thresholds, so a short strip can finish opening
       before the taller one below it has — measured, that inverted 13 of 31
       adjacent pairs, which reads as a filled band sitting above a half-open
       gap. Walking up from the bottom and stretching any window that would
       close too early makes finish order monotonic as well, without touching
       the start order or shrinking any window. */
    var prevEnd = 0;
    for (s = NW - 1; s >= 0; s--) {
      if (thresh[s] + growS[s] < prevEnd) growS[s] = prevEnd - thresh[s];
      prevEnd = thresh[s] + growS[s];
    }

    /* Fit the run inside the gesture: prevEnd is now the topmost strip's finish,
       and it is the largest, since the pass above made finishes monotonic.
       Scale the thresholds AND the grow windows by the same factor. Scaling only
       the thresholds squeezes the gaps between neighbours while leaving the
       windows their full width, which reintroduces exactly the overtaking just
       removed — that was measurably 11 inversions across one handover. Scaling
       both is a uniform slow-down, so the order survives untouched. */
    if (prevEnd > 0.97) {
      var f = 0.97 / prevEnd;
      for (s = 0; s < NW; s++) { thresh[s] *= f; growS[s] *= f; }
    }
  }

  /* A strip OPENS; it never simply appears. Once the front passes its threshold
     it grows from zero height to its full slot over its grow window, clipped
     from the top so it fills upward from its own bottom edge.

     g is quantised to 1/20 of a slot purely to keep a slow scroll from rewriting
     all 26 clip-paths on every frame; it is far below the eye and well below the
     strip height. */
  /* Takes the FRONT, already eased, not the raw progress. It used to ease
     internally, which was right when the wipe owned its own timeline; now the
     front is the scroller's own position through the picture, and easing it
     again would slide the strips off the thing they are supposed to be
     travelling with. The per-strip thresholds are in front-space either way. */
  function paintWipe(we) {
    for (var s = 0; s < NW; s++) {
      var g = (we - thresh[s]) / growS[s];
      g = g <= 0 ? 0 : (g >= 1 ? 1 : Math.round(g * 20) / 20);
      if (g === stripG[s]) continue;              // nothing to write for this strip
      stripG[s] = g;
      stripEls[s].style.clipPath = 'inset(' + ((1 - g) * 100).toFixed(2) + '% 0 0 0)';
    }
  }
  function clearWipe() {
    for (var s = 0; s < NW; s++)
      if (stripG[s] !== 0) { stripEls[s].style.clipPath = 'inset(100% 0 0 0)'; stripG[s] = 0; }
    pairKey = '';
  }
  function setBase(i) {
    if (i === baseIdx) return;
    baseIdx = i;
    slides.forEach(function (s, n) { s.classList.toggle('is-on', n === i); });
  }

  /* Editorial content only — the picture is handled by the scrubbed wipe above.
     Scramble is 4000ms of textContent rewrites, so it cannot be scrubbed; it
     commits once, at the point the wipe crosses half way and the incoming shot
     becomes the dominant one.
     c is the CARD index: 0 is the logo screen, 1..5 are the projects. The copy
     row only exists past the logo card, which is the whole "text comes in after
     the first scroll" rule — one class, no separate timeline. */
  var current = -1;
  function show(c, seed) {
    if (c === current || c < 0 || c > ITEMS.length) return;
    current = c;
    // Drive the glow plates off the screen's own colour so the spill on the
    // bezel tracks the work. --slide is each shot's pre-measured mean, so this
    // reads the artwork's real average without sampling a canvas.
    var col = getComputedStyle(slides[c]).backgroundColor;
    lightCol = col;                                 // the exit's seam reads this
    document.getElementById('wkGlowA').style.background = col;
    document.getElementById('wkGlowB').style.background = col;
    // same colour drives the piece-glow vectors (the mask carries the falloff,
    // so this wants the flat colour, not a pre-faded one)
    sec.style.setProperty('--piece', col);

    sec.classList.toggle('is-live', c > 0);
    if (c === 0) return;                           // the logo card carries no copy

    /* The copy is NOT written here any more. The scroller changes it line by
       line as it crosses each one - see paintLines() - so all this owns is the
       room light, the live flag and the buttons.

       THE SEED IS GATED, and that gate is the whole reason the copy stopped
       twitching. show() is called every frame of a handover with the card the
       front has passed, so the frame the front crosses the middle it lands here
       with c+1 for the first time - and an ungated setLines() at that moment
       tore out the frozen line blocks, replaced them with flat text, and left
       linePairKey cleared, so the next frame rebuilt every line from scratch at
       state 0 and re-fired all twelve scrambles at once. It read as the whole
       block flicking back and re-glitching in the middle of the sweep.
       Seeding is for arriving at a card with no handover to cross it: first
       paint, a resize, a prev/next jump. */
    if (seed) setLines(c);
    document.getElementById('wkPrev').disabled = c === 1;
    document.getElementById('wkNext').disabled = c === ITEMS.length;
  }


```


**(4) `index.html:9553-9782` — the timeline: segment budget, `sec.style.height`,
`remeasure()`, `measure()` (the scroll -> progress mapping that calls
`setPose()`), the twice-a-frame-apart resize path, `SY.sub(measure)`, and
`goto()`.**

```js
  /* ---- the timeline --------------------------------------------------------
     Segment 0 is the entrance; segments 1..N are the cards, logo first. Lengths
     are in vh and the section's height is their sum, so retuning one phase is a
     one-number edit and nothing else moves. Under reduced motion the entrance
     segment is dropped entirely rather than played instantly, so its scroll does
     not become dead travel. */
  var ENTER = reduced ? 0 : 240;                   // vh the TV takes to fly in
  var LOGOV = 90;                                  // vh the logo card holds for
  var BAND  = 135;                                 // vh per project card
  var EXITV = reduced ? 0 : 480;                   // vh the turn out to pricing takes
  /* EXITV is twice ENTER because that is what was asked for, and it needs to be:
     the curve spends 39% of each beat creeping through the last tenth of its
     travel, so a short segment reads as two snaps with nothing in between. It
     is dropped under reduced motion the same way the entrance is — the section
     simply ends on the last card and hands over. */

  /* WHERE THE ENTRANCE STARTS, and how it is moved.

     The timeline starts where the panel PINS. Not before it — see the note in
     measure(). Earliness is bought with margin-top on .work, which moves the
     pin itself, so the piece always gets a full viewport to arrive into.

     How early it can go is bounded by offerings, not by taste. The work panel
     is opaque and covers the whole viewport the moment it pins, so it must not
     pin while offerings' headline is still on screen. That headline spans
     214..~515 design px below .off__panel's top (495/201 for the block, lines
     at 13/92/165/244, 64 line-height), so it clears the top of the screen about
     301*U px after CNVRTLABS crosses. At -600 the pin lands ~266*U after the
     crossing, which is within about 35px of that limit — as early as it goes
     without eating the last of the headline. Pushing margin-top further does
     not buy an earlier animation, it just starts covering live text. */

  var SEG = [ENTER, LOGOV], q;
  for (q = 0; q < ITEMS.length; q++) SEG.push(BAND);
  /* NC is counted BEFORE the exit is pushed. It drives the card walk, the wipe
     and the prev/next buttons, all of which read SEG.length; leaving the exit
     inside that count makes the turn-out look like a seventh card and the last
     card hands over to nothing half way through it. */
  var NC = SEG.length - 1;                         // cards, logo included
  if (EXITV) SEG.push(EXITV);                      // the turn out, not a card
  var CUM = [0], TOT = 0;
  for (q = 0; q < SEG.length; q++) { TOT += SEG[q]; CUM.push(TOT); }
  sec.style.height = TOT + 'vh';
  setPose(ENTER ? 0 : 1);

  /* wkTop AND wkH are cached. Reading sec.offsetHeight inside measure() is a
     forced synchronous layout on every scroll frame, and measure() has already
     written a transform by then — so every driver that runs after this one in
     SY's subscriber list pays for the flush too. Both only change on resize. */
  /* THE SCROLLER'S TRAVEL, in the panel's design px. restY is the CSS clamp on
     .work__rule solved in JS so the wipe can be mapped against it; SCR_TOP/BOT
     are the picture's own box, the same 119.3556 / 637.9214 the exit pivots on. */
  /* NOT scrEl. That name is already taken by the exit's picture-clip handle a
     few hundred lines up, and `var` in the same function scope is ONE binding -
     declaring it twice silently pointed the exit's clip at this element and the
     picture stopped shutting. Nothing errors; the screen just stays open. */
  var scrollEl = document.getElementById('wkScr');
  var SCR_TOP = 119.3556, SCR_BOT = 637.9214, SCR_OUT = -11;
  var restY = 1009, belowY = 1091;
  var wkTop = 0, wkH = 0, wkEarly = 0, startY = 0, soloOn = false, preOn = false;
  function remeasure() {
    wkTop = docTop(sec); wkH = sec.offsetHeight;
    var U = parseFloat(getComputedStyle(document.documentElement)
                       .getPropertyValue('--u')) || innerWidth / 1920;
    /* recorded for the readout only — the earliness lever is the CSS margin
       itself, which moves wkTop, and nothing here has to know about it */
    wkEarly = Math.max(0, -parseFloat(getComputedStyle(sec).marginTop) || 0);
    /* restY is the clamp in the rule's own CSS `top`, solved here so the
       transform can be written as an offset from it and the CSS stays the single
       definition of where the element sits. belowY is a clear frame-height
       below the fold, which is where the scroller lives when it is not running. */
    var vhD = innerHeight / (parseFloat(getComputedStyle(document.documentElement)
                             .getPropertyValue('--u')) || innerWidth / 1920);
    restY  = Math.min(Math.max(vhD - 81, 969), 999);
    belowY = vhD + 11;
    linePairKey = '';                       // the folds are width-dependent

    /* THE #pricing TARGET. The timeline maps scroll to progress as
       p = (SY.y - wkTop) / (wkH - innerHeight), so the turn-out completes at
       p = 1, which is (wkH - innerHeight) px down the section. Putting the
       anchor there makes a #pricing link land on the frame fully open with the
       cards in it. It depends on the viewport height and so cannot be a CSS
       constant - and it is written here rather than per frame because both
       terms only move on resize. */
    if (anchorEl) anchorEl.style.top = Math.max(0, wkH - innerHeight) + 'px';
  }
  function measure() {
    var travel = wkH - innerHeight;
    if (travel <= 0) return;

    /* WHERE THE ENTRANCE STARTS: START vh before the panel pins.

       It was latched to the frame CNVRTLABS crosses the top of the screen, and
       that had to go the moment a LEAD was wanted on top of it. A latch only
       learns the crossing AT the crossing, so with any lead the timeline is
       already part-way through the instant it fires and the pose snaps — 6.85x
       to 3.41x in one frame, measured. And the crossing cannot be predicted
       from further back either: line1 is not moving 1:1 with the document up
       there, it drifts at roughly a third of scroll speed under the offerings
       driver, so SY.y + top is not yet a fixed number.

       So the start is measured off wkTop instead, which is known at every
       frame, and it is smooth by construction. Calibration: at 1902x983 the
       CNVRTLABS crossing sits 975px — 99vh — before the pin. START is that plus
       the lead. */
    startY = wkTop;
    var span = wkTop + travel - startY;

    var p = Math.min(Math.max((SY.y - startY) / span, 0), 1);
    var vh = p * TOT;                              // position along the timeline

    /* Strip the top bar back to the menu button for as long as the work section
       owns the viewport. The test is "is the viewport's own centre inside the
       section", which is unambiguous at both ends and needs no extra state. */
    var mid = SY.y + innerHeight / 2;
    var solo = mid > wkTop && mid < wkTop + wkH;
    if (solo !== soloOn) {
      soloOn = solo;
      document.documentElement.classList.toggle('wk-solo', solo);
    }

    /* RAW scroll, not SY.y, for anything that has to track the STICKY PANEL.
       The panel is positioned by the compositor off the real scroll offset while
       SY.y is the eased value and lags it by design, so mixing them puts two
       latencies on one element — which is the failure the SY note at the top of
       this file describes, and it showed up here as a dip mid-flight.

       On SY.y this flip also lands before the panel has actually pinned, and for
       those frames overflow snapped back to hidden while the panel was still
       low: the piece got clipped and un-clipped mid-flight.

       The ANIMATION still runs on SY.y — that is authored motion and wants the
       smoothing. Only the two terms that cancel or track a compositor-driven
       position are raw. */
    var raw = scrollY;
    var pre = raw < wkTop;
    if (pre !== preOn) { preOn = pre; sec.classList.toggle('is-pre', pre); }

    var eNow = ENTER ? FLY(Math.min(vh / ENTER, 1)) : 1;

    setPose(eNow);

    /* Which card, and how far into its handover. c walks up while vh is past the
       END of card c, so during the entrance it stays at 0 with f clamped to 0 —
       the logo card is on screen from the very first frame. */
    var c = 0;
    while (c < NC - 1 && vh >= CUM[c + 2]) c++;
    var f = (vh - CUM[c + 1]) / SEG[c + 1];
    f = f < 0 ? 0 : (f > 1 ? 1 : f);
    var w = (c < NC - 1 && f > HOLD) ? (f - HOLD) / (1 - HOLD) : 0;

    /* THE SCROLLER. One, and it never waits anywhere visible: at w = 0 it is a
       clear frame-height BELOW the fold, so during a card's hold there is no
       scroller on screen at all. The gap between two of them is exactly the gap
       between two picture transforms.

       It drives three things on the way up - the copy line by line, then the
       picture, then nothing as it leaves - and all three come off its own y
       rather than off three schedules. That is the whole point: they cannot
       drift apart. The transform is an offset from the CSS rest position, so the
       clamp in the rule's own `top` stays the one definition of where it sits. */
    var yLift = belowY + (SCR_OUT - belowY) * w;
    scrollEl.style.transform = 'translateY(calc(' + (yLift - restY).toFixed(2) + ' * var(--u)))';

    if (reduced || w === 0) {
      // not mid-handover: strips off, the card stands on its own. Both writes
      // land in this same frame, so swapping the base cannot flash.
      clearWipe();
      setBase(c);
      show(c, true);                               // no handover: lay the copy in flat
    } else {
      setBase(c);                                  // outgoing shot stays beneath
      rollPair(c + 1);                             // strips carry the incoming one
      linePair(c, c + 1, yLift);                   // and both folds of the copy
      paintLines(yLift);
      /* The picture opens exactly where the scroller is. The front is its own
         position through the screen's box, so the strips finish at the top edge
         at the moment it crosses it, and it carries on out of the frame after. */
      paintWipe(Math.min(Math.max((SCR_BOT - yLift) / (SCR_BOT - SCR_TOP), 0), 1));
      show(yLift < (SCR_BOT + SCR_TOP) / 2 ? c + 1 : c, false);
    }

    /* The turn out to pricing — the last segment, and the only one that is not a
       card. LAST in the frame, after the card branch, because the seam is born
       the SCREEN's colour and show() is what publishes it. Called before the
       branch it would read the previous card's colour on the frame a card
       changes — and on the very first frame after a reload landed inside the
       exit it would read the module's fallback orange instead of card 005.
       Nothing here depends on the order of the style WRITES; they all resolve
       together at the end of the frame. */
    setExit(EXITV ? Math.min(Math.max((vh - (TOT - EXITV)) / EXITV, 0), 1) : 0);
  }
  /* TWICE, a frame apart. SECTION 2 writes its own height in resolved PIXELS on
     every resize (section.style.height = (vh + U_END) + 'px'), and .sec2 sits
     ABOVE this section, so that write MOVES .work — but its listener is
     registered later in the document than this one, so the wkTop read inside
     this handler is against the layout as it was before sec2 rewrote itself. The
     cache then stays wrong until a reload, because remeasure() runs nowhere else
     but here, on load, and once at parse.
     .off records the same hazard against the same cause at its own remeasure().
     It never showed on the entrance because a wrong wkTop there only shifts when
     the flight starts; on the turn-out it decides where the panel is when sticky
     releases, so a stale read unpins the section mid-turn and pricing arrives
     under a piece lying on its side. The second pass runs after every other
     module's resize handler has written its heights. */
  addEventListener('resize', function () {
    remeasure(); measure();
    requestAnimationFrame(function () { remeasure(); measure(); });
  }, { passive: true });
  /* Re-measure on load as well as on resize. remeasure() at module time runs
     before the web fonts and the section photos have settled, so wkTop can be
     hundreds of px out and the very first measure() picks the wrong card — with
     the copy row hidden behind the logo card that is invisible, but it leaves a
     scrambled number sitting there waiting to be revealed. */
  addEventListener('load', function () { remeasure(); measure(); }, { passive: true });
  remeasure();
  SY.sub(measure);

  // park in the middle of that card's own hold, so it lands settled rather than
  // half way through a wipe
  function goto(c) {
    if (c < 1 || c > NC - 1) return;
    var span = wkTop + wkH - innerHeight - startY;
    scrollTo({ top: startY + span * ((CUM[c + 1] + SEG[c + 1] * HOLD * 0.5) / TOT),
               behavior: 'smooth' });
  }
  document.getElementById('wkPrev').addEventListener('click', function () { goto(current - 1); });
  document.getElementById('wkNext').addEventListener('click', function () { goto(current + 1); });
})();
</script>
```


#### How the four blocks fit together, in the order they run per frame

`SY.sub(measure)` (`index.html:9769`) registers `measure` on the page's single
scroll value. `SY.sub` calls the subscriber every frame while easing AND once
immediately, so the driver never seeds itself from `window.scrollY` separately
(`index.html:4125-4131`).

Per frame, `measure()` does exactly this:

1. `var travel = wkH - innerHeight; if (travel <= 0) return;`
2. `startY = wkTop` — the entrance starts **where the panel pins**, not before it.
   `span = wkTop + travel - startY` which is identically `travel`.
3. `var p = Math.min(Math.max((SY.y - startY) / span, 0), 1);`
   `var vh = p * TOT;` — position along the timeline, in the SEG array's own vh.
4. `wk-solo`: `var mid = SY.y + innerHeight / 2; var solo = mid > wkTop && mid < wkTop + wkH;`
   toggled on `document.documentElement`. The test is "is the viewport's own
   centre inside the section", unambiguous at both ends and needing no extra state.
5. `is-pre`: `var raw = scrollY; var pre = raw < wkTop;` — **RAW scroll, not
   `SY.y`**. Anything that has to track the compositor-driven sticky panel reads
   raw; the animation itself stays on `SY.y` because that is authored motion and
   wants the smoothing. On `SY.y` this flip lands before the panel has actually
   pinned, and for those frames `overflow` snapped back to hidden while the panel
   was still low — the piece got clipped and un-clipped mid-flight.
6. `var eNow = ENTER ? FLY(Math.min(vh / ENTER, 1)) : 1;` then `setPose(eNow)`.
   That is the entire scroll -> progress mapping for the flight.
7. the card walk, the scroller lift, the wipe and the copy lines (segments 1..N).
8. `setExit(...)` last.

`ENTER` is `reduced ? 0 : 240`, so under `prefers-reduced-motion` the entrance
**segment is dropped entirely** — `setPose(1)` is called once at module time
(`index.html:9596`) and `eNow` is a constant 1. The scroll is not spent and does
not become dead travel.

#### `remeasure()` — the path, and the two-pass resize

`remeasure()` (`index.html:9613-9639`) is the only place `wkTop` and `wkH` are
read. Both are cached, because `sec.offsetHeight` inside `measure()` would be a
forced synchronous layout on every scroll frame, and `measure()` has already
written a transform by then — so every driver later in `SY`'s subscriber list
would pay for the flush too.

What it writes:

| name | value | note |
|---|---|---|
| `wkTop` | `docTop(sec)` = `sec.getBoundingClientRect().top + window.scrollY` (`index.html:4053-4055`) | document-absolute top of `.work` |
| `wkH` | `sec.offsetHeight` | resolved px of `TOT + 'vh'` |
| `wkEarly` | `Math.max(0, -parseFloat(getComputedStyle(sec).marginTop) \|\| 0)` | readout only; the earliness lever is the CSS margin itself |
| `restY` | `Math.min(Math.max(vhD - 81, 969), 999)` | the `clamp()` in `.work__rule`'s CSS `top`, solved in JS, in design px |
| `belowY` | `vhD + 11` | design px, a clear frame-height below the fold |
| `linePairKey` | `''` | the folds are width-dependent, so they are invalidated |
| `#pricing` `.style.top` | `Math.max(0, wkH - innerHeight) + 'px'` | the anchor for `p = 1` |

`vhD = innerHeight / --u`, i.e. the viewport height expressed in design px.

It is called from three places:

```
remeasure();                                                            // module time, index.html:9768
addEventListener('load',   function () { remeasure(); measure(); });    // index.html:9767
addEventListener('resize', function () {
  remeasure(); measure();
  requestAnimationFrame(function () { remeasure(); measure(); });       // index.html:9757-9760
});
```

**TWICE on resize, a frame apart, and that is load-bearing.** Section 2 writes its
own height in resolved PIXELS on every resize (`section.style.height = (vh + U_END) + 'px'`)
and `.sec2` sits ABOVE this section, so that write MOVES `.work` — but its
listener is registered later in the document than this one, so the `wkTop` read
inside this handler is against the layout as it was before sec2 rewrote itself.
The cache would then stay wrong until a reload. `.off` records the same hazard
against the same cause at its own `remeasure()`. It never showed on the entrance,
because a wrong `wkTop` there only shifts when the flight starts; on the turn-out
it decides where the panel is when sticky releases.

The `load` pass exists because `remeasure()` at module time runs before the web
fonts and the section photos have settled, so `wkTop` can be hundreds of px out
and the very first `measure()` picks the wrong card.

#### Pin / unpin

There is no JS pin logic. The pin is `position:sticky; top:0; height:100vh` on
`.work__panel` (`index.html:1580-1583`), resolved by the compositor. Its range is
exactly `wkH - innerHeight`, which is the same `travel` the timeline maps onto, so
`p = 0` is the frame it pins and `p = 1` is the frame it releases. That is the
whole design: the entrance runs only where the panel does not move with the
document at all, so there is nothing for a script value to race.

`.work.is-pre` is the only state that exists before the pin, and it exists purely
so the flight is not drawn while the panel's box is still a growing strip and
`overflow:hidden` would cut the still along a moving edge.

#### The lens panel

`shift`+backtick (`e.code === 'Backquote' && e.shiftKey`, matched on `code`
because with shift held `e.key` reports `~`) toggles a fixed panel at
`left:12px; top:12px; z-index:99999`, `width:268px`, `background:rgba(10,10,10,.92)`,
`border:1px solid #333`, `backdrop-filter:blur(6px)`, `font:11px/1.5 monospace`,
`color:#FFF1E9`. Two sliders and a 244x150 curve canvas:

| id | key | range | step | label |
|---|---|---|---|---|
| `wl_r_ca` / `wl_v_ca` | `LP.ca` | 0 - 60 | 0.5 | `chromatic split  (screen px at full)` |
| `wl_r_blur` / `wl_v_blur` | `LP.blur` | 0 - 1 | 0.01 | `defocus mix      (of the baked 5.2px)` |
| `wl_cv` | the two bezier handles, dragged | 0 - 1 both axes | — | hit radius 16px, handle dots r 4.5 |
| `wl_h` | handle readout | — | — | — |
| `wl_reset` | back to `LD` | — | — | — |
| `wl_live` | `e <value> -> <a>` | — | — | — |

Canvas colours as written: background `#0d0d0d`, quarter grid `#242424` at
`lineWidth 1`, handle tangents `#3a3a3a`, the curve and the handles `#FF5638` at
`lineWidth 2`. Every change calls `lsave()`, sets `lastFx = -1` and re-runs
`measure()`.

#### `docTop` and `SY` — the scroll value the whole entrance runs on, verbatim

The entrance has no scroll listener of its own. It reads `SY.y` and it reads
`docTop(sec)`, and both are page-level globals declared far above the work
module. **Neither can be inferred from the work module, so a rebuild needs them
verbatim or the entrance has no clock.**

`index.html:4049-4132` — `docTop()` (4053-4055) and the whole `SY` IIFE
(4087-4132), complete:

```js
<script>
/* Document-absolute top of an element. Kept as a helper rather than reverting
   every caller to offsetTop: it stays correct no matter what wraps the page,
   which offsetTop stops being the moment anything above it gains a transform. */
function docTop(el){
  return el.getBoundingClientRect().top + window.scrollY;
}

/* =========================================================================
   SY — the page's single scroll value
   =========================================================================
   SMOOTH THE INPUT, NOT THE PAGE. That distinction is the whole design.

   The obvious smoother translates a wrapper to hold the content back. It
   cannot work here, and the hero's own notes already say why: content moved by
   BOTH native scroll (compositor, instant) and a transform (script, a frame
   late) resolves at two different latencies, and a frame-stale transform lands
   the page at

       visual = -y(N-1) - deltaScrollY(N)

   That last term is the raw per-frame scroll delta — the very thing smoothing
   removes — added back in and changing every frame. It is not a tuning
   problem. It was built twice and it bounced both times.

   What makes the alternative work is that EVERY major panel on this page is
   already pinned by the compositor: .hero__panel is fixed, and the OFFERINGS,
   SECTION 2 and WORK panels are sticky. While pinned they do not move with the
   document AT ALL — every pixel of their visible motion is a transform written
   by script. So there is nothing for a script value to race. Ease the NUMBER
   those drivers read and the whole page eases, with no second mover anywhere.

   ONE loop, ONE value, ONE ordering. Every driver subscribes here instead of
   keeping its own scroll listener, so within a frame they cannot disagree
   about where the page is — which is what "no conflicts" actually requires.
   The loop stops the moment the eased value catches the real one, so a settled
   page costs nothing.
   ========================================================================= */
window.SY = (function () {
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = REDUCED ? 1 : 0.14;   // catch-up per 60Hz frame; 1 = no smoothing
  var STOP = 0.05;                 // px at which we call it caught up

  var y = window.scrollY, subs = [], running = false, last = 0;

  function emit() { for (var i = 0; i < subs.length; i++) subs[i](y); }

  function frame(now) {
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    last = now;
    var t = window.scrollY;
    /* Frame-rate independent, the same form the rest of the file uses: a flat
       per-frame lerp settles twice as fast at 120Hz as it does at 60. */
    y += (t - y) * (1 - Math.pow(1 - EASE, dt * 60));
    if (Math.abs(t - y) < STOP) y = t;
    emit();
    if (y === t) { running = false; return; }   // caught up: stop burning frames
    requestAnimationFrame(frame);
  }

  /* No document.hidden guard: rAF already does not fire in a hidden tab, and a
     guard here means a scroll arriving while hidden never restarts the loop. */
  function kick() {
    if (running) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { y = window.scrollY; emit(); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    /* Returning to a tab that was scrolled while hidden, land on the new
       position rather than easing across the whole gap. */
    if (!document.hidden) { y = window.scrollY; emit(); }
  });

  return {
    get y() { return y; },
    /* Subscribers are called every frame while easing AND once immediately, so
       a driver never has to seed itself from window.scrollY separately. */
    sub: function (f) { subs.push(f); f(y); },
    kick: kick
  };
})();
```

The three facts the work module depends on, and nothing else:

| fact | why the entrance needs it |
|---|---|
| `SY.y` is an EASED scroll value, `EASE = 0.14` per 60Hz frame, frame-rate compensated by `1 - Math.pow(1 - EASE, dt * 60)`, snapping to the real value inside `STOP = 0.05` px | `p` and therefore `e` are smooth even when the wheel is not. Under `prefers-reduced-motion` `EASE` is 1, i.e. no smoothing at all |
| `SY.sub(f)` pushes `f` and **calls it once immediately with the current `y`** (`index.html:4129`) | `measure()` never has to seed itself from `window.scrollY`, and there is exactly one subscriber ordering per frame for the whole page |
| the rAF loop STOPS when `y === window.scrollY` and is restarted by the `scroll` / `resize` listeners via `kick()` | a settled page costs nothing; but it also means `measure()` is NOT called on a frame where nothing scrolled, so nothing in the entrance may depend on a per-frame tick |
| `resize` and `visibilitychange` both hard-set `y = window.scrollY` and `emit()` | after a resize the entrance is repainted from the true position before `remeasure()`'s second pass lands |

`docTop(el)` is `el.getBoundingClientRect().top + window.scrollY` — deliberately
not `offsetTop`, which stops being document-absolute the moment anything above
the element gains a transform.

---

### 2.5 The relay from offerings — how offerings ends and work begins

#### What offerings is doing when it hands over

`index.html:7475-8070`. Nothing pins-and-holds: the section only gets SLOW.
`position:sticky` does the CANCELLING, not the holding — the compositor cancels
the scroll in the same frame as the scroll and script writes only `-D(u)`, the
creep, on top. Two speed curves, because the brief asks for two speeds. Position
is the INTEGRAL of speed, so each layer is offset by its own `-D(u)` and its
velocity IS `v`; lerping toward a target instead produces the scroll-jacking lurch,
because the implied speed jumps whenever the target does.

`index.html:7518-7581`, the defaults (persisted under `localStorage` key
`cnvrt.off.v1`, exposed on shift-backtick and partially on `window.OFFCOMP`):

| key | default | what |
|---|---|---|
| `vPanel` | **0.184** | left bit's speed floor |
| `vList` | **0.205** | right bit's speed floor — the gap to `vPanel` is what makes the list overtake |
| `startLow` | **900** | design px the composition enters below its Figma y (headline/chip only) |
| `listLow` | **620** | the right bit's own drop |
| `gapUp` | **1.655** | viewport heights of section 2's tail swallowed, written as `section.style.marginTop = -gapUp * vh` |
| `ri` | **0** | deceleration pre-roll length in vh — **zero at shipped defaults, so `PRE = 0` and the pre-roll integral is identically 0** |
| `preRamp` | **0.25** | fraction of the pre-roll spent ramping (inert while `ri` is 0) |
| `hold` | **0.85** | the slow stretch, vh — a MINIMUM, grown by the solve |
| `ro` | **0.75** | ramp out, vh — a MINIMUM, grown in `0.10 * vh` steps by the solve |
| `openAt` | **0.04** | within one row's band, when it expands |
| `closeAt` | **0.87** | when it collapses again |
| `startPad` | **40** | design px above the viewport bottom the list's bottom row must clear before the relay may start |
| `rStart` | **0** | extra delay after that, as a fraction of the window |
| `endTop` | **90** | px from the viewport top the list must still be at when the relay finishes |

Other constants: `STEP = 4` (the Simpson grid, px), `GCENTRE = 591` (design px
from the panel top to the glass ring's centre), `GLASSFB = { v: 0.72, low: 2420,
axis: 2, a0: 0, a1: 0, ease: 1 }` (fallbacks until the glass module publishes
`window.OFFGLASS`).

The speed profile inside the section (`index.html:7628-7633`):

```
curve(u, slow):  u <= 0    -> slow
                 u < HOLD  -> slow
                 u < U_END -> slow + (1 - slow) * ss((u - HOLD) / RO)
                 else      -> 1
```
with `ss(t) = t*t*(3 - 2*t)` clamped to [0,1]. `U_END = HOLD + RO`. There is no
ramp-in inside the section; the deceleration was moved into the pre-roll, and at
`ri = 0` the pre-roll is empty, so the panel is at `vPanel` from `u = 0`.

`build()` (`index.html:7741-7801`) solves `HOLD` and `RO` up rather than accepting
them, in at most 24 passes:

```
needRelay = list.offsetTop + LLOW - endTop * u          // list reaches endTop
needHead  = head.offsetTop + head.offsetHeight + LOW    // headline clears
needList  = list.offsetTop + list.offsetHeight + LLOW   // list clears
  RE = solve(DL, needRelay);      if (RE > HOLD) HOLD = RE
  if (at(D, U_END) < needHead || at(DL, U_END) < needList) RO += 0.10 * vh
```
The second condition is exactly *"the composition has cleared by the time the
section ends, or it gets cut off at the hand-over to WORK."* That is the only
place offerings knows work exists.

Then, and this is the handover geometry:

```
section.style.height     = (vh + (reduced ? 0 : U_END)) + 'px';   // index.html:7798
section.style.marginTop  = (reduced ? 0 : -P.gapUp * vh) + 'px';  // index.html:7799
```

`.off__panel` is `height:100vh; position:sticky; top:0`, so **offerings' sticky
range is exactly `U_END`** — the section is `vh + U_END` tall and the panel is
`vh`. Past `U_END` the panel unpins and `paint()` clamps `uc = U_END` so the drift
freezes rather than accumulating on top of natural scroll.

#### The handoff, exactly

`.work{margin-top:-128vh}` (`index.html:1576`). Writing `H` for the viewport
height and `offTop` for `.off`'s document top, all of the following is arithmetic
on the two declarations above:

```
offHeight = H + U_END
offBottom = offTop + H + U_END
wkTop     = offBottom - 1.28*H = offTop + U_END - 0.28*H
```

so, in scroll order:

| scroll position | event |
|---|---|
| `offTop + U_END - 1.28H` | `.work`'s box top touches the viewport bottom. `.work__panel` starts growing up the screen. Because `.work` is `z-index:2` with `background:#141414` and `.off` is `z-index:1` with the same opaque background, the work panel **paints over offerings** for the whole overlap. `.work.is-pre` holds `.work__still` at `opacity:0; visibility:hidden`, so what covers offerings is a plain black panel. |
| `offTop + U_END - 0.28H` **= `wkTop`** | the panel is exactly one viewport tall and **PINS**. `is-pre` clears, `.work__still` pops from `opacity:0; visibility:hidden` to visible in ONE frame (there is no transition on it — see the correction in 2.3), `p = 0`, `e = FLY(0) = 0`, the piece is at 6.85005x / -52.328 deg. |
| `offTop + U_END` | offerings' sticky range ends and `.off__panel` unpins. This is **0.28H (28 real vh) after the entrance has already started**, and it is invisible: the work panel has been covering the full viewport since the pin. |
| `offTop + H + U_END` = `offBottom` | offerings' box leaves the document flow above; `.work` is 1.28H in. |

**The shared accounting.** The two sections overlap by exactly `128vh = 1.28H` of
document scroll. Of that, the first `1.00H` is the work panel growing from a
sliver to a full viewport (nothing of the piece is drawn), and the last `0.28H`
is the entrance's first 28 real vh running while offerings is still pinned behind
an opaque panel. Neither section's own mapping is touched by the other:

- offerings reads `u = window.scrollY - secTop` against **its own** cached
  `secTop`, and clamps at `U_END`;
- work reads `p = (SY.y - wkTop) / (wkH - innerHeight)` against **its own** cached
  `wkTop`.

They share only `SY` (both are subscribers) and the fact that `.work`'s negative
margin moves `.off`'s effective end. `-128vh` is a negative margin rather than a
change to `.off`'s height precisely so that nothing inside offerings is touched:
its scroll mapping, speeds and integration are untouched; the box that follows it
just starts sooner.

**Why 128 and not more.** The number is measured, not derived. Two earlier
guesses were both wrong: reasoning from design-px offsets inside the panel gave
"about 7vh of slack" and ignored how far the panel had already slid; closing all
the slack by measuring against `.off__list` clipped the headline, because the list
is NOT the last thing out — it overtakes the panel (that overtake is the whole
point of `vList > vPanel`), so it leaves FIRST and `.off__line--4` is what is
still on screen after it. Measured against the line, with `d` the extra pull-up:

```
d      line4Bot   workTop   clipped
-300      257       300       no      <- last clean frame
-200      206       200       6px
   0       72         0      72px
+88        ~0                          <- the line finally clears
```

So the pin has to land at `d = +88`. `128vh` puts it at about `+118`, ~25px clear
of the line. Past ~131 it starts cutting the headline again.

**What was tried and is NOT shipped.** A `mix-blend-mode` on `.work` so the
arriving panel would lighten over offerings' cream headline (`#FFF1E9`) instead of
covering it, using `max(#141414, #141414)` as an identity against the section's own
black. It makes the whole section a blended group, which takes it off the pure
composited-transform path and re-rasters the subtree every frame — the exact
opposite of what the entrance needs. It has to be on `.work` ITSELF and not on the
still, because `.work` carries a z-index, `.work__panel` an `isolation` and
`.work__pose` a transform — three stacking contexts between the still and the
page. A related attempt re-baked the flight with a coverage map so the clip could
be dropped, and shipped the map as a GREYSCALE webp, which has no alpha channel:
the mask resolved to opaque and what rendered was raw unpremultiplied colour, a
saturated orange field clipped at 1.0.

**Nothing is published by the entrance for offerings, and offerings publishes
nothing for the entrance.** The only cross-module globals in this area are
`window.OFFGLASS_REBUILD` and `window.OFFCOMP`, both owned by offerings and both
consumed by the glass-ring module, not by work.

#### The offerings driver, verbatim

`index.html:7431-7442` — the `--u` / `--ucap` sync, which every design-px number
in both sections resolves against:

```js
(function () {
  var root = document.documentElement;
  function sync() {
    var u = root.clientWidth / 1920;
    root.style.setProperty('--u', u + 'px');
    // capped twin — see the :root declaration. Refined here too, or the footer
    // column would keep the CSS fallback's scrollbar drift after --u lost it.
    root.style.setProperty('--ucap', Math.min(1, u) + 'px');
  }
  sync();
  addEventListener('resize', sync, { passive: true });
})();
```

`index.html:7444-7985` — the offerings driver in full: the two speed curves, the
pre-roll, both integrals, `build()` with the solve loop that writes the section
height and margin, `remeasure()`, the relay banding, `paint()`, `settle()`, the
row interaction, `window.OFFGLASS_REBUILD`, `window.OFFCOMP`, and the init. The
shift-backtick tuning panel that follows it (`index.html:7987-8064`) is not
reproduced. Its `SPEC` array, verbatim from `index.html:7993-8007` — key, min,
max, step, label — because the ranges are the only record of what each number was
ever meant to be allowed to be:

| key | min | max | step | label |
|---|---|---|---|---|
| `vPanel` | 0.02 | 1 | 0.01 | `panel speed` |
| `vList` | 0.02 | 1 | 0.01 | `list speed` |
| `startLow` | 0 | 500 | 10 | `LEFT starts lower by (px)` |
| `listLow` | 0 | 500 | 10 | `RIGHT starts lower by (px)` |
| `preRamp` | 0.05 | 1 | 0.05 | `pre-roll ramp frac` |
| `gapUp` | 0 | 1.2 | 0.02 | `eat sec2 tail (vh)` |
| `ri` | 0.05 | 1.5 | 0.05 | `ramp in (vh)` |
| `hold` | 0.30 | 5 | 0.05 | `slow hold (vh)` |
| `ro` | 0.05 | 2 | 0.05 | `ramp out (vh)` |
| `openAt` | 0 | 0.6 | 0.01 | `row opens at` |
| `closeAt` | 0.4 | 1 | 0.01 | `row closes at` |
| `startPad` | 0 | 400 | 10 | `relay waits for list (px)` |
| `rStart` | 0 | 0.6 | 0.01 | `extra relay delay` |
| `endTop` | 0 | 400 | 5 | `relay done at (px)` |

Note `gapUp`'s slider maxes at 1.2 while the shipped default is **1.655** and
`ri`'s slider bottoms out at 0.05 while the shipped default is **0**: both
persisted values are outside their own slider's range, so touching either slider
snaps the number and changes the layout. The panel writes `localStorage`, so that
snap is sticky until `cnvrt.off.v1` is cleared.

```js
/* =========================================================================
   OFFERINGS — the slowed pass, and the relay it makes room for
   =========================================================================
   Figma 511:3905. This replaces the old four-state pin, which was the effect
   the brief rules out: 400vh of sticky held the page still, and the fourth
   state left GTM hanging open as the section finally released.

   NOTHING HOLDS HERE. The section only gets slow, exactly as section 2 does,
   and for the same reason — see that driver for the long version. The short
   version is that position:sticky is doing the CANCELLING, not the holding.
   The compositor cancels the scroll in the same frame as the scroll; script
   writes only -D(u), the creep, on top. Doing the whole thing from script
   means a main-thread transform racing a compositor scroll, and every late
   frame shows the full scroll through instead of a third of it.

   TWO CURVES, because the brief asks for two speeds. v(u) is 1 on the way in,
   smoothsteps DOWN to a floor, holds, and smoothsteps back to 1. The panel
   rides the slower floor (vPanel); the list on the right rides a higher one
   (vList), so it creeps UP against the headline through the slow stretch
   instead of being welded to it. Position is the INTEGRAL of speed, so each
   layer is offset by its own -D(u) and its velocity IS v — lerping toward a
   target instead is what produces the scroll-jacking lurch, because the
   implied speed jumps whenever the target does.

   The list is a child of the panel, so it gets the DIFFERENCE of the two
   integrals; the panel carries the rest.

   THE RELAY runs inside the slow stretch: each row opens, then closes, then
   the next. The section leaves with all three collapsed, the way it arrived.
   .is-on and its 0.62s expo transitions are untouched — this only decides
   which row wears the class. */
(function () {
  var section = document.querySelector('.off');
  if (!section) return;
  var panel = section.querySelector('.off__panel');
  var list  = section.querySelector('.off__list');
  var head  = section.querySelector('.off__head');
  /* The glass ring rides a THIRD curve, faster than either. It is only a
     passenger here — everything it draws is its own module's problem; this
     driver owns nothing about it but the transform.

     THREE elements, not one, and they are siblings rather than a wrapper and
     its children — see the CSS for why (a wrapper's transform makes a stacking
     context, and that is where the lit canvas's mix-blend-mode loses sight of
     the headline it is supposed to be lighting). They are laid out on top of
     each other and all get the same transform, so writing three is the price
     of the canvas being able to see what is behind it.

     Optional: with no markup the driver behaves exactly as it did before. */
  var glass = [].slice.call(section.querySelectorAll('.off__glass'));

  /* Same stage trick section 2 uses for its exit, for the same reason: the
     entry fades and scales the CONTENT, and the panel has to stay out of it
     because the panel is what carries the drift. inset:0 keeps every
     absolutely-positioned child resolving against the same 1920x1080 frame. */
  var stage = document.createElement('div');
  stage.className = 'off__stage';
  stage.style.cssText = 'position:absolute;inset:0;transform-origin:50% 50%;' +
                        'will-change:transform,opacity,filter';
  while (panel.firstChild) stage.appendChild(panel.firstChild);
  panel.appendChild(stage);

  /* NO entry transition. It was briefly given a scale/blur/fade resolve-in and
     that was not asked for: this section rises into place and slows, and that
     is all it does. The stage stays here only so the entry could be restored
     without restructuring, and because it costs nothing at rest. */
  var UPX = 1;
  var items = [].slice.call(section.querySelectorAll('.off__item'));
  if (!panel || !list || !items.length) return;
  var N = items.length;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Defaults, not decisions. Every one of these is a number that has to be
     FELT, so they are all live on the backtick panel and persisted. */
  var KEY = 'cnvrt.off.v1';
  var DEFAULTS = {
    vPanel: 0.184,  // left bit, 8% off 0.20
    /* The gap to vPanel is what makes the list overtake, and the overtake is
       the differential TIMES the section length — so it grew on its own when
       the section went from 4.09vh to 6.24vh without either speed changing.
       0.250 puts the total overtake back to roughly what it was at 4.09vh. */
    vList:  0.205,
    /* The composition enters this far BELOW its Figma y and rises through it,
       instead of being parked at the designed position the moment the section
       sticks. Design px. It is a constant added to the panel's transform, so
       everything the panel carries starts lower — and the clearance the drift
       has to cover grows by the same amount, which is why ro went up with it. */
    startLow: 900,
    /* The right bit's own drop, independent of startLow. startLow is the left
       bit only; this lowers where the list starts without touching it. */
    listLow: 620,
    /* Viewport heights of section 2's tail to swallow, as a negative margin-top.
       Section 2 runs ~1vh past the point its own content has cleared, because
       sticky's range has to equal its whole motion. Starting here early deletes
       that scroll without touching section 2's tuning at all.

       This is ONLY effective together with the z-index on .off. Tried first
       without it and it did nothing visible: the section moved up but landed
       behind #env's opaque black, so the same gap remained. Order matters —
       lift above the canvas first, then close the distance.

       Keep it UNDER the real tail (~0.98vh) or it starts covering live text;
       0.80 leaves ~173px of buffer, measured. */
    gapUp:  1.655,
    /* Deceleration length, viewport heights — and it is spent BEFORE the
       section, not inside it. At 0.25 inside, the composition entered at full
       speed and you watched it catch. At 0.06 inside, the catch went away and a
       velocity step took its place. Moved ahead of u=0 it is neither: the ramp
       runs while the composition is still low and entering, and speed is
       continuous from 1 all the way to the floor. Long enough to be a real
       deceleration, short enough to finish before you are looking at it. */
    ri:     0,
    /* Fraction of the pre-roll spent ramping; the rest holds the floor. */
    preRamp: 0.25,
    /* hold is sized against the relay, not picked. The relay's end is solved
       from the list's own geometry (see build), which lands it around 0.81vh
       past the ramp-in whatever the hold is set to — so a longer hold does not
       buy more relay, it only buys empty black drift after the rows are done.
       The first pass ran 1.35 here and spent over half the section that way. */
    hold:   0.85,   // the slow stretch
    ro:     0.75,   // ramp out — carries the extra clearance startLow costs
    openAt:  0.04,  // within one row's band: when it expands
    closeAt: 0.87,  //                        when it collapses again
    /* Fraction of the whole approach (ramp-in PLUS hold), not of the hold — so
       it can reach back INTO the ramp-in and start the rows while the section
       is still slowing down. Anchored to the hold it could never begin earlier
       than the slow stretch, which was the floor on how early this could go.
       ri/(ri+hold) — about 0.19 at these defaults — is the old behaviour. */
    /* Design px above the viewport bottom the list's BOTTOM row must clear
       before the relay is allowed to start. RS used to be a flat fraction of
       the hold, i.e. "near the section start" — fine while the list began on
       screen, wrong the moment listLow pushed it below the fold, because the
       first row then expanded at y=1097 where nothing can be seen. Solved from
       the list's real position it tracks listLow and vList by itself. */
    startPad: 40,
    rStart:  0,     // extra delay after that, as a fraction of the window
    endTop:  90     // px from the viewport top the list must still be at when
                    // the relay finishes — see the RE solve in build()
  };
  /* ---- the ring's motion numbers are NOT owned here ---------------------
     speed, entry drop and spin all live on the GLASS panel, because that is
     the panel the ring is actually tuned with and one number can only have one
     home. This file reads them, it does not store them.

     Its speed is ABSOLUTE, not a multiple of vPanel. It was a multiple first —
     "120% of offerings" reads like one — and that was wrong twice over: it ties
     a foreground prop to the composition's tuning, so retuning vPanel silently
     drags the ring with it, and it invites reading the ring's motion as part
     of the left-bit/right-bit relationship when it is not part of it at all.
     The ring is a separate piece in front of everything. Its own number.

     vPanel is 0.184 and vList 0.205; anything above those overtakes both.

     Read through gcfg() every time rather than cached, because the glass
     module parses at the end of the document and this driver has already run
     its first build by then. These fallbacks cover exactly that gap; the
     module calls OFFGLASS_REBUILD the moment it has its own values (restored
     from localStorage or not) and the first build is redone. Keep them equal
     to the module's own defaults so the gap is invisible. */
  var GLASSFB = { v: 0.72, low: 2420, axis: 2, a0: 0, a1: 0, ease: 1 };
  /* design px from the panel's top to the ring box's middle — the box starts
     at (371 - gpad) and is (440 + 2*gpad) tall, so its centre is 371 + 220
     whatever the padding is. Lets the driver work out where the mark is on
     screen without a layout read. */
  var GCENTRE = 591;
  function gcfg() { return window.OFFGLASS || GLASSFB; }
  var P = {};
  for (var k in DEFAULTS) P[k] = DEFAULTS[k];
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (var s in saved) if (s in P && isFinite(saved[s])) P[s] = +saved[s];
  } catch (e) {}

  var RI, HOLD, RO, U_END, RS, RE, secTop = 0, LOW = 0;
  var PRE = 0, GP = null, GL = null, GP0 = 0, GL0 = 0, PTBL = 0, LLOW = 0;
  var D = null, DL = null, STEP = 4, TBL = 0;
  /* the glass ring's curve — the same three objects the panel and the list
     each keep: a pre-roll table, its endpoint, and the in-section integral */
  var GG = null, GG0 = 0, DG = null, GLASSLOW = 0, VG = 0, VH = 1;

  function ss(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

  /* Inside the section the speed starts AT the floor — there is no ramp here
     any more. The deceleration happens before u=0, in the pre-roll below. */
  function curve(u, slow) {
    if (u <= 0)    return slow;
    if (u < HOLD)  return slow;
    if (u < U_END) return slow + (1 - slow) * ss((u - HOLD) / RO);
    return 1;
  }

  /* ---- the pre-roll: where the deceleration went ------------------------
     Cutting the ramp-in stopped you watching the composition decelerate, but it
     left a velocity STEP at the section's top edge — the page carries the panel
     at 1, then it is vPanel the instant sticky engages. Position stays
     continuous and only speed jumps, which is exactly what a quick scroll jump
     is.

     So the ramp is back, but it runs over the PRE pixels BEFORE the section,
     while the composition is still low and entering. Speed is continuous the
     whole way — 1, easing to the floor, arriving at the floor exactly at u=0 —
     and the part you can actually see is already slow.

     The maths differs on this side because the panel is NOT stuck yet: the page
     is moving it at 1 and the transform has to give back the difference. Visible
     speed is 1 - dT/du here, against -dT/du once pinned, so this integrates
     (1 - speed) where the main tables integrate speed. */
  /* Ramp, then FLAT. A ramp spread over the whole pre-roll does not work: a
     smoothstep is lazy at the start, so after a third of it the speed is still
     ~0.85, and the composition crosses into view mid-deceleration — which is
     the thing being complained about. Landing on the floor early and then
     holding it means the block spends its whole visible approach already slow,
     which is what "let section 2's slowing act on the left bit" actually
     requires. The flat part is doing the real work; the ramp only has to get
     there without a step. */
  function preSpeed(x, slow) {          // x in [0,PRE]: 1 at x=0, slow by R
    var R = PRE * P.preRamp;
    if (R <= 0 || x >= R) return slow;
    return 1 + (slow - 1) * ss(x / R);
  }
  function integratePre(slow) {
    var n = Math.ceil(PRE / STEP) + 1, i, a, b, m, d = 0;
    var T = new Float64Array(n);
    for (i = 1; i < n; i++) {
      a = (i - 1) * STEP; b = i * STEP; m = (a + b) / 2;
      d += STEP * ((1 - preSpeed(a, slow)) + 4 * (1 - preSpeed(m, slow)) +
                   (1 - preSpeed(b, slow))) / 6;
      T[i] = d;
    }
    PTBL = n;
    return T;
  }
  function atPre(T, x) {
    if (x <= 0) return 0;
    var last = PTBL - 1, q = x / STEP;
    if (q >= last) return T[last];
    var i = q | 0;
    return T[i] + (T[i + 1] - T[i]) * (q - i);
  }

  /* Simpson over a fixed grid. Closed forms for the smoothstep segments exist,
     but the table is read every frame either way and this cannot drift out of
     step with curve() when the profile is retuned from the panel. */
  function integrate(slow) {
    var n = Math.ceil(U_END / STEP) + 1, i, a, b, m, d = 0;
    var T = new Float64Array(n);
    for (i = 1; i < n; i++) {
      a = (i - 1) * STEP; b = i * STEP; m = (a + b) / 2;
      d += STEP * (curve(a, slow) + 4 * curve(m, slow) + curve(b, slow)) / 6;
      T[i] = d;
    }
    TBL = n;
    return T;
  }

  /* Past the end of the table v is 1, so the tail extrapolates linearly rather
     than clamping — clamping would park the layer and re-introduce the pinned
     feel exactly where it is supposed to be scrolling normally again. */
  function at(T, u) {
    if (u <= 0) return 0;
    var last = TBL - 1, x = u / STEP;
    if (x >= last) return T[last] + (u - last * STEP);
    var i = x | 0;
    return T[i] + (T[i + 1] - T[i]) * (x - i);
  }

  /* Inverse of at(): the u at which a layer has drifted `dist` px. v is > 0
     everywhere so the table is monotonic, which makes a scan and a lerp exact
     enough — and this runs once per build, not per frame. */
  function solve(T, dist) {
    if (dist <= 0) return 0;
    var last = TBL - 1, i, span;
    if (dist >= T[last]) return last * STEP + (dist - T[last]);
    for (i = 1; i <= last; i++) {
      if (T[i] >= dist) {
        span = T[i] - T[i - 1];
        return ((i - 1) + (span > 0 ? (dist - T[i - 1]) / span : 0)) * STEP;
      }
    }
    return last * STEP;
  }

  /* hold and ro are MINIMA, not fixed lengths. Two things have to be true no
     matter where the sliders sit, and both used to be my job to check by hand:

       1. the relay finishes inside the slow stretch. If it spills into the
          ramp-out the last row expands while the list is accelerating, which
          is the one thing this section is not supposed to do.
       2. the composition has cleared by the time the section ends, or it gets
          cut off at the hand-over to WORK.

     Both got harder the moment startLow went up — a lower start means more
     distance to cover at a slower speed. Rather than re-derive the lengths by
     hand every time a number moves, solve for them: grow HOLD until the relay
     fits, grow RO until the drift covers the clearance, re-integrate, repeat.
     It converges in two or three passes because growing either one only extends
     the curve AFTER the point the previous solve measured. */
  function build() {
    var vh = window.innerHeight;
    /* clientWidth, matching --u — innerWidth includes the scrollbar gutter and
       would scale every design px about 1% long. */
    var u = document.documentElement.clientWidth / 1920;
    UPX = u;
    LOW = P.startLow * u;
    LLOW = P.listLow * u;
    RI = P.ri * vh; HOLD = P.hold * vh; RO = P.ro * vh;
    PRE = RI;                                  // the ramp now sits before u=0
    VH = vh;                                   // the spin is stated per vh
    GLASSLOW = gcfg().low * u;
    VG = gcfg().v;                             // absolute, see GLASSFB
    GP = integratePre(P.vPanel); GL = integratePre(P.vList); GG = integratePre(VG);
    GP0 = GP[PTBL - 1]; GL0 = GL[PTBL - 1]; GG0 = GG[PTBL - 1];

    /* offsetTop is layout and startLow is not, so the real distance each layer
       sits above the fold is the sum of the two. */
    /* LOW is on the headline only — the list has it cancelled back off in
       paint() — so it appears in needHead and nowhere else. */
    var needRelay = list.offsetTop + LLOW - P.endTop * u;      // list reaches endTop
    var needHead  = head.offsetTop + head.offsetHeight + LOW;  // headline clears
    var needList  = list.offsetTop + list.offsetHeight + LLOW; // list clears

    for (var pass = 0; pass < 24; pass++) {
      U_END = HOLD + RO;                       // RI is spent before the section
      D  = integrate(P.vPanel);
      DL = integrate(P.vList);
      /* The glass is integrated but deliberately NOT added to the clearance
         solve below. needHead/needList grow the section until those two have
         got off the screen; feeding a third, taller, faster layer in would
         grow RO again and retune a section that is already tuned. It does not
         need to: at glassMul > 1 and glassLow <= startLow the ring always
         clears BEFORE the headline it sits on. Push glassLow well past
         startLow and it can still be on screen at the hand-over — which WORK
         covers with an opaque panel anyway. */
      DG = integrate(VG);
      /* RE is SOLVED, not chosen: the u at which the list has drifted far
         enough to sit endTop from the viewport top. Tie it to a fraction of the
         hold instead and the third row expands off the top of the screen. */
      RE = solve(DL, needRelay);
      var grew = false;
      if (RE > HOLD)               { HOLD = RE;        grew = true; }
      if (at(D,  U_END) < needHead ||
          at(DL, U_END) < needList) { RO += 0.10 * vh; grew = true; }
      if (!grew) break;
    }

    if (RE > U_END) RE = U_END;
    /* Start when the list is actually ON SCREEN, then hold off by rStart of
       whatever window is left. */
    RS = solve(DL, list.offsetTop + LLOW + list.offsetHeight - (vh - P.startPad * u));
    if (RS < 0) RS = 0;
    RS = RS + P.rStart * Math.max(0, RE - RS);
    if (RE < RS + 1) RE = RS + 1;               // degenerate tuning, stay sane
    /* vh + U_END, not vh + LAG: sticky has to stay engaged for the whole
       motion, and its range is exactly (height - panel height). */
    section.style.height = (vh + (reduced ? 0 : U_END)) + 'px';
    section.style.marginTop = (reduced ? 0 : -P.gapUp * vh) + 'px';
    remeasure();
  }

  /* Layout position, not visual. Read AFTER the height is written, since that
     moves everything below it — and re-read on load, because section 2's own
     driver parses later and sets ITS height, which moves this section. */
  function remeasure() {
    secTop = (typeof docTop === 'function') ? docTop(section)
           : section.getBoundingClientRect().top + window.scrollY;
    lastU = null;
  }

  var current = -2;                       // -2 so the first write always lands
  function apply(i) {
    if (i === current) return;
    current = i;
    for (var n = 0; n < N; n++) items[n].classList.toggle('is-on', n === i);
  }

  /* r runs 0..1 across the relay window. Each row owns an equal band; inside
     its band it is open between openAt and closeAt, so there is deliberate
     dead air on either side and only ever one row open at a time. Outside the
     window nothing is open, which is what makes it end collapsed. */
  function relay(r) {
    if (r <= 0 || r >= 1) { apply(-1); return; }
    var seg = r * N, n = seg | 0;
    if (n > N - 1) n = N - 1;
    var f = seg - n;
    apply(f >= P.openAt && f <= P.closeAt ? n : -1);
  }

  var lastU = null, hoverLock = -1;
  /* Never reads layout — deriving u from getBoundingClientRect each frame forces
     a synchronous layout and says nothing the cached top does not.

     RAW window.scrollY, deliberately, NOT the eased SY.y — and this is the other
     half of the jump. position:sticky is resolved by the compositor against
     NATIVE scroll, so a transform written from the eased value is in a different
     clock to the pin. Once pinned that costs vPanel x the smoothing lag, which
     is small. But across the pre-roll, where the panel is still being carried by
     the page, it costs (1 - vPanel) x the lag — about 86% of it — and that error
     collapses to 14% the moment sticky engages. A step of ~0.7 x lag at exactly
     the section boundary, growing with scroll speed: a quick jump on a fast
     scroll and nothing at all on a slow one. Reading native scroll puts this
     driver in the same clock as the pin and the error is gone on both sides.
     SY still drives the tick; only the value it hands over is ignored. */
  function paint() {
    var u = window.scrollY - secTop;
    if (u === lastU) return;
    lastU = u;

    var tp, tlAbs, tgAbs;
    if (u < 0) {
      /* Pre-roll: decelerating into the section, panel not yet pinned. */
      tp    = LOW - GP0 + atPre(GP, u + PRE);
      tlAbs = LLOW - GL0 + atPre(GL, u + PRE);
      tgAbs = GLASSLOW - GG0 + atPre(GG, u + PRE);
    } else {
      /* Clamped at U_END because sticky releases exactly there; past it the
         element scrolls naturally and the drift must freeze rather than keep
         accumulating on top of that. */
      var uc = u > U_END ? U_END : u;
      tp    = LOW - at(D,  uc);
      tlAbs = LLOW - at(DL, uc);
      tgAbs = GLASSLOW - at(DG, uc);
    }
    panel.style.transform = 'translate3d(0,' + tp.toFixed(2) + 'px,0)';
    /* The list carries its ABSOLUTE offset minus the panel's, because it rides
       inside the panel. That also cancels startLow back off it: startLow is a
       LEFT BIT instruction — headline and chip — and the list only inherited it
       by being a child of the same panel. Left inherited, a 300px drop put the
       list's bottom past the fold at entry, so the third row was below the
       screen before the relay had even started. */
    list.style.transform  = 'translate3d(0,' + (tlAbs - tp).toFixed(2) + 'px,0)';
    /* Same subtraction as the list, and for the same reason: the ring lives
       inside the panel's box, so what gets written here is the DIFFERENCE
       between its own curve and the panel's. Nothing about this feeds back
       into tp or tlAbs — the left bit and the right bit are integrated from
       vPanel and vList exactly as they were before the ring existed, and the
       ring's speed is its own number rather than a multiple of theirs, so
       there is no path by which retuning the ring can move them. */
    if (glass.length) {
      /* The spin is a rigid rotation IN SCREEN SPACE, and that is exactly why
         it can be a CSS rotate and cost nothing. A Z turn does not change the
         displacement map, it only turns it — and one transform turns the map,
         the mask and the lit bitmap together, in register, for free. Any other
         axis would change the silhouette and force a re-encode every frame.

         Stated per viewport of the RING'S OWN travel, not of page scroll, so
         the number means the same thing after its speed is retuned. */
      /* A Z turn is RIGID in screen space: it does not change the silhouette
         or the displacement field, it only turns them — and one CSS rotate
         turns the map, the mask and the lit bitmap together, in register, for
         nothing. That is why this is a transform and not a re-render. */
      /* WHERE IT IS ON SCREEN, derived rather than measured — a
         getBoundingClientRect here would force a synchronous layout on every
         frame of a scroll, which this driver has never done. The panel's box
         top is 0 once sticky engages and -u before it, the mark's box sits
         GCENTRE design px below that, and its own transform is tgAbs. So the
         progress runs 0 at the bottom edge of the viewport to 1 at the top. */
      var gcf = gcfg();
      var ringCY = (u < 0 ? -u : 0) + GCENTRE * UPX + tgAbs;
      var pz = 1 - ringCY / (VH || 1);
      if (pz < 0) pz = 0; else if (pz > 1) pz = 1;
      /* The turn does not have to be linear against screen position. Above 1
         the mark holds its start angle low down and does most of its turning
         as it clears the top; below 1 the opposite. Both endpoints are fixed
         by construction, so easing cannot move where it starts or finishes. */
      var gez = gcf.ease;
      if (gez && gez !== 1) pz = Math.pow(pz, gez);
      var gdeg = gcf.a0 + (gcf.a1 - gcf.a0) * pz;

      /* Z is applied HERE, as a CSS rotate, because a Z turn is rigid in
         screen space — it turns the map, the mask and the lit bitmap together
         and nothing has to be re-encoded. X and Y cannot be done this way:
         they change the silhouette, so the module poses the mesh instead. */
      var gt = 'translate3d(0,' + (tgAbs - tp).toFixed(2) + 'px,0)' +
               (gcf.axis === 2 ? ' rotate(' + gdeg.toFixed(2) + 'deg)' : '');
      for (var gi = 0; gi < glass.length; gi++) glass[gi].style.transform = gt;
      if (window.OFFGLASS_POSE) window.OFFGLASS_POSE(gdeg);
    }
    if (hoverLock < 0) relay((u - RS) / (RE - RS));

  }

  function settle() {
    panel.style.transform = 'none';
    list.style.transform = 'none';
    glass.forEach(function (g) { g.style.transform = 'none'; });
    stage.style.opacity = '';
    stage.style.transform = 'none';
    stage.style.filter = 'none';
    stage.style.visibility = '';
    apply(-1);
  }

  /* Direct interaction. Hover takes the row over from the scroll and gives it
     back on leave; click scrolls to the middle of that row's own band, so the
     pointer and the scrollbar never disagree about which one is open. */
  items.forEach(function (el, n) {
    el.tabIndex = 0;
    function go() {
      scrollTo({ top: secTop + RS + (RE - RS) * ((n + 0.5) / N), behavior: 'smooth' });
    }
    el.addEventListener('click', go);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
    el.addEventListener('mouseenter', function () { hoverLock = n; apply(n); });
    el.addEventListener('mouseleave', function () { hoverLock = -1; lastU = null; paint(); });
  });

  /* The glass module parses after this file and owns the ring's three motion
     numbers, so it needs a way to say "I have the real values now, redo the
     solve". Only the ring's own curve depends on them; rebuilding is cheap and
     re-derives everything from the same vPanel and vList either way. */
  window.OFFGLASS_REBUILD = function () { build(); lastU = null; paint(); };

  /* ---- the composition's four, reachable from the glass panel -----------
     The left bit and the right bit ride their own speeds and their own entry
     drops, and those four numbers are the ones worth having next to the ring's
     while its motion is being set against them. They stay OWNED here — this is
     a window onto them, not a second copy — so the full panel on shift-backtick
     and the glass panel agree by construction. */
  window.OFFCOMP = {
    keys: ['startLow', 'vPanel', 'listLow', 'vList'],
    get: function (k) { return P[k]; },
    set: function (k, v) {
      if (!(k in P)) return;
      P[k] = +v;
      try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
      build(); lastU = null; paint();
    }
  };

  build();
  if (reduced) settle();
  else {
    SY.sub(paint);
    requestAnimationFrame(function () { remeasure(); paint(); });
    addEventListener('load', function () { remeasure(); paint(); });
  }
  addEventListener('resize', function () {
    build();
    if (reduced) settle(); else paint();
  }, { passive: true });
```


---

### 2.6 Assets

Every file the work section loads, with real path and measured size. Dimensions
read out of the file headers, byte sizes from the filesystem.

#### Used by the entrance itself

| path | pixels | bytes | what |
|---|---|---|---|
| `assets/img/work-still-r.webp` | **1735 x 1263** | 14,810 | the flight, R channel only. Lossy WebP (`VP8 `), no alpha. |
| `assets/img/work-still-c.webp` | **1735 x 1263** | 74,932 | the flight, G+B only. Added back to `-r` with `mix-blend-mode:plus-lighter`; the channels are disjoint, so at offset 0 they sum to exactly the original. |
| `assets/img/work-still-soft.webp` | **868 x 632** | 5,004 | the pre-blurred defocus plate, half size (`SOFT_K = 0.5`), sigma `SOFT_SIGMA = 5.2` design px baked in. Cross-dissolved over the pair. |

Those three are the whole flight. **The in-code comment at `index.html:8236` says
"3273x2564 each — about 33MB of bitmap apiece" and that is STALE**: 3273x2564 is
the old 4-sigma pad at `K = 1.5`. The shipped bake is `K = 1.0` with
`PAD = 2.5 * SIG_FAR = 2.5 * 148.8158 = 372.0395`, giving
`BW = 991.3417 + 744.079 = 1735.42` and `BH = 518.5657 + 744.079 = 1262.64` —
which is exactly the 1735 x 1263 measured above, and exactly the
`166.22804% x 172.07491%` box `.work__still` declares.

The three are `decode()`d at module time (`index.html:8236-8241`), because a plain
`<img>` defers decode until the first frame it has to paint, which is the first
frame of the entrance.

Baked by `tools/bake-work-still.py` (8,751 bytes). Its geometry constants:
`TVW, TVH = 1044.0, 733.7762`; `SX, SY = 26.3286, 32.0527`;
`SW, SH = 991.3417, 518.5657`; `SR = 2.2895`; `SIG_FAR = 148.8158`;
`SIG_NEAR = 11.4474`; `GROUND = (0x14,0x14,0x14)`; `GLOW_COL = (0xFF,0x4E,0x0C)`;
`SCR_TOP = (0xFF,0x54,0x09)`; `SCR_BOT = (0xFF,0x39,0x07)`;
`MARK_W, MARK_H = 118.0, 92.0`; `MARK_CX, MARK_CY = SX+494.6714, SY+258.6445`;
`PIECE_X, PIECE_Y = SX+808.7566, SY+526.5781`; `PIECE_W, PIECE_H = 29.7632, 28.6184`;
WebP written at `quality=88, method=6`.

#### Used by the live piece (drawn only after `is-settled`)

| path | pixels | bytes | what |
|---|---|---|---|
| `assets/img/work-panel.png` | **2736 x 1923** | 5,650,052 | `.work__tvimg` — the chassis / LED sheet. Unchanged from the old 912-space build; `1044/912 = 1.14474` maps every old offset onto its new one. |
| `assets/img/work-grid.png` | **2598 x 1359** | 4,810,793 | `.work__grid` — the LED grid, `opacity:.7`, `mix-blend-mode:plus-lighter` (LINEAR_DODGE @ .7). |
| `assets/svg/work-screen-mark.svg` | **118 x 92** (viewBox `0 0 118 92`) | 4,687 | `.work__mark`, on card 0 only. Pinned to the Figma offset, not grid-centred. |

#### The five project shots

All five are `1732 x 906` JPEG, referenced as `--shot:url(...)` inline on their
`.work__slide`:

| path | pixels | bytes | card | `--slide` (pre-measured mean) |
|---|---|---|---|---|
| `assets/img/work/01.jpg` | 1732 x 906 | 132,773 | 001 ABACOR | `#AAB0B4` |
| `assets/img/work/02.jpg` | 1732 x 906 | 144,938 | 002 SUPERREACH | `#6D959E` |
| `assets/img/work/03.jpg` | 1732 x 906 | 178,958 | 003 SIGMA CITY | `#838784` |
| `assets/img/work/04.jpg` | 1732 x 906 | 180,683 | 004 TOKENRAIN | `#748B91` |
| `assets/img/work/05.jpg` | 1732 x 906 | 170,438 | 005 HIGGSFIELD | `#878C9E` |

Card 0 has no file: `--shot:linear-gradient(180deg,#FF5409,#FF3907)` with
`--slide:#FF4E0C`.

#### Copy row and scroller

| path | pixels | bytes | what |
|---|---|---|---|
| `assets/svg/work-tick.svg` | **20 x 11** (viewBox `0 0 20 11`) | 378 | the scroller tick, twice (crisp layer + bloom layer). The SVG already carries `opacity="0.8"` on its path — the CSS must NOT set `opacity:.8` on the img as well or it ships at 0.64. |
| `assets/svg/view-union.svg` | **146 x 32** (viewBox `0 0 146 32`) | 1,059 | the VIEW PROJECT union, three copies: `--g1` `opacity:.7` + screen + `blur(15 * --u)`, `--g2` screen + `blur(2 * --u)`, and one plain. |

#### Inline, not files — and that is not optional

Three assets are `data:` URIs because on a `file://` page a `mask-image` that
fails CORS resolves to transparent black and the element vanishes with no console
error:

| where | line | encoding | size |
|---|---|---|---|
| `.work__piece` mask | `index.html:1753-1754` (`-webkit-mask` / `mask`) | `data:image/svg+xml,` URL-encoded, `34 x 33` viewBox for a `29.7632 x 28.6184` node, `center/contain no-repeat`, linear gradient `#FF5926` -> `#FF8226 @ 0` | inline |
| `.work__glow--far` mask | `index.html:1880-1881` | `data:image/png;base64,` — alpha mask, **545 x 427**, peaks at alpha 233 not 255 | ~22.6 KB per declaration, x2 (`-webkit-mask-image` + `mask-image`) |
| `.work__glow--near` mask | `index.html:1885-1886` | `data:image/png;base64,` — alpha mask, **1083 x 610**, full size and therefore exact | ~11.7 KB per declaration, x2 |

#### Belonging to the exit / pricing, but inside `.work`'s DOM

| path | pixels | bytes |
|---|---|---|
| `assets/img/work-seed.webp` | 2688 x 1520 | 1,179,810 |
| `assets/svg/card-top.svg` | viewBox `0 0 1096 405`, no `width`/`height` attributes | 1,981 |
| `assets/svg/card-bot.svg` | viewBox `0 0 1096 405`, no `width`/`height` attributes | 1,981 |
| `assets/svg/card-top-edge.svg` | viewBox `0 0 1096 405`, no `width`/`height` attributes | 1,337 |
| `assets/svg/card-bot-edge.svg` | viewBox `0 0 1096 405`, no `width`/`height` attributes | 1,337 |

All four carry an intrinsic aspect of 1096:405 and no intrinsic px size, so they
size purely off their CSS box. (Verified by opening the files; the earlier
"UNVERIFIED (not opened)" rows are resolved.)

#### Fonts

Loaded once for the page via `<link rel="stylesheet" href="assets/fonts/fonts.css">`
(`index.html:7`); `fonts.css` is 182,309 bytes with the woff2 payloads base64-inlined.
The copy row uses `'OffBit Trial'` 700 (`.work__num` 80/64, `.work__head` 32/32) and
`'MD Thermochrome'` 500/600 (`.work__tags span`, `.work__desc`, `.work__view__num`,
`.work__view__label`, `.work__nav`, `.work__date`, `.work__url` — all 16/24).
`MD Thermochrome` is proportional, not monospaced, which is why `scramble()` builds
advance-matched glyph pools at runtime rather than picking random characters.

#### External dependencies

**None.** The entrance has no CDN import, no three.js, no module import of any
kind. `index.html:8207` opens a plain `(function () { … })()` in a classic
`<script>`. The only cross-file references in the work section are
`assets/fonts/fonts.css` and the image/SVG paths above. (`assets/js/hud-frames.js`
at `index.html:5299` and the three.js glass-ring module at `index.html:10284` are
other sections.)

---

### 2.7 Integration contract

#### DOM the entrance requires

| selector / id | reached by | line | what happens if missing |
|---|---|---|---|
| `.work` | `document.querySelector('.work')` -> `sec` | 8208 | module `return`s; nothing runs |
| `.work__panel` | `sec.querySelector('.work__panel')` in `linePair()` | 8719 | throws on `.getBoundingClientRect()` during a handover |
| `#wkPose` | `document.getElementById('wkPose')` -> `tvEl` | 8231 | `setPose` throws on first frame |
| `.work__still__soft` | `sec.querySelector(...)` -> `softEl` | 8232 | `setPose` throws in the lens branch |
| `.work__still__ch--r` | `sec.querySelector(...)` -> `chREl` | 8233 | as above |
| `.work__still__ch--c` | `sec.querySelector(...)` -> `chCEl` | 8234 | as above |
| `.work__slide` (x6) | `sec.querySelectorAll('.work__slide')` -> `slides` | 8229 | `show()` / `rollPair()` throw |
| `#wkWipe` | `getElementById` -> `wipeEl` | 8230 | throws while appending the 26 strips |
| `#wkNum` `#wkHead` `#wkDesc` `#wkUrl` `#wkDate` | `getElementById` | 8246-8248 | `COPY` accessors return null and are skipped (guarded `if (!el) return`) |
| `#wkTags span` (x4) | `document.querySelectorAll('#wkTags span')` -> `tags` | 8251 | four `COPY` entries silently skipped |
| `#wkGlowA` `#wkGlowB` | `getElementById` inside `show()` | 8930-8931 | `show()` throws on the first card |
| `#wkPrev` `#wkNext` | `getElementById` in `show()` and at module end | 8954-8955, 9779-9780 | throws |
| `#wkScr` | `getElementById` -> `scrollEl` | 9609 | `measure()` throws every frame |
| `#pricing` (`.wk-anchor`) | `getElementById` -> `anchorEl` | 9069 | guarded (`if (anchorEl)`), the `#pricing` links stop landing correctly |
| `#wkExit` `#wkLens` `#wkSeed` `#wkSeedImg` `#wkMeta` `#wkPic` `.work__grid` `#wkTxR` `#wkTxB` `#wkTxBlur` `#wkLensG` `#wkLensR` `#wkLensB` `#wkLensBlur` `#wkLensMap` `#wkLensMask` `#prCards` | the exit, same IIFE | 9065-9141 | the exit throws, which kills the entrance too — they share one function scope |
| `document.documentElement` | `--u` read, `wk-solo` write | 8721, 9615, 9660 | — |
| `document.body` | scramble probe span, lens panel | 8613, 8425 | — |

Created at runtime, not in source: 26 bare `<i>` inside `#wkWipe`
(`index.html:8788-8794`), and one `<i class="work__ln">` per visual line inside
each copy element (`index.html:8730-8735`).

#### Classes the JS writes

| class | on | written by | line | CSS that consumes it |
|---|---|---|---|---|
| `is-pre` | `.work` | `measure()`, from `scrollY < wkTop` | 9689 | 1629 |
| `is-settled` | `.work` | `setPose()`, from `(1 - e) < 2e-4` | 8598-8599 | 1728-1729 |
| `is-landed` | `.work` | `setPose()`, from `e > 0.72` | 8600-8601 | 2112 |
| `is-live` | `.work` | `show()`, from `c > 0` | 8936 | 1946 |
| `is-exiting` | `.work` | the exit's `setExit()` | 8959-9552 | 2171, 2204 |
| `is-on` | `.work__slide` | `setBase()` | 8911 | 1795 |
| `wk-solo` | `<html>` | `measure()`, viewport centre inside the section | 9671 | 393-395 |
| `is-hot` | `.work__seed` | the exit | 8959-9552 | 2341 |

#### Every event listener the entrance registers

Exhaustive for `index.html:8207-8958` + `9553-9782` (the exit's own listeners are
not this part). Nothing here is delegated and nothing is removed — every one of
them lives for the life of the page.

| event | target | options | line | what it does |
|---|---|---|---|---|
| `keydown` | `window` | — | 8504 | shift+backtick (`e.code === 'Backquote' && e.shiftKey`, bails on `metaKey`/`ctrlKey` and on `INPUT`/`TEXTAREA` targets) toggles the lens tuning panel |
| `input` | `#wl_r_ca`, `#wl_r_blur` | — | 8457 | writes `LP[key]`, `lsave()`, `lastFx = -1`, `measure()` |
| `pointerdown` | `#wl_cv` | — | 8473 | picks the nearer bezier handle within a 16px hit radius, `setPointerCapture` |
| `pointermove` | `#wl_cv` | — | 8477 | drags a handle, then `buildLUT(); lensPaint(); hread(); lsave(); lastFx = -1; measure();` |
| `pointerup` / `pointercancel` | `#wl_cv` | — | 8486-8487 | releases the drag |
| `click` | `#wl_reset` | — | 8489 | restores `LD` |
| `click` | `#wkPrev` | — | 9779 | `goto(current - 1)` |
| `click` | `#wkNext` | — | 9780 | `goto(current + 1)` |
| `resize` | `window` | `{ passive: true }` | 9758 | `remeasure(); measure();` then the SAME PAIR AGAIN inside one `requestAnimationFrame` — see the two-pass note in 2.4 |
| `load` | `window` | `{ passive: true }` | 9767 | `remeasure(); measure();` — web fonts and photos have settled by then |
| — (not a listener) | `SY.sub(measure)` | — | 9769 | the per-frame driver. `SY` owns the only `scroll` listener on the page |

There is **no `scroll` listener anywhere in the work module.** That is the point
of `SY`: one loop, one value, one subscriber ordering per frame.

#### CSS custom properties

| property | declared | read by | written by | default |
|---|---|---|---|---|
| `--u` | `:root` (`index.html:34`), refined by JS to `clientWidth / 1920` (`index.html:7436`) | every `calc()` in the block; JS reads it in `linePair()` (8721) and `remeasure()` (9616, 9625) | the `--u` sync IIFE, `index.html:7431-7442` | `calc(100vw / 1920)` |
| `--ucap` | `:root` (`index.html:41`) | not used inside the work block | same IIFE | `min(1px, calc(100vw / 1920))` |
| `--ease` | `:root` (`index.html:49`) | `.work__piece`, `.work__glow`, `.work__meta`, `.work__nav button`, `.work__rule` transitions | never | `cubic-bezier(.22,.61,.36,1)` |
| `--piece` | consumed at `index.html:1752` | `.work__piece` background | `sec.style.setProperty('--piece', col)` in `show()`, `index.html:8934` | `#FF5826` |
| `--slide` | inline per `.work__slide` | `background-color` (1789); `show()` and `rollPair()` read the RESOLVED `backgroundColor` via `getComputedStyle` | never written by JS | none |
| `--shot` | inline per `.work__slide` | `background-image` (1790); `rollPair()` reads the resolved `backgroundImage` | never written by JS | `none` |
| `--glowc` | consumed at `index.html:1870` | `.work__glow` background | **never written.** `show()` sets `.style.background` on `#wkGlowA` / `#wkGlowB` directly, which overrides the `var()`. The property is vestigial. | `#FF4E0C` |

#### What drives the entrance

| dependency | how |
|---|---|
| `window.SY` | `SY.sub(measure)` (`index.html:9769`). `SY.y` is the eased scroll value; `SY.sub` calls the subscriber every frame while easing and once immediately. Defined at `index.html:4087-4132`. |
| raw `window.scrollY` | used directly for `is-pre` (`index.html:9688`), because that flag tracks a compositor-driven sticky position and must be in the same clock as the pin. Also used by the offerings driver for its whole `paint()`. |
| `docTop(el)` | global helper, `index.html:4053-4055`. `el.getBoundingClientRect().top + window.scrollY`. |
| `matchMedia('(prefers-reduced-motion: reduce)')` | `reduced` -> `ENTER = 0` and `EXITV = 0`; the segments are dropped, not played instantly. |
| `.off`'s height | `.work`'s `margin-top:-128vh` is measured against where `.off`'s box ends, and `.off`'s box length is written by its own driver as `vh + U_END`. Change `hold`/`ro`/`startLow` in offerings and `wkTop` moves; `remeasure()` picks it up on resize and load. |
| `.sec2`'s height | `.sec2` writes its height in resolved px on resize, and it sits above `.work`. This is why the work resize handler runs `remeasure(); measure();` twice, a frame apart. |
| `localStorage` | `cnvrt.wklens.v1` (the lens curve and amounts), `cnvrt.off.v1` (the offerings speeds). Either can silently change the shipped numbers on a developer machine. |

#### What the entrance publishes

| symbol | value | consumer |
|---|---|---|
| `html.wk-solo` | class, on/off | the top bar (`index.html:393-395`) strips back to the menu button while the work section owns the viewport |
| `#pricing` `.style.top` | `Math.max(0, wkH - innerHeight) + 'px'` | the hero side list, the top nav and the footer column all link to `#pricing`; the anchor lands them on the frame fully open with the cards in it |
| `lightCol` | module-scoped, set in `show()` from the slide's computed `backgroundColor` | the exit's seam colour |
| nothing on `window` | — | the work module exports no globals. `window.OFFGLASS_REBUILD` and `window.OFFCOMP` belong to offerings; `window.OFFGLASS` belongs to the glass ring. |

---

### 2.8 The scroll budget

#### The segment array

`index.html:9559-9594`:

```
ENTER = reduced ? 0 : 240      // vh the TV takes to fly in
LOGOV = 90                     // vh the logo card holds for
BAND  = 135                    // vh per project card
EXITV = reduced ? 0 : 480      // vh the turn out to pricing takes

SEG = [ENTER, LOGOV, BAND, BAND, BAND, BAND, BAND]   // ITEMS.length === 5
NC  = SEG.length - 1 = 6                             // cards, logo included — counted BEFORE the exit
if (EXITV) SEG.push(EXITV)                           // GUARDED — under reduced motion nothing is pushed
TOT = 240 + 90 + 5*135 + 480 = 1485
sec.style.height = '1485vh'
```

`CUM = [0, 240, 330, 465, 600, 735, 870, 1005, 1485]`.

`NC` is counted before the exit is pushed, because it drives the card walk, the
wipe and the prev/next buttons; leaving the exit inside that count makes the
turn-out look like a seventh card.

#### Nominal vh vs real scroll — the renormalisation

The SEG numbers are in CSS `vh`, so `TOT = 1485vh` is **14.85 viewport heights**
of section box. But the timeline is mapped over
`travel = wkH - innerHeight = 1485vh - 100vh = 1385vh`, i.e. **13.85 viewport
heights** of actual document scroll, and `vh = p * TOT` stretches that back over
0..1485. So every segment costs

```
1385 / 1485 = 0.93266 real vh per nominal vh
```

Segment budget, both ways (`H` = one viewport height):

| segment | nominal (SEG) | fraction of `p` | real document scroll |
|---|---|---|---|
| **entrance** | **240 vh** | **0.161616** | **223.84 vh = 2.2384 H** |
| logo card | 90 vh | 0.060606 | 83.94 vh = 0.8394 H |
| card 001 | 135 vh | 0.090909 | 125.91 vh |
| card 002 | 135 vh | 0.090909 | 125.91 vh |
| card 003 | 135 vh | 0.090909 | 125.91 vh |
| card 004 | 135 vh | 0.090909 | 125.91 vh |
| card 005 | 135 vh | 0.090909 | 125.91 vh |
| turn out | 480 vh | 0.323232 | 447.68 vh = 4.4768 H |
| **total** | **1485 vh** | 1.0 | **1385 vh = 13.85 H** |

`EXITV` is twice `ENTER` on purpose: the exit curve spends 39% of each beat
creeping through the last tenth of its travel, so a short segment reads as two
snaps with nothing in between.

#### The entrance, segment by segment inside its own 240

| phase | `t` window | nominal vh | real scroll | what |
|---|---|---|---|---|
| before the pin | n/a | 0 | **128 vh of overlap** with `.off`, of which the first 100 vh is the panel growing to full viewport and the last 28 vh is the entrance already running | `.work.is-pre`; nothing drawn |
| **the flight** | `0 -> 0.23687` | **56.85 vh** | **53.02 vh** | 6.85005x -> 2.63801x, -52.328 -> -14.652 deg, lens 1.000 -> 0.592 |
| **the landing** | `0.23687 -> 0.98352` | **179.19 vh** | **167.13 vh** | 2.63801x -> 1.00117x, -14.652 -> -0.011 deg. `.work__rule` fades in at the start of this. Lens snaps to 0 at `t = 0.894589` (**214.70 nominal / 200.24 real vh in**). |
| **the settle** | `0.98352 -> 1` | **3.96 vh** | **3.69 vh** | the hard cut to the live piece at `t = 0.98352`, then the piece sits exactly at its settled pose for the remainder |
| **total entrance** | `0 -> 1` | **240 vh** | **223.84 vh = 2.2384 viewport heights** | |

Landmarks in absolute document scroll from `wkTop`, with `H` = viewport height:

| landmark | `p` | scroll from `wkTop` |
|---|---|---|
| entrance starts, `e = 0`, scale 6.85005 | 0 | 0 |
| `.work.is-landed`, `e = 0.72` | 0.038283 | **0.5302 H** |
| lens reaches 0 (`a < 0.004` snap, `e = 0.997508`, `t = 0.894589`) | 0.144580 | **2.0024 H** |
| `.work.is-settled`, hard cut, scale 1.00117 | 0.158949 | **2.2014 H** |
| entrance ends, logo card segment begins | 0.161616 | **2.2384 H** |
| `.work__panel` unpins, `p = 1` | 1.0 | 13.85 H |

Under `prefers-reduced-motion` `ENTER` and `EXITV` are both 0, `TOT` becomes
`90 + 5*135 = 765` and the section is `765vh` tall; `setPose(1)` runs once at
module time and the piece is simply at its settled pose from the first frame.

#### Where the whole thing sits on the page

`.work` is 1485vh tall with `margin-top:-128vh`, so its net contribution to
document height is 1357vh. `.off` immediately above it is `vh + U_END` px tall
with `margin-top: -1.655 * vh` px. The 128vh is the only lever on how early the
entrance runs, and the measured ceiling is about 131vh before it starts cutting
offerings' fourth headline line.


## 3. WORK → PRICING SWITCH (the exit / turn-out)

### 3.a  The idea, in three sentences

There is no `.price` section in this document — the 100vh box that used to sit
below the work section was deleted outright (see the CSS comment at
index.html:2346-2357), so the turn-out's white frame **is** the pricing section.
The whole work panel rotates 180deg about the screen's centre and zooms to
1.398148x; the picture shuts to a vertical hairline by 90deg, a white frame is
born inside that hairline, and over the second 90deg it grows out to
1733 x 977 screen px — that frame is `.work__seed`.

The two pricing cards are DOM **children** of `.work__seed`, so the frame's
growing `clip-path` masks them for free: there is no second mask to keep in step,
they cannot escape the frame while it is still opening, and the state the turn
lands on (frame + photo + two cards) is the pricing section, arrived at on the
last scroll frame of the work panel's pin.

---

### 3.b  The three poses

#### The pose table, verbatim from the source comment — index.html:2144-2148

```text
     |            | rotation | zoom     | 'new frame'          |
     |------------|----------|----------|----------------------|
     | pricing start |   0deg | 1.000    | absent               |
     | keyframe 2    |  90deg | 1.398148 | a 2 x 725 px hairline|
     | keyframe 3    | 180deg | 1.398148 | 1733 x 977, upright  |
```

(Figma `533:5596` *actual keyframes*. The same table is restated in
README.md:1264-1267 and in the JS block comment at index.html:8959-8991.)

#### What realises each pose

Every pose is a value of one eased scalar `a = EXIT_E(e)`. Nothing here is a CSS
transition, nothing is a `@keyframes` animation, there is no state to be in:
`setExit(e)` (index.html:9191-9425) writes all of it per frame off scroll, and
scrubbing backwards retraces exactly.

| pose | `a` | `e` (scroll into the segment) | what actually runs |
|---|---|---|---|
| `pricing start` | 0 | 0 | `setExit(0)` takes the hand-back branch, index.html:9197-9217. `.work.is-exiting` comes off, `exitEl.style.transform = ''` — so `.work__exit` carries **no transform at all**, the stylesheet gives it only `transform-origin`. `#wkSeed` back to `visibility:hidden`; both card `clipPath`s cleared to `''` so the stylesheet (index.html:2328-2329) stays the one definition of "shut"; `#wkPic` / `.work__grid` clips cleared; glow plates, `.work__piece` spans, `#wkMeta`, `.work__rule` and `#wkPose` all handed back; `setLens(0)` and `setTextFx(0)` **detach** both SVG filters. |
| keyframe 2 (90deg) | 0.5 | **0.5141327** | `z = min(2a,1) = 1`, `g = max(2a-1,0) = 0`. `transform` = `translateY(calc((50vh - 378.638615 * var(--u)) * 1.00000)) rotate(90.000deg) scale(1.39815)`. `open = 1 - z = 0` → `#wkPic` and `.work__grid` take `inset(0 50.000% 0 50.000%)`, i.e. shut to zero width. `lit = 0` (gate is `open > 0.02`) → both glow plates and both `.work__piece` spans go `opacity:0; visibility:hidden`, and `.work__grid` goes `visibility:hidden`. `#wkSeed` has been `visible` since `a >= 0.499279` and sits at its BORN rect, `1.43 x 518.5661` design px = **2.00 x 725.03 screen px** at the 1.398148 zoom — the table's "2 x 725 px hairline". Lens strength `XP.lens * z * (1-g)` = **1.0**, its peak. |
| keyframe 3 (180deg) | 1 | 1 | `z = 1`, `g = 1`. `transform` = `translateY(calc((50vh - 378.638615 * var(--u)) * 1.00000)) rotate(180.000deg) scale(1.39815)`. `#wkSeed` clip-path is `inset(0.000% 0.000% 0.000% 0.000% round calc(9.155 * var(--u)))` — the full `1239.228 x 698.760` design box = **1732.62 x 976.97 screen px**, i.e. the table's 1733 x 977, top-left at (94, 32) of a 1920x1080 viewport. `background` is pure `#fff` (whitened since `g >= SEAM_WHITE = 0.40`). Cards `clipPath = 'none'`, `#wkSeed.is-hot` on. Lens strength `1 * (1-1) = 0` → filter detached so the frame lands crisp. Copy row gone (`tt = 1` from `a >= txOut1 = 0.85`); `tvEl.style.opacity = 0` (from `g >= tvOut = 0.88`). |

The sub-channels split on the **eased value**, not on scroll — that is what keeps
the Figma keyframes landing where Figma puts them. Verbatim, index.html:8988-8991
(the tail of the block comment, `*/` included):

```text
       a = EXIT_E(e)             the single curve, 0..1
       rotation = 180 * a        so 90deg falls at a = 0.5
       z = min(2a, 1)            the zoom and the shutting screen, done at 90deg
       g = max(2a - 1, 0)        the white frame and the copy row, from 90deg on  */
```

Verified by re-running the shipped `bezier()` bisection: `EXIT_E(e) = 0.5` at
`e = 0.5141327`, i.e. **246.78vh into the 480vh segment** — the value the source
comment states as 0.514 / 247vh.

---

### 3.c  FULL CSS — index.html:2139-2342 (verbatim)

```css
/* =====================================================================
   THE EXIT — the section turns, the screen shuts, a white frame grows
   =====================================================================
   Figma 533:5596 'actual keyframes', three poses of the whole section:

     |            | rotation | zoom     | 'new frame'          |
     |------------|----------|----------|----------------------|
     | pricing start |   0deg | 1.000    | absent               |
     | keyframe 2    |  90deg | 1.398148 | a 2 x 725 px hairline|
     | keyframe 3    | 180deg | 1.398148 | 1733 x 977, upright  |

   Both later poses solve to 1.398148 to seven figures (1510/1080 and
   2712.4063/1940 agree), so the zoom is reached at 90deg and then flat.

   THE PIVOT IS THE SCREEN'S CENTRE, 378.638615 design px down the panel:
   the TV's centre is 454.191 and the screen sits 75.552 px above that
   (39.70% down the TV, not 50%). Solved from the keyframe, not assumed —
   at 90deg the hairline lands 9px off the frame's centre line, which only
   works if the pivot is the screen; pivoting on the TV would throw it
   105px sideways. Same number falls out of the CSS: 87.3029 (TV top)
   + 32.05266 (screen top in the TV) + 259.283055 (half its height).

   The origin is in design px, NOT percentages, because the panel is 100vh
   while .work__frame is 765 * --u — only inside the frame do 50%/59.37136%
   mean anything.

   .work__panel does not turn, so its overflow:hidden stays square to the
   viewport and clips the turning contents against a straight edge. */
.work__exit{
  position:absolute; inset:0;
  transform-origin:calc(960 * var(--u)) calc(378.638615 * var(--u));
}
.work.is-exiting .work__exit{will-change:transform;}

/* The lens layer. It never moves — see the comment on the element — and it is
   opaque so the filter's channel arithmetic is exact. filter is written from JS
   and is 'none' outside the turn, so the whole apparatus costs nothing until it
   is wanted; that matters, because a filter takes the subtree off the
   pure-composited path and re-rasters it every frame, which is the exact bill
   the entrance refused to pay and paid for with a flat image instead. Here it is
   affordable only because the screen has shut by then: past 90deg the entire
   piece is one bitmap, with the glow plates, the LED grid and both blurred
   piece-vectors already out of the render tree. */
/* IT IS BIGGER THAN THE VIEWPORT ON PURPOSE — 125%, centred. A barrel samples
   from further OUT than it draws, so at inset:0 the outermost ~60px has no
   source and comes back transparent. That does not vanish into the identical
   #141414 behind it the way it looks like it should: the three colour channels
   are displaced by different amounts, so the three rims land at three different
   radii and the join reads as a hard rectangle with a red/cyan edge, drawn round
   the whole viewport. 12.5% of slack on every side is ~240px at 1920, well past
   the 62px the map can ask for, and .work__panel's overflow:hidden throws the
   surplus away after the filter has run.
   The child then has to put itself back: 10% of 125% is 12.5%, and 80% of 125%
   is 100%, so .work__exit lands exactly on the viewport box it had before and
   every design-px offset inside it is untouched. */
.work__lens{
  position:absolute;
  left:-12.5%; top:-12.5%; width:125%; height:125%;
  background:#141414;
}
.work__lens > .work__exit{left:10%; top:10%; width:80%; height:80%; right:auto; bottom:auto;}
.work__lensdef{position:absolute; width:0; height:0; overflow:hidden;}
/* Both of these own an opacity transition for the card handover, and the exit
   writes opacity every frame. Leaving the transition on smooths each write
   against the last, so the fade lags the scroll by its own duration — the
   latency-on-latency failure the SY note at the top of the file describes. */
.work.is-exiting .work__meta{transition:none; pointer-events:none;}
.work.is-exiting .work__rule{transition:none;}

/* 533:5504 'new frame' — white, radius 20, clips its content (nothing in it
   yet; it is the mask the pricing section will be built through).

   THE BOX IS ITS 180deg POSE SOLVED BACKWARDS. The Figma render puts it at
   1733 x 977 on screen with its top-left at (94, 32) of the 1920x1080
   viewport; undoing translate -> rotate(180) -> scale(1.398148) about the
   pivot gives the local rect below. It rides the wrapper rather than
   counter-rotating, because a rectangle at 180deg is the same rectangle.

   NOT VERIFIED: cornerSmoothing. The pricing cards in this file are squircles
   at smoothing 1.0 and are drawn as generated paths for exactly that reason;
   this node was read through codegen, which reports the radius and drops the
   smoothing, and the REST probe needs a token this machine does not have. At
   20px on a 1733px box the two are a sub-pixel apart, so it ships as a plain
   radius — but if this frame is ever used at a smaller size, check it.

   The clip-path is what grows: insets in PERCENT of the element's own box, so
   the corner never gets squashed into an ellipse the way a scaleX would squash
   it. The RADIUS is written per frame too, and it arrives LATE — the frame is a
   hard-cornered sliver for most of the growth and only rounds off as it reaches
   its edges. Default here is the hairline it is born as: square. */
.work__seed{
  position:absolute;
  left:calc(340.078 * var(--u));   top:calc(43.210 * var(--u));
  width:calc(1239.228 * var(--u)); height:calc(698.760 * var(--u));
  background:#fff;
  clip-path:inset(10.897% 49.918% 14.891% 49.967%);
  visibility:hidden;
  pointer-events:none;
}
/* The picture inside the frame, and it is simply THERE - no crossfade up from
   white. The frame opens ON the image rather than resolving into it, so at the
   hairline what you get is a two-pixel strip of the picture itself.
   The white under it stays as a fallback: if the plate ever fails to load you
   get the frame the transition was built around rather than a hole.
   object-fit:cover because the frame is 1239.228x698.760 = 1.7735 and the plate
   is a true 16:9 at 1.7778; a couple of rows get cropped and nothing distorts. */
/* ROTATED 180, WHICH IS NOT OPTIONAL. The frame rides the turn and lands at
   180deg, and "a rectangle at 180deg is the same rectangle" - the reason the
   frame itself needs no counter-rotation - stops being true the moment there is
   a picture in it. Half a turn on the image cancels the parent's, so it lands
   the right way up. It does mean the picture counter-turns while the frame is
   still growing - it is level only at the end - which is visible now that it is
   on from the hairline rather than fading up late. If that reads wrong the fix
   is a gimbal: write rotate(-180 * a) per frame so the picture stays level in
   screen space while the frame turns around it. */
.work__seed__img{
  position:absolute; inset:0; width:100%; height:100%;
  object-fit:cover;
  transform:rotate(180deg);
}

/* ---- THE PRICING CARDS, INSIDE THE FRAME ----
   The frame IS the pricing section's mask now. The cards are its CHILDREN, so
   its growing clip-path clips them for free and they cannot escape it while it
   is still opening - there is no second mask to keep in step with the first.

   TWO NESTED BOXES, and both are forced.

   .work__seed__cards is inset:0 of the frame and turns 180deg. A rectangle at
   180deg about its own centre is the same rectangle, so this box still covers
   the frame exactly - what the turn buys is a FLIPPED coordinate system, which
   cancels the wrapper's own. A child placed at (cx, cy) from this box's
   top-left therefore lands at (cx, cy) from the frame's top-left ON SCREEN and
   the right way up, and nothing inside it has to know the section is upside
   down. Same trick as .work__seed__img, one level up so it serves both.

   .price__cards then scales by 1/1.398148 about its own top-left, so everything
   inside is authored in the SAME 1920-design px the cards were drawn in -
   1096x405, the 24px squircles, the run-2 wave zone - and not in the frame's
   local space, which is in the exit zoom's units.

   WHERE THE OFFSETS COME FROM. The frame lands at 1733x977 with its top-left at
   (94, 32) of a 1920x1080 viewport; Figma 434:3933 puts the cards at (370, 126)
   at 1096x814. The inset is therefore (370-94, 126-32) = (276, 94) SCREEN px,
   and this box is measured in the frame's LOCAL space, which is 1.398148x
   smaller: 276/1.398148 = 197.404, 94/1.398148 = 67.232. Checked from the other
   side - the right margin falls out as 1239.228 - 197.404 - 1096/1.398148 =
   257.932 local = 360.6 screen, and the render gives 1827 - 1466 = 361.

   None of this depends on the viewport. The frame's own position does (the exit
   slides its pivot onto 50vh), but the cards ride the frame, so the only space
   these numbers have to be right in is the one that never moves. */
.work__seed__cards{
  position:absolute; inset:0;
  transform:rotate(180deg);
}
.work__seed .price__cards{
  position:absolute;
  left:calc(197.404 * var(--u)); top:calc(67.232 * var(--u));
  transform:scale(0.71523186); transform-origin:0 0;
}
/* THE ELONGATION. The pair opens from ONE seam - the centre of the two of them
   together, not the centre of each. The top card grows from its own BOTTOM edge
   upward and the bottom card from its own TOP edge downward, so what you watch
   is a single line splitting apart, not two cards each unrolling on the spot.

   The seam is 4 design px deep: the cards are 405 tall at y 0 and y 409 in
   their wrapper, so the pair's centre line at 407 falls in the gap between
   them and each opens away from its own side of it.

   It CROSSES the frame's own motion on purpose: the frame is born a vertical
   hairline and opens sideways, the cards are born on a horizontal one and open
   vertically. Two axes, one move.

   Insets in PERCENT of each card's own box, never a scaleY, for exactly the
   reason the frame gives: these are squircles at cornerSmoothing 1.0 drawn as
   generated paths, and a scaleY flattens all four corners into ellipses for the
   whole of the growth, arriving true only on the last frame.

   Born shut, each against the seam. setExit writes them per frame from there. */
/* THE CLIP IS ROUNDED, and with each card's OWN corner radii - top card
   24/24/4/4, bottom card 4/4/24/24 (TL TR BR BL), read straight off the
   generated squircle paths the canvas masks use. A bare inset() is a
   RECTANGLE, so the growing edge carried hard 90deg corners for the whole
   of the move and the 24px corners only snapped in on the last frame.
   The radii are in the cards' own design units, so they ride the wrapper's
   scale like everything else, and CSS shrinks them proportionally on its own
   while the open band is still thinner than a corner - which is exactly what
   a sliver should do rather than demanding an impossible 24. */
.work__seed .price__card:nth-child(1){clip-path:inset(100% 0 0 0 round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u)));}
.work__seed .price__card:nth-child(2){clip-path:inset(0 0 100% 0 round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u)));}

/* ---- THE RIPPLE ONLY WAKES ONCE THE MOVE IS OVER ----
   The wave grid's pointer trail is the section's interaction, and it has no
   business firing at a card that is still a sliver inside a rotating frame.

   The gate is pointer-events and not a flag inside the module, so the events
   genuinely never reach it - there is no trail to arrive part-built, and no
   listener work on a surface nobody can see. .work__seed sets
   pointer-events:none for the whole subtree; this is the one thing that takes
   it back, and only once setExit has put .is-hot on. */
.work__seed .price__card{pointer-events:none;}
.work__seed.is-hot .price__card{pointer-events:auto;}

```

Supporting CSS the exit depends on, index.html:1576-1583 (verbatim):

```css
.work{position:relative; z-index:2; margin-top:-128vh; background:#141414;}
/* the #pricing target. Zero-size, and remeasure() writes its `top` — see the
   markup comment at the bottom of the section. */
.wk-anchor{position:absolute; left:0; width:0; height:0; pointer-events:none;}
.work__panel{
  position:sticky; top:0; height:100vh; overflow:hidden;
  isolation:isolate; background:#141414;
}
```

Supporting CSS, the pricing card boxes that the frame's children use —
index.html:2364-2377 (verbatim). Position is **not** written here; the frame owns
it, because these are its children:

```css
.price__cards{
  position:absolute;
  width:calc(1096 * var(--u)); height:calc(814 * var(--u));
}
/* cornerSmoothing is 1.0, so these are squircles — border-radius would give a
   circular arc and read visibly tighter at the 24px corners. The path is
   generated from figma-squircle's corner math and carries the fill plus the
   1px INSIDE gradient stroke (drawn at width 2 and clipped to itself, since
   SVG strokes are centred and have no 'inside' mode). */
.price__card{
  position:absolute; left:0;
  width:calc(1096 * var(--u)); height:calc(405 * var(--u));
}
.price__card:nth-child(1){top:0}
```

---

### 3.d  FULL JS — index.html:8959-9782 (verbatim)

This is the whole `the exit` block: constants, the `XD`/`XP` dial store, the DOM
handles, the two generated lens maps, `setLens` / `setTextFx` / `toWhite`,
`setExit`, the shift-backtick side panel, and then the timeline
(`SEG` / `CUM` / `TOT`), `remeasure()`, `measure()`, the double-resize guard, the
load re-measure, `SY.sub(measure)` and the prev/next handlers.

```js
  /* ====================== the exit ========================================
     Figma 533:5596 'actual keyframes'. The panel turns 180deg clockwise about
     the SCREEN's centre and zooms to 1.398148x; the screen shuts to a hairline
     on the way to 90deg, and a white frame is born in that hairline and grows
     out of it over the second 90deg. The geometry, and why the pivot is the
     screen and not the TV, are on .work__exit / .work__seed in the CSS.

     ONE CURVE, ONE SWEEP, ALL OF IT SCROLLED. cubic-bezier(0.97, 0, 0.02, 0.99)
     runs once across the whole 180deg and every other channel is read off that
     single eased value - nothing here is a CSS transition, nothing fires, there
     is no state to be in. Scrub backwards and it retraces exactly.

     It was built as two beats first, the curve run once per 90deg, and that was
     wrong twice over. Two beats give two separate snaps with a dead hold between
     them, which reads as two TRIGGERED animations rather than one scrubbed move
     - and the curve it ran was cubic-bezier(0.97, 0, 0.02, 0.99), which is very
     nearly a step: peak slope 39.7x, with 10% of its travel spread over the
     first 38% of its span and another 10% over the last 38%. Almost all of the
     motion happened in a quarter of the scroll however it was cut up.

     This one is a real ease-in-out: peak slope 4.3x, the middle 80% of the
     travel spread over 36% of the span, the tails 33% and 31%. It is scrubbable
     the whole way rather than in one place. 90deg lands at x = 0.514, i.e. 247vh
     into the 480vh segment - near enough the middle that the segment does not
     need re-balancing.

     The keyframes still land where Figma puts them, because the sub-channels are
     split on the eased value rather than on scroll:

       a = EXIT_E(e)             the single curve, 0..1
       rotation = 180 * a        so 90deg falls at a = 0.5
       z = min(2a, 1)            the zoom and the shutting screen, done at 90deg
       g = max(2a - 1, 0)        the white frame and the copy row, from 90deg on  */
  var EXIT_E = bezier(0.79, 0.01, 0.25, 1);
  var EXIT_S = 1.398148;        // the zoom. Reached at 90deg, then flat.
  var SCR_CY = 378.638615;      // the pivot - screen centre, design px down the panel
  var SCR_W  = 991.34169;       // the screen's own width, design px
  var SEAM_W = 1.43;            // design px the hairline holds: 2.0 screen px at 1.398x
  var SEAM_OPEN = SEAM_W / SCR_W;
  /* the white frame: the rect it lands on, and the hairline it starts as. BORN
     is the screen's own box collapsed about its centre line, which is why the
     hand-off has nothing to line up - it is the same rectangle. */
  var SEED = { x: 340.078,        y: 43.2100,  w: 1239.228, h: 698.7600 };
  var BORN = { x: 960 - SEAM_W/2, y: 119.3556, w: SEAM_W,   h: 518.5661 };
  var SEAM_WHITE = 0.40;        // fraction of the growth over which it whitens
  var LENS_MAP   = 256;         // generated map resolution

  /* ---- EVERY DIAL, IN ONE PLACE, LIVE ------------------------------------
     These were constants until the turn had to be FELT rather than solved. They
     are one object now, behind the backtick panel, persisted, with the shipped
     numbers as DEFAULTS - so the page is identical until something is dragged
     and `reset` puts it back.

     What is deliberately NOT here is anything that is geometry rather than
     taste: the pivot, the zoom and the seed's rect all come off the Figma
     keyframes, and moving them stops the turn landing on the design.

     `rad` IS IN SCREEN PX, which is the trap worth recording. Figma reports the
     node at radius 20, but a node's radius is in its OWN space and this one
     lives inside the 1.398148 zoom, so taken at face value it renders a 28px
     corner. Fitting a circle to the top-left arc of the 1:1 Figma render gave
     21.4px on screen (rms 0.82px over 14 rows) - so the value here is on screen
     and is divided by the zoom at the point of use, and 20 is never the right
     number to type. 12.8 is a chosen tightening from that 21.4, off the panel. */
  var XKEY = 'cnvrt.wkexit.v1';
  var XD = {
    /* the glass on the whole viewport - radial, and zero in the middle */
    lens:     1.00,   // master. 0 detaches the filter entirely.
    warp:     150,    // px of barrel displacement at the edge
    ca:       26,     // px the red and blue channels differ by
    blur:     5.0,    // px sigma of the edge blur at its strongest
    r0:       0.30,   // radius (0 centre, 1 edge) the edge blur starts at
    /* the copy row's own glass - directional, and travels with the text */
    txSplit:  11,     // px the red and blue channels are pulled apart by
    txAng:    115,    // deg, direction of that split in the row's own space
    txBlur:   4.75,   // px sigma of the row's own defocus at full
    /* the copy row LEAVING. It does not fade where it stands - it travels, and
       it travels INSIDE the turn, so the rotation carries it off. */
    txDist:   750,    // design px it travels
    txDir:    90,     // deg in the TURN's space. 90 is straight down the frame.
    /* txOut0/1 are on the WHOLE eased sweep, not on the growth. The growth is
       zero for the entire first 90deg, so anything keyed to it could never send
       the row away before the halfway point - which is exactly when it wants to
       be going. 0.52 starts it just past 90deg, on the hairline. */
    txOut0:   0.52,   // point on the turn at which it starts to leave
    txOut1:   0.85,   // point on the turn at which it is gone
    txFadeP:  1.05,   // >1 keeps it readable on the way out and drops it late
    /* the frame and the piece */
    rad:      12.8,   // the corner, SCREEN px at the 180deg pose
    radIn:    0.62,   // growth at which the corner starts to round off
    seamLift: 0.35,   // how far toward white the seam's warm sits
    tvOut:    0.88,   // growth at which the piece finally goes
    /* THE PRICING CARDS, opening inside the frame. Keyed to the GROWTH and not
       to the whole sweep, for the same reason the corner is: there is no frame
       to open inside for the entire first 90deg. The frame LEADS - the cards
       wait through the first cardIn of its growth and then both finish
       together on the last frame of the turn. */
    cardIn:   0.18    // growth the cards wait through before they open
  };
  var XP = {}; for (var xk in XD) XP[xk] = XD[xk];
  try {
    var xsv = JSON.parse(localStorage.getItem(XKEY) || '{}');
    for (var xk2 in XD) if (typeof xsv[xk2] === 'number') XP[xk2] = xsv[xk2];
  } catch (ex) {}
  function xsave() { try { localStorage.setItem(XKEY, JSON.stringify(XP)); } catch (ex) {} }

  var exitEl = document.getElementById('wkExit'),
      lensEl = document.getElementById('wkLens'),
      seedEl = document.getElementById('wkSeed'),
      cardEls = [].slice.call(sec.querySelectorAll('.price__card')),
      anchorEl = document.getElementById('pricing'),
      metaEl = document.getElementById('wkMeta'),
      scrEl  = document.getElementById('wkPic'),
      gridEl = sec.querySelector('.work__grid'),
      ruleEls = [].slice.call(sec.querySelectorAll('.work__rule')),
      txR    = document.getElementById('wkTxR'),
      txB    = document.getElementById('wkTxB'),
      txBlur = document.getElementById('wkTxBlur'),
      glowEls  = [document.getElementById('wkGlowA'), document.getElementById('wkGlowB')],
      pieceEls = [].slice.call(sec.querySelectorAll('.work__piece'));
  /* the far plate carries opacity .4 of its own, so the exit has to SCALE what
     is already there rather than write an absolute value over it */
  var GLOW_A = [0.4, 1];
  /* written by show(). The seam is the SCREEN's light, so it is whatever the
     live card's mean colour is - card 5 is a grey-blue, not the brand orange,
     and a hardcoded orange there would read as a different light source. */
  var lightCol = 'rgb(255, 78, 12)';
  var exitOn = false, lastExit = -1, lastClip = '', lastCardClip = '', seedHot = false,
      lensOn = false, textOn = false;
  var xLive = null;                       // set by the panel while it is open

  /* THE TWO MAPS, generated once. Both are square and both are stretched over
     the filter region with preserveAspectRatio="none", which makes the falloff
     ELLIPTICAL — full strength at the middle of every edge rather than only in
     the corners. That is what a viewport lens wants; a circular falloff on a
     16:9 frame leaves the left and right edges barely touched.

     Displacement map: R is the x shift, G the y, both signed about 128 and both
     pointing straight out from the centre with magnitude r^2. feDisplacementMap
     SAMPLES from the offset position, so pointing outward pulls the picture in —
     a barrel, i.e. the middle magnified and the edges compressed.

     Mask: white, with the radial ramp in its ALPHA. Squared so the blur stays
     out of the middle third instead of creeping in as a general softness. */
  function lensMaps() {
    var n = LENS_MAP, i, x, y, u, v, r, k, e;
    var cd = document.createElement('canvas'), cm = document.createElement('canvas');
    cd.width = cd.height = cm.width = cm.height = n;
    var gd = cd.getContext('2d'), gm = cm.getContext('2d');
    var dd = gd.createImageData(n, n), dm = gm.createImageData(n, n);
    var pd = dd.data, pm = dm.data;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      u = (x + 0.5) / n * 2 - 1;
      v = (y + 0.5) / n * 2 - 1;
      r = Math.sqrt(u * u + v * v);
      k = Math.min(1, r); k = k * k;                       // grows with r^2
      i = (y * n + x) * 4;
      pd[i]     = Math.round(128 + (r ? u / r : 0) * k * 127);
      pd[i + 1] = Math.round(128 + (r ? v / r : 0) * k * 127);
      pd[i + 2] = 0;
      pd[i + 3] = 255;
      e = Math.min(1, Math.max(0, (Math.min(1, r) - XP.r0) / (1 - XP.r0)));
      pm[i] = pm[i + 1] = pm[i + 2] = 255;
      pm[i + 3] = Math.round(255 * e * e);
    }
    gd.putImageData(dd, 0, 0); gm.putImageData(dm, 0, 0);
    return [cd.toDataURL(), cm.toDataURL()];
  }
  /* r0 is BAKED into the ramp map, so changing it has to re-bake. Two 256x256
     canvases and a toDataURL each - cheap enough to run on a slider drag. */
  function lensBake() {
    if (!XP.lens) return;
    var mm = lensMaps(), NS = 'http://www.w3.org/1999/xlink';
    [['wkLensMap', mm[0]], ['wkLensMask', mm[1]]].forEach(function (m) {
      var el = document.getElementById(m[0]);
      el.setAttribute('href', m[1]);
      el.setAttributeNS(NS, 'xlink:href', m[1]);
    });
  }
  var fxG = document.getElementById('wkLensG'),
      fxR = document.getElementById('wkLensR'),
      fxB = document.getElementById('wkLensB'),
      fxBlur = document.getElementById('wkLensBlur');
  lensBake();

  /* The filter is attached and detached rather than left on at strength zero.
     A zero-strength filter still forces the subtree onto a filtered render
     surface every frame; 'none' puts it straight back on the composited path. */
  function setLens(amt) {
    var on = XP.lens > 0 && amt > 0.002;
    if (on) {
      fxG.setAttribute('scale', (XP.warp * amt).toFixed(2));
      fxR.setAttribute('scale', ((XP.warp + XP.ca) * amt).toFixed(2));
      fxB.setAttribute('scale', ((XP.warp - XP.ca) * amt).toFixed(2));
      fxBlur.setAttribute('stdDeviation', (XP.blur * amt).toFixed(3));
    }
    if (on !== lensOn) { lensOn = on; lensEl.style.filter = on ? 'url(#wkLensFx)' : ''; }
  }

  /* The copy row's own glass. Same attach/detach rule as the viewport lens: a
     zero-strength filter still puts the subtree on a filtered surface every
     frame, so it comes off entirely rather than being turned down. */
  function setTextFx(amt) {
    var on = amt > 0.002 && (XP.txSplit > 0 || XP.txBlur > 0);
    if (on) {
      var a = XP.txAng * Math.PI / 180, d = XP.txSplit * amt;
      txR.setAttribute('dx', (Math.cos(a) * d).toFixed(2));
      txR.setAttribute('dy', (Math.sin(a) * d).toFixed(2));
      txB.setAttribute('dx', (-Math.cos(a) * d).toFixed(2));
      txB.setAttribute('dy', (-Math.sin(a) * d).toFixed(2));
      txBlur.setAttribute('stdDeviation', (XP.txBlur * amt).toFixed(3));
    }
    if (on !== textOn) { textOn = on; metaEl.style.filter = on ? 'url(#wkTextFx)' : ''; }
  }

  // 'rgb(r, g, b)' pushed t of the way to white
  function toWhite(col, t) {
    var m = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(col);
    if (!m) return '#fff';
    var r = +m[1], g = +m[2], b = +m[3];
    return 'rgb(' + Math.round(r + (255 - r) * t) + ','
                  + Math.round(g + (255 - g) * t) + ','
                  + Math.round(b + (255 - b) * t) + ')';
  }

  /* Same radii as the stylesheet above, kept as strings so the per-frame write
     is a concatenation and not a rebuild. */
  var CARD_R = [
    'round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u))',
    'round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u))'
  ];

  function setExit(e) {
    if (e === lastExit) return;
    lastExit = e;

    var on = e > 0;
    if (on !== exitOn) { exitOn = on; sec.classList.toggle('is-exiting', on); }
    if (!on) {                                     // scrolled back out - hand it all back
      exitEl.style.transform  = '';
      seedEl.style.visibility = 'hidden';
      seedEl.style.clipPath = seedEl.style.background = '';
      /* back to the CSS default, which is shut. Clearing to '' rather than
         writing inset(50%...) so the stylesheet stays the one definition of
         where they start from. */
      cardEls.forEach(function (el) { el.style.clipPath = ''; });
      lastCardClip = '';
      if (seedHot) { seedHot = false; seedEl.classList.remove('is-hot'); }
      scrEl.style.clipPath = gridEl.style.clipPath = ''; lastClip = '';
      gridEl.style.visibility = '';
      glowEls.concat(pieceEls).forEach(function (el) {
        el.style.opacity = ''; el.style.visibility = '';
      });
      metaEl.style.opacity = tvEl.style.opacity = '';
      metaEl.style.visibility = metaEl.style.translate = metaEl.style.filter = '';
      ruleEls.forEach(function (r) { r.style.translate = r.style.opacity = ''; });
      setLens(0); setTextFx(0);
      return;
    }

    /* ONE eased value; everything below is read off it. See the block comment. */
    var a = EXIT_E(e);                             // the curve, once, 0..1
    var z = Math.min(a * 2, 1);                    // zoom + shutting screen, done at 90deg
    var g = Math.max(a * 2 - 1, 0);                // white frame + copy row, from 90deg

    /* Reads right-to-left: zoom and turn about the pivot, then slide the pivot
       down onto the middle of the viewport. The slide stays a calc() in vh and
       --u instead of a resolved pixel value, so the piece is centred at any
       window height and a resize needs no recompute - the same reason setPose
       keeps its offsets in --u. */
    exitEl.style.transform =
        'translateY(calc((50vh - ' + SCR_CY + ' * var(--u)) * ' + z.toFixed(5) + ')) '
      + 'rotate(' + (180 * a).toFixed(3) + 'deg) '
      + 'scale(' + (1 + (EXIT_S - 1) * z).toFixed(5) + ')';

    /* THE GLASS. Strongest exactly at 90deg, where the piece is at full zoom and
       everything that is going to swing out to the edges has got there, and back
       to nothing by the time the white frame lands so it lands crisp. z rising
       and (1-g) falling is that bump, and both are already the scrolled value —
       there is no separate timeline to drift against. */
    setLens(XP.lens * z * (1 - g));

    /* THE PICTURE SHUTS, onto the screen's own black — .work__pic, never
       .work__screen, which owns that black and the corner (see its comment).
       .work__grid takes the same clip: it is a SIBLING sharing the screen's box,
       not a child, so left alone it stands there as a lit LED sheet over a shut
       screen. The card wipe's own clip-paths live on 26 descendants of
       .work__pic and nest under this one. */
    var open = 1 - z;
    var side = ((1 - open) * 50).toFixed(3);
    var clip = 'inset(0 ' + side + '% 0 ' + side + '%)';
    if (clip !== lastClip) {
      lastClip = clip;
      scrEl.style.clipPath  = clip;
      gridEl.style.clipPath = clip;
    }

    /* The room light belongs to the screen, so it leaves with it. It is also
       the expensive half of the live subtree - two masked plates at 2.85x the
       TV's area and two blur surfaces - and dropping it is the only thing that
       stops the exit paying for all of it at 1.4x. visibility:hidden and not
       just opacity 0, for the reason the still/live swap gives: a zero-opacity
       element is still in the render tree and Chrome may still paint it. */
    /* Cut at 2% open rather than at the hairline. Between the two the plates are
       under 1/50 of their own opacity - invisible - but still two masked
       surfaces at 2.85x the TV's area being composited every frame, and that
       stretch is exactly where the curve is slowest. */
    var lit = open > 0.02 ? open : 0;
    glowEls.forEach(function (el, n) {
      el.style.opacity = (GLOW_A[n] * lit).toFixed(3);
      el.style.visibility = lit ? '' : 'hidden';
    });
    pieceEls.forEach(function (el) {
      el.style.opacity = lit.toFixed(3);
      el.style.visibility = lit ? '' : 'hidden';
    });
    /* The grid keeps its own .7 — it is clipped with the screen, so it fades by
       closing rather than by opacity — but it goes out of the render tree on the
       same gate. Clipped to zero area it has nothing left to draw, and leaving a
       plus-lighter blend over a 2598x1359 bitmap live for the whole second beat
       is exactly the kind of thing this section has been bitten by before. */
    gridEl.style.visibility = lit ? '' : 'hidden';

    /* THE WHITE FRAME. It lights the moment the shutting screen is narrower
       than the hairline - the same instant the room light goes - so there is
       never a frame with neither of them on it. It is born the SCREEN's colour
       and whitens as it grows, because at that point the light is still the
       screen's; it has not become a white panel yet.

       The insets are percentages of the element's own box, so the 20px corner
       stays 20px the whole way out. A scaleX would have squashed it into an
       ellipse for the entire growth. */
    if (open <= SEAM_OPEN) {
      var x = BORN.x + (SEED.x - BORN.x) * g,
          y = BORN.y + (SEED.y - BORN.y) * g,
          w = BORN.w + (SEED.w - BORN.w) * g,
          h = BORN.h + (SEED.h - BORN.h) * g;
      /* THE CORNER ARRIVES LATE. It is a hard-edged sliver for most of the
         growth and only rounds off as it reaches its edges — rounding from birth
         makes a 2px hairline read as a lozenge, and the whole point of the
         hairline is that it is the screen's own straight edge. Smoothstepped so
         the corner does not appear with a visible kink at radIn. */
      var rt = Math.min(Math.max((g - XP.radIn) / (1 - XP.radIn), 0), 1);
      var rad = (XP.rad / EXIT_S) * rt * rt * (3 - 2 * rt);
      seedEl.style.visibility = 'visible';
      seedEl.style.clipPath =
          'inset(' + ((y - SEED.y) / SEED.h * 100).toFixed(3) + '% '
                   + ((SEED.x + SEED.w - x - w) / SEED.w * 100).toFixed(3) + '% '
                   + ((SEED.y + SEED.h - y - h) / SEED.h * 100).toFixed(3) + '% '
                   + ((x - SEED.x) / SEED.w * 100).toFixed(3) + '% '
                   + 'round calc(' + rad.toFixed(3) + ' * var(--u)))';
      seedEl.style.background =
          toWhite(lightCol, XP.seamLift + (1 - XP.seamLift) * Math.min(g / SEAM_WHITE, 1));

      /* THE PRICING CARDS OPEN INSIDE IT. Each one from its OWN horizontal
         centre line, up and down, across its full width - so the two read as
         two things being born rather than as one block splitting at the seam
         between them.

         It crosses the frame on purpose. The frame is a vertical hairline
         opening sideways; the cards are horizontal hairlines opening
         vertically. Two axes, one move.

         The frame LEADS: the cards wait through the first XP.cardIn of the
         growth and then both land on the same frame, at g = 1. Smoothstepped
         off that remapped value so they do not start with a visible kink at
         cardIn, the same shaping the corner gets a few lines up.

         They need no clip of their own to stay inside the frame - they are its
         children, so its clip-path already contains them. This one is only the
         elongation. And it is insets in PERCENT of each card's own box rather
         than a scaleY, because these are cornerSmoothing 1.0 squircles drawn as
         generated paths: a scaleY flattens all four corners into ellipses for
         the whole of the growth and arrives true only on the last frame. */
      var ct = Math.min(Math.max((g - XP.cardIn) / Math.max(1 - XP.cardIn, 1e-4), 0), 1);
      var cg = ct * ct * (3 - 2 * ct);
      var shut = ((1 - cg) * 100).toFixed(3);
      if (shut !== lastCardClip) {
        lastCardClip = shut;
        /* index 0 is the top card and opens upward off the seam, index 1 is the
           bottom one and opens downward off it. Only ONE inset moves on each -
           the edge that faces the seam is pinned, which is what makes the pair
           read as one line splitting rather than as two cards unrolling. */
        if (cg >= 1) {
          /* Fully open: hand the silhouette back to the card art. The rounded clip
             is a CIRCULAR arc and the card is a cornerSmoothing 1.0 squircle,
             which sits slightly OUTSIDE that arc - so holding the clip here
             would shave a hair off all four corners for good. Dropping it can
             only ever reveal card, never remove it. It has to be the keyword
             and not '', because '' falls back to the stylesheet, which is the
             SHUT state. */
          cardEls[0].style.clipPath = cardEls[1].style.clipPath = 'none';
        } else {
          cardEls[0].style.clipPath = 'inset(' + shut + '% 0 0 0 ' + CARD_R[0] + ')';
          cardEls[1].style.clipPath = 'inset(0 0 ' + shut + '% 0 ' + CARD_R[1] + ')';
        }
      }
      /* THE RIPPLE WAKES ON THE LAST FRAME OF THE MOVE, and not before. The
         tolerance is there because cg is a smoothstep of an eased value and
         reaches a true 1 only at the exact end of the sweep; 0.999 is inside
         half a pixel of the cards' final height. The gate is pointer-events in
         CSS, so until this lands no pointermove reaches the wave grid at all.

         NOTE, and it is the one thing this section is short of: there is no
         hold segment after the turn, so "done" is the last scroll position of
         the pin. The cards stay hot as the panel scrolls away - e clamps to 1
         - but there is no scroll room to sit and hover in. One HOLD pushed onto
         SEG after EXITV is the whole fix if that is wanted. */
      if (seedHot !== (cg > 0.999)) {
        seedHot = cg > 0.999;
        seedEl.classList.toggle('is-hot', seedHot);
      }
    } else {
      seedEl.style.visibility = 'hidden';
      /* SHUT THEM AGAIN, and not just because the frame above them is hidden.
         This branch is the whole of the first 90deg, and the exit is scrubbed -
         so on the way BACK the cards would otherwise keep whatever inset the
         deepest frame reached and sit there part-open behind a hidden frame,
         waiting to be revealed by the next forward pass at the wrong size. The
         guard string has to be cleared with them or the next real write, which
         may well ask for the same number, is swallowed. */
      if (lastCardClip !== 'shut') {
        lastCardClip = 'shut';
        cardEls[0].style.clipPath = 'inset(100% 0 0 0 ' + CARD_R[0] + ')';
        cardEls[1].style.clipPath = 'inset(0 0 100% 0 ' + CARD_R[1] + ')';
      }
      if (seedHot) { seedHot = false; seedEl.classList.remove('is-hot'); }
    }

    /* The copy row leaves over the second 90deg. The piece HOLDS, and goes only
       once the white frame has actually grown over it - which it has to, since
       at 180deg the TV still reaches about 110px past the top of the frame and
       would otherwise stand there upside down around it.

       visibility once the row is fully out, not just opacity: the row holds a
       real link and the two card buttons, and an opacity:0 element is still in
       the tab order. pointer-events:none on .work.is-exiting stops the mouse
       but not the keyboard, so without this you can tab to VIEW PROJECT while
       the section is a white rectangle. */
    /* THE COPY ROW LEAVES BY TRAVELLING, not by fading where it stands. The
       translate goes on .work__meta, which is INSIDE .work__exit, so it is a
       move in the TURN's own space and the rotation carries it - the row slides
       out along whatever screen edge the turn happens to be pointing it at,
       instead of breaking out of the motion to go somewhere of its own.

       Opacity rides the same travel, powered so the row stays readable while it
       is still on screen and gives out near the end. Visibility goes with it:
       pointer-events:none stops the mouse and not the tab order, and the row
       holds a real link and the two card buttons. */
    var tt = Math.min(Math.max((a - XP.txOut0) / Math.max(XP.txOut1 - XP.txOut0, 1e-4), 0), 1);
    var ta = XP.txDir * Math.PI / 180, td = XP.txDist * tt;
    var tmove = 'translate(calc(' + (Math.cos(ta) * td).toFixed(2) + ' * var(--u)),calc('
                                  + (Math.sin(ta) * td).toFixed(2) + ' * var(--u)))';
    var txt = (1 - Math.pow(tt, XP.txFadeP)).toFixed(3);
    /* The standalone `translate` property, NOT transform: the scroller owns
       transform on these rules and the browser applies translate first, so the
       two compose instead of the last writer winning. */
    metaEl.style.translate = tmove;
    ruleEls.forEach(function (r) { r.style.translate = tmove; });
    metaEl.style.opacity = txt;
    ruleEls.forEach(function (r) { r.style.opacity = txt; });
    metaEl.style.visibility = +txt < 0.02 ? 'hidden' : '';
    setTextFx(+txt > 0.001 ? z * (1 - g) : 0);
    tvEl.style.opacity =
      (1 - Math.min(Math.max((g - XP.tvOut) / (1 - XP.tvOut), 0), 1)).toFixed(3);
    if (xLive) xLive(e, a, z, g);
  }

  /* ---- the side panel -----------------------------------------------------
     Backtick, same affordance as offerings and the entrance lens. It opens only
     while the work section owns the viewport, because there are already two
     other panels bound to that key and this one is a full-height side panel that
     would sit on top of them.

     Every write goes straight into XP, saves, and forces a repaint by clearing
     the lastExit guard - so a drag is felt on the frame you are looking at
     rather than on the next scroll. r0 is the exception: it is baked into the
     ramp map, so it re-bakes first.

     The jump row is the reason this is usable at all. The curve spends most of
     its span barely moving, so finding 90deg by scrolling is miserable; these
     land on the interesting frames directly. */
  (function () {
    if (reduced) return;
    var box = null;
    var SPEC = [
      ['-', 'the glass (viewport, radial)'],
      ['lens',     0,    1,    0.01, 'master  (0 = filter off)'],
      ['warp',     0,    400,  5,    'FOV warp  (px at the edge)'],
      ['ca',       0,    120,  1,    'chromatic aberration  (px)'],
      ['blur',     0,    20,   0.25, 'edge blur  (px sigma)'],
      ['r0',       0,    0.9,  0.02, 'edge blur starts at  (radius)'],
      ['-', 'the copy row (directional, rides the text)'],
      ['txSplit',  0,    60,   0.5,  'split  (px)'],
      ['txAng',    0,    360,  5,    'split angle  (deg)'],
      ['txBlur',   0,    20,   0.25, 'defocus  (px sigma)'],
      ['-', 'the copy row leaving'],
      ['txDist',   0,    3000, 25,   'travel  (design px)'],
      ['txDir',    0,    360,  5,    'direction in the turn  (deg)'],
      ['txOut0',   0,    0.95, 0.01, 'starts leaving at  (of the turn)'],
      ['txOut1',   0.05, 1,    0.01, 'gone at  (of the turn)'],
      ['txFadeP',  0.2,  4,    0.05, 'fade power  (>1 = fades late)'],
      ['-', 'the frame and the piece'],
      ['rad',      0,    60,   0.2,  'corner  (SCREEN px at 180deg)'],
      ['radIn',    0,    0.98, 0.01, 'corner starts at  (growth)'],
      ['seamLift', 0,    1,    0.01, 'seam warmth toward white'],
      ['tvOut',    0.2,  1,    0.01, 'piece goes at  (growth)'],
      ['-', 'the pricing cards, opening inside the frame'],
      ['cardIn',   0,    0.95, 0.01, 'cards open from  (growth)']
    ];
    var JUMPS = [['0%', 0], ['45%', 0.45], ['90deg', 0.4995], ['60%', 0.6], ['80%', 0.8], ['end', 1]];

    function repaint(rebake) {
      if (rebake) lensBake();
      lastExit = -1;                       // the guard would otherwise eat this frame
      measure();
    }
    function jump(e) {
      var span = wkTop + wkH - innerHeight - startY;
      scrollTo(0, startY + span * ((TOT - EXITV + e * EXITV) / TOT));
      repaint(false);
    }
    function make() {
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;right:0;top:0;bottom:0;width:330px;z-index:100000;' +
        'background:rgba(10,10,10,.94);border-left:1px solid #333;padding:12px 14px;' +
        'font:11px/1.5 monospace;color:#FFF1E9;overflow:auto;backdrop-filter:blur(6px)';
      var html = '<div style="opacity:.6;margin-bottom:8px">WORK &rarr; PRICING &nbsp;`&nbsp;to hide</div>' +
                 '<div id="wx_jump" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px"></div>' +
                 '<div id="wx_live" style="opacity:.6;margin-bottom:8px"></div>';
      SPEC.forEach(function (r) {
        if (r[0] === '-') {
          html += '<div style="opacity:.45;margin:12px 0 2px;border-top:1px solid #2a2a2a;' +
                  'padding-top:6px">' + r[1] + '</div>';
          return;
        }
        html += '<label style="display:block;margin:5px 0">' +
          '<span style="display:flex;justify-content:space-between">' +
          '<em style="font-style:normal;opacity:.7">' + r[4] + '</em>' +
          '<b id="wx_v_' + r[0] + '">' + XP[r[0]] + '</b></span>' +
          '<input type="range" id="wx_r_' + r[0] + '" min="' + r[1] + '" max="' + r[2] +
          '" step="' + r[3] + '" value="' + XP[r[0]] + '" style="width:100%"></label>';
      });
      html += '<div style="margin-top:12px"><button id="wx_reset" ' +
        'style="font:11px monospace;padding:3px 8px">reset</button></div>';
      box.innerHTML = html;
      document.body.appendChild(box);

      var jr = box.querySelector('#wx_jump');
      JUMPS.forEach(function (j) {
        var b = document.createElement('button');
        b.textContent = j[0];
        b.style.cssText = 'font:11px monospace;padding:2px 7px;cursor:pointer';
        b.addEventListener('click', function () { jump(j[1]); });
        jr.appendChild(b);
      });
      SPEC.forEach(function (r) {
        if (r[0] === '-') return;
        var inp = box.querySelector('#wx_r_' + r[0]);
        inp.addEventListener('input', function () {
          XP[r[0]] = +inp.value;
          box.querySelector('#wx_v_' + r[0]).textContent = inp.value;
          xsave();
          repaint(r[0] === 'r0');
        });
      });
      box.querySelector('#wx_reset').addEventListener('click', function () {
        for (var d in XD) XP[d] = XD[d];
        try { localStorage.removeItem(XKEY); } catch (ex) {}
        box.remove(); box = null; repaint(true); make();
      });
    }
    /* the readout is written from setExit, so it costs nothing when shut */
    xLive = function (e, a, z, g) {
      if (!box) return;
      box.querySelector('#wx_live').textContent =
        'e ' + e.toFixed(3) + '   ' + (180 * a).toFixed(1) + 'deg   zoom ' +
        (1 + (EXIT_S - 1) * z).toFixed(3) + '   grow ' + g.toFixed(3);
    };
    addEventListener('keydown', function (ev) {
      /* SHIFT-backtick, same as the other settled panels. The glass ring owns
         plain backtick. */
      if (ev.code !== 'Backquote' || !ev.shiftKey || ev.metaKey || ev.ctrlKey) return;
      var t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (box) { box.remove(); box = null; return; }
      /* the other settled panels answer to this key too; only take it when the
         turn is the thing on screen */
      if (!document.documentElement.classList.contains('wk-solo')) return;
      ev.preventDefault();
      make();
    });
  })();

  /* ---- the timeline --------------------------------------------------------
     Segment 0 is the entrance; segments 1..N are the cards, logo first. Lengths
     are in vh and the section's height is their sum, so retuning one phase is a
     one-number edit and nothing else moves. Under reduced motion the entrance
     segment is dropped entirely rather than played instantly, so its scroll does
     not become dead travel. */
  var ENTER = reduced ? 0 : 240;                   // vh the TV takes to fly in
  var LOGOV = 90;                                  // vh the logo card holds for
  var BAND  = 135;                                 // vh per project card
  var EXITV = reduced ? 0 : 480;                   // vh the turn out to pricing takes
  /* EXITV is twice ENTER because that is what was asked for, and it needs to be:
     the curve spends 39% of each beat creeping through the last tenth of its
     travel, so a short segment reads as two snaps with nothing in between. It
     is dropped under reduced motion the same way the entrance is — the section
     simply ends on the last card and hands over. */

  /* WHERE THE ENTRANCE STARTS, and how it is moved.

     The timeline starts where the panel PINS. Not before it — see the note in
     measure(). Earliness is bought with margin-top on .work, which moves the
     pin itself, so the piece always gets a full viewport to arrive into.

     How early it can go is bounded by offerings, not by taste. The work panel
     is opaque and covers the whole viewport the moment it pins, so it must not
     pin while offerings' headline is still on screen. That headline spans
     214..~515 design px below .off__panel's top (495/201 for the block, lines
     at 13/92/165/244, 64 line-height), so it clears the top of the screen about
     301*U px after CNVRTLABS crosses. At -600 the pin lands ~266*U after the
     crossing, which is within about 35px of that limit — as early as it goes
     without eating the last of the headline. Pushing margin-top further does
     not buy an earlier animation, it just starts covering live text. */

  var SEG = [ENTER, LOGOV], q;
  for (q = 0; q < ITEMS.length; q++) SEG.push(BAND);
  /* NC is counted BEFORE the exit is pushed. It drives the card walk, the wipe
     and the prev/next buttons, all of which read SEG.length; leaving the exit
     inside that count makes the turn-out look like a seventh card and the last
     card hands over to nothing half way through it. */
  var NC = SEG.length - 1;                         // cards, logo included
  if (EXITV) SEG.push(EXITV);                      // the turn out, not a card
  var CUM = [0], TOT = 0;
  for (q = 0; q < SEG.length; q++) { TOT += SEG[q]; CUM.push(TOT); }
  sec.style.height = TOT + 'vh';
  setPose(ENTER ? 0 : 1);

  /* wkTop AND wkH are cached. Reading sec.offsetHeight inside measure() is a
     forced synchronous layout on every scroll frame, and measure() has already
     written a transform by then — so every driver that runs after this one in
     SY's subscriber list pays for the flush too. Both only change on resize. */
  /* THE SCROLLER'S TRAVEL, in the panel's design px. restY is the CSS clamp on
     .work__rule solved in JS so the wipe can be mapped against it; SCR_TOP/BOT
     are the picture's own box, the same 119.3556 / 637.9214 the exit pivots on. */
  /* NOT scrEl. That name is already taken by the exit's picture-clip handle a
     few hundred lines up, and `var` in the same function scope is ONE binding -
     declaring it twice silently pointed the exit's clip at this element and the
     picture stopped shutting. Nothing errors; the screen just stays open. */
  var scrollEl = document.getElementById('wkScr');
  var SCR_TOP = 119.3556, SCR_BOT = 637.9214, SCR_OUT = -11;
  var restY = 1009, belowY = 1091;
  var wkTop = 0, wkH = 0, wkEarly = 0, startY = 0, soloOn = false, preOn = false;
  function remeasure() {
    wkTop = docTop(sec); wkH = sec.offsetHeight;
    var U = parseFloat(getComputedStyle(document.documentElement)
                       .getPropertyValue('--u')) || innerWidth / 1920;
    /* recorded for the readout only — the earliness lever is the CSS margin
       itself, which moves wkTop, and nothing here has to know about it */
    wkEarly = Math.max(0, -parseFloat(getComputedStyle(sec).marginTop) || 0);
    /* restY is the clamp in the rule's own CSS `top`, solved here so the
       transform can be written as an offset from it and the CSS stays the single
       definition of where the element sits. belowY is a clear frame-height
       below the fold, which is where the scroller lives when it is not running. */
    var vhD = innerHeight / (parseFloat(getComputedStyle(document.documentElement)
                             .getPropertyValue('--u')) || innerWidth / 1920);
    restY  = Math.min(Math.max(vhD - 81, 969), 999);
    belowY = vhD + 11;
    linePairKey = '';                       // the folds are width-dependent

    /* THE #pricing TARGET. The timeline maps scroll to progress as
       p = (SY.y - wkTop) / (wkH - innerHeight), so the turn-out completes at
       p = 1, which is (wkH - innerHeight) px down the section. Putting the
       anchor there makes a #pricing link land on the frame fully open with the
       cards in it. It depends on the viewport height and so cannot be a CSS
       constant - and it is written here rather than per frame because both
       terms only move on resize. */
    if (anchorEl) anchorEl.style.top = Math.max(0, wkH - innerHeight) + 'px';
  }
  function measure() {
    var travel = wkH - innerHeight;
    if (travel <= 0) return;

    /* WHERE THE ENTRANCE STARTS: START vh before the panel pins.

       It was latched to the frame CNVRTLABS crosses the top of the screen, and
       that had to go the moment a LEAD was wanted on top of it. A latch only
       learns the crossing AT the crossing, so with any lead the timeline is
       already part-way through the instant it fires and the pose snaps — 6.85x
       to 3.41x in one frame, measured. And the crossing cannot be predicted
       from further back either: line1 is not moving 1:1 with the document up
       there, it drifts at roughly a third of scroll speed under the offerings
       driver, so SY.y + top is not yet a fixed number.

       So the start is measured off wkTop instead, which is known at every
       frame, and it is smooth by construction. Calibration: at 1902x983 the
       CNVRTLABS crossing sits 975px — 99vh — before the pin. START is that plus
       the lead. */
    startY = wkTop;
    var span = wkTop + travel - startY;

    var p = Math.min(Math.max((SY.y - startY) / span, 0), 1);
    var vh = p * TOT;                              // position along the timeline

    /* Strip the top bar back to the menu button for as long as the work section
       owns the viewport. The test is "is the viewport's own centre inside the
       section", which is unambiguous at both ends and needs no extra state. */
    var mid = SY.y + innerHeight / 2;
    var solo = mid > wkTop && mid < wkTop + wkH;
    if (solo !== soloOn) {
      soloOn = solo;
      document.documentElement.classList.toggle('wk-solo', solo);
    }

    /* RAW scroll, not SY.y, for anything that has to track the STICKY PANEL.
       The panel is positioned by the compositor off the real scroll offset while
       SY.y is the eased value and lags it by design, so mixing them puts two
       latencies on one element — which is the failure the SY note at the top of
       this file describes, and it showed up here as a dip mid-flight.

       On SY.y this flip also lands before the panel has actually pinned, and for
       those frames overflow snapped back to hidden while the panel was still
       low: the piece got clipped and un-clipped mid-flight.

       The ANIMATION still runs on SY.y — that is authored motion and wants the
       smoothing. Only the two terms that cancel or track a compositor-driven
       position are raw. */
    var raw = scrollY;
    var pre = raw < wkTop;
    if (pre !== preOn) { preOn = pre; sec.classList.toggle('is-pre', pre); }

    var eNow = ENTER ? FLY(Math.min(vh / ENTER, 1)) : 1;

    setPose(eNow);

    /* Which card, and how far into its handover. c walks up while vh is past the
       END of card c, so during the entrance it stays at 0 with f clamped to 0 —
       the logo card is on screen from the very first frame. */
    var c = 0;
    while (c < NC - 1 && vh >= CUM[c + 2]) c++;
    var f = (vh - CUM[c + 1]) / SEG[c + 1];
    f = f < 0 ? 0 : (f > 1 ? 1 : f);
    var w = (c < NC - 1 && f > HOLD) ? (f - HOLD) / (1 - HOLD) : 0;

    /* THE SCROLLER. One, and it never waits anywhere visible: at w = 0 it is a
       clear frame-height BELOW the fold, so during a card's hold there is no
       scroller on screen at all. The gap between two of them is exactly the gap
       between two picture transforms.

       It drives three things on the way up - the copy line by line, then the
       picture, then nothing as it leaves - and all three come off its own y
       rather than off three schedules. That is the whole point: they cannot
       drift apart. The transform is an offset from the CSS rest position, so the
       clamp in the rule's own `top` stays the one definition of where it sits. */
    var yLift = belowY + (SCR_OUT - belowY) * w;
    scrollEl.style.transform = 'translateY(calc(' + (yLift - restY).toFixed(2) + ' * var(--u)))';

    if (reduced || w === 0) {
      // not mid-handover: strips off, the card stands on its own. Both writes
      // land in this same frame, so swapping the base cannot flash.
      clearWipe();
      setBase(c);
      show(c, true);                               // no handover: lay the copy in flat
    } else {
      setBase(c);                                  // outgoing shot stays beneath
      rollPair(c + 1);                             // strips carry the incoming one
      linePair(c, c + 1, yLift);                   // and both folds of the copy
      paintLines(yLift);
      /* The picture opens exactly where the scroller is. The front is its own
         position through the screen's box, so the strips finish at the top edge
         at the moment it crosses it, and it carries on out of the frame after. */
      paintWipe(Math.min(Math.max((SCR_BOT - yLift) / (SCR_BOT - SCR_TOP), 0), 1));
      show(yLift < (SCR_BOT + SCR_TOP) / 2 ? c + 1 : c, false);
    }

    /* The turn out to pricing — the last segment, and the only one that is not a
       card. LAST in the frame, after the card branch, because the seam is born
       the SCREEN's colour and show() is what publishes it. Called before the
       branch it would read the previous card's colour on the frame a card
       changes — and on the very first frame after a reload landed inside the
       exit it would read the module's fallback orange instead of card 005.
       Nothing here depends on the order of the style WRITES; they all resolve
       together at the end of the frame. */
    setExit(EXITV ? Math.min(Math.max((vh - (TOT - EXITV)) / EXITV, 0), 1) : 0);
  }
  /* TWICE, a frame apart. SECTION 2 writes its own height in resolved PIXELS on
     every resize (section.style.height = (vh + U_END) + 'px'), and .sec2 sits
     ABOVE this section, so that write MOVES .work — but its listener is
     registered later in the document than this one, so the wkTop read inside
     this handler is against the layout as it was before sec2 rewrote itself. The
     cache then stays wrong until a reload, because remeasure() runs nowhere else
     but here, on load, and once at parse.
     .off records the same hazard against the same cause at its own remeasure().
     It never showed on the entrance because a wrong wkTop there only shifts when
     the flight starts; on the turn-out it decides where the panel is when sticky
     releases, so a stale read unpins the section mid-turn and pricing arrives
     under a piece lying on its side. The second pass runs after every other
     module's resize handler has written its heights. */
  addEventListener('resize', function () {
    remeasure(); measure();
    requestAnimationFrame(function () { remeasure(); measure(); });
  }, { passive: true });
  /* Re-measure on load as well as on resize. remeasure() at module time runs
     before the web fonts and the section photos have settled, so wkTop can be
     hundreds of px out and the very first measure() picks the wrong card — with
     the copy row hidden behind the logo card that is invisible, but it leaves a
     scrambled number sitting there waiting to be revealed. */
  addEventListener('load', function () { remeasure(); measure(); }, { passive: true });
  remeasure();
  SY.sub(measure);

  // park in the middle of that card's own hold, so it lands settled rather than
  // half way through a wipe
  function goto(c) {
    if (c < 1 || c > NC - 1) return;
    var span = wkTop + wkH - innerHeight - startY;
    scrollTo({ top: startY + span * ((CUM[c + 1] + SEG[c + 1] * HOLD * 0.5) / TOT),
               behavior: 'smooth' });
  }
  document.getElementById('wkPrev').addEventListener('click', function () { goto(current - 1); });
  document.getElementById('wkNext').addEventListener('click', function () { goto(current + 1); });
})();
</script>
```

The easing helper it calls, declared earlier in the same IIFE scope —
index.html:8257-8264 (verbatim). Bisection, not Newton, for the reason its own
comment at index.html:8254-8256 gives:

```js
  function bezier(x1, y1, x2, y2) {
    function at(t, a, b) { var u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; }
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) { t = (lo + hi) / 2; if (at(t, x1, x2) < x) lo = t; else hi = t; }
      return at(t, y1, y2);
    };
  }
```

The markup the frame and its children are, index.html:4470-4500 (verbatim):

```html
        <div class="work__seed" id="wkSeed" aria-hidden="true">
          <img class="work__seed__img" id="wkSeedImg" src="assets/img/work-seed.webp" alt="">

          <!-- ---- THE PRICING CARDS ----
               They live IN the frame. The frame's growing clip-path is the mask,
               so they cannot get outside it while it is still opening and there
               is no second mask to keep in step.

               The wrapper turns 180deg to cancel the exit's own turn, exactly as
               the picture above does, so everything below is authored upright in
               the 1920 design's px. See .work__seed__cards for where the offsets
               come from.

               data-top/-bot are the card SVG's own fill stops; the wave grid
               reads them so its background and cube base tone are the card
               itself and not an approximation of it. -->
          <div class="work__seed__cards">
            <div class="price__cards" id="prCards">
              <div class="price__card">
                <img src="assets/svg/card-top.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#2F2F2F" data-bot="#272727" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-top-edge.svg" alt="" aria-hidden="true">
              </div>
              <div class="price__card">
                <img src="assets/svg/card-bot.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#272727" data-bot="#181818" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-bot-edge.svg" alt="" aria-hidden="true">
              </div>
            </div>
          </div>
        </div>
```

#### Where these two boxes sit — the DOM skeleton the exit needs

Neither source file states the nesting in one place, and none of it is optional:
`.work__exit` is what turns, so **everything the turn carries has to be inside it**,
and `.work__seed` has to be its LAST child because DOM order is the only z-order in
this subtree. Derived by reading the markup at index.html:4279-4594 (indentation and
element order preserved; only the sub-trees the exit never touches are elided, and
every elision is marked as such — nothing here is a source quote):

```text
<section class="work" id="work">                    4279   height := TOT+'vh' (9595); .is-exiting / .is-pre
  <div class="work__panel">                         4281   position:sticky; top:0; height:100vh; overflow:hidden
    <div class="work__lens" id="wkLens">            4314   -12.5% on every side, 125% wide/tall; style.filter := url(#wkLensFx)
      <div class="work__exit" id="wkExit">          4315   THE ONE THING THAT TURNS. style.transform written per frame
        <div class="work__frame">                   4322   1920x765 design box
          <div class="work__pose" id="wkPose">      4323   the entrance's transform; style.opacity written by the exit
            <div class="work__tv" id="wkTv">        4348
              <img class="work__tvimg">             4349   assets/img/work-panel.png
              <div id="wkGlowA"> <div id="wkGlowB"> 4351-4352  style.opacity / .visibility
              <div class="work__screen" id="wkScreen">        4353
                <div class="work__pic" id="wkPic">  4362   style.clipPath — THE SHUTTING PICTURE
                  ... slides + #wkWipe ...          4363-4379  (entrance's, untouched by the exit)
              <img class="work__grid">              4382   assets/img/work-grid.png; style.clipPath / .visibility
              <span class="work__piece"> x2         4384-4385  style.opacity / .visibility
              <div class="work__still">             4388   (entrance's, untouched by the exit)
        <div class="work__meta" id="wkMeta">        4403   style.translate/.opacity/.visibility/.filter
          ... #wkNum #wkTags #wkPrev #wkNext #wkDate #wkUrl ...  4405-4439
        <div class="work__rule" id="wkScr">         4452   the card scroller. NOT the exit's; see the scrEl/scrollEl note
        <div class="work__seed" id="wkSeed">        4470   THE WHITE FRAME — last child, so it covers the piece
          <img class="work__seed__img" id="wkSeedImg">        4471
          <div class="work__seed__cards">           4486   rotate(180deg)
            <div class="price__cards" id="prCards"> 4487   scale(0.71523186), origin 0 0
              <div class="price__card"> x2          4488, 4493
  <svg class="work__lensdef">                       4529   the two filters below. OUTSIDE .work__panel
  <div class="wk-anchor" id="pricing">              4593   style.top := max(0, wkH - innerHeight) + 'px'
</section>                                           4594
```

Two structural facts a rebuild gets wrong if it guesses:

- `.work__lens` is the **parent** of `.work__exit`, not a sibling, and it is oversized
  by 12.5% on every side with the child putting itself back (`left:10%; top:10%;
  width:80%; height:80%`, index.html:2199). That surplus is the filter's headroom and
  `.work__panel`'s `overflow:hidden` is what throws it away after the filter has run.
- `#wkMeta`, `#wkScr` and `#wkSeed` are **siblings of `.work__frame`**, not children of
  it — they are inside `.work__exit`, so they turn, but they are not inside the
  1920x765 frame box.

#### The two SVG filters the exit drives — index.html:4529-4582 (verbatim)

`setLens()` and `setTextFx()` (both inside the FULL JS block above) do nothing at all
without these nodes: they only write `scale`, `stdDeviation`, `dx`, `dy` and
`href`/`xlink:href` onto them. The filter graph itself is markup and cannot be
reconstructed from the JS. The `<svg>` is `position:absolute; width:0; height:0;
overflow:hidden` (`.work__lensdef`, index.html:2200) and sits inside `<section class="work">`
but **outside** `.work__panel`, so the panel's `overflow:hidden` cannot reach it.

```html
  <svg class="work__lensdef" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="wkLensFx" x="-6%" y="-6%" width="112%" height="112%"
            color-interpolation-filters="sRGB">
      <feImage id="wkLensMap" result="MAP" preserveAspectRatio="none"/>
      <feDisplacementMap id="wkLensG" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WG"/>
      <feDisplacementMap id="wkLensR" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WR"/>
      <feDisplacementMap id="wkLensB" in="SourceGraphic" in2="MAP" scale="0"
                         xChannelSelector="R" yChannelSelector="G" result="WB"/>
      <feColorMatrix in="WR" result="CR" type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="WG" result="CG" type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="WB" result="CB" type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
      <feComposite in="CR"  in2="CG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="CRG"/>
      <feComposite in="CRG" in2="CB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="RGB"/>
      <feGaussianBlur id="wkLensBlur" in="RGB" stdDeviation="0" result="SOFT"/>
      <feImage id="wkLensMask" result="MASK" preserveAspectRatio="none"/>
      <feComposite in="SOFT" in2="MASK" operator="in" result="EDGE"/>
      <feMerge>
        <feMergeNode in="RGB"/>
        <feMergeNode in="EDGE"/>
      </feMerge>
    </filter>

    <!-- ---- THE COPY ROW'S OWN GLASS ----
         The viewport lens above is radial and zero at the centre; this one
         belongs to the TEXT and travels with it, so it is a straight directional
         split plus a defocus. A lens really does have both: the radial fringe
         from the glass, and a directional one from the subject moving across it.

         feBlend mode="screen", NOT the arithmetic composite the viewport lens
         uses. That one is only exact because .work__lens is opaque; the copy row
         is text on nothing, so its alpha has to compose properly instead of
         being summed to 3 and clamped. Over a near-black section screen is the
         same picture and gets the alpha right. -->
    <filter id="wkTextFx" x="-25%" y="-25%" width="150%" height="150%"
            color-interpolation-filters="sRGB">
      <feOffset id="wkTxR" in="SourceGraphic" dx="0" dy="0" result="TR"/>
      <feOffset id="wkTxB" in="SourceGraphic" dx="0" dy="0" result="TB"/>
      <feColorMatrix in="TR" result="TCR" type="matrix"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="SourceGraphic" result="TCG" type="matrix"
        values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
      <feColorMatrix in="TB" result="TCB" type="matrix"
        values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
      <feBlend in="TCR" in2="TCG" mode="screen" result="TRG"/>
      <feBlend in="TRG" in2="TCB" mode="screen" result="TRGB"/>
      <feGaussianBlur id="wkTxBlur" in="TRGB" stdDeviation="0"/>
    </filter>
  </svg>

```

Notes that matter for a port:

- `color-interpolation-filters="sRGB"` on **both** filters. The SVG default is
  `linearRGB`; leaving it at the default changes every channel value the arithmetic
  composites and the screen blends below are computed from.
- `#wkLensFx` has `x="-6%" y="-6%" width="112%" height="112%"`; `#wkTextFx` has
  `x="-25%" y="-25%" width="150%" height="150%"`. These are the filter regions — a
  region too tight clips the displaced/blurred result.
- The two `<feImage>` nodes (`wkLensMap`, `wkLensMask`) ship with **no href**. They are
  filled at runtime by `lensBake()` (index.html:9129-9137) with the 256x256 canvases
  `lensMaps()` (index.html:9103-9126) generates, and the write sets `href` **and**
  `xlink:href` (namespace `http://www.w3.org/1999/xlink`) because engines disagree on
  which one `<feImage>` honours.
- The three `<feDisplacementMap>`s all read `in="SourceGraphic" in2="MAP"` with
  `xChannelSelector="R" yChannelSelector="G"` and ship at `scale="0"`; the JS writes
  only the `scale` attribute, one per channel, which is what produces the chromatic
  split.
- The recombination differs between the two filters on purpose, and the source says
  why: the viewport lens uses `feComposite operator="arithmetic" k1=0 k2=1 k3=1 k4=0`
  (plain addition — exact only because `.work__lens` is opaque `#141414`), while the
  copy row uses `feBlend mode="screen"` because it is text on nothing and its alpha has
  to compose rather than be summed to 3 and clamped.

---

### 3.e  The turn

| | |
|---|---|
| **element that turns** | `.work__exit` / `#wkExit` (index.html:2167-2170, markup at index.html:4315). It had to be a new wrapper: `#wkPose` is rewritten wholesale by `setPose` every frame and holds only the TV; `.work__panel` is the sticky box and owns the `overflow:hidden` that must stay square to the viewport. |
| **rotation axis** | 2D, z-axis only — `rotate(Ndeg)`, a plain 2x3 matrix. **There is no `perspective`, `rotate3d`, `rotateX/Y` or `transform-style:preserve-3d` anywhere in the exit**; `grep -n perspective index.html` returns only lines 1412, 10390, 10481, 12404, all in the offerings glass-ring module. |
| **transform-origin** | `calc(960 * var(--u)) calc(378.638615 * var(--u))` — index.html:2169. Design px, **not** percentages, because `.work__panel` is `100vh` while `.work__frame` is `765 * --u`. `960` is half of the 1920 design width. `378.638615` is the SCREEN's centre, not the TV's: the TV's centre is `454.191` and the screen sits `75.552` px above it (39.70% down the TV). Falls out of the CSS as `87.3029` (TV top) `+ 32.05266` (screen top in the TV) `+ 259.283055` (half its height). Pivoting on the TV instead throws the screen `75.552 x 1.398 = 105px` sideways and the hairline stops coinciding with where the white frame is born. |
| **degrees** | `0 → 180`, written as `'rotate(' + (180 * a).toFixed(3) + 'deg) '` (index.html:9231). The block comment calls it clockwise (index.html:8960-8961). |
| **zoom** | `EXIT_S = 1.398148` (index.html:8993), applied as `scale(1 + (EXIT_S - 1) * z)` — so it reaches full at `a = 0.5` (90deg) and is flat after. |
| **the full transform string** | index.html:9229-9232, reads right-to-left: scale and rotate about the pivot, then slide the pivot down onto the viewport's middle. The slide stays a `calc()` in `vh` and `--u` rather than a resolved pixel value, so the piece is centred at any window height and a resize needs no recompute. |

```js
    exitEl.style.transform =
        'translateY(calc((50vh - ' + SCR_CY + ' * var(--u)) * ' + z.toFixed(5) + ')) '
      + 'rotate(' + (180 * a).toFixed(3) + 'deg) '
      + 'scale(' + (1 + (EXIT_S - 1) * z).toFixed(5) + ')';
```

#### The easing, with exact coefficients

`var EXIT_E = bezier(0.79, 0.01, 0.25, 1);` — index.html:8992. That is
`cubic-bezier(0.79, 0.01, 0.25, 1)`, run **once** across the whole 180deg.
`bezier()` (index.html:8257-8264) solves `x → t` by **24 steps of bisection**
(not Newton — with `x1 = x2 = 0` in the sibling curve the slope at `t = 0` is zero
and Newton divides by ~0), then evaluates the y polynomial
`3(1-t)²t·y1 + 3(1-t)t²·y2 + t³`.

The rejected curve is recorded in the source: `cubic-bezier(0.97, 0, 0.02, 0.99)`,
run once per 90deg as two beats. It is nearly a step — **peak slope 39.7x**, 10%
of its travel over the first 38% of its span and another 10% over the last 38% —
and two beats read as two triggered animations with a dead hold between them. The
shipped curve is a real ease-in-out: **peak slope 4.3x**, the middle 80% of the
travel over 36% of the span, tails 33% and 31%.

#### The exact scroll window

```js
  var EXITV = reduced ? 0 : 480;                   // vh the turn out to pricing takes
```
index.html:9562. It is twice `ENTER` (240) deliberately.

Consumed once per frame, **last** in `measure()` — index.html:9743:

```js
    setExit(EXITV ? Math.min(Math.max((vh - (TOT - EXITV)) / EXITV, 0), 1) : 0);
```

where the terms come from `measure()` (index.html:9639-9662). **Derived summary,
not a source quote** — the source lines it condenses are `startY = wkTop;`,
`var span = wkTop + travel - startY;` (9659),
`var p = Math.min(Math.max((SY.y - startY) / span, 0), 1);` (9661),
`var vh = p * TOT;` (9662) and `var travel = wkH - innerHeight;` (9640):

```
startY = wkTop                                   // wkTop = docTop(sec), cached
span   = wkTop + (wkH - innerHeight) - startY    // = wkH - innerHeight
p      = clamp((SY.y - startY) / span, 0, 1)
vh     = p * TOT                                 // TOT = 1485
e      = clamp((vh - (TOT - EXITV)) / EXITV, 0, 1) = clamp((vh - 1005) / 480, 0, 1)
```

So the exit owns timeline vh **1005 → 1485** of 1485, the last **32.3232%** of the
section's scroll. `SY.y` is the page's single eased scroll value
(index.html:4049-4157); `setExit` is driven from it via `SY.sub(measure)` at
index.html:9769. `setExit` runs after the card branch because the seam colour is
published by `show()` (index.html:8929), and reading it earlier would pick up the
previous card, or the module's fallback `rgb(255, 78, 12)` on the first frame
after a reload that landed inside the exit.

`setExit` early-returns on `if (e === lastExit) return;` (index.html:9192-9193) —
the dev panel clears `lastExit = -1` before repainting so a slider drag is felt on
the frame you are looking at.

---

### 3.f  The white frame

#### From what rect, to what rect

```js
  var SEED = { x: 340.078,        y: 43.2100,  w: 1239.228, h: 698.7600 };
  var BORN = { x: 960 - SEAM_W/2, y: 119.3556, w: SEAM_W,   h: 518.5661 };
```
index.html:9001-9002, with `SEAM_W = 1.43` (index.html:8996) — "2.0 screen px at
1.398x". Verified: `1.43 * 1.398148 = 1.99935`, `518.5661 * 1.398148 = 725.032`,
so BORN is exactly the pose table's `2 x 725 px hairline`.

| | design px (the wrapper's own 1920-wide space) | screen px at 1.398148x |
|---|---|---|
| BORN (the hairline) | x 959.285, y 119.3556, w 1.43, h 518.5661 | 2.00 x 725.03 |
| SEED (the landed frame) | x 340.078, y 43.210, w 1239.228, h 698.760 | 1732.62 x 976.97, top-left (94, 32) of 1920x1080 |

BORN is the **screen's own box collapsed about its vertical centre line** —
`119.3556 + 518.5661 = 637.9217`, which is the same `SCR_TOP / SCR_BOT`
(`119.3556 / 637.9214`, index.html:9610) the card scroller uses, and its centre
`119.3556 + 518.5661/2 = 378.63865` is `SCR_CY`, the pivot. That is why the
hand-off has nothing to line up: it is the same rectangle.

SEED is the element's **static box** — the CSS at index.html:2229-2237 gives
`.work__seed` exactly those four numbers in `--u`. It is the 180deg pose solved
backwards from the Figma render (1733 x 977 at (94,32) of 1920x1080) by undoing
`translate → rotate(180) → scale(1.398148)` about the pivot.

The frame **rides the wrapper** rather than counter-rotating, because a rectangle
at 180deg is the same rectangle.

#### The mask it becomes

The growth is `clip-path` insets **in percent of the element's own box**, never a
`scaleX` — a scaleX squashes the corner into an ellipse for the whole growth.
Written per frame at index.html:9292-9295 (the lerp) and index.html:9304-9309 (the write):

```js
      var x = BORN.x + (SEED.x - BORN.x) * g,
          y = BORN.y + (SEED.y - BORN.y) * g,
          w = BORN.w + (SEED.w - BORN.w) * g,
          h = BORN.h + (SEED.h - BORN.h) * g;
```

then

```js
      seedEl.style.clipPath =
          'inset(' + ((y - SEED.y) / SEED.h * 100).toFixed(3) + '% '
                   + ((SEED.x + SEED.w - x - w) / SEED.w * 100).toFixed(3) + '% '
                   + ((SEED.y + SEED.h - y - h) / SEED.h * 100).toFixed(3) + '% '
                   + ((x - SEED.x) / SEED.w * 100).toFixed(3) + '% '
                   + 'round calc(' + rad.toFixed(3) + ' * var(--u)))';
```

The CSS default is that same hairline, hard-coded:
`clip-path:inset(10.897% 49.918% 14.891% 49.967%);` (index.html:2234). Recomputing
the four percentages from BORN/SEED gives `10.897 / 49.917 / 14.890 / 49.967` —
see the discrepancy note in 3.k.

**Visibility gate.** `visibility:hidden` in CSS (index.html:2235); JS flips it to
`visible` only inside `if (open <= SEAM_OPEN)` (index.html:9291), where
`SEAM_OPEN = SEAM_W / SCR_W = 1.43 / 991.34169 = 0.00144249` (index.html:8995,
8997). That resolves to `a >= 0.499279` — the instant the shutting screen is
narrower than the hairline, which is the same instant the room light is cut
(`lit` gate at `open > 0.02`), so no frame has neither of them on it. The `else`
branch (index.html:9371-9386) hides it again.

#### Corner radii

One uniform radius, `round calc(rad * var(--u))`, and it **arrives late**
(index.html:9301-9302):

```js
      var rt = Math.min(Math.max((g - XP.radIn) / (1 - XP.radIn), 0), 1);
      var rad = (XP.rad / EXIT_S) * rt * rt * (3 - 2 * rt);
```

- `XP.radIn = 0.62` — the growth at which the corner starts to round off. Below it the frame is a hard-cornered sliver, deliberately: rounding from birth makes a 2px hairline read as a lozenge, and the whole point of the hairline is that it is the screen's own straight edge.
- `XP.rad = 12.8` and it is in **SCREEN px**, divided by `EXIT_S` at the point of use → `12.8 / 1.398148 = 9.155` design px at full. Figma reports the node at radius 20, but a node's radius is in its own space and this one lives inside the 1.398148 zoom, so 20 taken at face value renders a 28px corner. A circle fitted to the top-left arc of the 1:1 render gave 21.4px on screen (rms 0.82px over 14 rows); 12.8 is a chosen tightening from that, off the panel.
- `rt * rt * (3 - 2 * rt)` is a smoothstep, so the corner does not appear with a visible kink at `radIn`.

#### The colour it is born

`background` is written per frame (index.html:9310-9311):

```js
      seedEl.style.background =
          toWhite(lightCol, XP.seamLift + (1 - XP.seamLift) * Math.min(g / SEAM_WHITE, 1));
```

`seamLift = 0.35`, `SEAM_WHITE = 0.40` (index.html:9003). `lightCol` is the live
card's own pre-measured mean, published by `show()` at index.html:8929 from
`getComputedStyle(slides[c]).backgroundColor` (each slide carries `--slide`, e.g.
card 005 HIGGSFIELD is `#878C9E`, index.html:4377). The module fallback is
`'rgb(255, 78, 12)'` (index.html:9085). So the frame is born the SCREEN's light at
35% toward white — for card 005 that is `rgb(177,180,192)` — and is pure white by
`g = 0.40`. `toWhite()` (index.html:9175-9182) parses `'rgb(r, g, b)'` with
`/(\d+)[^\d]+(\d+)[^\d]+(\d+)/` and returns `'#fff'` on no match.

#### How it clips its children

`clip-path` on `.work__seed` establishes a clip for the entire subtree, so all of
these are masked by it with no second mask anywhere:

1. `.work__seed__img` / `#wkSeedImg` — `position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transform:rotate(180deg);` (index.html:2254-2258). The 180deg is not optional: the frame rides the turn and lands at 180deg, and half a turn on the image cancels the parent's. Consequence recorded in source: the picture counter-turns while the frame is still growing and is level only at the end; the stated fix if that ever reads wrong is a gimbal, `rotate(-180 * a)` per frame. There is **no crossfade** — the frame opens *on* the image, so at the hairline you get a two-pixel strip of the picture; the white underneath stays only as a load-failure fallback.
2. `.work__seed__cards` — `position:absolute; inset:0; transform:rotate(180deg);` (index.html:2291-2294). Same trick one level up so it serves both cards: a rectangle at 180deg about its own centre is the same rectangle, so this box still covers the frame exactly; what the turn buys is a **flipped coordinate system** that cancels the wrapper's, and a child placed at `(cx, cy)` from this box's top-left lands at `(cx, cy)` from the frame's top-left **on screen and the right way up**.
3. `.work__seed .price__cards` — the counter-scale, see 3.g.
4. The two `.price__card`s, each with its own `clip-path` (below).

#### The cards' own clip-paths (the elongation)

Stylesheet, index.html:2328-2329 — the shut state, and the one definition of it:

```css
.work__seed .price__card:nth-child(1){clip-path:inset(100% 0 0 0 round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u)));}
.work__seed .price__card:nth-child(2){clip-path:inset(0 0 100% 0 round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u)));}
```

- Card 1 is the top card (`top:0`, index.html:2377). `inset(100% 0 0 0)` pins it to its own **bottom** edge and it opens **upward**.
- Card 2 is the bottom card (`top:calc(409 * var(--u))`, index.html:2378). `inset(0 0 100% 0)` pins it to its own **top** edge and it opens **downward**.
- The seam is 4 design px deep: cards are 405 tall at y 0 and y 409 in the 814-tall wrapper, so the pair's centre line at 407 falls in the gap between them and each opens away from its own side of it. The pair reads as one line splitting, not two cards unrolling.
- The radii are each card's own: top card `24/24/4/4`, bottom card `4/4/24/24` (TL TR BR BL), read off the generated squircle paths the canvas masks use. A bare `inset()` is a rectangle, so the growing edge would carry hard 90deg corners for the whole move and the 24px corners would snap in only on the last frame. CSS shrinks the radii proportionally on its own while the open band is thinner than a corner.
- It **crosses** the frame's own motion on purpose: the frame is born a vertical hairline and opens sideways; the cards are born on horizontal ones and open vertically. Two axes, one move.
- Insets in percent, never a `scaleY`, because these are cornerSmoothing 1.0 squircles drawn as generated paths and a scaleY flattens all four corners into ellipses for the whole growth.

The per-frame write (index.html:9333-9365) keys them to the **growth**, not to the
whole sweep, and the frame leads:

```js
      var ct = Math.min(Math.max((g - XP.cardIn) / Math.max(1 - XP.cardIn, 1e-4), 0), 1);
      var cg = ct * ct * (3 - 2 * ct);
      var shut = ((1 - cg) * 100).toFixed(3);
```

`XP.cardIn = 0.18` — the cards wait through the first 18% of the frame's growth,
then both land together at `g = 1`. `CARD_R` (index.html:9186-9189) holds the same
two radius strings as the stylesheet, kept as strings so the per-frame write is a
concatenation and not a rebuild. At `cg >= 1` the clip is dropped to the keyword
`'none'` — not `''`, which would fall back to the stylesheet's SHUT state —
because the rounded clip is a **circular** arc and the card is a squircle that sits
slightly outside it, so holding the clip would shave a hair off all four corners
for good; dropping it can only reveal card, never remove it.

The ripple gate: `#wkSeed.is-hot` is toggled at `cg > 0.999` (index.html:9367-9370;
the tolerance is there because `cg` is a smoothstep of an eased value and reaches a
true 1 only at the exact end of the sweep — 0.999 is inside half a pixel of the
cards' final height). `.work__seed .price__card{pointer-events:none;}` and
`.work__seed.is-hot .price__card{pointer-events:auto;}` (index.html:2340-2341) are
the whole gate — no pointer event reaches the wave grid before then.

---

### 3.g  The counter-scale maths

```css
.work__seed .price__cards{
  position:absolute;
  left:calc(197.404 * var(--u)); top:calc(67.232 * var(--u));
  transform:scale(0.71523186); transform-origin:0 0;
}
```
index.html:2295-2299.

**Why 1.398148.** It is `EXIT_S`, the exit's zoom, solved out of the Figma
keyframes to seven figures from two independent bounding boxes (`1510/1080` and
`2712.4063/1940` agree). `.price__cards` sits inside `.work__seed`, which rides
`.work__exit`, which is scaled by `EXIT_S`. Everything under the frame is
therefore in the frame's local space — which is the exit-zoom's units, not the
design's.

**What the counter-scale undoes.** `0.71523186 = 1/1.398148` (exact value
`0.715231863865628`, verified). Applying it cancels `EXIT_S` for the subtree, so
everything inside `.price__cards` is authored in the **same 1920-design px the
cards were drawn in** — `1096 x 405` per card, the 24px squircle corners, the
run-2 wave zone — and not in the frame's local units. Verified round-trip:
`1096 * 0.71523186 * 1.398148 = 1096.000` and
`814 * 0.71523186 * 1.398148 = 814.000` on screen.

**About what origin.** `transform-origin:0 0` — the element's **own top-left**.
That is what makes the `left`/`top` offsets meaningful: they are measured in the
frame's LOCAL (still-zoomed) space and are unaffected by the scale, while
everything inside the scaled box is in design px.

**Where 197.404 / 67.232 come from.** The frame lands at 1733x977 with its
top-left at (94, 32) of a 1920x1080 viewport; Figma `434:3933` puts the cards at
(370, 126) at 1096x814. The inset is `(370-94, 126-32) = (276, 94)` SCREEN px, and
this box is measured in the frame's local space, which is 1.398148x smaller
(**arithmetic, not a source quote**):

```
276 / 1.398148 = 197.404   (computed 197.40399)
 94 / 1.398148 =  67.232   (computed  67.23180)
```

Cross-checked from the other side, as the source comment does: the right margin
falls out as `1239.228 - 197.404 - 1096/1.398148 = 257.930` local
(computed 257.92988) `= 360.62` screen, and the render gives `1827 - 1466 = 361`.

None of it depends on the viewport. The frame's own position does — the exit
slides its pivot onto `50vh` — but the cards ride the frame, so the only space
these numbers have to be right in is the one that never moves.

---

### 3.h  The #pricing anchor

`#pricing` is a zero-size `div` inside `.work`, because the pricing section
stopped being a section of its own while three links still name it (the hero side
list, the top nav, the footer column).

Markup — index.html:4583-4595 (verbatim):

```html
  <!-- ---- WHERE #pricing NOW POINTS ----
       The pricing section stopped being a section of its own, but three links
       still name it: the hero side list, the top nav and the footer column. A
       zero-size anchor inside .work carries the id instead, and remeasure()
       writes its `top` to the scroll offset the turn-out actually completes at.

       It cannot be a CSS constant. The timeline maps scroll to progress as
       p = (scrollY - wkTop) / (wkH - innerHeight), so the document offset that
       lands on e = 1 is (wkH - innerHeight) - and that depends on the viewport
       height, not just on the section's own vh. -->
  <div class="wk-anchor" id="pricing" aria-hidden="true"></div>
</section>

```

CSS — index.html:1577-1579 (verbatim):

```css
/* the #pricing target. Zero-size, and remeasure() writes its `top` — see the
   markup comment at the bottom of the section. */
.wk-anchor{position:absolute; left:0; width:0; height:0; pointer-events:none;}
```

It is positioned against `.work`, which is `position:relative` (index.html:1576).

`remeasure()` writes its `top` — index.html:9630-9637 (verbatim):

```js
    /* THE #pricing TARGET. The timeline maps scroll to progress as
       p = (SY.y - wkTop) / (wkH - innerHeight), so the turn-out completes at
       p = 1, which is (wkH - innerHeight) px down the section. Putting the
       anchor there makes a #pricing link land on the frame fully open with the
       cards in it. It depends on the viewport height and so cannot be a CSS
       constant - and it is written here rather than per frame because both
       terms only move on resize. */
    if (anchorEl) anchorEl.style.top = Math.max(0, wkH - innerHeight) + 'px';
```

#### The formula

**Derived, not a source quote.** The timeline maps scroll to progress as

```
p = clamp((SY.y - wkTop) / (wkH - innerHeight), 0, 1)
vh = p * TOT
e  = clamp((vh - (TOT - EXITV)) / EXITV, 0, 1)
```

so `e = 1` at `p = 1`, which is `(wkH - innerHeight)` px down the section. The one
source line here is `anchorEl.style.top = Math.max(0, wkH - innerHeight) + 'px';`
(index.html:9637, quoted verbatim in the block above); the rest is the
consequence:

```
docTop(#pricing) = wkTop + max(0, wkH - innerHeight)
landing there gives p = 1  ->  vh = TOT = 1485  ->  e = (1485 - 1005) / 480 = 1
a = 1, rotation = 180deg, z = 1, g = 1  ->  the frame fully open, cards in it
```

It **cannot** be a CSS constant, because `(wkH - innerHeight)` depends on the
viewport height and not only on the section's own vh. It is written in
`remeasure()` rather than per frame because both terms only move on resize. The
write is null-guarded (`if (anchorEl)`).

Note the one thing this buys for free: `p = 1` is also exactly when the section's
bottom meets the viewport bottom, i.e. exactly when `position:sticky` on
`.work__panel` releases. Appending `EXITV` to `SEG` is all it takes for the turn to
finish at the moment the panel lets go — pricing then follows flush with no
handover logic between the two.

---

### 3.i  The unpin / stale-read guard

**The failure it prevents.** `wkTop` and `wkH` are cached (reading
`sec.offsetHeight` inside `measure()` is a forced synchronous layout on every
scroll frame, and `measure()` has already written a transform by then, so every
driver later in `SY`'s subscriber list pays for the flush too). SECTION 2 writes
its own height in **resolved pixels** on every resize
(`section.style.height = (vh + U_END) + 'px'`) and `.sec2` sits ABOVE `.work`, so
that write **moves** `.work`. But sec2's resize listener is registered later in the
document than work's, so the `wkTop` read inside work's own handler is against the
layout as it was *before* sec2 rewrote itself — and the cache then stays wrong
until a reload, because `remeasure()` runs nowhere else but on resize, on load,
and once at parse.

On the entrance a wrong `wkTop` only shifts when the flight starts. On the
turn-out it decides **where the panel is when sticky releases**, so a stale read
unpins the section mid-turn and pricing arrives under a piece lying on its side.
The second pass runs after every other module's resize handler has written its
heights.

**The exact code** — index.html:9745-9769 (verbatim):

```js
  /* TWICE, a frame apart. SECTION 2 writes its own height in resolved PIXELS on
     every resize (section.style.height = (vh + U_END) + 'px'), and .sec2 sits
     ABOVE this section, so that write MOVES .work — but its listener is
     registered later in the document than this one, so the wkTop read inside
     this handler is against the layout as it was before sec2 rewrote itself. The
     cache then stays wrong until a reload, because remeasure() runs nowhere else
     but here, on load, and once at parse.
     .off records the same hazard against the same cause at its own remeasure().
     It never showed on the entrance because a wrong wkTop there only shifts when
     the flight starts; on the turn-out it decides where the panel is when sticky
     releases, so a stale read unpins the section mid-turn and pricing arrives
     under a piece lying on its side. The second pass runs after every other
     module's resize handler has written its heights. */
  addEventListener('resize', function () {
    remeasure(); measure();
    requestAnimationFrame(function () { remeasure(); measure(); });
  }, { passive: true });
  /* Re-measure on load as well as on resize. remeasure() at module time runs
     before the web fonts and the section photos have settled, so wkTop can be
     hundreds of px out and the very first measure() picks the wrong card — with
     the copy row hidden behind the logo card that is invisible, but it leaves a
     scrambled number sitting there waiting to be revealed. */
  addEventListener('load', function () { remeasure(); measure(); }, { passive: true });
  remeasure();
  SY.sub(measure);
```

Three further stale-read guards live inside `setExit` itself and are part of the
same family:

- `if (e === lastExit) return;` (index.html:9192-9193) — the per-frame no-op guard. The dev panel must clear `lastExit = -1` before repainting or the drag is eaten (index.html:9471-9475).
- `lastClip` (index.html:9086, 9250-9253) — guards the `#wkPic` / `.work__grid` clip string.
- `lastCardClip` (index.html:9336-9365, 9380-9384) — the scrub-direction guard. On the way BACK through the first 90deg the cards would otherwise keep whatever inset the deepest frame reached and sit part-open behind a hidden frame, waiting to be revealed at the wrong size by the next forward pass. The `else` branch re-writes them to `inset(100% …)` / `inset(0 0 100% …)` and sets the guard string to the sentinel `'shut'` — the guard string has to be cleared with them or the next real write, which may well ask for the same number, is swallowed.

The `load` listener (index.html:9767) exists for a different stale read:
`remeasure()` at module time runs before the web fonts and the section photos have
settled, so `wkTop` can be hundreds of px out and the very first `measure()` picks
the wrong card.

---

### 3.j  Integration contract

#### Must exist in the DOM before the exit's IIFE runs

| id / selector | element | reached at | what the exit does with it |
|---|---|---|---|
| `.work` | `<section class="work">` | `document.querySelector('.work')` index.html:8208 → `sec` | toggles `is-exiting` (9196) and `is-pre` (9689); scope for every `querySelectorAll` below; `sec.style.height = TOT + 'vh'` (9595) |
| `wkExit` | `div.work__exit` | `getElementById` 9065 | writes `style.transform` per frame (9229-9232); cleared to `''` at e = 0 |
| `wkLens` | `div.work__lens` | 9066 | writes `style.filter` = `url(#wkLensFx)` / `''` (9155) |
| `wkSeed` | `div.work__seed` | 9067 | `style.visibility`, `style.clipPath`, `style.background`, class `is-hot` |
| `.price__card` (x2) | inside `#wkSeed` | `sec.querySelectorAll` 9068 → `cardEls` | `style.clipPath` per frame; cleared to `''` at e = 0 |
| `pricing` | `div.wk-anchor` | 9069 → `anchorEl` | `style.top` in `remeasure()` (9637), null-guarded |
| `wkMeta` | `div.work__meta` | 9070 | `style.translate`, `.opacity`, `.visibility`, `.filter` |
| `wkPic` | `div.work__pic` | 9071 → `scrEl` | `style.clipPath` — the shutting picture |
| `.work__grid` | LED sheet, sibling of the screen | `sec.querySelector` 9072 → `gridEl` | `style.clipPath`, `style.visibility` |
| `.work__rule` | the copy rules | `sec.querySelectorAll` 9073 → `ruleEls` | `style.translate`, `style.opacity` |
| `wkTxR`, `wkTxB` | `<feOffset>` in `#wkTextFx` | 9074-9075 | `dx` / `dy` |
| `wkTxBlur` | `<feGaussianBlur>` in `#wkTextFx` | 9076 | `stdDeviation` |
| `wkGlowA`, `wkGlowB` | glow plates | 9077 → `glowEls` | `style.opacity` (scaled by `GLOW_A = [0.4, 1]`), `style.visibility` |
| `.work__piece` (x2) | `<span>` piece-vectors | `sec.querySelectorAll` 9078 → `pieceEls` | `style.opacity`, `style.visibility` |
| `wkLensMap`, `wkLensMask` | `<feImage>` | 9132 | `href` **and** `xlink:href` (NS `http://www.w3.org/1999/xlink`) set to the generated 256x256 data URLs |
| `wkLensG`, `wkLensR`, `wkLensB` | `<feDisplacementMap>` | 9138-9140 | `scale` attribute |
| `wkLensBlur` | `<feGaussianBlur>` in `#wkLensFx` | 9141 | `stdDeviation` |
| `wkLensFx`, `wkTextFx` | `<filter>` ids | referenced by string at 9155 (lens, onto `#wkLens`) / 9171 (text, onto `#wkMeta`); the `stdDeviation` write on `wkTxBlur` is 9169 | attached / detached |
| `wkPose` | the TV wrapper | `getElementById` 8231 → `tvEl` (shared IIFE scope) | `style.opacity` per frame from `g` and `tvOut` |
| `wkScr` | `div.work__rule` (the card scroller) | 9609 → `scrollEl` | not the exit's, but named `scrollEl` and **not** `scrEl` on purpose: `var` in one function scope is ONE binding, and declaring `scrEl` twice silently pointed the exit's picture-clip at this element and the picture stopped shutting, with no error |
| `wkPrev`, `wkNext` | buttons | 9779-9780 | card nav, `goto(c)` |
| `wkSeedImg` | `img.work__seed__img` | — | **never read by any JS.** `grep -c wkSeedImg index.html` = 1 (the markup at index.html:4471). Styled by class only. |
| `prCards` | `div.price__cards` | read by the PRICING wave module at index.html:4618, not by the exit | the wave module's card wrapper |

Classes the exit toggles: `.work.is-exiting`, `.work.is-pre`, `#wkSeed.is-hot`,
`html.wk-solo`. It **reads** `html.wk-solo` at index.html:9547 to decide whether
the shift-backtick panel may open.

#### Every event listener in the cited JS range

Grepped from index.html:8959-9782 — these four `addEventListener` calls plus the one
`SY.sub()` subscription are the whole event surface. There are no pointer, wheel,
touch, scroll or visibilitychange listeners in the exit at all: the only thing that
moves it is `SY`.

| target | event | options | line | why |
|---|---|---|---|---|
| `window` (bare `addEventListener`) | `resize` | `{ passive: true }` | 9758-9761 | `remeasure(); measure();` and then **the same pair again inside one `requestAnimationFrame`** — the stale-`wkTop` guard of 3.i. Both passes are required; dropping the second re-introduces the mid-turn unpin |
| `window` (bare `addEventListener`) | `load` | `{ passive: true }` | 9767 | `remeasure(); measure();`. `remeasure()` at module time runs before web fonts and section photos settle, so `wkTop` can be hundreds of px out |
| `window` (bare `addEventListener`) | `keydown` | — (not passive; it calls `ev.preventDefault()`) | 9538-9550 | the dev panel. Opens on **SHIFT + Backquote** only, ignores it when `ev.metaKey \|\| ev.ctrlKey`, when `ev.target.tagName` is `INPUT` or `TEXTAREA`, and when `html` does not carry `wk-solo`. Plain Backquote belongs to the glass-ring panel |
| `#wkPrev`, `#wkNext` | `click` | — | 9779, 9780 | `goto(current - 1)` / `goto(current + 1)` — the card walk, not the exit, but they live in the same range and the same IIFE |
| `SY` | `SY.sub(measure)` | — | 9769 | the only per-frame driver. Not a DOM event |

Runtime-created listeners inside the dev panel (`make()`, index.html:9481-9530) are
attached to elements the panel itself creates and disappear with it: `click` on each
jump button (9512), `input` on each slider (9518), `click` on `#wx_reset` (9525).
Ship-relevant only in that `#wx_reset` also does `localStorage.removeItem(XKEY)` (9527).

**Ordering constraint, and it is load-bearing.** `remeasure()` is called **once at
module time** (index.html:9768, immediately before `SY.sub(measure)`), then on `load`,
then twice per `resize`. Nowhere else. `measure()` is called from all of those and from
`SY.sub`. Inside `measure()` the order is fixed and was read off the source line by line:
`html.wk-solo` toggle (9671) → `.work.is-pre` toggle (9689) → `setPose(eNow)` (9693)
→ the `#wkScr` scroller transform (9715) → the card branch, i.e. `show(c, true)` (9722)
or `show(…, false)` (9732) → `setExit(…)` **last** (9743). `setExit` MUST come after
`show()`, because `show()` is what publishes `lightCol` and the seam colour reads it;
the source says so in its own words at index.html:9735-9742.

**Which script tag this lives in.** The whole exit is inside the plain
`<script>` at index.html:7427, which closes at index.html:9782 — **not**
`type="module"`. It is one IIFE, `(function () {` at index.html:8207 closing `})();`
at index.html:9781, shared with the entrance, `ITEMS`, `show()`, `setPose()`, `bezier()`
and the card walk. Every `var` named in this document is in that single function scope,
which is exactly why the `scrEl` / `scrollEl` naming note in the table above matters.

#### CSS custom properties

| property | direction | where |
|---|---|---|
| `--u` | **read** — every `calc()` in the exit's CSS and every `calc()` string the JS builds (`transform`, `clip-path`, `translate`) resolves against it | defined `--u: calc(100vw / 1920)` at index.html:34; overridden to `var(--ucap)` in other scopes at 329 / 2437 / 2545. Also read **numerically** in `remeasure()` via `getComputedStyle(document.documentElement).getPropertyValue('--u')` with fallback `innerWidth / 1920` (index.html:9615-9616 and 9624-9625) |
| `--ucap` | read indirectly | `--ucap: min(1px, calc(100vw / 1920));` index.html:41 |
| `--slide` | read indirectly | per-slide inline mean colour (index.html:4367, 4373-4377); `.work__slide{background-color:var(--slide)}` index.html:1789; `show()` reads the computed `backgroundColor` into `lightCol` (index.html:8928-8929), which the seam uses |
| `--piece` | written by `show()` (index.html:8934), **not** by the exit | same colour source as the seam |

The exit **writes no custom property.** Verified: no `setProperty` call exists
anywhere in index.html:8959-9782.

#### What drives it

- `window.SY` — the page's single eased scroll value (index.html:4049-4157). Subscribed at index.html:9769 (`SY.sub(measure)`), read as `SY.y` in `measure()`. `measure()` also reads **raw** `scrollY` for the `is-pre` flip, deliberately: the sticky panel is positioned by the compositor off the real scroll offset while `SY.y` lags by design, and mixing them puts two latencies on one element.
- `docTop(el)` — the global helper at index.html:4053-4055 (`getBoundingClientRect().top + window.scrollY`), used for `wkTop`.
- `bezier(x1,y1,x2,y2)` — index.html:8257-8264, declared in the same IIFE.
- `reduced` — `matchMedia('(prefers-reduced-motion: reduce)').matches`, index.html:8252.
- `show(c, seed)` — index.html:8922-8958, publishes `lightCol`. `setExit` must run after it inside `measure()`.
- `.work__panel` — `position:sticky; top:0; height:100vh; overflow:hidden; isolation:isolate; background:#141414;` (index.html:1580-1583). It does **not** turn, so its clip stays square to the viewport and cuts the turning contents against a straight edge; and its `overflow:hidden` is what throws away the lens layer's 12.5%-a-side surplus after the filter has run.
- `.work{margin-top:-128vh}` (index.html:1576) moves the pin, therefore `wkTop`, therefore where the whole timeline including the exit sits.
- `localStorage` key `cnvrt.wkexit.v1` (`XKEY`, index.html:9023) — the dev panel's persisted overrides, read at module init into `XP` (index.html:9058-9063) with `XD` as defaults. A stale entry from a previous tuning session changes the shipped numbers.

#### What it publishes to others

- `#wkSeed`'s **inline** `style.visibility`. The PRICING iridescent wave-grid module gates its whole rAF loop on it at index.html:4904 — index.html:4901-4906 (verbatim):

```js
     The first rendered frame lands while the cards are still a hairline, so the
     .is-live fade-in (450ms) is spent by the time there is anything to see. */
  (function tick(now){
    if(seed.style.visibility==="visible" && !document.hidden) waves.forEach(w=>w(now));
    requestAnimationFrame(tick);
  })(performance.now());
```

  Reading an inline style property is a plain string lookup — no computed style, no
  forced layout — so it is free per frame. It also means the wave grid runs only
  while the turn is running or landed.
- `#wkSeed.is-hot` — the pointer-events gate for the wave grid's trail (index.html:2340-2341).
- `html.wk-solo` — written by this module at index.html:9671 (`document.documentElement.classList.toggle('wk-solo', solo)`, inside `measure()`), and consumed by CSS at index.html:393-395 (`html.wk-solo .logo, html.wk-solo .ticker, html.wk-solo .nav{opacity:0; pointer-events:none;}`) to strip the top bar back to the menu button. The exit itself also **reads** it at index.html:9547 to decide whether the shift-backtick panel may open. CORRECTION to an earlier reading of this file: the TOP NAV module does **not** read the class — index.html:12958 is only a prose mention of it inside a comment ("the same unambiguous measure the work section uses for wk-solo"), and index.html:2609 is a second comment mention. `grep -n wk-solo index.html` returns exactly 393, 394, 395, 2609, 9547, 9671, 12958 — three CSS lines, two comments, one read and one write.
- `#pricing`'s `style.top` — the scroll target for the hero side list, the top nav and the footer column.
- `.work.is-exiting` — kills the `opacity` transitions on `.work__meta` and `.work__rule` (index.html:2205-2206) so the exit's per-frame opacity writes are not smoothed against the last one, and adds `will-change:transform` to `.work__exit` (index.html:2171).

#### External dependencies

**The exit block itself has none.** No import, no CDN, no three.js — it is plain
ES5-style script inside a `<script>` (not `type="module"`), using only DOM APIs,
`canvas.toDataURL()` and SVG filter attributes.

The *content* the frame lands on brings exactly one: the PRICING wave-grid module
at index.html:4596-4908 does
`THREE = await import("https://esm.sh/three@0.185.1")` (index.html:4622), wrapped
in a `try/catch` that does `console.warn("[prwave]", e)` and returns — the cards
then stay as their flat SVG, because `.price__cv` is `opacity:0` until a frame has
rendered and `.is-live` is added (index.html:2389-2398).

#### Assets

| path | role | measured |
|---|---|---|
| `assets/img/work-seed.webp` | the picture inside the white frame, `.work__seed__img` / `#wkSeedImg` | **2688 x 1520 px**, **1,179,810 bytes**, lossy VP8 (read from the RIFF/VP8 header) |
| `assets/svg/card-top.svg` | pricing card 1 fill + 1px inside gradient stroke | 1,981 bytes |
| `assets/svg/card-top-edge.svg` | card 1 stroke, re-laid over the canvas as `.price__edge` | 1,337 bytes |
| `assets/svg/card-bot.svg` | pricing card 2 fill + stroke | 1,981 bytes |
| `assets/svg/card-bot-edge.svg` | card 2 stroke, re-laid over the canvas | 1,337 bytes |

The two lens maps are **generated at runtime** on `<canvas>` at 256x256
(`LENS_MAP = 256`, index.html:9004; `lensMaps()` 9103-9126; `lensBake()`
9129-9137) and injected as `data:` URLs. They are not files on disk.

The card squircle masks are inline `data:image/svg+xml` URLs in the stylesheet at
index.html:2399-2404, `viewBox="0 0 1096 405"` with `preserveAspectRatio="none"` —
an SVG mask scales with the element, which `clip-path:path()` in design px could
never do.

#### The exact vh budget

From index.html:9559-9595, with `ITEMS.length = 5` (index.html:8211-8228). The
four constants are quoted from source; `SEG` / `NC` / `CUM` / `TOT` are the
**evaluated** results of index.html:9585-9595, not source text:

```
ENTER = reduced ? 0 : 240      vh the TV takes to fly in
LOGOV = 90                     vh the logo card holds for
BAND  = 135                    vh per project card,  x5
EXITV = reduced ? 0 : 480      vh the turn out to pricing takes

SEG = [240, 90, 135, 135, 135, 135, 135, 480]        (8 entries)
NC  = SEG.length - 1 = 6       counted BEFORE EXITV is pushed → logo + 5 projects
CUM = [0, 240, 330, 465, 600, 735, 870, 1005, 1485]
TOT = 1485                     →  sec.style.height = '1485vh'
```

| phase | vh | share of TOT |
|---|---|---|
| entrance | 0 → 240 | 16.162% |
| logo card | 240 → 330 | 6.061% |
| cards 001-005 | 330 → 1005 | 45.455% |
| **the turn-out (this subsystem)** | **1005 → 1485** | **32.3232%** |

Inside the exit's own 480vh: 90deg lands at `e = 0.5141327`, i.e. **246.78vh** in —
near enough the middle that the segment needs no re-balancing. In device px at a
1080px-tall viewport: `wkH = 16038px`, `travel = wkH - innerHeight = 14958px`, and
the exit's 480vh maps to `480/1485 * 14958 = 4834.9px` of scroll.

`NC` is counted **before** `EXITV` is pushed onto `SEG`. It drives the card walk,
the wipe and the prev/next buttons, all of which read `SEG.length`; leaving the
exit inside that count makes the turn-out look like a seventh card and the last
card hands over to nothing half way through it.

There is **no hold segment after the turn**, so "done" is the last scroll position
of the pin. The cards stay hot as the panel scrolls away (`e` clamps to 1) but
there is no scroll room to sit and hover in. One `HOLD` pushed onto `SEG` after
`EXITV` is the whole fix if that is wanted (index.html:9358-9366).

---

### 3.k  UNVERIFIED / discrepancies found

1. **UNVERIFIED: `cornerSmoothing` on Figma `533:5504` ('new frame').** Flagged as unverified by the source itself (index.html:2217-2222, README.md:1583-1588): the node was read through codegen, which reports the radius and drops the smoothing, and the REST probe needs a token the authoring machine did not have. At 20px on a 1733px box a squircle and a circular arc are a sub-pixel apart, so it ships as a plain radius. I have no way to check it either — no Figma token in this environment.

2. **`work-seed.webp` is not a true 16:9, but the crop direction the source comment states IS correct.** index.html:2243-2244 says "object-fit:cover because the frame is 1239.228x698.760 = 1.7735 and the plate is a true 16:9 at 1.7778; a couple of rows get cropped and nothing distorts." Measured from the file's RIFF/VP8 header (`5249 4646 … 5650 3820 … 9d01 2a 800a f005`, width `0x0a80` = 2688, height `0x05f0` = 1520, file 1,179,810 bytes): **2688 x 1520 = 1.768421**, not 1.7778 — a true 16:9 at 2688 wide would be 2688 x 1512. README.md:1437 repeats "2688x1520" while calling it 16:9. So the **"true 16:9" claim is wrong**.
   The *conclusion* it draws is nevertheless right, and an earlier pass of this document got that backwards. Work it through: the plate is 1.768421, the frame is 1239.228/698.760 = 1.773467, so the plate is **narrower in aspect** — i.e. relatively taller. `object-fit:cover` uses `scale = max(boxW/imgW, boxH/imgH)`; here `boxW/imgW = 1239.228/2688 = 0.4610223` beats `boxH/imgH = 698.760/1520 = 0.4597105`, so the fit is **width-driven** and the rendered height is `1520 * 0.4610223 = 700.754` design px against a 698.760 box. **1.994 design px of height overflows — so cover crops ROWS (top and bottom), about 4.3 source rows in total, ~2.2 each edge.** "A couple of rows get cropped" is accurate to the pixel; only the "1.7778 / true 16:9" arithmetic that motivates it is not. (Had the plate actually been 16:9 the fit would have been height-driven and it would have cropped columns instead — the comment's reason and its answer disagree, and the answer is the one that matches the file.)

3. **The stylesheet's default `clip-path` on `.work__seed` differs from the JS's own `g = 0` write by 0.001%.** CSS is `inset(10.897% 49.918% 14.891% 49.967%)` (index.html:2234); recomputing from `BORN`/`SEED` with the JS's own `toFixed(3)` gives `10.897 / 49.917 / 14.890 / 49.967`. About 0.012 design px on two edges. Harmless — the JS overwrites on the first exit frame — but the two are not identical and neither source says so.

4. **Under `prefers-reduced-motion: reduce` the pricing section is never shown at all.** `EXITV = 0` (index.html:9562) makes `measure()` call `setExit(0)` unconditionally (index.html:9743), which takes the hand-back branch and leaves `#wkSeed` at its CSS `visibility:hidden` (index.html:2235). Every write to `seedEl.style.visibility` in the whole file lives inside `setExit` (index.html:9199, 9303, 9372), and the only one that sets `'visible'` is 9303, inside the `open <= SEAM_OPEN` branch that `e = 0` can never reach. So the white frame, the plate and both pricing cards do not appear, the wave module's rAF gate never opens, and `#pricing` resolves to `top: max(0, wkH - innerHeight)` of a 765vh section that simply ends on card 005. This follows directly from the code; it is not recorded as an intended consequence in index.html or README.md.

5. **`.work__seed` carries `aria-hidden="true"`** (index.html:4470). Since the pricing cards are its children, the entire pricing content is hidden from assistive technology permanently. Pair it with `.work__seed{pointer-events:none}` (index.html:2236), which `.is-hot` takes back only for `.price__card`.

6. **`#wkSeedImg` is a declared id with no reader.** `grep -c wkSeedImg index.html` = 1. Not a defect, but nothing in the contract depends on it.


## 4. FOOTER — the entire HUD interaction flow

The footer is one `100vh` section, `#contact` / `.ftr`, background `#141414`,
`overflow:hidden`, `isolation:isolate`. Three independent things live in it:

1. **`.ftr__stars`** — an opaque `<canvas>` at `inset:0` running a three.js
   `RawShaderMaterial` starfield (one instanced draw call). It paints the
   ground; nothing else in the section paints a background.
2. **`.ftr__lens`** — a transparent `<canvas>` at `inset:0`,
   `pointer-events:none`, running a raw-WebGL barrel-lens shader that projects
   **two** HUD plates (rest 455:4267, full 455:4528). There is no flat DOM copy
   of either HUD.
3. **`.ftr__col` + `.ftr__meta`** — the type. All of it evacuates when the HUD
   arms.

Two coordinate systems, deliberately:

| | measured in | source |
|---|---|---|
| starfield + HUD reticle | fractions of the **canvas rect** (`r.width`,`r.height`) | index.html:6916-6917, 5241-5251 |
| all type + the CTA | `--u` re-declared as `--ucap` = `min(1px, 100vw/1920)` | index.html:2437, 2545, 41 |

---

### 4.1 The state machine (corrected against source)

The guessed flow in the brief is wrong in four places, and this is the actual
machine read out of index.html:6695-7021 and index.html:5089-5295:

* **There is no scroll input.** `window.SY` does not drive the footer HUD at
  all. The only scroll-derived thing in this area is `html.past-top`
  (index.html:4148-4156), which hides `.logo` / `.nav` using the *same* CSS
  rules `body.hud-open` uses. The HUD itself is pointer/focus only.
* **There is no separate "reticle tracks" state.** Yaw tracking runs
  *continuously* off `pointermove` on the whole section, but it is multiplied
  by the smoothstepped open value `o`, so at rest it contributes exactly zero
  (index.html:7012, 6927-6928).
* **"Arm" and "hyperwarp" are the same state.** One boolean (`ctaHot` in the
  lens, `hot` in the starfield) drives both the lens over-drive and the star
  speed ramp. They are two modules reading the same DOM events, not a sequence.
* **There is no fire/click state.** `#ftrCta` is a plain
  `<a href="#book">`; no `click` handler exists anywhere for it. "Fire" is
  ordinary anchor navigation.

The real machine has **two independent scalars** and one 2-vector, all eased
per-frame with `1 - exp(-dt/τ)` (framerate-independent), plus a third scalar in
the starfield module that mirrors the second:

| signal | type | source event | lives in |
|---|---|---|---|
| `zoneHot` | bool | `pointerenter`/`pointerleave` on `#ftrZone`, plus capture-phase `focus`/`blur` | lens, index.html:6737-6750 |
| `ctaHot` | bool | `pointerenter`/`pointerleave`/`focus`/`blur` on `#ftrCta` (capture) | lens, index.html:6751 |
| `hot` | bool | `pointerenter`/`pointerleave`/`focus`/`blur` on `#ftrCta` (bubble) | starfield, index.html:5265-5270 |
| `aimX`,`aimY` | float −1..1 | `pointermove` on `#contact`, normalised about the section centre | lens, index.html:6893-6898 |

Ordered states:

**S0 — REST.** `zoneHot=false`, `ctaHot=false`. `open→0`, `warp→0`, yaw scaled
to zero. One draw: the REST plate at `fade = max(0, 1-o*1.45) = 1`,
`reveal = 9.0` (so the wipe term `rv` is 1 everywhere), `ring = 0.0`,
`scale = 1 + 0.07*o = 1`. The FULL plate's `fade = min(1, o*1.25) = 0`, which
trips `if(!p.ready||fade<=0.004) return;` — the pass is skipped entirely.
Starfield at `speed = CALM = 4.5`, `uStreak = 0`, `uWarp = 0`; head and tail of
the capsule SDF coincide and every star is a circle.

**S1 — OPENING** (entered by `pointerenter` on `#ftrZone`, or by anything inside
the zone taking focus — the listener is registered with `useCapture=true`).
Two things happen on the same tick:

* *Synchronously, in the event handler*: `sec.classList.toggle('is-open', true)`
  and `document.body.classList.toggle('hud-open', true)`. The CSS evacuation
  (§4.8) runs on its own curves from here; it is never sampled off the shader.
* *Per-frame*: `open += (1-open) * (1-exp(-dt/0.24))`. Then
  `o = open*open*(3-2*open)`.

Inside the ramp:
* REST fade `max(0, 1-1.45o)` hits 0 at **o = 0.68966**; after that the REST
  pass is skipped.
* FULL fade `min(1, 1.25o)` reaches 1 at **o = 0.8**.
* FULL `uReveal = o*2.05` sweeps 0 → 2.05. In the shader
  `rv = 1 - smoothstep(uReveal-0.12, uReveal, rnw)` with `rnw = |c|/uRC`, so the
  visible disc grows outward from the optical axis with a 0.12-wide soft front.
  `if(rv<=0.002) discard;`
* FULL `uRing = 0.95*sin(π*clamp(o,0,1))` — peaks at **0.95 at o = 0.5**, back to
  0 at o = 1. In the shader
  `ring = 1.0 + uRing*exp(-pow((rnw-uReveal)*13.0, 2.0))`, a Gaussian flare
  riding the wipe front.
* FULL `uScale = 1 + 0.05*(1-o)` settles 1.05 → 1.00 (lands inward).
  REST `uScale = 1 + 0.07*o` pushes 1.00 → 1.07 (outgoing plate pushed out).

**S2 — OPEN.** `open ≈ 1`, `o ≈ 1`. Single draw: FULL only. Yaw is now at full
weight (`yx = yawX*o`).

**S3 — ARMED / HYPERWARP** (entered by `pointerenter` on `#ftrCta`, which is a
*child* of `#ftrZone`, so crossing onto it cannot fire `pointerleave` on the
zone). Both modules ramp with `τ = 0.30s`:

* Lens: every optical uniform is multiplied — see the table in §4.2.
* Starfield: `w = warp*warp*(3-2*warp)`,
  `speed = 4.5 + (75-4.5)*pow(w,1.7)` → **75**,
  `uStreak = speed*0.045*pow(w,1.6)` → **3.375** world units,
  `uWarp = w` → 1.

**S4 — RELAX** (`pointerleave`/`blur` on `#ftrCta`, cursor still in the zone).
`warp → 0` with `τ = 0.62s` in both modules. `open` stays 1.

**S5 — CLOSE** (`pointerleave`/`blur` on `#ftrZone`). Classes are removed
synchronously, so the type settles back on the *slower* base transition
(`.34s`/`.62s`, delay `.12s`) rather than the open state's compressed one.
`open → 0` with `τ = 0.40s`. Both `open` and `warp` are asymmetric on purpose:
snap in, relax out.

**FIRE** — plain navigation. `<a class="btn-contact btn-contact--ftr"
href="#book" id="ftrCta">`. No handler. On `mouseenter`/`focus` the label also
runs a 520 ms character scramble (§4.9.2).

Note what that navigation actually does today: **there is no `id="book"` and no
`name="book"` anywhere in index.html.** Clicking BOOK A CALL writes `#book` onto
the URL and scrolls nowhere; the page stays exactly where it is, which — since
the footer is the last section — is indistinguishable from "nothing happened".
Whatever ships this section for real has to either add the `#book` target or
change the href. (Fact checked by grep over the whole file; intent unknown.)

A frame that changes nothing costs nothing: `dirty` gates the whole draw
(index.html:6996-6997), and it is only set by the two `bind()` callbacks, the
`pointermove` handler, the `IntersectionObserver`, `resize`, texture load, and
the per-frame test that any of `open`/`warp`/`yaw` moved more than its epsilon.

---

### 4.2 Exact numeric targets, per state

**Frozen lens control values** (index.html:6731 — the tuning panel that set
these is gone; the keys are still the control names):

```js
  var st={a:60, b:0, th:13, bl:65, ca:56, sp:36, gw:95, op:65};
```

(the source line carries no key legend; for reference the keys map
`a`=FOV, `b`=corner/k2, `th`=threshold, `bl`=blur, `ca`=chroma, `sp`=split,
`gw`=glow, `op`=opacity — that mapping is inferred from how each key is used at
index.html:6930-6962, it is not written down in the source.)

Derived uniforms (index.html:6930-6963). `warp` is the eased CTA scalar:

| uniform | expression | at warp = 0 | at warp = 1 |
|---|---|---|---|
| `uK1` | `(st.a/100)*0.34*(1+warp*0.55)` | 0.204 | 0.3162 |
| `uK2` | `(st.b/100)*0.14*(1+warp*0.55)` | 0 | 0 |
| `uR2Max` | `k2>1e-6 ? (-k1+sqrt(k1*k1+12*k2))/(6*k2) : (k1>1e-6 ? 1/k1 : 1e9)` | 4.90196 | 3.16256 |
| `uEdge` | `1 + k1*rc2 + k2*rc2*rc2`, `rc2 = 1+(fh/fw)^2` | aspect-dependent | aspect-dependent |
| `uRC` | `sqrt(rc2)` | aspect-dependent | aspect-dependent |
| `uNorm` | `fw*0.5` (r = 1 at the frame's left/right edge) | — | — |
| `uBlur` | `(st.bl/100)*2.4*(1+warp*0.35)` | 1.56 | 2.106 |
| `uCA` | `(st.ca/100)*0.008*(1+warp*0.8)` | 0.00448 | 0.008064 |
| `uSplit` | `(st.sp/100)*0.016*(1+warp*0.8)` | 0.00576 | 0.010368 |
| `uFall` | `pow(st.th/100,1.4)*18` | 1.03465 | 1.03465 (no warp term) |
| `uGlow` | `(st.gw/100)*1.35*(1+warp*0.45)` | 1.2825 | 1.85963 |
| `uGlowLod` | literal `4.2` | 4.2 | 4.2 |
| `uOpacity` | `st.op/100` | 0.65 | 0.65 |

Per-plate draw arguments (index.html:7013-7017), `o = smoothstep(open)`:

| | `fade` | `reveal` | `ring` | `scale` |
|---|---|---|---|---|
| REST | `max(0, 1 - o*1.45)` | `9.0` | `0.0` | `1 + 0.07*o` |
| FULL | `min(1, o*1.25)` | `o*2.05` | `0.95*sin(pi*clamp(o,0,1))` | `1 + 0.05*(1-o)` |

Skip threshold: `fade <= 0.004`. Shader discards: `rv <= 0.002`, `m <= 0.003`.

**Yaw** (index.html:6927-6928). Both terms use `fw` (frame *width*) on both
axes:

```js
    cx+=yx*fw*0.0491; cy+=yy*fw*0.0491;
    fx+=yx*fw*0.0112; fy+=yy*fw*0.0112;
```

**Damping coefficients** (all `x += (target-x)*(1-exp(-dt/tau))`, `dt` clamped
to `0.05`):

| scalar | tau rising | tau falling | epsilon that re-dirties |
|---|---|---|---|
| lens `open` | 0.24 s | 0.40 s | 0.0004 |
| lens `warp` | 0.30 s | 0.62 s | 0.0004 |
| lens `yawX`/`yawY` | 0.17 s | 0.17 s | 0.0006 |
| starfield `warp` | 0.30 s | 0.62 s | n/a (always redraws in view) |

**Screen-relative plate boxes** (index.html:6916-6917). Design boxes are
`REST [46,68,1839,976]` and `FULL [35.5,63,1849,954]` in the 1920x1080 frame:

```js
    var fx=(b[0]/1920)*r.width*dpr,  fy=(b[1]/1080)*r.height*dpr;
    var fw=(b[2]/1920)*r.width*dpr,  fh=(b[3]/1080)*r.height*dpr;
```

It **stretches** rather than scaling uniformly — non-16:9 windows widen or
narrow the marks. That is the documented call.

**Plate texture geometry** (index.html:6849-6851), `RW = 2560`,
`PAD = round(2560*0.06) = 154`, `DW = 2560 - 2*154 = 2252`:

| plate | design box | DW x DH | full texture RW x RH |
|---|---|---|---|
| REST | 1839 x 976 @ (46,68) | 2252 x 1195 | 2560 x 1503 |
| FULL | 1849 x 954 @ (35.5,63) | 2252 x 1162 | 2560 x 1470 |

`uFrame` describes the **padded** plate, with the pad converted per-axis
because the frame can stretch independently:
`pdx = PAD*(fw/DW)`, `pdy = PAD*(fh/DH)`, then
`gl.uniform4f(U.uFrame, fx-pdx, fy-pdy, fw+2*pdx, fh+2*pdy)`.

**Starfield constants** (index.html:5126-5131):

```js
  const DEPTH=60, NEAR=1.0, FOCAL=900, SPREAD=2.6;
  /* CALM is a drift — ~13s to cross the field. WARP is ~17x that. SHUTTER is
     the exposure a streak stands for: 45ms of travel drawn at once. Longer
     than this and the streaks run the full width of the screen and the whole
     footer turns into a white starburst with the CTA lost inside it. */
  const CALM=4.5, WARP=75, SHUTTER=0.045;
```

| quantity | value / expression |
|---|---|
| star count `N` | `clamp(round(innerWidth*innerHeight/1450), 700, 2600)` |
| initial position | `x = rand(-1,1)*2.6*2.0`, `y = rand(-1,1)*2.6`, `z = rand()*60` |
| depth recycle | `zc = uDepth - mod(aPos.z + uDist, uDepth)` — far to near, free |
| `uRadius` | 0.038, then `clamp(uRadius*(0.45+aRnd)*(focal/zh), 0.32*uScl, 1.9*uScl)` |
| `uScl` | `max(r.width/1920, r.height/1080)` — **max**, so the field reaches an ultrawide's corners |
| streak length cap | `min(len, 420.0*uScl)` screen px |
| quad growth | `ex = len*0.5 + r + 1.0`, `ey = r + 1.0` (1 px AA margin) |
| brightness | `vA = pow(t,2.0)*(0.35+0.65*aRnd)*(1.0+uWarp*0.5)/(1.0+len*0.0035/uScl)`, `t = 1.0 - zc/uDepth` |
| speed ramp | `w = warp*warp*(3.0-2.0*warp)`; `speed = 4.5 + 70.5*pow(w,1.7)` |
| streak ramp | `uStreak = speed*0.045*pow(w,1.6)` -> 3.375 at full warp |
| distance accum | `dist = (dist + speed*dt) % 60` (mod keeps float precision) |
| clear | `renderer.setClearColor(0x141414, 1)`, `alpha:false`, `antialias:false` |
| pixel ratio | `min(2, devicePixelRatio\|\|1)` |
| edge AA | `a = 1.0 - smoothstep(vR-0.75, vR+0.35, d)`; `discard` if `a <= 0.002` |
| blending | `THREE.AdditiveBlending`, `depthTest:false`, `depthWrite:false`, `transparent:true` |

`CALM = 4.5` over `DEPTH = 60` is ~13 s to cross the field; `WARP = 75` is
~17x that. `SHUTTER = 0.045` is the exposure a streak stands for — 45 ms of
travel drawn at once.

Lens canvas sizing: `dpr = min(2, devicePixelRatio||1)`; the backing store is
re-specced only when the rect moves by more than 0.5 px on either axis
(index.html:6885, 6989-6994).

---

### 4.3 FULL CSS — index.html:2408-2669

**Source: index.html:2408-2669 — verbatim.**

```css
/* =====================================================================
   FOOTER — Figma 527:4652 "footer new" (1920x1080 frame, #141414, clips)

   Two coordinate systems live in this section, on purpose:

   * THE INSTRUMENT (starfield + HUD reticle) is SCREEN-RELATIVE. Its boxes
     are fractions of the viewport, so on a 32" panel the reticle grows to
     frame the whole screen instead of sitting in the middle at design size.
     Nothing here reads `--u`; the two canvases are inset:0 and the GL
     modules derive every box from the canvas rect.
   * THE TYPE is CAPPED. `--u` is re-declared on .ftr as `--ucap`
     (= min(1px, 100vw/1920)), so below a 1920 viewport every glyph scales
     down with the design exactly as it always has, and above it the column
     stops at its 1400 design width rather than growing to 20px letters
     rendered at 40. That is the whole point of the split: bigger instrument,
     same readable column.

   Vertical placement follows the same split. The strapline is a PERCENTAGE
   of the section because it belongs to the reticle and has to track it at
   any aspect. The link columns, the wordmark and the metadata are anchored
   to the BOTTOM in capped units, because they are a block of type sitting on
   the bottom edge — and because a percentage plus a capped height overflows
   a short viewport, which is the trap this file has already fallen into
   twice (see "Watch out" in the layout section of the README).
   ===================================================================== */
.ftr{
  position:relative; height:100vh; overflow:hidden; background:#141414;
  isolation:isolate;
  /* every DOM child of the footer measures in the CAPPED unit */
  --u: var(--ucap);
}
/* The starfield owns the whole plate and is the only thing that paints the
   ground; everything else rides above it. Opaque (clears to the frame fill)
   rather than alpha — additive star sprites want something to add onto, and it
   saves the compositor a transparent layer the size of the viewport. */
.ftr__stars{position:absolute; inset:0; width:100%; height:100%; display:block;}
/* Both HUD states exist only as the warped render — there is no flat copy in
   the DOM. The lens derives their boxes from the CANVAS rect and the design
   fractions, which is what makes the reticle screen-relative. */
.ftr__lens{position:absolute; inset:0; width:100%; height:100%; display:block; pointer-events:none;}

/* ---- the 1400 column ----
   1400 is the design's own content width: the CNVRTLABS wordmark is 1391.1
   wide and centred on 960, and FIND US ON sits on its left edge at x=260.
   Everything that is type is positioned inside this box at (designX - 260). */
.ftr__col{
  position:absolute; left:50%; top:0;
  width:calc(1400 * var(--u)); height:100%;
  margin-left:calc(-700 * var(--u));
  pointer-events:none;                 /* only the links themselves take hits */
}
.ftr__col a{pointer-events:auto;}
/* ...and back off again while the HUD is armed. An explicit `auto` on a
   descendant is STILL a hit target when an ancestor computes to `none`, so the
   `pointer-events:none` in the evacuation block below never reaches these
   anchors — it only ever applied to their wrapper. Without this rule the six
   links stay clickable at opacity 0: tabbing onto BOOK A CALL arms the state
   through the zone's capture-phase focus listener, leaving the pointer free to
   click a link that is no longer visible. */
.ftr.is-open .ftr__col a{pointer-events:none;}

/* 564:7312 — PP NeueBit Bold 20/14.28, ls 1.2, white. The first 16 characters
   carry a fill override at 60%, so "DONT JUST SHIP," is dimmed and "SURGE."
   is not — one text node in Figma, two spans here. */
.ftr__strap{
  position:absolute; left:calc(610 * var(--u)); top:22.2222%;
  height:calc(14 * var(--u)); white-space:nowrap;
  font:700 calc(20 * var(--u))/calc(14.2822 * var(--u)) 'PP NeueBit',monospace;
  letter-spacing:calc(1.2 * var(--u));
  color:#fff;
}
.ftr__strap span{opacity:.6;}

/* 564:7309 (FIND US ON, 83x76 @ 260,727) and 564:7307 (JUMP TO, 96x104 @
   1435,713). Both bottom-anchored: 1080 - 803 = 277 and 1080 - 817 = 263. */
.ftr__grp{position:absolute;}
.ftr__grp--find{left:0;                    bottom:calc(277 * var(--u)); width:calc(83 * var(--u)); height:calc(76  * var(--u));}
.ftr__grp--jump{left:calc(1175 * var(--u)); bottom:calc(263 * var(--u)); width:calc(96 * var(--u)); height:calc(104 * var(--u));}
.ftr__grp-h,
.ftr__lnk{
  position:absolute; left:0; height:calc(14 * var(--u)); white-space:nowrap;
  font:700 calc(20 * var(--u))/calc(14.2822 * var(--u)) 'PP NeueBit',monospace;
  letter-spacing:calc(1.2 * var(--u));
  color:#fff; text-decoration:none;
}
.ftr__grp-h{top:0; opacity:.5;}
/* 34 to the first row, then a flat 28 step — straight off the Figma frames */
.ftr__lnk:nth-of-type(1){top:calc(34 * var(--u));}
.ftr__lnk:nth-of-type(2){top:calc(62 * var(--u));}
.ftr__lnk:nth-of-type(3){top:calc(90 * var(--u));}
/* the links are the only hoverable type down here, so they get the same
   bracket-less brighten the deck buttons use rather than an underline */
.ftr__lnk{transition:opacity .18s var(--ease), letter-spacing .18s var(--ease);}
.ftr__lnk:hover,
.ftr__lnk:focus-visible{opacity:.62; letter-spacing:calc(1.9 * var(--u));}

/* 564:7310 — 1391.1x185.4 @ (263.2,870.6), i.e. 3.2 into the column and 24
   off the bottom. The SVG carries its own #FFF1E9 fill and its own 0.7 group
   opacity, so it needs neither here. */
.ftr__mark{
  position:absolute; left:calc(3.2 * var(--u)); bottom:calc(24 * var(--u));
  width:calc(1391.1 * var(--u)); height:calc(185.4 * var(--u));
  display:block;
}

/* 535:5617 / 535:5618 — pinned to the VIEWPORT edges at 24, not to the column:
   in the design they sit at x=24 and x=1896 of the 1920 frame. Same bottom
   line as the wordmark (1056). */
.ftr__meta{
  position:absolute; bottom:calc(24 * var(--u)); height:calc(14 * var(--u));
  font:700 calc(20 * var(--u))/calc(14.2822 * var(--u)) 'PP NeueBit',monospace;
  letter-spacing:calc(1.2 * var(--u));
  color:#fff; white-space:nowrap;
}
/* --l dims as a whole node (Figma layer opacity 0.5); --r dims per CHARACTER,
   so the span carries it and the emoji is left alone. */
.ftr__meta--l{left:calc(24 * var(--u));  opacity:.5;}
.ftr__meta--r{right:calc(24 * var(--u));}
.ftr__meta--r span{opacity:.5;}

/* 527:4653 — the 670x393 hit area. The red 10% rect in Figma is a HIT AREA,
   not artwork, so it paints nothing.

   Expressed as a PERCENTAGE of the section rather than in design px, because
   the reticle it arms now stretches to fill the viewport: leave the trigger
   in capped design units and on a wide panel you would be arming the HUD from
   a box that no longer sits under anything that is drawn.

   The CTA lives inside it on purpose: as a child it cannot fire pointerleave
   on the way in, which an overlapping sibling would do every time the cursor
   crossed onto the button. */
.ftr__zone{
  position:absolute;
  left:32.5%;         /*  624 / 1920 */
  top:31.2037%;       /*  337 / 1080 */
  width:34.8958%;     /*  670 / 1920 */
  height:36.3889%;    /*  393 / 1080 */
  --u: var(--ucap);   /* the button inside is type, so it stays capped */
}

/* ---- the evacuation ----
   Everything leaves along the axis it sits on, so the screen reads as being
   cleared by the HUD rather than as a set of elements fading out together:
   the strapline lifts, the bottom block sinks, and both blur as they go.
   Staggered so the eye follows the sweep. Reverse (settling back in) is
   slower — a HUD snaps to alert and relaxes out of it. */
.ftr__strap, .ftr__grp, .ftr__mark, .ftr__meta{
  transition:opacity .34s var(--ease) .12s,
             transform .62s var(--expo) .12s,
             filter .34s var(--ease) .12s;
}
.ftr.is-open .ftr__strap,
.ftr.is-open .ftr__grp,
.ftr.is-open .ftr__mark,
.ftr.is-open .ftr__meta{
  opacity:0; filter:blur(calc(4 * var(--u)));
  transition-delay:0s, 0s, 0s;
  transition-duration:.26s, .44s, .26s;
  pointer-events:none;
}
.ftr.is-open .ftr__strap{transform:translateY(calc(-58 * var(--u)));}
.ftr.is-open .ftr__grp  {transform:translateY(calc(34 * var(--u)));}
.ftr.is-open .ftr__mark {transform:translateY(calc(46 * var(--u)));}
.ftr.is-open .ftr__meta {transform:translateY(calc(26 * var(--u)));}
/* stagger, so the block peels away left to right and the mark goes last */
.ftr.is-open .ftr__grp--jump{transition-delay:.03s;}
.ftr.is-open .ftr__mark     {transition-delay:.06s;}
.ftr.is-open .ftr__meta--r  {transition-delay:.06s;}

/* ---- the shared chrome clears out with it ----
   The logo and nav are position:fixed inside .chrome, which is a SIBLING of
   the footer — no descendant selector can reach them from .ftr.is-open, so the
   state is mirrored onto <body>.
   Both leave toward the edge they are pinned to, on the same curves as the
   footer's own furniture, so the whole screen reads as being cleared by one
   motion. (The agent bar used to sink out of the bottom-right on this same
   beat; it is cut for v1.) */
.logo, .nav{
  transition:opacity .34s var(--ease) .12s,
             transform .62s var(--expo) .12s,
             filter .34s var(--ease) .12s;
}
/* ---- and they belong to the hero's RESTING state, nothing else ----
   The mark and the DECK/CONTACT pair are in the design at the top of the hero
   and in no section after it. They were fixed and shared by the whole page,
   which put them over the footer - where the design has nothing at all - and
   the only thing that took them away there was the HUD opening.

   So they now leave on the first real scroll and come back only at the top.
   html.past-top is written by the module under SY.

   It reuses hud-open's exit exactly - rise, blur, fade, on hud-open's shorter
   durations - so the two states cannot drift into two different gestures, and
   a scroll that happens to open the HUD does not fight itself.

   HYSTERESIS, not a single threshold: leaves above 24px and only returns below
   4. One threshold sitting at the boundary flickers a 260ms fade on every
   trackpad twitch.

   THE MENU TRIANGLE IS NOT IN HERE. It is the side nav's only trigger, so
   hiding it strands that navigation - the same reason the work section's own
   wk-solo strips back TO the menu button rather than past it. The ticker is
   left alone too; it keeps whatever it did before. */
body.hud-open .logo,
body.hud-open .nav,
html.past-top .logo,
html.past-top .nav{
  opacity:0; filter:blur(calc(3 * var(--u)));
  transition-duration:.26s, .44s, .26s;
  transition-delay:0s, 0s, 0s;
  pointer-events:none;                  /* nothing invisible stays clickable */
}
body.hud-open .logo,
html.past-top .logo{transform:translateY(calc(-26 * var(--u)));}
body.hud-open .nav,
html.past-top .nav {transform:translateY(calc(-26 * var(--u))); transition-delay:.04s, .04s, .04s;}


/* 527:4654 — 113x24, dead centre of the design frame (960.5, 540). It centres
   on the ZONE rather than carrying a design offset, because the zone is now a
   viewport fraction and the button is not.

   No transform may go on .btn-contact itself — that would make it a stacking
   context and wall the screen-blended glow layers off from the backdrop (see
   the base rules) — so the centring is done with a negative margin.

   Same union component as the nav button (identical path), so it inherits the
   whole glow stack; only the box, the label and the face gradient id differ. */
.btn-contact--ftr{
  /* Centred on the FRAME, not on the zone — Figma puts the button's centre at
     (960.5, 540) of the 1920x1080 frame while the zone's own centre is
     (959, 533.5), so centring it in its parent would sit it 6.5 high. These
     two percentages are that frame centre re-expressed in the zone's box:
        (960.5 - 624) / 670   and   (540 - 337) / 393
     which is the only way to say "centre of the viewport" from inside a child
     whose box is itself a viewport fraction.

     No transform may go on .btn-contact itself — that would make it a stacking
     context and wall the screen-blended glow layers off from the backdrop (see
     the base rules) — so the half-size correction is a negative margin. */
  left:50.2239%; top:51.6539%;
  margin-left:calc(-56.5 * var(--u));
  margin-top:calc(-12 * var(--u));
  width:calc(113 * var(--u));
}
/* 527:4664 — Semibold 16/24, ls 0.96 (=.06em), x=8 inside the frame */
.btn-contact--ftr .btn-contact__label{
  left:calc(8 * var(--u)); width:calc(97 * var(--u)); font-weight:600;
}
#gBookFace .cf-a{stop-color:#FF4208; stop-opacity:.27;
  transition:stop-color .18s var(--ease), stop-opacity .18s var(--ease);}
#gBookFace .cf-b{stop-color:#FF5A27; stop-opacity:.8;
  transition:stop-color .18s var(--ease), stop-opacity .18s var(--ease);}
.btn-contact--ftr:hover #gBookFace .cf-a,
.btn-contact--ftr:focus-visible #gBookFace .cf-a{stop-opacity:.7;}
.btn-contact--ftr:hover #gBookFace .cf-b,
.btn-contact--ftr:focus-visible #gBookFace .cf-b{stop-color:#FF4027; stop-opacity:1;}

@media (prefers-reduced-motion: reduce){
  *{transition-duration:.01ms !important; animation-duration:.01ms !important}
}

```

Notes on what is load-bearing in that block:

* `.ftr` re-declares `--u: var(--ucap)` for the whole subtree; `.ftr__zone`
  re-declares it again (it is a positioned descendant whose own child, the CTA,
  is type).
* `.ftr.is-open .ftr__col a{pointer-events:none;}` is a separate rule and is
  required: `.ftr__col a{pointer-events:auto}` beats the `pointer-events:none`
  in the evacuation block, which only ever applied to the wrapper. Without it
  the six links stay clickable at opacity 0 — tab onto BOOK A CALL, the zone's
  capture-phase `focus` listener arms the HUD, and the pointer is free to click
  an invisible link.
* `.ftr__zone` is a percentage box (`32.5% / 31.2037% / 34.8958% / 36.3889%` =
  `624/1920`, `337/1080`, `670/1920`, `393/1080`) because the reticle it arms is
  now viewport-relative.
* `.btn-contact--ftr` is centred on the **frame**, not on its parent:
  `left:50.2239%` = `(960.5-624)/670`, `top:51.6539%` = `(540-337)/393`, with
  `margin-left:calc(-56.5 * var(--u))` / `margin-top:calc(-12 * var(--u))` for
  the half-size correction. A `transform` is forbidden here — it would make
  `.btn-contact` a stacking context and wall the `mix-blend-mode:screen` glow
  layers off from the backdrop.
* The `@media (prefers-reduced-motion: reduce)` rule at the end of the block is
  global (`*`), not footer-scoped.

---

### 4.4 FULL HTML — index.html:5017-5088

**Source: index.html:5017-5088 — verbatim.**

```html
<section class="ftr" id="contact">
  <canvas class="ftr__stars" aria-hidden="true"></canvas>
  <!-- both HUD states, bent through a lens so they read as projected on curved
       cockpit glass rather than drawn flat. Both canvases are inset:0 and the
       modules size everything off the CANVAS rect, which is what makes the
       instrument screen-relative. -->
  <canvas class="ftr__lens" aria-hidden="true"></canvas>

  <!-- 527:4652 — every piece of type lives in one 1400-wide centred column.
       All of it evacuates when the reticle arms. -->
  <div class="ftr__col">

    <!-- 564:7312 — one Figma text node; the first 16 characters carry a 60%
         fill override, which is the span. -->
    <div class="ftr__strap"><span>DONT JUST SHIP,</span> SURGE.</div>

    <!-- 564:7309 -->
    <div class="ftr__grp ftr__grp--find">
      <div class="ftr__grp-h">FIND US ON</div>
      <a class="ftr__lnk" href="https://linkedin.com" target="_blank" rel="noopener">LINKEDIN</a>
      <a class="ftr__lnk" href="https://x.com" target="_blank" rel="noopener">X</a>
    </div>

    <!-- 564:7307 -->
    <div class="ftr__grp ftr__grp--jump">
      <div class="ftr__grp-h">JUMP TO</div>
      <a class="ftr__lnk" href="#pricing">&gt; PRICING</a>
      <a class="ftr__lnk" href="#work">&gt;WORK</a>
      <a class="ftr__lnk" href="#offerings">&gt;OFFERINGS</a>
    </div>

    <!-- 564:7310 — the dotted wordmark. The SVG carries its own #FFF1E9 fill
         and its own 0.7 group opacity. -->
    <img class="ftr__mark" src="assets/svg/ftr-wordmark.svg" alt="CNVRTLABS"
         width="1392" height="186" loading="lazy" decoding="async">

  </div>

  <!-- 535:5617 / 535:5618 — pinned to the viewport edges, not to the column -->
  <div class="ftr__meta ftr__meta--l">CNVRTLABS 2026</div>
  <!-- 535:5618 — the 13 characters "BASED IN BLR " carry a 50% fill override
       and the sunflower does NOT, so the emoji stays full colour. Same
       per-character trick as the strapline; measured off Figma's own render at
       138 luma for the text against 205 for the flower. -->
  <div class="ftr__meta ftr__meta--r"><span>BASED IN BLR </span>🌻</div>

  <!-- 527:4653 — hit area only, paints nothing. Entering it swaps the footer
       into the HUD state; the CTA sits inside so the button never breaks it. -->
  <div class="ftr__zone" id="ftrZone">
    <!-- same component as the nav CONTACT button (identical union path), so the
         glow stack, backdrop blur and lift all come for free; the face gradient
         needs its own id because ids cannot repeat -->
    <a class="btn-contact btn-contact--ftr" href="#book" id="ftrCta">
      <img class="btn-contact__shape btn-contact__shape--g1" src="assets/svg/contact-union.svg" alt="" width="111" height="32" aria-hidden="true">
      <img class="btn-contact__shape btn-contact__shape--g2" src="assets/svg/contact-union.svg" alt="" width="111" height="32" aria-hidden="true">
      <span class="btn-contact__backdrop" aria-hidden="true"></span>
      <svg class="btn-contact__shape" viewBox="0 0 111 32" fill="none" aria-hidden="true" focusable="false">
        <path d="M109.946 5.07625C110.302 5.44833 110.5 5.94302 110.5 6.4575V26.5015C110.5 27.605 109.606 28.5 108.503 28.5015L46.6112 28.5892C46.0045 28.59 45.4309 28.8663 45.052 29.3402L44.6005 29.9049C44.221 30.3796 43.6462 30.6559 43.0384 30.6559H3.82843C3.29799 30.6559 2.78929 30.4452 2.41421 30.0702L1.10243 28.7584C1.03624 28.6922 0.946398 28.6551 0.852779 28.6553C0.658056 28.6556 0.5 28.4979 0.5 28.3032V2.65296C0.5 1.54956 1.39361 0.654609 2.49701 0.652958L104.718 0.500002C105.265 0.499183 105.789 0.72282 106.167 1.11876L109.946 5.07625Z"
              fill="url(#gBookFace)" stroke="#FF4208" stroke-opacity="0.4" stroke-width="1"/>
        <defs>
          <linearGradient id="gBookFace" x1="0.5" y1="15.578" x2="110.5" y2="15.578" gradientUnits="userSpaceOnUse">
            <stop class="cf-a"/>
            <stop class="cf-b" offset="1"/>
          </linearGradient>
        </defs>
      </svg>
      <span class="btn-contact__label">BOOK A CALL</span>
    </a>
  </div>

</section>

```

---

### 4.5 FULL JS — HUD lens, index.html:6695-7021

This is a plain `<script>` (not a module) and it uses **raw WebGL, no three.js**
— the stated reason is that the HUD is the footer's structure and must not
vanish because a CDN is slow. It runs after `assets/js/hud-frames.js`, which is
loaded at index.html:5299 and only sets two globals.

The lens is a barrel projection done by **inverse** mapping — for each output
pixel, which part of the flat frame lands here:

```
r' = r * edge / (1 + k1*r^2 + k2*r^4)
```

**Dividing** (not multiplying) is what makes the sheet concave — interior
pixels sample from further out, so the middle recedes and the surface bends away
into the screen. `edge` anchors the frame's **corner** radius (`rc2 = 1+(fh/fw)^2`)
rather than the edge midpoints, because a concave map pushes content outward
and anchoring the midpoints would fling the corners off screen. `uR2Max` clamps
`r^2` at the polynomial's turnover (`1 - k1*u - 3*k2*u^2 = 0`); past that peak the
mapping folds and the corners mirror themselves.

**Why the assets are `data:` URIs, and the `texImage2D` path.** `plate()` builds
an offscreen 2D canvas of `RW x RH`, draws the loaded `<img>` into it inset by
`PAD` on every side, then uploads that canvas with
`gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2)`.
On a `file://` page every local image is cross-origin, and `texImage2D`
**hard-errors** (`SecurityError`) on a canvas a cross-origin image has touched —
canvas2d only taints silently. `data:` is the one local scheme that counts as
same-origin, which is why both plates ship as percent-encoded SVG data URIs
inside `assets/js/hud-frames.js` instead of as `.svg` files. The upload is still
wrapped in `try/catch` and warns `[lens] texture blocked:` rather than throwing.
`gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)` so row 0 = image top = v 0.
Mipmaps are only generated under WebGL2 (`generateMipmap` on an NPOT texture
needs WebGL2); without them `uBlur` — which is a mip LOD **bias**, not a tap
loop — has nothing to read and the squeezed 1 px rails shimmer.

Two **draw passes**, not a two-texture shader: the states differ in size,
position and aspect, so one shader would need a second set of every uniform and
twelve texture fetches on a frame that mostly shows one plate. A pass whose fade
has reached zero is skipped, so rest and full-HUD are a single draw each and
only the ~400 ms transition pays for both.

**Source: index.html:6695-7021 — verbatim.**

```js
<script>
/* ============ FOOTER — HUD lens, two states (455:4267 / 455:4528) ============
   Rest state carries the title, links and metadata over a small centre HUD.
   Entering the hit zone evacuates all of that and forms the full cockpit HUD;
   hovering the CTA inside it kicks the starfield to warp and over-drives the
   glass. Both HUDs run through the same lens.

   The lens is a barrel projection done by INVERSE mapping — for each output
   pixel, which part of the flat frame lands here:

     r' = r * edge / (1 + k1*r^2 + k2*r^4)

   Dividing (not multiplying) makes the sheet concave, bending away into the
   screen. `edge` anchors the frame's corner radius so raising the distortion
   changes curvature without flinging the corners off screen.

   Two DRAW PASSES rather than a two-texture shader. The states differ in size,
   position and aspect, so blending them inside one shader would mean a second
   set of every uniform and twelve texture fetches on a frame that mostly shows
   one of them. Two passes cost one draw each, and the pass whose fade has
   reached zero is skipped entirely — so at rest and at full HUD this is a
   single draw, and only the ~400ms transition ever pays for both.

   Raw WebGL, no three.js: the HUD is the footer's structure and has no business
   vanishing because a CDN is slow. */
(function(){
  var sec=document.getElementById('contact'); if(!sec) return;
  var cv=sec.querySelector('.ftr__lens');
  var zone=document.getElementById('ftrZone'), cta=document.getElementById('ftrCta');
  if(!cv) return;
  var REDUCE=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dirty=true;

  /* Lens values, dialled in on the tuning panel that used to live here and then
     frozen. Keys are the control names they were set with, so the mappings
     further down still read against those numbers. */
  var st={a:60, b:0, th:13, bl:65, ca:56, sp:36, gw:95, op:65};

  /* ---- the two interaction signals ----
     zoneHot drives the state swap, ctaHot drives the warp. The CTA sits INSIDE
     the zone, so crossing onto the button never cancels the open state. */
  var zoneHot=false, ctaHot=false;
  function bind(el,set){
    if(!el) return;
    el.addEventListener('pointerenter',function(){ set(true); });
    el.addEventListener('pointerleave',function(){ set(false); });
    el.addEventListener('focus',function(){ set(true); },true);
    el.addEventListener('blur',function(){ set(false); },true);
  }
  bind(zone,function(v){ zoneHot=v; dirty=true;
    // classes flip immediately so the CSS evacuation runs on its own curve
    // rather than being sampled off the shader's easing. The body one is what
    // reaches the shared chrome (logo / nav), which lives outside
    // this section and so cannot be selected from it.
    sec.classList.toggle('is-open',v);
    document.body.classList.toggle('hud-open',v); });
  bind(cta,function(v){ ctaHot=v; dirty=true; });

  var gl=null;
  try{ gl=cv.getContext('webgl2',{alpha:true,antialias:false,depth:false})
        ||cv.getContext('webgl',{alpha:true,antialias:false,depth:false}); }catch(e){}
  if(!gl) return;
  var GL2=(typeof WebGL2RenderingContext!=='undefined')&&(gl instanceof WebGL2RenderingContext);

  var VS='attribute vec2 aP;varying vec2 vUv;'+
         'void main(){vUv=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}';
  var FS='precision highp float;varying vec2 vUv;uniform sampler2D uTex;'+
    'uniform vec2 uRes,uCentre;uniform vec4 uFrame;'+
    'uniform float uK1,uK2,uNorm,uEdge,uR2Max,uRC,uBlur,uCA,uSplit;'+
    'uniform float uFall,uGlow,uGlowLod,uOpacity,uFade,uReveal,uRing,uScale;'+
    /* one radial sample. Outside the flat frame there is nothing to bend into
       view, so it contributes zero rather than clamping a smeared edge pixel. */
    'vec4 tap(vec2 dir,float scl,float bias){'+
    ' vec2 f=((uCentre+dir*scl*uNorm)-uFrame.xy)/uFrame.zw;'+
    ' if(f.x<0.0||f.x>1.0||f.y<0.0||f.y>1.0) return vec4(0.0);'+
    ' return texture2D(uTex,f,bias);}'+
    'void main(){'+
    /* y measured DOWN, so canvas space matches both the DOM rects the uniforms
       come from and the texture rows as uploaded */
    ' vec2 px=vec2(vUv.x*uRes.x,(1.0-vUv.y)*uRes.y);'+
    ' vec2 c=(px-uCentre)/uNorm;'+
    ' float r2r=dot(c,c), rnw=sqrt(r2r)/uRC;'+
    /* The forming wipe. Sweeping uReveal outward draws the HUD on from the
       vanishing point instead of cross-fading it, which is what makes it read
       as an instrument booting rather than an image appearing. */
    ' float rv=1.0-smoothstep(uReveal-0.12,uReveal,rnw);'+
    ' if(rv<=0.002) discard;'+
    /* Clamped for MONOTONICITY, not for looks. r/(1+k1r^2+k2r^4) rises, peaks,
       then falls; past that peak the inverse mapping folds and the corners
       mirror themselves. uR2Max is the peak, so beyond it the scale freezes and
       r keeps growing linearly. */
    ' float r2=min(r2r,uR2Max);'+
    /* DIVIDING by the polynomial (rather than multiplying) is what makes the
       sheet concave: interior pixels sample from further out, so the middle
       recedes and the surface bends AWAY into the screen. */
    ' float base=uScale*uEdge/(1.0+uK1*r2+uK2*r2*r2);'+
    /* Everything below is edge-weighted, and Threshold is literally "how far in
       does the edge start". It is an EXPONENT, not a ramp start: pow(rn,0) is 1
       everywhere, so threshold 0 applies the effects flat across the whole
       frame; raise it and the weight collapses toward the rim. */
    ' float ew=pow(max(clamp(sqrt(r2r)/uRC,0.0,1.0),0.0001),uFall);'+
    ' float bias=uBlur*ew, ca=uCA*ew, sp=uSplit*ew;'+
    /* Two ghosts at half weight each: identical when Split is 0, so the control
       opens a genuine dual image instead of fading a second copy in. */
    ' vec3 cov=vec3(0.0);'+
    ' for(int g=0;g<2;g++){'+
    '  float gs=base*(g==0?1.0-sp:1.0+sp);'+
    '  cov+=0.5*vec3(tap(c,gs*(1.0-ca),bias).a,'+
    '                tap(c,gs,bias).a,'+
    '                tap(c,gs*(1.0+ca),bias).a);}'+
    /* Glow is one more tap at a deliberately coarse mip — the halo is the
       texture's own blurred coverage added back, so it costs a single fetch
       rather than a separate blur pass. */
    ' float gw=tap(c,base,uGlowLod).a*uGlow;'+
    ' vec3 tot=cov+vec3(gw);'+
    ' float m=max(tot.r,max(tot.g,tot.b));'+
    ' if(m<=0.003) discard;'+
    /* the wipe front flares, so the HUD looks energised into place */
    ' float ring=1.0+uRing*exp(-pow((rnw-uReveal)*13.0,2.0));'+
    /* The source is white line art, so per-channel COVERAGE is the entire
       signal — where the three radii disagree the fringe colours itself. */
    ' gl_FragColor=vec4(tot/m,min(m*ring,1.0)*uOpacity*uFade*rv);}';

  function sh(t,s){ var o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o);
    if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){ console.warn('[lens]',gl.getShaderInfoLog(o)); return null; }
    return o; }
  var vs=sh(gl.VERTEX_SHADER,VS), fs=sh(gl.FRAGMENT_SHADER,FS);
  if(!vs||!fs) return;
  var prog=gl.createProgram(); gl.attachShader(prog,vs); gl.attachShader(prog,fs); gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){ console.warn('[lens]',gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  // one full-viewport triangle; a quad would need an index buffer for nothing
  var buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
  var aP=gl.getAttribLocation(prog,'aP');
  gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP,2,gl.FLOAT,false,0,0);

  var U={};
  ['uRes','uCentre','uFrame','uK1','uK2','uNorm','uEdge','uR2Max','uRC','uBlur','uCA',
   'uSplit','uFall','uGlow','uGlowLod','uOpacity','uFade','uReveal','uRing','uScale','uTex']
    .forEach(function(n){ U[n]=gl.getUniformLocation(prog,n); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);

  /* Each plate is PADDED. Frame content runs right to the edge of its design
     box, so without a transparent margin the blur and the glow halo would be
     sliced flat against that boundary — a hard rectangle around soft light.
     The pad is carried into uFrame so the mapping still lands on the same
     pixels. Supersampled too: the rails are 1px and the lens squeezes them as
     they travel outward, so they need spare resolution to survive it. */
  function plate(uri, box){
    var o={box:box, ready:false, tex:gl.createTexture()};
    if(!uri){ console.warn('[lens] HUD asset missing'); return o; }
    var RW=2560; o.PAD=Math.round(RW*0.06); o.DW=RW-2*o.PAD;
    var DH=Math.round(o.DW*box[3]/box[2]), RH=DH+2*o.PAD;
    o.DH=DH;   // needed per-axis now that the frame can be stretched
    var img=new Image();
    img.onload=function(){
      var c2=document.createElement('canvas'); c2.width=RW; c2.height=RH;
      c2.getContext('2d').drawImage(img,o.PAD,o.PAD,o.DW,DH);
      gl.bindTexture(gl.TEXTURE_2D,o.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);   // row 0 = image top = v 0
      /* Guarded because this is exactly where a cross-origin source blows up:
         texImage2D throws SecurityError on a canvas a foreign image touched. */
      try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c2); }
      catch(e){ console.warn('[lens] texture blocked:',e.message); return; }
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      // NPOT mipmaps need WebGL2; without them the squeezed rails shimmer
      if(GL2){ gl.generateMipmap(gl.TEXTURE_2D);
               gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      o.ready=true; dirty=true;
    };
    img.src=uri;
    return o;
  }
  // design-space boxes, straight off the Figma nodes
  var REST=plate(window.CNVRT_HUD_REST,[46,68,1839,976]);
  var FULL=plate(window.CNVRT_HUD_FULL,[35.5,63,1849,954]);

  var inview=false;
  if(window.IntersectionObserver)
    new IntersectionObserver(function(es){ inview=es[es.length-1].isIntersecting; dirty=true; },
      {rootMargin:'160px'}).observe(sec);
  else inview=true;
  addEventListener('resize',function(){ dirty=true; });

  var dpr=Math.min(2,window.devicePixelRatio||1), W=0, H=0;
  var open=0, warp=0, prev=performance.now();

  /* Cursor tracking for the yaw. Raw pointer coordinates would make the HUD
     twitch on every stray pixel, so the target is chased with a critically
     damped follow — the panel leads the cursor and settles, the way a heavy
     gimbal does, instead of being welded to it. */
  var aimX=0, aimY=0, yawX=0, yawY=0;
  sec.addEventListener('pointermove',function(e){
    var r=sec.getBoundingClientRect(); if(!r.width) return;
    aimX=Math.max(-1,Math.min(1,((e.clientX-r.left)/r.width -0.5)*2));
    aimY=Math.max(-1,Math.min(1,((e.clientY-r.top )/r.height-0.5)*2));
    dirty=true;
  });

  function draw(p, r, cx, cy, fade, reveal, ring, scale, yx, yy){
    if(!p.ready||fade<=0.004) return;
    var b=p.box;
    /* SCREEN-RELATIVE, and this is the whole change. The plate's design box is
       divided by the 1920x1080 frame it was drawn in and multiplied by the
       CANVAS, so the reticle keeps the design's proportional margins at any
       window shape — the corner ticks sit the same fraction in from the
       corners on a 13" laptop and on an ultrawide.

       It stretches rather than scaling uniformly, so on a non-16:9 window the
       marks widen or narrow with the aspect. That is deliberate and was the
       call: an instrument that frames the screen beats one that keeps a
       perfect circle and leaves bars down the sides.

       Everything downstream already handles a free aspect — uNorm is derived
       from fw, and rc2 from fh/fw — so nothing else here needs to know. */
    var fx=(b[0]/1920)*r.width*dpr,  fy=(b[1]/1080)*r.height*dpr;
    var fw=(b[2]/1920)*r.width*dpr,  fh=(b[3]/1080)*r.height*dpr;
    if(!fw||!fh) return;

    /* Yaw. The bigger half of this is moving the OPTICAL AXIS toward the
       cursor, not sliding the artwork: every edge effect is weighted by
       distance from uCentre, so shifting it makes the side you are looking at
       flatten and sharpen while the far side bows and smears. That is what a
       curved panel turning to face you actually does — a plain translate reads
       as a sticker on a spring. The small parallax on top sells the tilt.
       Both scale in with the open state, so the rest HUD never drifts. */
    cx+=yx*fw*0.0491; cy+=yy*fw*0.0491;
    fx+=yx*fw*0.0112; fy+=yy*fw*0.0112;

    var k1=(st.a/100)*0.34*(1+warp*0.55);
    var k2=(st.b/100)*0.14*(1+warp*0.55);
    /* Anchor the CORNERS, not the edge midpoints. Concave pushes content
       outward, so anchoring the edges would fling the corners off screen. */
    var rc2=1+(fh/fw)*(fh/fw);
    var edge=1+k1*rc2+k2*rc2*rc2;
    // where r/(1+k1r^2+k2r^4) turns over: 1 - k1*u - 3*k2*u^2 = 0
    var r2max=(k2>1e-6)?(-k1+Math.sqrt(k1*k1+12*k2))/(6*k2):(k1>1e-6?1/k1:1e9);
    /* uFrame describes the PADDED plate. Two pads, not one: the transparent
       margin is a fixed number of TEXELS on every side, so once the frame can
       be stretched independently in x and y the same margin is a different
       number of screen pixels per axis. Using one pad for both (correct while
       the scaling was uniform) skews the whole texture lookup on any window
       that isn't 16:9 — the reticle drifts off its own geometry. */
    var pdx=p.PAD*(fw/p.DW), pdy=p.PAD*(fh/p.DH);

    gl.uniform2f(U.uRes,cv.width,cv.height);
    gl.uniform2f(U.uCentre,cx,cy);
    gl.uniform4f(U.uFrame,fx-pdx,fy-pdy,fw+2*pdx,fh+2*pdy);
    gl.uniform1f(U.uK1,k1);   gl.uniform1f(U.uK2,k2);
    gl.uniform1f(U.uEdge,edge); gl.uniform1f(U.uR2Max,r2max);
    gl.uniform1f(U.uRC,Math.sqrt(rc2));
    gl.uniform1f(U.uNorm,fw*0.5);    // r=1 at the frame's left/right edge
    /* Blur is a mip LOD bias, not a tap loop. CA and Split are radial scale
       offsets — at the corner r is ~1.1*uNorm, so 0.008 is a few px of fringe. */
    gl.uniform1f(U.uBlur,(st.bl/100)*2.4*(1+warp*0.35));
    gl.uniform1f(U.uCA,(st.ca/100)*0.008*(1+warp*0.8));
    gl.uniform1f(U.uSplit,(st.sp/100)*0.016*(1+warp*0.8));
    // curved so the useful low half of the slider is not crammed into a few notches
    gl.uniform1f(U.uFall,Math.pow(st.th/100,1.4)*18);
    gl.uniform1f(U.uGlow,(st.gw/100)*1.35*(1+warp*0.45));
    gl.uniform1f(U.uGlowLod,4.2);    // coarse enough to read as light, not a copy
    gl.uniform1f(U.uOpacity,st.op/100);
    gl.uniform1f(U.uFade,fade); gl.uniform1f(U.uReveal,reveal);
    gl.uniform1f(U.uRing,ring); gl.uniform1f(U.uScale,scale);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,p.tex);
    gl.uniform1i(U.uTex,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }

  function tick(now){
    requestAnimationFrame(tick);
    var dt=Math.min(.05,(now-prev)/1000); prev=now;
    if(!inview||document.hidden) return;
    if(!REST.ready&&!FULL.ready) return;

    if(!REDUCE){
      /* Asymmetric on purpose: a HUD snaps to alert and relaxes out of it.
         Framerate-independent, so it settles identically at 30 and 144fps. */
      var no=open+((zoneHot?1:0)-open)*(1-Math.exp(-dt/(zoneHot?0.24:0.40)));
      var nw=warp+((ctaHot?1:0)-warp)*(1-Math.exp(-dt/(ctaHot?0.30:0.62)));
      var f=1-Math.exp(-dt/0.17);
      var nx=yawX+(aimX-yawX)*f, ny=yawY+(aimY-yawY)*f;
      if(Math.abs(no-open)>0.0004||Math.abs(nw-warp)>0.0004||
         Math.abs(nx-yawX)>0.0006||Math.abs(ny-yawY)>0.0006) dirty=true;
      open=no; warp=nw; yawX=nx; yawY=ny;
    }else{ open=zoneHot?1:0; warp=0; yawX=yawY=0; }

    var r=cv.getBoundingClientRect(); if(!r.width||!r.height) return;
    if(Math.abs(r.width-W)>0.5||Math.abs(r.height-H)>0.5){
      W=r.width; H=r.height;
      cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
      gl.viewport(0,0,cv.width,cv.height);
      dirty=true;
    }
    // a settled lens costs nothing — no redraw, no GPU work
    if(!dirty) return;
    dirty=false;

    /* Lens axis = CANVAS centre. The canvas is the viewport, the CTA is
       centred on the viewport and the starfield converges on the same point,
       so all three meet without an offset. This used to be measured off the
       1920-design stage, which was the right answer only while the reticle was
       drawn in that space too. */
    var cx=r.width*0.5*dpr, cy=r.height*0.5*dpr;
    var o=open*open*(3.0-2.0*open);            // smoothstep the state blend
    gl.clear(gl.COLOR_BUFFER_BIT);

    /* The outgoing HUD dissolves faster than the incoming one arrives and is
       pushed slightly outward while it goes, so the two never read as a
       cross-fade of the same object. */
    // yaw only belongs to the open state, so it scales in with it
    var yx=yawX*o, yy=yawY*o;
    draw(REST, r, cx, cy, Math.max(0,1-o*1.45), 9.0, 0.0, 1+0.07*o, yx, yy);
    /* The full HUD sweeps on from the vanishing point with a flaring front,
       settling inward as it lands. */
    draw(FULL, r, cx, cy, Math.min(1,o*1.25), o*2.05,
         0.95*Math.sin(Math.PI*Math.min(1,Math.max(0,o))), 1+0.05*(1-o), yx, yy);
  }
  requestAnimationFrame(tick);
})();
</script>
```

The GLSL above is the complete shader; there is no second program. Summary of
what each stage costs, in draw order inside `main()`:

| stage | GLSL | cost |
|---|---|---|
| canvas-space pixel, y down | `vec2 px=vec2(vUv.x*uRes.x,(1.0-vUv.y)*uRes.y);` | — |
| normalised radius | `vec2 c=(px-uCentre)/uNorm; float r2r=dot(c,c), rnw=sqrt(r2r)/uRC;` | — |
| forming wipe | `float rv=1.0-smoothstep(uReveal-0.12,uReveal,rnw); if(rv<=0.002) discard;` | early out |
| monotonicity clamp | `float r2=min(r2r,uR2Max);` | — |
| concave barrel | `float base=uScale*uEdge/(1.0+uK1*r2+uK2*r2*r2);` | — |
| edge weight | `float ew=pow(max(clamp(sqrt(r2r)/uRC,0.0,1.0),0.0001),uFall);` | `uFall` is an **exponent**, so threshold 0 -> `pow(x,0)=1` -> effects flat everywhere |
| split + chroma | 2 ghosts x 3 channels | **6** `texture2D` fetches |
| glow | `float gw=tap(c,base,uGlowLod).a*uGlow;` | **1** fetch at LOD bias 4.2 |
| flare ring | `float ring=1.0+uRing*exp(-pow((rnw-uReveal)*13.0,2.0));` | — |
| out | `gl_FragColor=vec4(tot/m,min(m*ring,1.0)*uOpacity*uFade*rv);` | source is white line art, so per-channel **coverage** (`.a`) is the whole signal and the fringe colours itself |

`tap()` returns `vec4(0.0)` outside the flat frame's `[0,1]^2` rather than
clamping a smeared edge pixel.

Geometry: one full-viewport **triangle** (`[-1,-1, 3,-1, -1,3]`), `STATIC_DRAW`,
no index buffer. Blend: `gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)`,
`gl.clearColor(0,0,0,0)`.

Context request: `cv.getContext('webgl2',{alpha:true,antialias:false,depth:false})`
falling back to `'webgl'` with the same options. If neither returns a context the
module returns and the footer is type on a starfield.

Visibility gate: `IntersectionObserver` with `{rootMargin:'160px'}` on `#contact`;
`inview` short-circuits `tick()` along with `document.hidden`. The observer
callback also sets `dirty=true`, so coming back on screen forces one redraw. It
is feature-tested — `if(window.IntersectionObserver) ... else inview=true;`
(index.html:6879-6882), so on a browser without it the lens simply always
considers itself visible. The starfield's observer at index.html:5275 has **no**
such fallback and is constructed unconditionally.

---

### 4.6 FULL JS — starfield / hyperwarp, index.html:5089-5295

This one **is** a module and it **does** have an external dependency:

```js
  let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }
  catch(e){ console.warn("[stars]",e); return; }
```

Exact URL, exact version: `https://esm.sh/three@0.185.1`. A failed import warns
and returns — the footer then renders on a flat `#141414` canvas with the lens
still working (the lens has no CDN dependency).

Mechanism, in one line: a star's depth is **not stored**, it is derived —
`zc = uDepth - mod(aPos.z + uDist, uDepth)` — so a single scalar uniform
(`uDist`, distance travelled) advances every star and recycles it at the far
plane for free. No CPU particle loop, no buffer re-upload, no GC. The cost per
frame is three uniform writes (`uDist`, `uStreak`, `uWarp`) plus one instanced
draw.

Dot and streak are the **same primitive**. Every star is one quad carrying a
capsule SDF: the head is the star projected at its current depth `zh = zc+uNear`,
the tail is the same star projected `uStreak` further away (`zt = zh+uStreak`),
and the fragment shades the distance to that segment
(`d = length(vec2(max(abs(vLocal.x)-vHalf,0.0), vLocal.y))`). At rest `uStreak`
is 0, head and tail coincide, `vHalf` is 0 and the capsule collapses to a circle.
No mode switch, no crossfade, no second material.

Perspective is done by hand (`px = xy * focal / z`) rather than through a camera
matrix, because the shader needs **both** projections and the streak has to be
built in pixel space to keep its width constant while its length grows.
`const cam=new THREE.Camera();` exists only to satisfy `renderer.render()`; NDC
is computed directly (`gl_Position=vec4((p+uCentre)/(uRes*0.5),0.0,1.0)`).

Two things that needed a second pass and must not be reverted:
1. **Screen-space cap** on streak length (`min(len, 420.0*uScl)`). Length grows
   as 1/z^2, so the handful of stars nearest the camera would otherwise draw
   ~2000 px bars across everything.
2. **Streaks dim as they lengthen** (`/(1.0+len*0.0035/uScl)`). Boosting
   brightness with speed — the obvious move — is what turns the warp into a
   white-out. `len` is divided back out by `uScl` on purpose: the exposure trade
   is about how far a streak is stretched relative to the *frame*, not how many
   pixels long it is.

The `resize` re-render is not optional. `size()` calls `renderer.setSize()`,
which reassigns `canvas.width/height` unconditionally, which reallocates the
drawing buffer — cleared, which with `alpha:false` composites as flat black
rather than the `#141414` ground. The rAF loop repaints it on the next frame and
never notices; under `prefers-reduced-motion` there is no loop, so before the fix
the first resize wiped the starfield permanently (measured: dragging 1920 -> 1600
took the lit-pixel count from 82 to 0, no recovery short of a reload).

**Source: index.html:5089-5295 — verbatim.**

```js
<script type="module">
/* ==================== FOOTER — starfield / hyperwarp ====================
   Stars fly at the camera; hovering the CTA kicks the field into a hyperwarp
   where each dot smears into a long-exposure streak.

   One instanced draw call, and NOTHING is uploaded per frame. The trick is
   that a star's depth is not stored — it is derived:

     zc = uDepth - mod(aPos.z + uDist, uDepth)

   so a single scalar uniform (uDist, the distance travelled) advances every
   star and recycles it at the far plane for free. No CPU particle loop, no
   buffer re-upload, no GC. The cost per frame is three uniform writes.

   Dot and streak are the SAME primitive, which is what keeps the transition
   seamless. Every star is one quad carrying a capsule SDF: the head is the
   star projected at its current depth, the tail is the same star projected
   `uStreak` further away, and the fragment shades the distance to that
   segment. At rest uStreak is 0, head and tail coincide, and the capsule
   collapses to a circle — a tiny white dot. Wind uStreak up and the identical
   geometry stretches into a round-capped streak pointing back at the
   vanishing point, which is exactly what a long exposure of the same motion
   looks like. No mode switch, no crossfade, no second material.

   Perspective is done by hand (px = xy * focal / z) rather than through a
   camera matrix, because the shader needs BOTH projections — head and tail —
   and the streak has to be built in pixel space to keep its width constant
   while its length grows. */
(async()=>{
  const sec=document.getElementById("contact");
  const cv=sec&&sec.querySelector(".ftr__stars");
  const cta=document.getElementById("ftrCta");
  if(!sec||!cv) return;
  let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }
  catch(e){ console.warn("[stars]",e); return; }
  const REDUCE=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;

  const DEPTH=60, NEAR=1.0, FOCAL=900, SPREAD=2.6;
  /* CALM is a drift — ~13s to cross the field. WARP is ~17x that. SHUTTER is
     the exposure a streak stands for: 45ms of travel drawn at once. Longer
     than this and the streaks run the full width of the screen and the whole
     footer turns into a white starburst with the CTA lost inside it. */
  const CALM=4.5, WARP=75, SHUTTER=0.045;

  let renderer; try{ renderer=new THREE.WebGLRenderer({canvas:cv,alpha:false,antialias:false}); }
  catch(e){ console.warn("[stars]",e); return; }
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.setClearColor(0x141414,1);                 // the frame fill, 434:3617

  /* density, not a fixed count — the same field on a laptop and on a 4K panel */
  const area=Math.max(1,innerWidth*innerHeight);
  const N=Math.max(700,Math.min(2600,Math.round(area/1450)));

  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(
    [-0.5,-0.5,0,  0.5,-0.5,0,  0.5,0.5,0,  -0.5,0.5,0],3));
  geo.setIndex([0,1,2, 0,2,3]);
  const pos=new Float32Array(N*3), rnd=new Float32Array(N);
  for(let i=0;i<N;i++){
    // a box wider than 16:9 so the field still reaches the corners of an
    // ultrawide; off-screen instances cost a clipped quad and nothing else
    pos[i*3  ]=(Math.random()*2-1)*SPREAD*2.0;
    pos[i*3+1]=(Math.random()*2-1)*SPREAD;
    pos[i*3+2]=Math.random()*DEPTH;
    rnd[i]=Math.random();
  }
  geo.setAttribute("aPos",new THREE.InstancedBufferAttribute(pos,3));
  geo.setAttribute("aRnd",new THREE.InstancedBufferAttribute(rnd,1));
  geo.instanceCount=N;

  const U={ uDist:{value:0}, uStreak:{value:0}, uWarp:{value:0},
            uDepth:{value:DEPTH}, uNear:{value:NEAR}, uFocal:{value:FOCAL},
            uRadius:{value:0.038}, uRes:{value:new THREE.Vector2(1,1)},
            /* The field is screen-relative: uScl is how much bigger this
               viewport is than the 1920x1080 the numbers above were dialled
               on, and it multiplies the focal length, the dot radius and the
               streak cap together. Without it the projection is a fixed number
               of PIXELS wide, so a 4K panel does not get a bigger starfield —
               it gets the same one, converging into a tighter knot in the
               middle with dead space around it. */
            uScl:{value:1},
            /* The vanishing point is the CANVAS centre, which is the viewport
               centre, which is where the CTA and the reticle now both sit. It
               used to be parked on the stage centre — that was correct while
               the HUD was drawn in 1920-design space and the two centres could
               differ by tens of pixels on a non-16:9 window; now that the
               instrument is sized off this same canvas there is nothing to
               correct for, and offsetting would pull the convergence off the
               button. Kept as a uniform because the shader reads it. */
            uCentre:{value:new THREE.Vector2(0,0)} };

  const mat=new THREE.RawShaderMaterial({
    uniforms:U, transparent:true, blending:THREE.AdditiveBlending,
    depthTest:false, depthWrite:false,
    vertexShader:
      "precision highp float;\n"+
      "attribute vec3 position; attribute vec3 aPos; attribute float aRnd;\n"+
      "uniform float uDist,uStreak,uWarp,uDepth,uNear,uFocal,uRadius,uScl;\n"+
      "uniform vec2 uRes,uCentre;\n"+
      "varying vec2 vLocal; varying float vHalf,vR,vA;\n"+
      "void main(){\n"+
      // depth cycles far -> near without any CPU bookkeeping
      "  float zc=uDepth-mod(aPos.z+uDist,uDepth);\n"+
      "  float zh=zc+uNear;\n"+
      "  float zt=zh+uStreak;\n"+                    // where it was, an exposure ago
      /* Every length below is in PIXELS and every one of them carries uScl, so
         the whole projection is a constant fraction of the window rather than
         a constant number of pixels. That is the difference between a bigger
         monitor showing more starfield and showing the same starfield smaller. */
      "  float focal=uFocal*uScl;\n"+
      "  vec2 head=aPos.xy*(focal/zh);\n"+
      "  vec2 tail=aPos.xy*(focal/zt);\n"+
      "  float r=clamp(uRadius*(0.45+aRnd)*(focal/zh),0.32*uScl,1.9*uScl);\n"+
      "  vec2 axis=head-tail; float len=length(axis);\n"+
      "  vec2 dir=len>0.0001?axis/len:vec2(1.0,0.0);\n"+
      // Screen-space cap. Streak length grows as 1/z^2, so the handful of stars
      // nearest the camera would otherwise draw 2000px bars across everything.
      "  len=min(len,420.0*uScl);\n"+
      "  vec2 nrm=vec2(-dir.y,dir.x);\n"+
      // quad grown by r (+1px of AA margin) so the round caps are never clipped
      "  float ex=len*0.5+r+1.0, ey=r+1.0;\n"+
      "  vec2 local=vec2(position.x*2.0*ex,position.y*2.0*ey);\n"+
      "  vec2 p=head-dir*len*0.5+dir*local.x+nrm*local.y;\n"+
      "  vLocal=local; vHalf=len*0.5; vR=r;\n"+
      /* Depth fade, and the exposure trade. A stretched star spreads the same
         light over a longer mark, so the streak has to DIM as it lengthens —
         boosting brightness with speed (the obvious move) is what turns the
         warp into a white-out. The falloff is gentler than true energy
         conservation, which would make streaks nearly invisible. */
      "  float t=1.0-zc/uDepth;\n"+
      /* len is divided back out by uScl here on purpose. The exposure trade is
         about how far a streak is stretched RELATIVE TO THE FRAME, not how
         many pixels long it is — leave it raw and the same warp reads dimmer
         on a big monitor purely because the pixels got bigger. */
      "  vA=pow(t,2.0)*(0.35+0.65*aRnd)*(1.0+uWarp*0.5)/(1.0+len*0.0035/uScl);\n"+
      "  gl_Position=vec4((p+uCentre)/(uRes*0.5),0.0,1.0);\n"+
      "}",
    fragmentShader:
      "precision highp float;\n"+
      "varying vec2 vLocal; varying float vHalf,vR,vA;\n"+
      "void main(){\n"+
      // distance to the head->tail segment: a circle when vHalf is 0
      "  float d=length(vec2(max(abs(vLocal.x)-vHalf,0.0),vLocal.y));\n"+
      "  float a=1.0-smoothstep(vR-0.75,vR+0.35,d);\n"+
      "  if(a<=0.002) discard;\n"+
      "  gl_FragColor=vec4(vec3(1.0),a*vA);\n"+
      "}"
  });

  const scene=new THREE.Scene(); scene.add(new THREE.Mesh(geo,mat));
  const cam=new THREE.Camera();                       // unused: NDC is computed directly

  function size(){
    const r=cv.getBoundingClientRect();
    if(!r.width||!r.height) return false;
    renderer.setSize(r.width,r.height,false);
    U.uRes.value.set(r.width,r.height);
    /* max, not min: the field has to REACH the corners of whatever shape the
       window is. Taking the smaller ratio would leave an ultrawide's left and
       right edges starless. */
    U.uScl.value=Math.max(r.width/1920,r.height/1080);
    // vanishing point = canvas centre; the uniform stays at (0,0)
    return true;
  }
  if(!size()) return;
  /* The re-render is not optional. size() calls renderer.setSize(), which
     reassigns canvas.width/height unconditionally, and reassigning those
     reallocates the drawing buffer — cleared, which with alpha:false composites
     as flat black rather than the #141414 ground. The rAF loop below repaints
     it on the next frame and never notices. Under prefers-reduced-motion there
     IS no loop: the module renders one frame and returns, so the first resize
     wiped the starfield permanently. Measured before the fix: dragging
     1920 -> 1600 took the lit-pixel count from 82 to 0, with no recovery short
     of a reload. */
  addEventListener("resize",()=>{ if(size() && REDUCE) renderer.render(scene,cam); });

  let hot=false;
  if(cta&&!REDUCE){
    const on=()=>{hot=true;}, off=()=>{hot=false;};
    cta.addEventListener("pointerenter",on);  cta.addEventListener("pointerleave",off);
    cta.addEventListener("focus",on);         cta.addEventListener("blur",off);
  }

  if(REDUCE){ size(); renderer.render(scene,cam); return; }

  let inview=false;
  new IntersectionObserver(es=>{ inview=es[es.length-1].isIntersecting; },{rootMargin:"160px"}).observe(sec);

  let warp=0, dist=0, prev=performance.now();
  (function tick(now){
    requestAnimationFrame(tick);
    const dt=Math.min(.05,(now-prev)/1000); prev=now;
    if(!inview||document.hidden) return;
    /* Asymmetric approach — the jump to lightspeed snaps, the drop out of it
       coasts. Framerate-independent (exp of dt), so it settles identically at
       30fps and 144fps instead of easing faster on a better machine. */
    warp+=((hot?1:0)-warp)*(1-Math.exp(-dt/(hot?0.30:0.62)));
    const w=warp*warp*(3.0-2.0*warp);                 // smoothstep the ramp
    const speed=CALM+(WARP-CALM)*Math.pow(w,1.7);     // >1 exponent = the kick
    dist=(dist+speed*dt)%DEPTH;                       // mod keeps float precision
    U.uDist.value=dist;
    U.uStreak.value=speed*SHUTTER*Math.pow(w,1.6);    // dots hold until it means it
    U.uWarp.value=w;
    renderer.render(scene,cam);
  })(performance.now());
})();
</script>
```

---

### 4.7 Pointer / hover / focus handling

**Hit areas.**

| target | element | box | source |
|---|---|---|---|
| open the HUD | `#ftrZone` (`.ftr__zone`) | `left:32.5%; top:31.2037%; width:34.8958%; height:36.3889%` of `.ftr` — i.e. 624,337,670,393 of a 1920x1080 frame | index.html:2539-2546 |
| arm the warp | `#ftrCta` (`.btn-contact--ftr`) | `113 * var(--u)` wide x `24 * var(--u)` tall (`.btn-contact` height), centred at `left:50.2239%; top:51.6539%` of the zone with `-56.5u / -12u` margins | index.html:2636-2652, 478-489 |
| yaw aim | `#contact` (`.ftr`) | the whole section, `100vh` | index.html:6893 |

The CTA is a **child** of the zone, not a sibling. As a sibling it fires
`pointerleave` on the zone the moment the cursor crosses onto the button,
collapsing the HUD exactly as you go to click it.

`.ftr__lens` and `.ftr__col` are `pointer-events:none`; `.ftr__col a` is
`pointer-events:auto`, and `.ftr.is-open .ftr__col a` puts it back to `none`.

**Binding.** Both booleans go through one helper (index.html:6737-6743):

```js
  function bind(el,set){
    if(!el) return;
    el.addEventListener('pointerenter',function(){ set(true); });
    el.addEventListener('pointerleave',function(){ set(false); });
    el.addEventListener('focus',function(){ set(true); },true);
    el.addEventListener('blur',function(){ set(false); },true);
  }
```

and the two call sites (index.html:6744-6751) are where the classes get written:

```js
  bind(zone,function(v){ zoneHot=v; dirty=true;
    // classes flip immediately so the CSS evacuation runs on its own curve
    // rather than being sampled off the shader's easing. The body one is what
    // reaches the shared chrome (logo / nav), which lives outside
    // this section and so cannot be selected from it.
    sec.classList.toggle('is-open',v);
    document.body.classList.toggle('hud-open',v); });
  bind(cta,function(v){ ctaHot=v; dirty=true; });
```

`focus`/`blur` do not bubble, hence `useCapture = true` on those two — which is
what makes keyboard tabbing onto the CTA arm the HUD, and is exactly why the
`.ftr.is-open .ftr__col a{pointer-events:none}` rule has to exist.

The starfield binds the CTA separately and **without** capture
(index.html:5265-5270), using `pointerenter`/`pointerleave`/`focus`/`blur`
directly on `#ftrCta`, and only when `!REDUCE`.

**Damping / lerp constants.** Nothing is welded to the raw pointer:

```js
      var no=open+((zoneHot?1:0)-open)*(1-Math.exp(-dt/(zoneHot?0.24:0.40)));
      var nw=warp+((ctaHot?1:0)-warp)*(1-Math.exp(-dt/(ctaHot?0.30:0.62)));
      var f=1-Math.exp(-dt/0.17);
      var nx=yawX+(aimX-yawX)*f, ny=yawY+(aimY-yawY)*f;
```

`dt` is clamped to `0.05` s. The yaw target is clamped to `[-1,1]` at the source:

```js
    aimX=Math.max(-1,Math.min(1,((e.clientX-r.left)/r.width -0.5)*2));
    aimY=Math.max(-1,Math.min(1,((e.clientY-r.top )/r.height-0.5)*2));
```

**Idle behaviour.** With everything settled and nothing hovered, `dirty` stays
false and `tick()` returns before touching the GPU — no redraw, no draw call,
no `gl.clear`. It still runs one `requestAnimationFrame` and one
`getBoundingClientRect()` per frame (PERF.md flags moving that rect read behind
its own dirty gate as an outstanding small win). Off-screen, `inview` is false
and even that is skipped. Note the asymmetry with the starfield: the starfield
has no dirty gate and renders **every** in-view frame, because `uDist` is always
advancing.

`yawX`/`yawY` do **not** return to centre when the pointer leaves — there is no
`pointerleave` on `#contact`. They hold their last value. It does not show,
because `yx = yawX*o` and `o` has gone to 0 by then.

**Touch / no-hover devices.** There is no `(hover: none)` or `pointer: coarse`
media query anywhere in the footer, and no `touchstart`/`click` fallback. What
actually happens on touch:

* `pointerenter`/`pointerleave` **do** fire for `pointerType:"touch"`, but a
  touch pointer is created on touchdown and destroyed on lift, so tapping inside
  the zone opens the HUD for the duration of the touch and closes it on release.
  Tapping the CTA does both (open + warp) and then navigates.
* `pointermove` fires only while a finger is down, so the yaw only responds
  during a drag.
* The lens and starfield otherwise run identically — neither module tests for a
  pointing device.

UNVERIFIED: the above is the specified behaviour of the Pointer Events model
applied to this code; it was not exercised on a real touch device in this pass.

---

### 4.8 The type column evacuation

Four selectors carry the exit, and each leaves along the axis it sits on so the
screen reads as being *cleared by* the HUD rather than as a set of elements
fading out together (index.html:2554-2575).

**Base (settling back in), always present:**

```css
.ftr__strap, .ftr__grp, .ftr__mark, .ftr__meta{
  transition:opacity .34s var(--ease) .12s,
             transform .62s var(--expo) .12s,
             filter .34s var(--ease) .12s;
}
```

**Open (leaving), on `.ftr.is-open`:** `opacity:0`,
`filter:blur(calc(4 * var(--u)))`, `pointer-events:none`, all three delays reset
to `0s` and the durations compressed to `.26s, .44s, .26s`.

| element | transform when open | delay when open | delay when closing |
|---|---|---|---|
| `.ftr__strap` (DONT JUST SHIP, SURGE.) | `translateY(calc(-58 * var(--u)))` | 0s | .12s |
| `.ftr__grp--find` (FIND US ON / LINKEDIN / X) | `translateY(calc(34 * var(--u)))` | 0s | .12s |
| `.ftr__grp--jump` (JUMP TO / PRICING / WORK / OFFERINGS) | `translateY(calc(34 * var(--u)))` | **.03s** | .12s |
| `.ftr__mark` (CNVRTLABS wordmark) | `translateY(calc(46 * var(--u)))` | **.06s** | .12s |
| `.ftr__meta--l` (CNVRTLABS 2026) | `translateY(calc(26 * var(--u)))` | 0s | .12s |
| `.ftr__meta--r` (BASED IN BLR + sunflower) | `translateY(calc(26 * var(--u)))` | **.06s** | .12s |

So: the strapline **lifts** 58u, everything in the bottom block **sinks**
(34 / 46 / 26 u), all of it blurs 4u and fades to 0. The stagger peels the block
left to right with the wordmark last. Easings are the two root tokens:
`--ease: cubic-bezier(.22,.61,.36,1)` for opacity and filter,
`--expo: cubic-bezier(.16,1,.3,1)` for the transform (index.html:49, 52).

Reverse is deliberately slower — `.34s`/`.62s` with a `.12s` delay. A HUD snaps
to alert and relaxes out of it.

**The shared chrome goes with it.** `.logo` and `.nav` are `position:fixed`
inside `.chrome`, a **sibling** of the footer (index.html:7029), so no descendant
selector can reach them from `.ftr.is-open`. The state is mirrored onto `<body>`
as `.hud-open`, and the same rules are shared with `html.past-top`
(index.html:2611-2623):

* both: `opacity:0`, `filter:blur(calc(3 * var(--u)))`, durations
  `.26s, .44s, .26s`, delays `0s`, `pointer-events:none`
* `.logo`: `translateY(calc(-26 * var(--u)))`, delay 0
* `.nav`: `translateY(calc(-26 * var(--u)))`, delay `.04s`

`html.past-top` is written by the module at index.html:4148-4156 under `SY`, on
**raw `scrollY`** with hysteresis — out above 24 px, back only under 4 px. One
threshold on the boundary flickers the 260 ms fade on every trackpad twitch.
The menu triangle is deliberately **not** in this rule: it is the side nav's only
trigger, and hiding it strands that navigation.

---

### 4.9 Supporting code the footer CTA depends on

The footer CTA reuses the nav CONTACT component wholesale — identical union
path, so the glow stack, backdrop blur and lift come for free. Only the box, the
label and the face-gradient id differ.

#### 4.9.1 `.btn-contact` base — index.html:470-557

**Source: index.html:470-557 — verbatim.**

```css
.btn-deck:focus-visible .btn-deck__brk--r{left:calc(79.5 * var(--u));}

/* ---- primary button: [2] CONTACT — Figma 423:1560, 110x24 ------------ */
/* Stack, bottom to top (Figma 423:1561 / 1564 / 1567):
     union +blur 30, screen
     union +blur 10, screen
     union +background-blur 34  (the face)
     [2] CONTACT                                                          */
.btn-contact{
  position:absolute;
  left:calc(94 * var(--u));
  top:0;
  width:calc(110 * var(--u));
  height:calc(24 * var(--u));
  cursor:pointer;
  text-decoration:none;
  --pop:0px;      /* hover lift  */
  --mx:0px;       /* cursor pull */
  --my:0px;
}
/* Figma 423:1236 -> 423:1237: EVERY layer moves exactly -6y on hover, the
   button lifting out of its slot. The transform cannot go on .btn-contact
   itself — that would make it a stacking context and wall the screen-blended
   glow layers off from the backdrop — so each absolutely-positioned child
   carries it instead.
   Pull and lift ride on two different properties (`translate` vs `transform`)
   purely so they can have different timings: the magnet has to track the
   cursor in ~250ms while the lift runs the 800ms Figma curve. */
.btn-contact > *{
  translate:var(--mx) var(--my);
  transform:translateY(var(--pop));
  transition:translate .25s cubic-bezier(.22,.61,.36,1),
             transform var(--pop-dur) var(--pop-ease);
}
.btn-contact:hover,
.btn-contact:focus-visible{--pop:calc(-6 * var(--u));}
.btn-contact.is-pulled > *{transition:translate .12s linear,
                                      transform var(--pop-dur) var(--pop-ease);}
/* The union bitmap is 110x30.156 sitting at y=-2, exported with a 0.5px
   stroke gutter on every side — hence the -0.5 nudge and 111x32 box. */
.btn-contact__shape{
  position:absolute;
  left:calc(-0.5 * var(--u));
  top:calc(-2.5 * var(--u));
  width:calc(111 * var(--u));
  height:calc(32 * var(--u));
  overflow:visible;
}
.btn-contact__shape--g1{mix-blend-mode:screen; filter:blur(calc(15 * var(--u)));}
.btn-contact__shape--g2{mix-blend-mode:screen; filter:blur(calc(5  * var(--u)));}

/* background blur, clipped to the union outline (objectBoundingBox path so it
   scales with --u instead of being frozen at 1920px) */
.btn-contact__backdrop{
  position:absolute;
  left:calc(-0.5 * var(--u));
  top:calc(-2.5 * var(--u));
  width:calc(111 * var(--u));
  height:calc(32 * var(--u));
  -webkit-backdrop-filter:blur(calc(17 * var(--u)));
  backdrop-filter:blur(calc(17 * var(--u)));
  clip-path:url(#clip-contact-union);
}

.btn-contact__num,
.btn-contact__label{
  position:absolute; top:0;
  height:calc(24 * var(--u));
  font:500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.06em;
  color:#fff;
  white-space:nowrap;
}
.btn-contact__num  {left:calc(8  * var(--u)); width:calc(19 * var(--u));}
.btn-contact__label{left:calc(35 * var(--u)); width:calc(67 * var(--u));}

/* Face gradient. Default (Figma 423:1567) #FF4208@.27 -> #FF5A27@.80.
   HOVER (Figma 423:1227)               #FF4208@.70 -> #FF4027@1.0
   Only the face changes — both glow layers keep the default ramp. */
#gContactFace .cf-a{stop-color:#FF4208; stop-opacity:.27;
  transition:stop-color .18s var(--ease), stop-opacity .18s var(--ease);}
#gContactFace .cf-b{stop-color:#FF5A27; stop-opacity:.8;
  transition:stop-color .18s var(--ease), stop-opacity .18s var(--ease);}
.btn-contact:hover #gContactFace .cf-a,
.btn-contact:focus-visible #gContactFace .cf-a{stop-opacity:.7;}
.btn-contact:hover #gContactFace .cf-b,
.btn-contact:focus-visible #gContactFace .cf-b{stop-color:#FF4027; stop-opacity:1;}

```

Tokens it reads. These are five non-contiguous lines of the `:root` block, not
a contiguous run — quoted here with their own line numbers and their source
indentation:

```css
  --u: calc(100vw / 1920);                    /* index.html:34  */
  --ucap: min(1px, calc(100vw / 1920));       /* index.html:41  */
  --ease: cubic-bezier(.22,.61,.36,1);        /* index.html:49  */
  --expo: cubic-bezier(.16,1,.3,1);           /* index.html:52  */
  --pop-ease: cubic-bezier(0, 1.03, 0, .99);  /* index.html:55  */
  --pop-dur: 800ms;                           /* index.html:56  */
```

(the trailing `/* index.html:N */` comments are added here as an index; the
declarations themselves are byte-for-byte the source lines. Both `--u` and
`--ucap` are overwritten at runtime by §4.9.3.)

`clip-path:url(#clip-contact-union)` on `.btn-contact__backdrop` resolves to an
inline `<clipPath id="clip-contact-union" clipPathUnits="objectBoundingBox">`
in the shared defs at **index.html:3911**. It is `objectBoundingBox` so it scales
with `--u` instead of being frozen at 1920 px. If that def is not present the
backdrop blur is unclipped and paints a rectangle.

Footer-specific overrides (index.html:2636-2664) put the button at
`width:calc(113 * var(--u))` with the label at `left:calc(8 * var(--u));
width:calc(97 * var(--u)); font-weight:600` (Semibold 16/24, ls .06em), and give
it its own gradient id `#gBookFace` with the same ramp as the nav's
`#gContactFace`: rest `#FF4208 @ .27 -> #FF5A27 @ .80`, hover/focus
`#FF4208 @ .70 -> #FF4027 @ 1.0`, both stops transitioning on
`.18s var(--ease)`.

One structural difference the base CSS does not make obvious: the nav button
markup carries `<span class="btn-contact__num">[2]</span>` (index.html:7078) and
the **footer CTA does not** — its `<a>` holds only the two glow `<img>`s, the
backdrop span, the face `<svg>` and the label. That is why the footer overrides
the label from the base `left:35u / width:67u` (index.html:544) to
`left:8u / width:97u`: with no `[2]` slot the label starts at the button's own
left inset. `.btn-contact__num` at index.html:543 therefore matches nothing in
the footer, and the base rules for it can be dropped from a footer-only rebuild.
Also note the base sets `left:calc(94 * var(--u)); top:0` — both are overridden
by the percentage placement in `.btn-contact--ftr`, so a footer-only port must
keep the override or the button lands at the top-left of the zone.

#### 4.9.2 Magnetism + label scramble — index.html:8066-8189

**This module binds to the FOOTER CTA, not to the nav button.** It selects
`document.querySelector('.btn-contact')`, and in document order the footer's
`.btn-contact.btn-contact--ftr` (index.html:5069) comes before the nav's
`.btn-contact` (index.html:7063), because the footer section is emitted at
index.html:5017 and `.chrome` (`<div class="chrome">`) at index.html:7029. The comments in the module
("so it never detaches from the nav") describe the nav button. Verified by line
order in index.html; the selector takes the first match only, so exactly one
button — the footer's — gets magnetism and the scramble, and the nav's CONTACT
gets neither. Flagging it because it changes what the footer CTA does, and
because it looks like the opposite of the authored intent.

**Source: index.html:8066-8189 — verbatim.**

```js

/* CONTACT button: cursor magnetism + code-scramble label.
   The lift itself is pure CSS (Figma's -6y on the 800ms curve); this only
   feeds --mx/--my, which ride the `translate` property so they can settle in
   250ms without dragging the 800ms lift along with them. */
(function () {
  var btn = document.querySelector('.btn-contact');
  if (!btn) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- magnetism ---------------- */
  var RADIUS = 150;   // design px around the button where the pull begins
  var PULL   = 0.34;  // fraction of the cursor offset actually applied
  var CAP    = 13;    // design px ceiling, so it never detaches from the nav
  var pending = null, raf = 0;

  function unit() { return document.documentElement.clientWidth / 1920; }

  function commit() {
    raf = 0;
    var e = pending; pending = null;
    var U = unit();
    var r = btn.getBoundingClientRect();

    // Magnetism yields the moment the cursor is over the button: it releases to
    // centre and the only thing still moving is the -6 lift, so the elevated
    // position reads as a settled stop rather than something that keeps drifting.
    //
    // Tested against THIS rect on purpose. The pull and lift are applied to the
    // children, never to .btn-contact itself, so this box is the resting layout
    // position and never moves. Testing the painted position instead (or :hover,
    // which follows it) would oscillate: the pull drags the button under the
    // cursor, that releases it, it springs back out, and it pulls again.
    if (e.clientX >= r.left && e.clientX <= r.right &&
        e.clientY >= r.top && e.clientY <= r.bottom) {
      btn.classList.remove('is-pulled');
      btn.style.setProperty('--mx', '0px');
      btn.style.setProperty('--my', '0px');
      return;
    }
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    var R = RADIUS * U;
    var d = Math.hypot(dx, dy);
    if (d > R) {
      btn.classList.remove('is-pulled');
      btn.style.setProperty('--mx', '0px');
      btn.style.setProperty('--my', '0px');
      return;
    }
    // quadratic falloff: full strength near the button, nothing at the rim,
    // so the pull fades in instead of snapping on at the radius boundary
    var k = PULL * (1 - (d / R) * (d / R));
    var cap = CAP * U;
    btn.classList.add('is-pulled');
    btn.style.setProperty('--mx', Math.max(-cap, Math.min(cap, dx * k)).toFixed(2) + 'px');
    btn.style.setProperty('--my', Math.max(-cap, Math.min(cap, dy * k)).toFixed(2) + 'px');
  }

  if (!reduced) {
    addEventListener('pointermove', function (e) {
      pending = e;
      if (!raf) raf = requestAnimationFrame(commit);
    }, { passive: true });
  }

  /* ---------------- scramble ---------------- */
  var label = btn.querySelector('.btn-contact__label');
  var TEXT = label.textContent;
  var CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var sraf = 0, pools = null;

  /* MD Thermochrome is NOT monospaced — A-Z0-9 span six different advances
     (0.352 to 0.703 em). Swapping in random glyphs would change the label's
     width every frame and make the button visibly jitter. So each slot only
     ever draws from the glyphs whose advance matches the character that
     belongs there, which pins the width exactly while still looking random.
     Measured in the browser rather than hardcoded, so it survives a font swap. */
  function buildPools() {
    var cs = getComputedStyle(label);
    var probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;top:-9999px;left:-9999px';
    probe.style.fontFamily = cs.fontFamily;
    probe.style.fontSize = cs.fontSize;
    probe.style.fontWeight = cs.fontWeight;
    probe.style.letterSpacing = cs.letterSpacing;
    document.body.appendChild(probe);
    function w(ch) { probe.textContent = ch; return Math.round(probe.getBoundingClientRect().width * 100); }
    var byChar = {};
    CHARS.split('').forEach(function (c) { byChar[c] = w(c); });
    var out = TEXT.split('').map(function (ch) {
      if (ch === ' ') return [' '];
      var tw = w(ch);
      var p = CHARS.split('').filter(function (c) { return byChar[c] === tw; });
      return p.length ? p : [ch];
    });
    probe.remove();
    return out;
  }

  function scramble(dur) {
    if (!pools) pools = buildPools();
    cancelAnimationFrame(sraf);
    var n = TEXT.length;
    var t0 = performance.now();
    // stagger the settle point left-to-right so it resolves like a readout
    var settle = [];
    for (var i = 0; i < n; i++) settle.push(dur * 0.30 + (i / n) * dur * 0.70);
    (function tick(now) {
      var t = now - t0, out = '', done = true;
      for (var i = 0; i < n; i++) {
        if (t >= settle[i]) { out += TEXT[i]; }
        else { var p = pools[i]; out += p[(Math.random() * p.length) | 0]; done = false; }
      }
      label.textContent = out;
      if (!done) sraf = requestAnimationFrame(tick);
    })(t0);
  }

  if (!reduced) {
    btn.addEventListener('mouseenter', function () { scramble(520); });
    btn.addEventListener('focus', function () { scramble(520); });
  }
})();
```

Magnetism numbers, for the record:

| constant | value | meaning |
|---|---|---|
| `RADIUS` | 150 | design px around the button where the pull begins (scaled by `unit() = clientWidth/1920`) |
| `PULL` | 0.34 | fraction of the cursor offset applied |
| `CAP` | 13 | design px ceiling |
| falloff | `k = PULL * (1 - (d/R)^2)` | quadratic, so the pull fades in instead of snapping on at the rim |
| release | cursor inside the button's **layout** rect | tested against the resting rect, never the painted one, or it oscillates |
| transition | `translate .25s cubic-bezier(.22,.61,.36,1)`, or `.12s linear` while `.is-pulled` | `--mx`/`--my` ride `translate`; the `-6u` lift rides `transform` on `--pop-dur 800ms` |
| scramble | `scramble(520)` on `mouseenter` and `focus` | per-slot settle at `dur*0.30 + (i/n)*dur*0.70` |
| scramble pool | `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789` filtered to glyphs with the **same measured advance** as the character in that slot | MD Thermochrome is not monospaced (0.352 to 0.703 em); this pins the label width |
| reduced motion | both magnetism and scramble are gated behind `!reduced` | |

The scramble runs on the label text `BOOK A CALL` (`TEXT = label.textContent`
captured once at module init).

#### 4.9.3 The `--u` / `--ucap` sync — index.html:7427-7442

Every `calc(N * var(--u))` in the footer, and the whole capped type column,
depends on this module (index.html:7427-7442; the IIFE itself is 7431-7442).
It is the only writer of either property at
runtime; the `:root` declarations are fallbacks that are wrong by the scrollbar
gutter as soon as the page is taller than one viewport.

**Source: index.html:7427-7442 — verbatim.**

```js
<script>
/* Keep --u locked to the real content width. 100vw includes the scrollbar
   gutter, so once this page grows past one viewport the CSS fallback would
   drift by ~15px worth of scale. */
(function () {
  var root = document.documentElement;
  function sync() {
    var u = root.clientWidth / 1920;
    root.style.setProperty('--u', u + 'px');
    // capped twin — see the :root declaration. Refined here too, or the footer
    // column would keep the CSS fallback's scrollbar drift after --u lost it.
    root.style.setProperty('--ucap', Math.min(1, u) + 'px');
  }
  sync();
  addEventListener('resize', sync, { passive: true });
})();
```

`--ucap` is `min(1, clientWidth/1920)` px, which is the JS twin of the CSS
`min(1px, calc(100vw / 1920))` at index.html:41. Both are needed: the CSS one
covers the frames before this script runs, the JS one is the accurate value.

---

### 4.10 Assets

Everything the footer actually touches, with real sizes checked on disk:

| path | intrinsic size | bytes | used by |
|---|---|---|---|
| `assets/js/hud-frames.js` | n/a (JS) | **289,568** | `<script src>` at index.html:5299 |
| `assets/svg/ftr-wordmark.svg` | `width="1392" height="186"`, `viewBox="0 0 1392 186"` | 114,348 | `.ftr__mark` (index.html:5050), drawn at `1391.1u x 185.4u` |
| `assets/svg/contact-union.svg` | `width="111" height="32"`, `viewBox="0 0 111 32"` | 3,517 | the two `mix-blend-mode:screen` glow copies of `#ftrCta` (index.html:5070-5071) |
| `assets/svg/logo.svg` | — | 2,512 | `.logo`, part of the shared chrome that evacuates with the HUD |
| `assets/fonts/fonts.css` | n/a (CSS, 5 `@font-face`, all `data:` URIs) | **182,309** | `<link rel="stylesheet">` at index.html:7 — supplies `'PP NeueBit'` 700 and `'MD Thermochrome'` 500/600 |
| `hud.png` (repo root) | **5760 x 3240** px | 160,802 | reference render only; gitignored per README.md:2566 |

The two HUD plates are **not** files. They are percent-encoded
`data:image/svg+xml,` strings inside `assets/js/hud-frames.js`:

```
assets/js/hud-frames.js   16 lines, 289,568 bytes
  lines  1-14  block comment (the rationale; reproduced below)
  line   15    window.CNVRT_HUD_REST = "data:image/svg+xml,…";   41,352 chars on the line
                 URI payload 41,325 chars
                 SVG header: width="1839" height="976" viewBox="0 0 1839 976" fill="none"
  line   16    window.CNVRT_HUD_FULL = "data:image/svg+xml,…";  247,528 chars on the line
                 URI payload 247,501 chars
                 SVG header: width="1849" height="954" viewBox="0 0 1849 954" fill="none"
```

Its two exported symbols are exactly `window.CNVRT_HUD_REST` and
`window.CNVRT_HUD_FULL`, read at index.html:6875-6876. It is a **classic
script**, not a module, and must load before the lens `<script>` at 6695 — it
does, at index.html:5299.

Verbatim header of `assets/js/hud-frames.js:1-14`:

```js
/* Footer HUD frames — Figma 455:4267 (rest) and 455:4528 (full). GENERATED.
 *
 * These are the only copies of the two assets. They are data: URIs rather
 * than .svg files because on a file:// page every local image is cross-origin,
 * and WebGL's texImage2D HARD-ERRORS on a canvas a cross-origin image has
 * touched (canvas2d only taints silently). data: is the one local scheme that
 * counts as same-origin.
 *
 * REST is 1839x976 at (46,68) in the 1920x1080 plate; FULL is 1849x954 at
 * (35.5,63). Those boxes are hard-coded in the lens — keep them in step.
 *
 * To change either: re-export the node as SVG, round coords to 2dp,
 * percent-encode, replace the string.
 */
```

**This file is the only copy of those two assets and must be copied wholesale.**
There is no `.svg` on disk for either plate, no build step that regenerates
them, and the design boxes `[46,68,1839,976]` / `[35.5,63,1849,954]` are
hard-coded a second time in index.html:6875-6876 — the two must stay in step.

Assets the brief named that the footer does **not** use:

| path | size | bytes | actually used at |
|---|---|---|---|
| `assets/svg/ico-linkedin.svg` | `width="14" height="14"`, `viewBox="0 0 24 24"`, fill `#FFF1E9` | 499 | index.html:7225 (side nav) |
| `assets/svg/ico-x.svg` | `width="14" height="14"`, `viewBox="0 0 24 24"`, fill `#FFF1E9` | 280 | index.html:7228 (side nav) |
| `assets/svg/view-union.svg` | `width="146" height="32"` | 1,059 | index.html:4421-4423 (work showcase VIEW button) |

The footer's LINKEDIN and X entries are plain `<a class="ftr__lnk">` text set in
PP NeueBit, not icons.

**Fonts.** Everything in the footer column is
`700 calc(20 * var(--u))/calc(14.2822 * var(--u)) 'PP NeueBit', monospace` with
`letter-spacing:calc(1.2 * var(--u))`. The CTA label is
`500 calc(16 * var(--u))/calc(24 * var(--u)) 'MD Thermochrome', monospace`,
`letter-spacing:.06em`, overridden to `font-weight:600` in the footer.

Both faces resolve — they are **not** external. `index.html:7` is
`<link rel="stylesheet" href="assets/fonts/fonts.css">`, and that file
(**182,309 bytes**) is nothing but five `@font-face` rules whose `src` is a
`data:` URI, for the same `file://` reason the HUD plates are data URIs. Its
header says so: *"cnvrt hero — fonts embedded as data URIs so the page renders
when opened directly from disk (file:// blocks cross-origin font fetches)."*

| `@font-face` | weight | format | fonts.css line | needed by the footer |
|---|---|---|---|---|
| `'OffBit Trial'` | 700 | `data:font/woff2;base64` | 4-10 | no |
| `'MD Thermochrome'` | 500 | `data:font/woff2;base64` | 12-18 | yes — CTA label default |
| `'MD Thermochrome'` | 600 | `data:font/otf;base64` | 20-26 | **yes — the footer CTA sets `font-weight:600`** |
| `'OffBit 101'` | 700 | `data:font/woff2;base64` | 28-34 | no |
| `'PP NeueBit'` | 700 | `data:font/woff2;base64` | 40-46 | yes — the whole `.ftr__col` |

All five carry `font-display:block`. The un-inlined originals are also on disk
next to it and are **not** referenced by anything:
`assets/fonts/MDThermochrome0.3-Medium-Trial.woff2` (12,200 B),
`MDThermochrome0.3-Semibold-Trial.otf` (40,132 B),
`OffBitTrial-101Bold.woff2` (10,484 B), `OffBitTrial-DotBold.woff2` (12,764 B).
There is no loose PP NeueBit file — the fonts.css comment records it as
"present on the machine as ppneuebit-bold.otf; converted to woff2 and inlined",
`upem 4096, usWeightClass 700, hhea asc/desc 2194/-585`. To rebuild the footer
elsewhere you must carry `assets/fonts/fonts.css` (or re-embed those three
faces); the `monospace` fallback changes every measured advance and the label
scramble's width-matching pool with it.

---

### 4.11 Integration contract

#### DOM the JS reaches for

| identifier | kind | reached by | line |
|---|---|---|---|
| `contact` | element id (`<section class="ftr">`) | `document.getElementById('contact')` | 6721, 5118 |
| `.ftr__lens` | class | `sec.querySelector('.ftr__lens')` | 6722 |
| `.ftr__stars` | class | `sec.querySelector(".ftr__stars")` | 5119 |
| `ftrZone` | element id (`.ftr__zone`) | `document.getElementById('ftrZone')` | 6723 |
| `ftrCta` | element id (`.btn-contact--ftr`) | `document.getElementById('ftrCta')` | 6723, 5120 |
| `is-open` | class **written** on `#contact` | `sec.classList.toggle('is-open',v)` | 6749 |
| `hud-open` | class **written** on `<body>` | `document.body.classList.toggle('hud-open',v)` | 6750 |
| `past-top` | class **written** on `<html>` | `root.classList.toggle('past-top', !!v)` | 4154 |
| `.btn-contact` | class | `document.querySelector('.btn-contact')` -> resolves to `#ftrCta` | 8072 |
| `.btn-contact__label` | class | `btn.querySelector('.btn-contact__label')` | 8133 |
| `is-pulled` | class **written** on the CTA | 8101 / 8111 / 8120 | |
| `window.CNVRT_HUD_REST` | global | `plate(window.CNVRT_HUD_REST, [46,68,1839,976])` | 6875 |
| `window.CNVRT_HUD_FULL` | global | `plate(window.CNVRT_HUD_FULL, [35.5,63,1849,954])` | 6876 |
| `gBookFace` | SVG gradient id, inline in the CTA | CSS only (`#gBookFace .cf-a/.cf-b`) | 5077, 2657-2664 |
| `clip-contact-union` | SVG clipPath id in the shared defs | `clip-path:url(...)` on `.btn-contact__backdrop` | 3911, 531 |

Classes that exist only as CSS hooks and are never touched by JS:
`.ftr__col`, `.ftr__strap`, `.ftr__grp`, `.ftr__grp--find`, `.ftr__grp--jump`,
`.ftr__grp-h`, `.ftr__lnk`, `.ftr__mark`, `.ftr__meta`, `.ftr__meta--l`,
`.ftr__meta--r`, `.btn-contact__shape`, `--g1`, `--g2`, `.btn-contact__backdrop`.

#### CSS custom properties

| property | declared at | read by | written by JS |
|---|---|---|---|
| `--u` | `:root` at index.html:34 (`--u: calc(100vw / 1920)`), re-declared `.ftr{--u:var(--ucap)}` (2437) and `.ftr__zone{--u:var(--ucap)}` (2545) | every `calc(N * var(--u))` in the footer | `root.style.setProperty('--u', u+'px')` at 7435 |
| `--ucap` | `:root` at index.html:41 as `min(1px, calc(100vw / 1920))` | `.ftr`, `.ftr__zone` | `root.style.setProperty('--ucap', Math.min(1,u)+'px')` at 7438 |
| `--ease` | `:root` at 49, `cubic-bezier(.22,.61,.36,1)` | evacuation opacity+filter, link hover, gradient stops | no |
| `--expo` | `:root` at 52, `cubic-bezier(.16,1,.3,1)` | evacuation transform | no |
| `--pop-ease` | `:root` at 55, `cubic-bezier(0, 1.03, 0, .99)` | `.btn-contact > *` transform | no |
| `--pop-dur` | `:root` at 56, `800ms` | `.btn-contact > *` transform | no |
| `--pop` | `.btn-contact` at 486, `0px` -> `calc(-6 * var(--u))` on hover/focus | the `-6` lift | no (pure CSS) |
| `--mx`, `--my` | `.btn-contact` at 487-488, `0px` | `translate` on `.btn-contact > *` | yes, 8102-8103 / 8112-8113 / 8121-8122 |

#### What must exist for the subsystem to work

1. `<section id="contact" class="ftr">` containing `canvas.ftr__stars`,
   `canvas.ftr__lens`, `#ftrZone`, and `#ftrCta` **inside** `#ftrZone`.
2. `assets/js/hud-frames.js` loaded before index.html:6695, defining both
   globals. Without it `plate()` warns `[lens] HUD asset missing`, `ready` stays
   false, and `tick()` returns at `if(!REST.ready&&!FULL.ready) return;` — the
   lens canvas paints nothing but the rest of the footer is unaffected.
3. `--u` and `--ucap` set on `<html>` by the sync at index.html:7427-7442
   (reproduced verbatim in §4.9.3), or the `:root` fallbacks at index.html:34
   and 41.
4. `<clipPath id="clip-contact-union">` in the document (index.html:3911).
5. Network reachability of `https://esm.sh/three@0.185.1` for the starfield only.
6. `.chrome` as a **sibling** of `.ftr` holding `.logo` and `.nav` — the
   `body.hud-open` mirror exists precisely because those cannot be selected from
   inside `.ftr`.
7. `assets/fonts/fonts.css` (linked at index.html:7) for `'PP NeueBit'` 700 and
   `'MD Thermochrome'` 500/600. Falling back to `monospace` changes every
   measured advance, which moves the column *and* changes the scramble's
   same-width glyph pool (§4.9.2).
8. An `id="book"` target if the CTA is meant to go anywhere — there is none in
   index.html today (§4.1, FIRE).

#### What it publishes for others

* `body.hud-open` — the only **class** the footer exports. Consumed by
  index.html:2611-2623 to clear `.logo` and `.nav`. Nothing else reads it.
* `#contact` is the anchor target of exactly three links elsewhere in the
  document: the FAQ ask button `<a class="faq__askBtn" href="#contact">`
  (index.html:4994), the shared chrome's `<a class="btn-contact"
  href="#contact">` (index.html:7063), and the top nav's
  `<a class="tnav__c tnav__contact" id="tnavContact" href="#contact">`
  (index.html:7249). Nothing in the footer links to `#contact`.
* `.ftr`'s **document position** is read by a module outside this subsystem.
  The top-nav driver does `var ftrEl = document.querySelector('.ftr')`
  (index.html:12702) and caches `ftrTop = rect.top + scrollY`
  (index.html:12706), then at index.html:12964-12966 drives its own exit off it:

  ```js
    gone = smoothstep(0, 1, Math.min(1, Math.max(0, (mid - ftrTop) / (innerHeight * 0.5))));
    nav.style.transform = gone > 0
      ? 'translate3d(0,' + (-gone * 132 * uCache).toFixed(1) + 'px,0)' : '';
  ```

  where `mid = scrollY + innerHeight/2`. So the `.tnav` bar slides up to
  `-132 * (clientWidth/1920)` px and its opacity is multiplied by `(1 - gone)`
  over the half-viewport that ends at the footer's top edge — i.e. **the footer
  arriving is what removes the top nav**, independently of `hud-open`. Rebuild
  the footer under a different class or in a different document position and
  that exit silently stops working.

#### What drives it

Nothing external. In particular **`window.SY` does not drive the footer HUD**.
`SY` only drives `html.past-top`, which shares the chrome-exit CSS with
`body.hud-open` so a scroll that happens to open the HUD does not fight itself.

---

### 4.12 Reduced motion

Four separate paths, and they do different things:

1. **Global CSS** (index.html:2666-2668, the tail of the footer block):
   `@media (prefers-reduced-motion: reduce){ *{transition-duration:.01ms
   !important; animation-duration:.01ms !important} }`. The evacuation still
   happens, instantly.
2. **Lens** (index.html:6725, 6976-6986): `REDUCE` skips all easing —
   `open=zoneHot?1:0; warp=0; yawX=yawY=0;`. The HUD still swaps, still wipes on
   (`uReveal` jumps straight to `2.05`), but there is no warp over-drive and no
   yaw. The rAF loop keeps running; the `dirty` gate still stops redraws.
3. **Starfield** (index.html:5124, 5265-5272): `REDUCE` skips the CTA bindings
   entirely, calls `size()`, renders **one** frame, and returns. No rAF loop, no
   motion, no hyperwarp. `addEventListener("resize", …)` re-renders that single
   frame — which is mandatory, see §4.6.
4. **Magnet + scramble** (index.html:8125, 8185): both gated behind `!reduced`.

---

### 4.13 Perf notes

From the code:

* The lens is **dirty-gated**. A settled frame does zero GPU work. Only the
  ~400 ms transition draws both plates; rest and full-HUD are one draw each.
* The lens shader is 7 texture fetches per fragment (6 for split x chroma, 1 for
  glow) plus two early `discard`s (`rv<=0.002`, `m<=0.003`).
* Both modules gate on `IntersectionObserver` with `rootMargin` `160px` and on
  `document.hidden`.
* Both cap `dt` at `0.05` s so a tab-return does not teleport the state.
* Both cap device pixel ratio at `2`.
* The starfield uploads **nothing** per frame — three uniform writes and one
  instanced draw of `N` quads (700..2600).
* The two plate textures are `2560 x 1503` and `2560 x 1470` RGBA, mipmapped
  under WebGL2. That is ~15.4 MB + ~15.1 MB of texel storage before mips,
  rasterised and uploaded on image load.

Outstanding items from PERF.md, "Footer":

| change | effort | note |
|---|---|---|
| Upload the two HUD plates as single-channel textures | small | Only `.a` is ever read. |
| Defer the two plate rasterisations and mipmap builds off the load path | trivial | |
| Drop the starfield's unused depth buffer and its per-frame clear | trivial | |
| Give the lens canvas the same pixel budget `#env` already has | trivial | |
| Move the footer HUD's `getBoundingClientRect` behind its own dirty gate | small | |

PERF.md also records a confirmed footer wave-grid leak (12 draws + 10 FBO binds
per frame per card at y = 30,421) and ranks it **low** because it is confined to
the last 3.6% of scroll where no scrubbed animation is running.

---

### 4.14 UNVERIFIED

* **Touch behaviour** (§4.7) is derived from the Pointer Events model applied to
  this code, not observed on a device.
* ~~**Font file locations**~~ — RESOLVED, see §4.10: `assets/fonts/fonts.css`,
  linked at index.html:7, carries all five faces as `data:` URIs. Nothing about
  the footer's type is unverified any more.
* ~~**`hud.png` provenance**~~ — RESOLVED: `README.md:2566` lists `hud.png`
  among the paths `.gitignore` excludes as "working material the site doesn't
  reference". It is a reference render, by the repo's own account. Still true
  that no line of `index.html` and no file under `assets/` points at it (5760 x
  3240, 160,802 bytes).
* **The `.btn-contact` selector resolving to the footer CTA** (§4.9.2) is
  verified by document order in index.html, but whether that is intended is not
  — the module's own comments describe the nav button.
* **Figma node ids** (527:4652, 455:4267, 455:4528, 564:7307/7309/7310/7312,
  535:5617/5618, 527:4653/4654/4664/4665, 423:1560) are copied from the source
  comments; the Figma file itself was not opened.
* **`href="#book"`** — that no `id="book"` / `name="book"` exists in index.html
  is verified by grep (§4.1). Whether the dead anchor is an oversight or a
  placeholder for a booking route is not stated anywhere in the repo.
* **Where the footer's rendering is actually seen** — nothing in this pass was
  run in a browser. Every behavioural claim here is read out of the source; the
  only measured numbers quoted (the 1920→1600 resize wiping the starfield, the
  lit-pixel count 82→0) are quoted from the source's own comment at
  index.html:5254-5262, not re-measured.


## 5. PRICING CARDS

There is no `.price` section in this file. The pricing section IS the white
frame the work section's exit turn opens (`.work__seed`, Figma `533:5504`), and
the two cards are that frame's DOM children. The 100vh box that used to sit
under the work section was deleted outright; the page is 100vh shorter for it.
Consequence, stated in the source: the pricing state is arrived at on the LAST
frame of the work section's pin, so it is not dwelt on.

Three things make the cards live:

1. **Geometry** — two nested counter-rotating boxes put the cards back into
   upright 1920-design pixels inside a frame that is at `rotate(180deg)` and in
   the exit zoom's own units.
2. **The clip** — the frame's growing `clip-path` masks the cards for free; each
   card additionally carries its own rounded `inset()` clip, written per frame by
   `setExit`, so the pair opens from one seam.
3. **The canvas** — a three.js instanced-cube wave grid paints the card SURFACE
   (not an overlay), reading the card's own gradient stops off `data-top` /
   `data-bot`, gated to only render while the frame is visible and to only
   receive pointer events once the turn has finished.

---

### 5.1 Card anatomy — three stacked layers

Each `.price__card` is `position:absolute; left:0;` at `1096 x 405` design px and
holds exactly three children, in DOM order (DOM order is the z-order — no
`z-index` is used anywhere in this subsystem):

| # | element | file / role | why |
|---|---|---|---|
| 1 | `<img src="assets/svg/card-top.svg">` / `card-bot.svg` | the whole card: squircle path filled with the vertical gradient, PLUS the 1px inside gradient stroke | this is the fallback. If three.js fails to import or there is no WebGL context, this is all you see and it is the complete Figma card. |
| 2 | `<canvas class="price__cv" data-top data-bot>` | the wave grid, rendered OPAQUE | it paints the card surface. Its scene background is the card's own gradient and the cube base tone is derived from the same two stops, so the canvas edge is invisible. It is `opacity:0` until a frame has actually rendered (`.is-live`). |
| 3 | `<img class="price__edge" src="assets/svg/card-top-edge.svg">` / `card-bot-edge.svg` | the stroke half of the card SVG, alone, on transparent | **why the stroke is re-laid on top:** the canvas in layer 2 is opaque and covers the full `inset:0` box of the card, which means it covers the 1px inside stroke that layer 1 drew. The edge SVG is the same clipped, width-2, inside-only stroke with nothing else in it, so putting it back above the canvas restores the card's rim without re-drawing the fill. It is `pointer-events:none` so it does not eat the pointermove the wave grid listens for. |

The canvas cannot simply be `mix-blend-mode:screen` over the card, and the source
says why: the additive bloom needs an opaque base to add onto, and a transparent
canvas in screen blend turns the near-black base tone into a flat grey wash.
Because it is opaque it must be clipped to the same squircle — done with an SVG
`mask-image` data-URI at `mask-size:100% 100%`, because an SVG mask scales with
the element, which `clip-path:path()` in fixed design px could never do.

---

### 5.2 HTML — both cards, verbatim

Source: `index.html:4470-4500` (the frame, its picture, the comment that states
the `data-top`/`data-bot` contract, and both cards).

```html
        <div class="work__seed" id="wkSeed" aria-hidden="true">
          <img class="work__seed__img" id="wkSeedImg" src="assets/img/work-seed.webp" alt="">

          <!-- ---- THE PRICING CARDS ----
               They live IN the frame. The frame's growing clip-path is the mask,
               so they cannot get outside it while it is still opening and there
               is no second mask to keep in step.

               The wrapper turns 180deg to cancel the exit's own turn, exactly as
               the picture above does, so everything below is authored upright in
               the 1920 design's px. See .work__seed__cards for where the offsets
               come from.

               data-top/-bot are the card SVG's own fill stops; the wave grid
               reads them so its background and cube base tone are the card
               itself and not an approximation of it. -->
          <div class="work__seed__cards">
            <div class="price__cards" id="prCards">
              <div class="price__card">
                <img src="assets/svg/card-top.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#2F2F2F" data-bot="#272727" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-top-edge.svg" alt="" aria-hidden="true">
              </div>
              <div class="price__card">
                <img src="assets/svg/card-bot.svg" alt="" aria-hidden="true">
                <canvas class="price__cv" data-top="#272727" data-bot="#181818" aria-hidden="true"></canvas>
                <img class="price__edge" src="assets/svg/card-bot-edge.svg" alt="" aria-hidden="true">
              </div>
            </div>
          </div>
        </div>
```

The colour pairs, exactly as written:

| card | `data-top` | `data-bot` | matches SVG gradient |
|---|---|---|---|
| `.price__card:nth-child(1)` (top) | `#2F2F2F` | `#272727` | `card-top.svg` `<linearGradient id="ftop">` stops |
| `.price__card:nth-child(2)` (bottom) | `#272727` | `#181818` | `card-bot.svg` `<linearGradient id="fbot">` stops |

Both canvases are `aria-hidden="true"`, as are both `<img>` per card and the
whole `.work__seed`. There is no text, no button and no link inside the cards in
this build — the copy row (`#wkMeta`) that carries "the two card buttons" is a
sibling of the frame in the work section, not a child of the cards.

---

### 5.3 CSS

#### 5.3.0 The frame itself — `index.html:2208-2260`, verbatim

The numbers in 5.3.4's first three rows come from here. This is the box the
cards live inside; nothing in 5.3.1/5.3.2 defines it, so it has to be rebuilt
first or the cards have no coordinate system.

```css
/* 533:5504 'new frame' — white, radius 20, clips its content (nothing in it
   yet; it is the mask the pricing section will be built through).

   THE BOX IS ITS 180deg POSE SOLVED BACKWARDS. The Figma render puts it at
   1733 x 977 on screen with its top-left at (94, 32) of the 1920x1080
   viewport; undoing translate -> rotate(180) -> scale(1.398148) about the
   pivot gives the local rect below. It rides the wrapper rather than
   counter-rotating, because a rectangle at 180deg is the same rectangle.

   NOT VERIFIED: cornerSmoothing. The pricing cards in this file are squircles
   at smoothing 1.0 and are drawn as generated paths for exactly that reason;
   this node was read through codegen, which reports the radius and drops the
   smoothing, and the REST probe needs a token this machine does not have. At
   20px on a 1733px box the two are a sub-pixel apart, so it ships as a plain
   radius — but if this frame is ever used at a smaller size, check it.

   The clip-path is what grows: insets in PERCENT of the element's own box, so
   the corner never gets squashed into an ellipse the way a scaleX would squash
   it. The RADIUS is written per frame too, and it arrives LATE — the frame is a
   hard-cornered sliver for most of the growth and only rounds off as it reaches
   its edges. Default here is the hairline it is born as: square. */
.work__seed{
  position:absolute;
  left:calc(340.078 * var(--u));   top:calc(43.210 * var(--u));
  width:calc(1239.228 * var(--u)); height:calc(698.760 * var(--u));
  background:#fff;
  clip-path:inset(10.897% 49.918% 14.891% 49.967%);
  visibility:hidden;
  pointer-events:none;
}
/* The picture inside the frame, and it is simply THERE - no crossfade up from
   white. The frame opens ON the image rather than resolving into it, so at the
   hairline what you get is a two-pixel strip of the picture itself.
   The white under it stays as a fallback: if the plate ever fails to load you
   get the frame the transition was built around rather than a hole.
   object-fit:cover because the frame is 1239.228x698.760 = 1.7735 and the plate
   is a true 16:9 at 1.7778; a couple of rows get cropped and nothing distorts. */
/* ROTATED 180, WHICH IS NOT OPTIONAL. The frame rides the turn and lands at
   180deg, and "a rectangle at 180deg is the same rectangle" - the reason the
   frame itself needs no counter-rotation - stops being true the moment there is
   a picture in it. Half a turn on the image cancels the parent's, so it lands
   the right way up. It does mean the picture counter-turns while the frame is
   still growing - it is level only at the end - which is visible now that it is
   on from the hairline rather than fading up late. If that reads wrong the fix
   is a gimbal: write rotate(-180 * a) per frame so the picture stays level in
   screen space while the frame turns around it. */
.work__seed__img{
  position:absolute; inset:0; width:100%; height:100%;
  object-fit:cover;
  transform:rotate(180deg);
}

/* ---- THE PRICING CARDS, INSIDE THE FRAME ----
```

Note what is NOT in this rule: no `border-radius`, no `overflow:hidden`. The
"clips its content" of the Figma node is done entirely by the per-frame
`clip-path` (whose default value here, `inset(10.897% 49.918% 14.891% 49.967%)`,
IS the hairline it is born as) — and that same `clip-path` is what masks the
cards, since they are its children. `visibility:hidden` is the default that the
wave module's render gate reads.

#### 5.3.1 The frame-as-mask and the seam — `index.html:2261-2342`, verbatim

```css
   The frame IS the pricing section's mask now. The cards are its CHILDREN, so
   its growing clip-path clips them for free and they cannot escape it while it
   is still opening - there is no second mask to keep in step with the first.

   TWO NESTED BOXES, and both are forced.

   .work__seed__cards is inset:0 of the frame and turns 180deg. A rectangle at
   180deg about its own centre is the same rectangle, so this box still covers
   the frame exactly - what the turn buys is a FLIPPED coordinate system, which
   cancels the wrapper's own. A child placed at (cx, cy) from this box's
   top-left therefore lands at (cx, cy) from the frame's top-left ON SCREEN and
   the right way up, and nothing inside it has to know the section is upside
   down. Same trick as .work__seed__img, one level up so it serves both.

   .price__cards then scales by 1/1.398148 about its own top-left, so everything
   inside is authored in the SAME 1920-design px the cards were drawn in -
   1096x405, the 24px squircles, the run-2 wave zone - and not in the frame's
   local space, which is in the exit zoom's units.

   WHERE THE OFFSETS COME FROM. The frame lands at 1733x977 with its top-left at
   (94, 32) of a 1920x1080 viewport; Figma 434:3933 puts the cards at (370, 126)
   at 1096x814. The inset is therefore (370-94, 126-32) = (276, 94) SCREEN px,
   and this box is measured in the frame's LOCAL space, which is 1.398148x
   smaller: 276/1.398148 = 197.404, 94/1.398148 = 67.232. Checked from the other
   side - the right margin falls out as 1239.228 - 197.404 - 1096/1.398148 =
   257.932 local = 360.6 screen, and the render gives 1827 - 1466 = 361.

   None of this depends on the viewport. The frame's own position does (the exit
   slides its pivot onto 50vh), but the cards ride the frame, so the only space
   these numbers have to be right in is the one that never moves. */
.work__seed__cards{
  position:absolute; inset:0;
  transform:rotate(180deg);
}
.work__seed .price__cards{
  position:absolute;
  left:calc(197.404 * var(--u)); top:calc(67.232 * var(--u));
  transform:scale(0.71523186); transform-origin:0 0;
}
/* THE ELONGATION. The pair opens from ONE seam - the centre of the two of them
   together, not the centre of each. The top card grows from its own BOTTOM edge
   upward and the bottom card from its own TOP edge downward, so what you watch
   is a single line splitting apart, not two cards each unrolling on the spot.

   The seam is 4 design px deep: the cards are 405 tall at y 0 and y 409 in
   their wrapper, so the pair's centre line at 407 falls in the gap between
   them and each opens away from its own side of it.

   It CROSSES the frame's own motion on purpose: the frame is born a vertical
   hairline and opens sideways, the cards are born on a horizontal one and open
   vertically. Two axes, one move.

   Insets in PERCENT of each card's own box, never a scaleY, for exactly the
   reason the frame gives: these are squircles at cornerSmoothing 1.0 drawn as
   generated paths, and a scaleY flattens all four corners into ellipses for the
   whole of the growth, arriving true only on the last frame.

   Born shut, each against the seam. setExit writes them per frame from there. */
/* THE CLIP IS ROUNDED, and with each card's OWN corner radii - top card
   24/24/4/4, bottom card 4/4/24/24 (TL TR BR BL), read straight off the
   generated squircle paths the canvas masks use. A bare inset() is a
   RECTANGLE, so the growing edge carried hard 90deg corners for the whole
   of the move and the 24px corners only snapped in on the last frame.
   The radii are in the cards' own design units, so they ride the wrapper's
   scale like everything else, and CSS shrinks them proportionally on its own
   while the open band is still thinner than a corner - which is exactly what
   a sliver should do rather than demanding an impossible 24. */
.work__seed .price__card:nth-child(1){clip-path:inset(100% 0 0 0 round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u)));}
.work__seed .price__card:nth-child(2){clip-path:inset(0 0 100% 0 round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u)));}

/* ---- THE RIPPLE ONLY WAKES ONCE THE MOVE IS OVER ----
   The wave grid's pointer trail is the section's interaction, and it has no
   business firing at a card that is still a sliver inside a rotating frame.

   The gate is pointer-events and not a flag inside the module, so the events
   genuinely never reach it - there is no trail to arrive part-built, and no
   listener work on a surface nobody can see. .work__seed sets
   pointer-events:none for the whole subtree; this is the one thing that takes
   it back, and only once setExit has put .is-hot on. */
.work__seed .price__card{pointer-events:none;}
.work__seed.is-hot .price__card{pointer-events:auto;}

```

#### 5.3.2 PRICING — `index.html:2343-2407`, verbatim

```css
/* =====================================================================
   PRICING — Figma 434:3855
   ===================================================================== */
/* THERE IS NO .price SECTION ANY MORE. The turn-out's white frame IS this
   section: the cards live inside it (see .work__seed__cards) and the state the
   turn lands on - frame, picture, two cards - is the pricing section. The 100vh
   box that used to sit under the work section held nothing once the cards moved
   out of it, so it was deleted outright rather than kept as dead scroll, and the
   page is 100vh shorter for it.

   Consequence, and it is a real one: the pricing state is arrived at on the LAST
   frame of the work section's pin, so it is not dwelt on - the panel unpins on
   the same scroll and the FAQ starts arriving. That was the call; a hold segment
   at the end of SEG is the one-line lever if it ever wants one.

   The photo plate (434:3929) is gone from the Figma frame - the cards sit
   straight on the picture in the frame now.

   the two cards, 1096x405 each at (370,126) and (370,535) of the 1920 design.
   Position is no longer written here: the frame owns it, because these are its
   children. Only the SIZE is, and it stays in the design's own units. */
.price__cards{
  position:absolute;
  width:calc(1096 * var(--u)); height:calc(814 * var(--u));
}
/* cornerSmoothing is 1.0, so these are squircles — border-radius would give a
   circular arc and read visibly tighter at the 24px corners. The path is
   generated from figma-squircle's corner math and carries the fill plus the
   1px INSIDE gradient stroke (drawn at width 2 and clipped to itself, since
   SVG strokes are centred and have no 'inside' mode). */
.price__card{
  position:absolute; left:0;
  width:calc(1096 * var(--u)); height:calc(405 * var(--u));
}
.price__card:nth-child(1){top:0}
.price__card:nth-child(2){top:calc(409 * var(--u))}
.price__card > img{position:absolute; inset:0; width:100%; height:100%;}
/* The wave grid paints the card SURFACE, not an overlay on it — the cubes carry
   the card's own gradient as their base colour and the scene background is that
   same gradient, exactly as run-2 does it. That is load-bearing: the additive
   bloom needs an opaque base to add onto, and a transparent canvas in screen
   blend turns the near-black base tone into flat grey wash.
   Consequences, both handled below: the canvas hides the card SVG's 1px inside
   stroke (re-laid on top as .price__edge), and it must be clipped to the same
   squircle. An SVG mask scales with the element, which clip-path:path() in
   design px could never do. */
.price__cv{
  position:absolute; inset:0; width:100%; height:100%;
  -webkit-mask-size:100% 100%; mask-size:100% 100%;
  -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat;
  /* revealed only once a frame has actually rendered, so a missing WebGL
     context or a blocked three.js import leaves the plain card SVG standing
     rather than a black hole */
  opacity:0; transition:opacity .45s ease;
}
.price__cv.is-live{opacity:1}
.price__card:nth-child(1) .price__cv{
  -webkit-mask-image:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201096%20405%22%20preserveAspectRatio=%22none%22%3E%3Cpath%20d=%22M%201048%200%20c%2022.6274%200%2033.9411%200%2040.9706%207.0294%20a%2024%2024%200%200%201%200%200%20c%207.0294%207.0294%207.0294%2018.3431%207.0294%2040.9706%20L%201096%20397%20c%200%203.7712%200%205.6569%20-1.1716%206.8284%20a%204%204%200%200%201%20-0%200%20c%20-1.1716%201.1716%20-3.0572%201.1716%20-6.8284%201.1716%20L%208%20405%20c%20-3.7712%200%20-5.6569%200%20-6.8284%20-1.1716%20a%204%204%200%200%201%20-0%20-0%20c%20-1.1716%20-1.1716%20-1.1716%20-3.0572%20-1.1716%20-6.8284%20L%200%2048%20c%200%20-22.6274%200%20-33.9411%207.0294%20-40.9706%20a%2024%2024%200%200%201%200%20-0%20c%207.0294%20-7.0294%2018.3431%20-7.0294%2040.9706%20-7.0294%20Z%22%20fill=%22%23fff%22/%3E%3C/svg%3E");
  mask-image:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201096%20405%22%20preserveAspectRatio=%22none%22%3E%3Cpath%20d=%22M%201048%200%20c%2022.6274%200%2033.9411%200%2040.9706%207.0294%20a%2024%2024%200%200%201%200%200%20c%207.0294%207.0294%207.0294%2018.3431%207.0294%2040.9706%20L%201096%20397%20c%200%203.7712%200%205.6569%20-1.1716%206.8284%20a%204%204%200%200%201%20-0%200%20c%20-1.1716%201.1716%20-3.0572%201.1716%20-6.8284%201.1716%20L%208%20405%20c%20-3.7712%200%20-5.6569%200%20-6.8284%20-1.1716%20a%204%204%200%200%201%20-0%20-0%20c%20-1.1716%20-1.1716%20-1.1716%20-3.0572%20-1.1716%20-6.8284%20L%200%2048%20c%200%20-22.6274%200%20-33.9411%207.0294%20-40.9706%20a%2024%2024%200%200%201%200%20-0%20c%207.0294%20-7.0294%2018.3431%20-7.0294%2040.9706%20-7.0294%20Z%22%20fill=%22%23fff%22/%3E%3C/svg%3E");}
.price__card:nth-child(2) .price__cv{
  -webkit-mask-image:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201096%20405%22%20preserveAspectRatio=%22none%22%3E%3Cpath%20d=%22M%201088%200%20c%203.7712%200%205.6569%200%206.8284%201.1716%20a%204%204%200%200%201%200%200%20c%201.1716%201.1716%201.1716%203.0572%201.1716%206.8284%20L%201096%20357%20c%200%2022.6274%200%2033.9411%20-7.0294%2040.9706%20a%2024%2024%200%200%201%20-0%200%20c%20-7.0294%207.0294%20-18.3431%207.0294%20-40.9706%207.0294%20L%2048%20405%20c%20-22.6274%200%20-33.9411%200%20-40.9706%20-7.0294%20a%2024%2024%200%200%201%20-0%20-0%20c%20-7.0294%20-7.0294%20-7.0294%20-18.3431%20-7.0294%20-40.9706%20L%200%208%20c%200%20-3.7712%200%20-5.6569%201.1716%20-6.8284%20a%204%204%200%200%201%200%20-0%20c%201.1716%20-1.1716%203.0572%20-1.1716%206.8284%20-1.1716%20Z%22%20fill=%22%23fff%22/%3E%3C/svg%3E");
  mask-image:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201096%20405%22%20preserveAspectRatio=%22none%22%3E%3Cpath%20d=%22M%201088%200%20c%203.7712%200%205.6569%200%206.8284%201.1716%20a%204%204%200%200%201%200%200%20c%201.1716%201.1716%201.1716%203.0572%201.1716%206.8284%20L%201096%20357%20c%200%2022.6274%200%2033.9411%20-7.0294%2040.9706%20a%2024%2024%200%200%201%20-0%200%20c%20-7.0294%207.0294%20-18.3431%207.0294%20-40.9706%207.0294%20L%2048%20405%20c%20-22.6274%200%20-33.9411%200%20-40.9706%20-7.0294%20a%2024%2024%200%200%201%20-0%20-0%20c%20-7.0294%20-7.0294%20-7.0294%20-18.3431%20-7.0294%20-40.9706%20L%200%208%20c%200%20-3.7712%200%20-5.6569%201.1716%20-6.8284%20a%204%204%200%200%201%200%20-0%20c%201.1716%20-1.1716%203.0572%20-1.1716%206.8284%20-1.1716%20Z%22%20fill=%22%23fff%22/%3E%3C/svg%3E");}
/* the stroke half of the card SVG, back on top of the canvas */
.price__edge{pointer-events:none;}

```

#### 5.3.3 The `--u` unit these numbers are in

Everything above is `calc(N * var(--u))`, where `--u` is one design pixel of a
1920px-wide stage.

Source: `index.html:29-34`

```css
:root{
  /* One design pixel. The whole hero is authored in Figma's 1920px space and
     scaled from this single unit, so every measurement below is the literal
     number read off the Figma node. JS refines it to clientWidth so a vertical
     scrollbar (once more sections land) can't push --u out of sync. */
  --u: calc(100vw / 1920);
```

It is refined in JS to the real content width so a scrollbar gutter cannot
desync it. Source: `index.html:7427-7442`

```html
<script>
/* Keep --u locked to the real content width. 100vw includes the scrollbar
   gutter, so once this page grows past one viewport the CSS fallback would
   drift by ~15px worth of scale. */
(function () {
  var root = document.documentElement;
  function sync() {
    var u = root.clientWidth / 1920;
    root.style.setProperty('--u', u + 'px');
    // capped twin — see the :root declaration. Refined here too, or the footer
    // column would keep the CSS fallback's scrollbar drift after --u lost it.
    root.style.setProperty('--ucap', Math.min(1, u) + 'px');
  }
  sync();
  addEventListener('resize', sync, { passive: true });
})();
```

`.price__*` never touches `--ucap`. The cards scale with the viewport all the
way up; only the footer subtree re-declares `--u: var(--ucap)`.

#### 5.3.4 The exact geometry, as numbers

| what | value as written | resolved meaning |
|---|---|---|
| `.work__seed` (the frame / the pricing section) | `left:calc(340.078 * var(--u)); top:calc(43.210 * var(--u)); width:calc(1239.228 * var(--u)); height:calc(698.760 * var(--u));` `background:#fff` | its 180deg pose solved backwards from the Figma render 1733x977 at (94,32) of 1920x1080, i.e. divided by the exit zoom 1.398148 |
| `.work__seed` birth clip | `clip-path:inset(10.897% 49.918% 14.891% 49.967%)` | the hairline it is born as, insets in PERCENT of its own box so the corner is never squashed the way a `scaleX` would squash it |
| `.work__seed` initial state | `visibility:hidden; pointer-events:none;` | `setExit` writes `visibility` to `visible` per frame |
| `.work__seed__cards` | `position:absolute; inset:0; transform:rotate(180deg);` | same rectangle, FLIPPED coordinate system — cancels the wrapper's turn so children are authored upright |
| `.work__seed .price__cards` | `left:calc(197.404 * var(--u)); top:calc(67.232 * var(--u)); transform:scale(0.71523186); transform-origin:0 0;` | `0.71523186 = 1/1.398148`. Offsets: screen inset `(370-94, 126-32) = (276, 94)`, divided by 1.398148 -> `197.404, 67.232` |
| `.price__cards` size | `width:calc(1096 * var(--u)); height:calc(814 * var(--u));` | two 405-tall cards with a 4px seam: `405 + 4 + 405 = 814` |
| `.price__card` size | `width:calc(1096 * var(--u)); height:calc(405 * var(--u));` | |
| `.price__card:nth-child(1)` | `top:0` | |
| `.price__card:nth-child(2)` | `top:calc(409 * var(--u))` | `405 + 4`; the pair's centre line at 407 falls inside the 4px gap |
| top card corner radii (TL TR BR BL) | `24 / 24 / 4 / 4` in design units | `round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u))` |
| bottom card corner radii (TL TR BR BL) | `4 / 4 / 24 / 24` in design units | `round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u))` |
| top card birth clip | `clip-path:inset(100% 0 0 0 round 24 24 4 4)` | shut against the seam, opens from its own BOTTOM edge upward |
| bottom card birth clip | `clip-path:inset(0 0 100% 0 round 4 4 24 24)` | shut against the seam, opens from its own TOP edge downward |
| `.price__cv` | `position:absolute; inset:0; width:100%; height:100%;` `mask-size:100% 100%; mask-repeat:no-repeat;` `opacity:0; transition:opacity .45s ease;` | |
| `.price__cv.is-live` | `opacity:1` | added by the render loop after the first `bloom()` |
| `.price__card > img` | `position:absolute; inset:0; width:100%; height:100%;` | both the base and the edge |
| `.price__edge` | `pointer-events:none;` | |
| pointer gating | `.work__seed .price__card{pointer-events:none;}` / `.work__seed.is-hot .price__card{pointer-events:auto;}` | the ONE thing that takes back the `pointer-events:none` `.work__seed` sets for its whole subtree |

The two `.price__cv` mask data-URIs are the same two squircle paths as
`card-top-mask.svg` / `card-bot-mask.svg` (identical `d`, `fill="#fff"`,
`viewBox="0 0 1096 405"`, `preserveAspectRatio="none"`), inlined as
`url("data:image/svg+xml,...")` on both `-webkit-mask-image` and `mask-image`.
The standalone `*-mask.svg` files exist in `assets/svg/` but are **not
referenced anywhere in `index.html`** — see 5.4.

---

### 5.4 The card SVGs

All six live in `assets/svg/`. All six are `viewBox="0 0 1096 405"` with
`preserveAspectRatio="none"` and **no `width`/`height` attributes at all** — they
are stretched to the element by the CSS (`width:100%; height:100%`).

| file | bytes | contains | gradients |
|---|---|---|---|
| `assets/svg/card-top.svg` | 1981 | fill path + clipped stroke path | `#ftop` fill (x1 0 y1 0 x2 0 y2 1): `#2F2F2F` -> `#272727`. `#stop` stroke (x1 0 y1 1 x2 0 y2 0): `#fff` @ 0.02 -> `#fff` @ 0.14. `clipPath id="ctop"` = the card path. Stroke drawn `fill="none" stroke="url(#stop)" stroke-width="2"` inside `<g clip-path="url(#ctop)">` |
| `assets/svg/card-top-edge.svg` | 1337 | the stroke path ONLY, on transparent | `#etop` (x1 0 y1 1 x2 0 y2 0): `#fff` @ 0.02 -> `#fff` @ 0.14. `clipPath id="cetop"`. Same `stroke-width="2"` |
| `assets/svg/card-top-mask.svg` | 572 | the card path alone, `fill="#fff"` | none |
| `assets/svg/card-bot.svg` | 1981 | fill path + clipped stroke path | `#fbot` fill (x1 0 y1 0 x2 0 y2 1): `#272727` -> `#181818`. `#sbot` stroke: `#fff` @ 0.02 -> `#fff` @ 0.14. `clipPath id="cbot"` |
| `assets/svg/card-bot-edge.svg` | 1337 | the stroke path ONLY | `#ebot`: `#fff` @ 0.02 -> `#fff` @ 0.14. `clipPath id="cebot"`. `stroke-width="2"` |
| `assets/svg/card-bot-mask.svg` | 572 | the card path alone, `fill="#fff"` | none |

**The stroke trick.** SVG strokes are centred and SVG has no "inside" stroke
mode, so a 1px inside stroke is drawn at `stroke-width="2"` and clipped to the
shape itself (`<g clip-path="url(#ctop)">`), which throws away the outer half.
Both `card-*.svg` and `card-*-edge.svg` do this identically; the edge file is
just the same `<g>` with the fill path removed.

Line-terminator note: `card-top.svg` and `card-bot.svg` are stored with **CRLF**
terminators; the other four are LF. The blocks below reproduce the bytes with LF
throughout — that is the only difference from the files on disk, and it is
semantically irrelevant to SVG.

`assets/svg/card-top.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none">
<defs>
<linearGradient id="ftop" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#2F2F2F"/><stop offset="1" stop-color="#272727"/>
</linearGradient>
<linearGradient id="stop" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#fff" stop-opacity="0.02"/><stop offset="1" stop-color="#fff" stop-opacity="0.14"/>
</linearGradient>
<clipPath id="ctop"><path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z"/></clipPath>
</defs>
<path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z" fill="url(#ftop)"/>
<g clip-path="url(#ctop)"><path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z" fill="none" stroke="url(#stop)" stroke-width="2"/></g>
</svg>
```

`assets/svg/card-top-edge.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none">
<defs>
<linearGradient id="etop" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#fff" stop-opacity="0.02"/><stop offset="1" stop-color="#fff" stop-opacity="0.14"/>
</linearGradient>
<clipPath id="cetop"><path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z"/></clipPath>
</defs>
<g clip-path="url(#cetop)"><path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z" fill="none" stroke="url(#etop)" stroke-width="2"/></g>
</svg>
```

`assets/svg/card-top-mask.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none"><path d="M 1048 0 c 22.6274 0 33.9411 0 40.9706 7.0294 a 24 24 0 0 1 0 0 c 7.0294 7.0294 7.0294 18.3431 7.0294 40.9706 L 1096 397 c 0 3.7712 0 5.6569 -1.1716 6.8284 a 4 4 0 0 1 -0 0 c -1.1716 1.1716 -3.0572 1.1716 -6.8284 1.1716 L 8 405 c -3.7712 0 -5.6569 0 -6.8284 -1.1716 a 4 4 0 0 1 -0 -0 c -1.1716 -1.1716 -1.1716 -3.0572 -1.1716 -6.8284 L 0 48 c 0 -22.6274 0 -33.9411 7.0294 -40.9706 a 24 24 0 0 1 0 -0 c 7.0294 -7.0294 18.3431 -7.0294 40.9706 -7.0294 Z" fill="#fff"/></svg>
```

`assets/svg/card-bot.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none">
<defs>
<linearGradient id="fbot" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#272727"/><stop offset="1" stop-color="#181818"/>
</linearGradient>
<linearGradient id="sbot" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#fff" stop-opacity="0.02"/><stop offset="1" stop-color="#fff" stop-opacity="0.14"/>
</linearGradient>
<clipPath id="cbot"><path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z"/></clipPath>
</defs>
<path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z" fill="url(#fbot)"/>
<g clip-path="url(#cbot)"><path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z" fill="none" stroke="url(#sbot)" stroke-width="2"/></g>
</svg>
```

`assets/svg/card-bot-edge.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none">
<defs>
<linearGradient id="ebot" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#fff" stop-opacity="0.02"/><stop offset="1" stop-color="#fff" stop-opacity="0.14"/>
</linearGradient>
<clipPath id="cebot"><path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z"/></clipPath>
</defs>
<g clip-path="url(#cebot)"><path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z" fill="none" stroke="url(#ebot)" stroke-width="2"/></g>
</svg>
```

`assets/svg/card-bot-mask.svg` verbatim:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1096 405" preserveAspectRatio="none"><path d="M 1088 0 c 3.7712 0 5.6569 0 6.8284 1.1716 a 4 4 0 0 1 0 0 c 1.1716 1.1716 1.1716 3.0572 1.1716 6.8284 L 1096 357 c 0 22.6274 0 33.9411 -7.0294 40.9706 a 24 24 0 0 1 -0 0 c -7.0294 7.0294 -18.3431 7.0294 -40.9706 7.0294 L 48 405 c -22.6274 0 -33.9411 0 -40.9706 -7.0294 a 24 24 0 0 1 -0 -0 c -7.0294 -7.0294 -7.0294 -18.3431 -7.0294 -40.9706 L 0 8 c 0 -3.7712 0 -5.6569 1.1716 -6.8284 a 4 4 0 0 1 0 -0 c 1.1716 -1.1716 3.0572 -1.1716 6.8284 -1.1716 Z" fill="#fff"/></svg>
```

**Not referenced by `index.html`:** `card-top-mask.svg` and `card-bot-mask.svg`
are on disk but no `grep` hit for `card-top-mask` / `card-bot-mask` exists in
`index.html` — the same two paths are inlined as data-URIs on `.price__cv`
instead. They are kept as the source of truth for those paths.

The picture behind the cards, for completeness: `assets/img/work-seed.webp`,
1,179,810 bytes. Intrinsic size **2688 x 1520**, aspect **1.76842** — read out of
the VP8 lossy keyframe header (`RIFF....WEBPVP8 ` then `9d 01 2a`, then two
little-endian 16-bit fields masked to 14 bits: `80 0a` -> `0x0a80` = 2688,
`f0 05` -> `0x05f0` = 1520). The CSS comment at `index.html:2242-2244` asserts
"the plate is a true 16:9 at 1.7778"; the file is not 16:9. The comment is wrong
by 0.0094 of aspect (~14px across 2688). `object-fit:cover` on `.work__seed__img`
makes it immaterial either way — the frame is 1239.228/698.760 = 1.7735, so cover
crops a few columns, not rows, and nothing distorts.

**One more orphan asset.** `assets/img/pricing-bg.jpg` (329,669 bytes) is on disk
and has ZERO references in `index.html` — it is the photo plate (Figma `434:3929`)
that the CSS comment at `index.html:2358-2359` says was removed: "The photo plate
(434:3929) is gone from the Figma frame - the cards sit straight on the picture in
the frame now." `README.md:2620-2623` lists it alongside `card-*-mask.svg` and
`piece-glow.svg` as still-on-disk-but-unreferenced. Do not port it.

---

### 5.5 The wave-grid ripple module — `index.html:4596-4908`, verbatim

```html
<script type="module">
/* ==================== PRICING — iridescent wave-grid ripple ====================
   Straight port of RFL run-2.html SC.05b (itself franky-adl/3d-wave-grid, the
   arkon wavy-cubes demo), in the "rainbow" mode that ran on run-2's black card.
   Both cnvrt cards are black, so run-2's second mode (light card, orange crest)
   is dropped and uMode/uColorHigh with it; every other constant and both shader
   bodies are verbatim, because the algorithm is the whole effect:
     - pointer trail uploaded as a DataTexture, sampled in the VERTEX shader
     - per cube: gaussian window on the expanding wavefront * cos(freq*relDist)
     - fade = exp(-age/fadeTime), never a hard cutoff  -> no tail popping off
     - atten = 1/(1+dist*k)
     - waveHeight /= max(totalWeight,1.0)  <- overlapping waves AVERAGE, not
       stack; this is what makes it read cohesive instead of chaotic
     - only vertices with position.y>0 displace -> the cube STRETCHES upward
     - colour = mix(base, iridescent, height/maxHeight) in the fragment, so the
       hue sweep is a property of the wave height, not an overlay
   Gap is ~0.25px so the outlines are barely-there shading, never drawn borders.

   three.js comes off the CDN, the same import run-2 uses. It is the one remote
   dependency in this build; if it fails to load the cards simply stay as their
   flat SVG (the canvas only un-hides once a frame has rendered). */
(async()=>{
  const wrap=document.getElementById("prCards"), seed=document.getElementById("wkSeed");
  if(!wrap||!seed) return;
  const cvs=Array.prototype.slice.call(wrap.querySelectorAll(".price__cv"));
  if(!cvs.length) return;
  let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }
  catch(e){ console.warn("[prwave]",e); return; }
  const REDUCE=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* run-2 authors this in ITS design space: a 1600px stage scaled to 100vw, so
     one run-2 unit is 1/1600 of the viewport. cnvrt's stage is 1920, so a run-2
     unit is 1.2 cnvrt px. Rather than rescale a dozen eye-tuned constants (and
     drift), the wave zone is stated in run-2 units — the 1096x405 card is
     913.33x337.5 of them — and every constant below stays as written. The
     canvas stretches to the card, so the cell pitch lands on exactly the same
     fraction of the viewport it occupies on run-2. */
  const CARD_W=1096, CARD_H=405, DPX=1600/1920;
  const ZW=CARD_W*DPX, ZH=CARD_H*DPX, PITCH=10.6, TILT=26*Math.PI/180, KZ=1/Math.cos(TILT);
  const COLS=Math.round(ZW/PITCH), ROWS=Math.ceil(ZH/PITCH)+2, N=COLS*ROWS;
  const CW=PITCH-0.18, CD=PITCH*KZ-0.18, CH=26;
  const MAXT=64, SPEED=105, FREQ=0.0686, WIDTH=52.5, FADE=2.0, AMP=15, MAXH=15, JIT=3.5, SPACING=3.0;

  const VERT_HEAD=
    "varying float vHeight; varying vec2 vOff; varying vec3 vNrm;\n"+
    "attribute vec2 aOffset;\n"+
    "uniform sampler2D uTrailTexture; uniform int uTrailCount;\n"+
    "uniform float uWaveSpeed,uWaveFreq,uWaveWidth,uFadeTime,uAmplitude,uJitter,uMaxHeight,uTimeV;\n"+
    "vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));\n"+
    "  return fract(sin(p)*43758.5453123)-0.5; }";
  const VERT_BODY=
    "vHeight=0.0; vOff=aOffset; vNrm=normal;\n"+
    "if(position.y>0.0){\n"+
    "  vec2 worldXZ=aOffset+hash2(aOffset)*uJitter;\n"+
    "  float waveHeight=0.0, totalWeight=0.0;\n"+
    "  for(int i=0;i<64;i++){\n"+
    "    if(i>=uTrailCount) break;\n"+
    "    vec4 td=texture2D(uTrailTexture, vec2((float(i)+0.5)/64.0,0.5));\n"+
    "    float dist=length(worldXZ-td.rg);\n"+
    "    float relDist=dist-uWaveSpeed*td.b;\n"+
    "    float window=exp(-(relDist*relDist)/(uWaveWidth*uWaveWidth));\n"+
    "    float fade=exp(-td.b/uFadeTime);\n"+
    "    float atten=1.0/(1.0+dist*0.0057);\n"+
    "    float weight=fade*window*atten*td.a;\n"+
    "    waveHeight+=weight*cos(uWaveFreq*relDist);\n"+
    "    totalWeight+=weight;\n"+
    "  }\n"+
    "  waveHeight/=max(totalWeight,1.0);\n"+
    "  float dsp=clamp(waveHeight*uAmplitude,-uMaxHeight,uMaxHeight);\n"+
    "  float breath=sin(worldXZ.x*0.021+worldXZ.y*0.015+uTimeV*0.75)*3.1\n"+
    "             + sin(worldXZ.x*0.009-worldXZ.y*0.013+uTimeV*0.51)*2.1;\n"+
    "  transformed.y+=dsp+breath; vHeight=dsp;\n"+
    "}";
  const FRAG_HEAD=
    "varying float vHeight; varying vec2 vOff;\n"+
    "varying vec3 vNrm;\n"+
    "uniform vec3 uColorBase; uniform float uMaxHeight,uTime,uGlow,uTintPow,uDepth,uSide;\n"+
    "vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.);\n"+
    "  vec3 pp=abs(fract(c.xxx+K.xyz)*6.-K.www);\n"+
    "  return c.z*mix(K.xxx,clamp(pp-K.xxx,0.,1.),c.y); }";
  const FRAG_CALC=
    "float tH=clamp(vHeight/uMaxHeight,0.0,1.0);\n"+
    // the iridescence: hue is driven by wave height, drifting slowly in time and
    // across x, so a crest sweeps cyan -> blue -> violet -> pink as it rises
    "vec3 high=hsv2rgb(vec3(fract(0.52+tH*0.72+uTime*0.05+vOff.x*0.0004),0.88,0.72));\n"+
    "float tE=pow(tH,uTintPow);\n"+
    // tH clamps at 0, so every trough resolved to uColorBase exactly and the only
    // thing separating a depression from the flat grid was the lighting on its
    // tilted normals — hence the washed, low-contrast depth. tD is the other
    // half: 0 at rest, 1 at deepest.
    "float tD=pow(clamp(-vHeight/uMaxHeight,0.0,1.0),0.85);\n"+
    // The vertical WALL of each cube - the sliver of its own height that gets
    // exposed as it rises on the breath/ripple. That wall is what visually
    // separates one square from the next; the top faces are all the same shade.
    // Object-space normal: y=+-1 on the top and bottom caps, 0 on every side
    // wall, so `side` isolates exactly the exposed height. At rest the walls are
    // sub-pixel, so this barely shows - it appears as the cells lift.
    "float side=1.0-abs(vNrm.y);\n";

  /* run-2's black card is #2D2D2D->#1F1F1F (midpoint #262626) with a cube base
     of #282828 — the grid sits two levels above the gradient's midpoint, which
     is what keeps the rest state reading as barely-there shading rather than as
     a panel laid over the card. Same relationship, off each card's own stops. */
  const hex=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
  const baseOf=(t,b)=>{ const A=hex(t),B=hex(b);
    return "#"+A.map((v,i)=>Math.min(255,Math.round((v+B[i])/2+2)).toString(16).padStart(2,"0")).join(""); };

  function build(canvas){
    const top=canvas.dataset.top, bot=canvas.dataset.bot;
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
    /* Buffer at the card's DESIGN size, not the zone's: 1:1 with CSS pixels at a
       1920 viewport. The bloom is unaffected — its radius is fixed in render-
       target texels and the targets are sized off ZW/ZH, i.e. locked to world
       units exactly as on run-2 — so this only buys resolution. */
    renderer.setSize(CARD_W,CARD_H,false);
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
    renderer.setClearColor(0x000000,0);
    const scene=new THREE.Scene();
    // opaque background matching the CARD gradient exactly: an additive bloom
    // needs something to add onto, and the card edge stays invisible because it
    // is the card colour
    (function(){ const bc=document.createElement("canvas"); bc.width=4; bc.height=128;
      const bg=bc.getContext("2d"), lg2=bg.createLinearGradient(0,0,0,128);
      lg2.addColorStop(0,top); lg2.addColorStop(1,bot);
      bg.fillStyle=lg2; bg.fillRect(0,0,4,128);
      const bt=new THREE.CanvasTexture(bc); bt.colorSpace=THREE.SRGBColorSpace;
      scene.background=bt; })();
    const cam=new THREE.OrthographicCamera(-ZW/2,ZW/2,ZH/2,-ZH/2,1,4000);
    cam.position.set(0,Math.cos(TILT)*1400,Math.sin(TILT)*1400); cam.lookAt(0,0,0);
    scene.add(new THREE.AmbientLight(0xffffff,1.05));
    const key=new THREE.DirectionalLight(0xffffff,1.85); key.position.set(-150,300,220); scene.add(key);
    const fill=new THREE.DirectionalLight(0xffffff,.55); fill.position.set(160,140,-180); scene.add(fill);

    const trailData=new Float32Array(MAXT*4);
    const trailTex=new THREE.DataTexture(trailData,MAXT,1,THREE.RGBAFormat,THREE.FloatType);
    trailTex.needsUpdate=true;
    const U={ uTrailTexture:{value:trailTex}, uTrailCount:{value:0}, uFadeTime:{value:FADE},
              uWaveSpeed:{value:SPEED}, uWaveFreq:{value:FREQ}, uWaveWidth:{value:WIDTH},
              uAmplitude:{value:AMP}, uJitter:{value:JIT}, uMaxHeight:{value:MAXH}, uGlow:{value:2.0},
              uColorBase:{value:new THREE.Color(baseOf(top,bot))},
              uTime:{value:0}, uTimeV:{value:0}, uTintPow:{value:2.6},
              // a near-black card moves far less in absolute terms under a
              // proportional cut than a light one, so the trough needs the
              // deeper factor to read at all
              uDepth:{value:0.55}, uSide:{value:0.38} };

    const geo=new THREE.BoxGeometry(CW,CH,CD);
    const off=new Float32Array(N*2);
    const mat=new THREE.MeshPhongMaterial({color:0xffffff, shininess:6});
    const VERT=(v)=>v
        .replace("#include <common>","#include <common>\n"+VERT_HEAD)
        .replace("#include <begin_vertex>","#include <begin_vertex>\n"+VERT_BODY);
    mat.onBeforeCompile=(sh)=>{
      Object.assign(sh.uniforms,U);
      sh.vertexShader=VERT(sh.vertexShader);
      sh.fragmentShader=sh.fragmentShader
        .replace("#include <common>","#include <common>\n"+FRAG_HEAD)
        .replace("#include <color_fragment>","#include <color_fragment>\n"+FRAG_CALC+
          "diffuseColor.rgb=mix(uColorBase*(1.0-tD*uDepth),high,tE)*(1.0-side*uSide);")
        .replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n"+
          "totalEmissiveRadiance += high*tE*uGlow*0.55;");
    };
    const mesh=new THREE.InstancedMesh(geo,mat,N);
    const dummy=new THREE.Object3D();
    for(let r=0,i=0;r<ROWS;r++)for(let c=0;c<COLS;c++,i++){
      const x=(c-(COLS-1)/2)*PITCH, z=(r-(ROWS-1)/2)*PITCH*KZ;
      off[i*2]=x; off[i*2+1]=z;
      dummy.position.set(x,0,z); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);
    }
    geo.setAttribute("aOffset",new THREE.InstancedBufferAttribute(off,2));
    mesh.instanceMatrix.needsUpdate=true; scene.add(mesh);

    /* ---- bloom: the crests are re-rendered alone, blurred, and added back, so
       the glow spreads BEYOND each tile and travels with the ripple instead of
       being trapped inside the cube it belongs to. Hand-rolled (not
       UnrealBloomPass) because a luminance threshold cannot isolate crests that
       sit only a little above a dark card. ---- */
    const glowMat=new THREE.MeshBasicMaterial({color:0xffffff});
    glowMat.onBeforeCompile=(sh)=>{
      Object.assign(sh.uniforms,U);
      sh.vertexShader=VERT(sh.vertexShader);
      sh.fragmentShader=sh.fragmentShader
        .replace("#include <common>","#include <common>\n"+FRAG_HEAD)
        .replace("#include <color_fragment>","#include <color_fragment>\n"+FRAG_CALC+
          "diffuseColor.rgb=high*tE;");
    };
    const glowMesh=new THREE.InstancedMesh(geo,glowMat,N);
    glowMesh.instanceMatrix=mesh.instanceMatrix;
    const glowScene=new THREE.Scene(); glowScene.add(glowMesh);

    /* Layered bloom. A real lens does not scatter at one radius: there is a
       tight hot core, a mid halo, and a wide low-energy veil with a heavy tail.
       So the glow is blurred at three scales (1/2, 1/4, 1/8 res) and summed with
       rising weights toward the wider layers, plus a white-hot boost where the
       core is strongest — bright sources bloom white in the middle with coloured
       fringes. */
    const quadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const quadGeo=new THREE.PlaneGeometry(2,2);
    const mkRT=(d)=>new THREE.WebGLRenderTarget(Math.round(ZW/d),Math.round(ZH/d),
      {minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    const LV=[{d:2,r:1.0},{d:4,r:1.5},{d:8,r:2.2}].map(o=>({
      d:o.d, r:o.r, src:mkRT(o.d), tmp:mkRT(o.d), out:mkRT(o.d) }));

    const blurMat=new THREE.ShaderMaterial({
      uniforms:{ tDiffuse:{value:null}, uDir:{value:new THREE.Vector2(1,0)},
                 uTexel:{value:new THREE.Vector2(1,1)}, uRad:{value:1} },
      vertexShader:"varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader:"uniform sampler2D tDiffuse; uniform vec2 uDir,uTexel; uniform float uRad; varying vec2 vUv;\n"+
        "void main(){ vec4 c=vec4(0.);\n"+
        "  float w[6]; w[0]=0.196; w[1]=0.175; w[2]=0.125; w[3]=0.071; w[4]=0.032; w[5]=0.011;\n"+
        "  c+=texture2D(tDiffuse,vUv)*w[0];\n"+
        "  for(int i=1;i<6;i++){ vec2 o=uDir*uTexel*float(i)*uRad;\n"+
        "    c+=texture2D(tDiffuse,vUv+o)*w[i]; c+=texture2D(tDiffuse,vUv-o)*w[i]; }\n"+
        "  gl_FragColor=c; }"
    });
    const blurQuad=new THREE.Mesh(quadGeo,blurMat), blurScene=new THREE.Scene(); blurScene.add(blurQuad);

    const compMat=new THREE.ShaderMaterial({
      uniforms:{ t0:{value:LV[0].out.texture}, t1:{value:LV[1].out.texture}, t2:{value:LV[2].out.texture},
                 uW:{value:new THREE.Vector3(0.55,0.85,1.15)},
                 uHot:{value:0.55}, uGain:{value:1.0} },
      vertexShader:"varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader:"uniform sampler2D t0,t1,t2; uniform vec3 uW; uniform float uHot,uGain; varying vec2 vUv;\n"+
        "void main(){\n"+
        "  vec3 a=texture2D(t0,vUv).rgb, b=texture2D(t1,vUv).rgb, c=texture2D(t2,vUv).rgb;\n"+
        "  vec3 sum=a*uW.x + b*uW.y + c*uW.z;\n"+
        "  float core=dot(a,vec3(0.299,0.587,0.114));\n"+
        "  sum += vec3(1.0)*core*core*uHot;\n"+          // white-hot centre, coloured fringes
        "  gl_FragColor=vec4(sum*uGain,1.0); }",
      transparent:true, blending:THREE.AdditiveBlending, depthTest:false, depthWrite:false
    });
    const compQuad=new THREE.Mesh(quadGeo,compMat), compScene=new THREE.Scene(); compScene.add(compQuad);

    function blurInto(srcTex, lv){
      blurMat.uniforms.uRad.value=lv.r;
      blurMat.uniforms.uTexel.value.set(1/lv.src.width, 1/lv.src.height);
      blurMat.uniforms.tDiffuse.value=srcTex; blurMat.uniforms.uDir.value.set(1,0);
      renderer.setRenderTarget(lv.tmp); renderer.clear(); renderer.render(blurScene,quadCam);
      blurMat.uniforms.tDiffuse.value=lv.tmp.texture; blurMat.uniforms.uDir.value.set(0,1);
      renderer.setRenderTarget(lv.out); renderer.clear(); renderer.render(blurScene,quadCam);
    }
    function bloom(){
      const oldAC=renderer.autoClear;
      renderer.setClearColor(0x000000,1);
      renderer.setRenderTarget(LV[0].src); renderer.clear(); renderer.render(glowScene,cam);
      blurInto(LV[0].src.texture, LV[0]);
      // each level feeds the next: successive downsample+blur = a wide, heavy-tailed falloff
      for(let i=1;i<LV.length;i++){
        blurMat.uniforms.uRad.value=1.0;
        blurMat.uniforms.uTexel.value.set(1/LV[i-1].out.width, 1/LV[i-1].out.height);
        blurMat.uniforms.tDiffuse.value=LV[i-1].out.texture; blurMat.uniforms.uDir.value.set(1,0);
        renderer.setRenderTarget(LV[i].src); renderer.clear(); renderer.render(blurScene,quadCam);
        blurInto(LV[i].src.texture, LV[i]);
      }
      renderer.setRenderTarget(null);
      renderer.render(scene,cam);                 // base pass
      renderer.autoClear=false;
      renderer.render(compScene,quadCam);         // + layered glow
      renderer.autoClear=oldAC;
    }

    const trail=[]; let last=null;
    const zone=canvas.parentElement;
    zone.addEventListener("pointermove",e=>{
      const r=canvas.getBoundingClientRect(); if(!r.width)return;
      const x=((e.clientX-r.left)/r.width-.5)*ZW, z=((e.clientY-r.top)/r.height-.5)*ZH*KZ;
      let dd=0;
      if(last){ dd=Math.hypot(x-last.x,z-last.z); if(dd<SPACING) return; } else { last={x,z}; return; }
      if(trail.length>=MAXT) trail.shift();
      trail.push({x,z,age:0,dd:Math.min(1.6,dd/12)});
      last={x,z};
    });
    zone.addEventListener("pointerleave",()=>{ last=null; });

    let prev=performance.now();
    return function render(now){
      const dt=Math.min(.05,(now-prev)/1000); prev=now;
      const expiry=FADE*4;
      for(let i=trail.length-1;i>=0;i--){ trail[i].age+=dt; if(trail[i].age>expiry) trail.splice(i,1); }
      const cnt=Math.min(trail.length,MAXT);
      for(let i=0;i<cnt;i++){ const tp=trail[i], o=i*4;
        trailData[o]=tp.x; trailData[o+1]=tp.z; trailData[o+2]=tp.age; trailData[o+3]=tp.dd; }
      trailTex.needsUpdate=true; U.uTrailCount.value=cnt; U.uTime.value=now/1000; U.uTimeV.value=now/1000;
      bloom();
      canvas.classList.add("is-live");
    };
  }

  let waves; try{ waves=cvs.map(build); }
  catch(e){ console.warn("[prwave]",e); return; }          // no WebGL context
  if(REDUCE){ const n=performance.now(); waves.forEach(w=>w(n)); return; }
  /* WHEN IT RUNS. The cards live inside the work section's white frame now, and
     that frame sits in a sticky panel that owns the viewport for the whole
     1485vh of the section - so an IntersectionObserver on anything around them
     reports "in view" for the entire section and this would render nine draw
     calls per card, plus a four-level bloom chain, against a hidden element for
     all of it. On the Intel UHD 620 this is built for that is not affordable.

     The gate is the frame's own visibility instead. setExit writes it to
     'visible' the instant the shutting screen is narrower than the hairline,
     which is exactly when the cards are born, and back to 'hidden' whenever the
     turn is not running. Reading an INLINE style property is a plain string
     lookup - no computed style, no forced layout - so it is free per frame,
     unlike the getComputedStyle this used to do once at init.

     The first rendered frame lands while the cards are still a hairline, so the
     .is-live fade-in (450ms) is spent by the time there is anything to see. */
  (function tick(now){
    if(seed.style.visibility==="visible" && !document.hidden) waves.forEach(w=>w(now));
    requestAnimationFrame(tick);
  })(performance.now());
})();
</script>
```

---

### 5.6 Every constant in the module, resolved

Source: `index.html:4633-4637`.

| name | as written | resolved |
|---|---|---|
| `CARD_W` | `1096` | design px |
| `CARD_H` | `405` | design px |
| `DPX` | `1600/1920` | `0.833333…` — one cnvrt design px expressed in run-2 units |
| `ZW` | `CARD_W*DPX` | `913.3333` run-2 units — the wave zone width |
| `ZH` | `CARD_H*DPX` | `337.5` run-2 units |
| `PITCH` | `10.6` | cell pitch in run-2 units (= 12.72 cnvrt design px) |
| `TILT` | `26*Math.PI/180` | `0.453786` rad = 26deg camera tilt |
| `KZ` | `1/Math.cos(TILT)` | `1.112780` — Z is stretched by `1/cos(tilt)` so the tilted grid reads square on screen |
| `COLS` | `Math.round(ZW/PITCH)` | `round(86.1635)` = **86** |
| `ROWS` | `Math.ceil(ZH/PITCH)+2` | `ceil(31.8396)+2` = **34** (two spare rows so the tilt never shows the far edge) |
| `N` | `COLS*ROWS` | **2924** instances per card, 5848 across both |
| `CW` | `PITCH-0.18` | `10.42` — cube X size; the `0.18` is the gap |
| `CD` | `PITCH*KZ-0.18` | `11.6155` — cube Z size, stretched to match `KZ` |
| `CH` | `26` | cube height (only the top cap moves) |
| `MAXT` | `64` | max trail points; also the DataTexture width and the hard `for(int i=0;i<64;i++)` bound in GLSL |
| `SPEED` | `105` | `uWaveSpeed` — wavefront radius growth, run-2 units per second |
| `FREQ` | `0.0686` | `uWaveFreq` — radians per run-2 unit of `relDist`; wavelength `2pi/0.0686 = 91.6` units |
| `WIDTH` | `52.5` | `uWaveWidth` — gaussian sigma of the wavefront band |
| `FADE` | `2.0` | `uFadeTime` — seconds; `fade = exp(-age/2)`. JS expiry is `FADE*4` = 8 s |
| `AMP` | `15` | `uAmplitude` |
| `MAXH` | `15` | `uMaxHeight` — displacement clamp AND the colour normaliser |
| `JIT` | `3.5` | `uJitter` — hash offset on each cube's sample position, so the wavefront is not a perfect circle of identical cells |
| `SPACING` | `3.0` | JS-side: minimum pointer travel (run-2 units) before a new trail point is pushed |

The source comment says "Gap is ~0.25px"; the literal `0.18` run-2 units is
`0.216` cnvrt design px. Take the number, not the comment.

#### The uniform block — `index.html:4732-4740`

| uniform | default | notes |
|---|---|---|
| `uTrailTexture` | `trailTex` | `new THREE.DataTexture(trailData, 64, 1, THREE.RGBAFormat, THREE.FloatType)` over `new Float32Array(64*4)`. Channels: `r` = world x, `g` = world z, `b` = age (s), `a` = strength |
| `uTrailCount` | `0` | written per frame to `min(trail.length, 64)` |
| `uFadeTime` | `FADE` = `2.0` | |
| `uWaveSpeed` | `SPEED` = `105` | |
| `uWaveFreq` | `FREQ` = `0.0686` | |
| `uWaveWidth` | `WIDTH` = `52.5` | |
| `uAmplitude` | `AMP` = `15` | |
| `uJitter` | `JIT` = `3.5` | |
| `uMaxHeight` | `MAXH` = `15` | |
| `uGlow` | `2.0` | emissive multiplier, further scaled by `0.55` at the injection site |
| `uColorBase` | `new THREE.Color(baseOf(top,bot))` | top card `#2d2d2d`, bottom card `#222222` — derived, see below |
| `uTime` | `0` | written per frame to `now/1000` (fragment: hue drift) |
| `uTimeV` | `0` | written per frame to `now/1000` (vertex: breath) |
| `uTintPow` | `2.6` | |
| `uDepth` | `0.55` | trough darkening |
| `uSide` | `0.38` | side-wall darkening |

`baseOf(top,bot)` averages the two hex stops per channel, adds 2, clamps to 255,
rounds:

- top card: `(0x2F + 0x27)/2 + 2 = 43 + 2 = 45` -> **`#2d2d2d`**
- bottom card: `(0x27 + 0x18)/2 + 2 = 31.5 + 2 = 33.5`, `Math.round` -> `34` -> **`#222222`**

That "+2" is the whole point of the function: the grid sits two levels above its
own gradient's midpoint, which is what keeps the rest state reading as
barely-there shading rather than as a panel laid over the card.

#### Scene, camera, lights, renderer

| thing | value as written |
|---|---|
| renderer | `new THREE.WebGLRenderer({canvas,alpha:true,antialias:true})` |
| buffer size | `renderer.setSize(CARD_W,CARD_H,false)` = 1096 x 405, 1:1 with CSS px at a 1920 viewport (`false` = do not write CSS size) |
| pixel ratio | `Math.min(2,window.devicePixelRatio\|\|1)` |
| clear | `setClearColor(0x000000,0)` at build; `bloom()` then sets `setClearColor(0x000000,1)` every frame and never restores the alpha — harmless because `scene.background` is opaque |
| background | 4 x 128 2D canvas, `createLinearGradient(0,0,0,128)`, stop 0 = `data-top`, stop 1 = `data-bot`, wrapped as `THREE.CanvasTexture` with `colorSpace = THREE.SRGBColorSpace`, assigned to `scene.background` |
| camera | `new THREE.OrthographicCamera(-ZW/2,ZW/2,ZH/2,-ZH/2,1,4000)` at `(0, cos(26deg)*1400, sin(26deg)*1400)` = `(0, 1258.29, 613.68)`, `lookAt(0,0,0)` |
| ambient | `new THREE.AmbientLight(0xffffff,1.05)` |
| key light | `new THREE.DirectionalLight(0xffffff,1.85)` at `(-150,300,220)` |
| fill light | `new THREE.DirectionalLight(0xffffff,.55)` at `(160,140,-180)` |
| geometry | `new THREE.BoxGeometry(10.42, 26, 11.6155)` |
| material | `new THREE.MeshPhongMaterial({color:0xffffff, shininess:6})` |
| mesh | `new THREE.InstancedMesh(geo,mat,2924)`; `aOffset` = `new THREE.InstancedBufferAttribute(Float32Array(N*2),2)` |
| instance layout | `x=(c-(COLS-1)/2)*PITCH`, `z=(r-(ROWS-1)/2)*PITCH*KZ`, centred on the origin |

#### The bloom chain

Hand-rolled, deliberately NOT `UnrealBloomPass` — a luminance threshold cannot
isolate crests that sit only a little above a dark card.

| thing | value as written |
|---|---|
| glow material | `new THREE.MeshBasicMaterial({color:0xffffff})`, same vertex injection, fragment forced to `diffuseColor.rgb=high*tE;` |
| glow mesh | second `InstancedMesh` in its own `glowScene`, **sharing** `mesh.instanceMatrix` |
| quad camera | `new THREE.OrthographicCamera(-1,1,1,-1,0,1)` with `new THREE.PlaneGeometry(2,2)` |
| render targets | `mkRT(d) = new THREE.WebGLRenderTarget(Math.round(ZW/d), Math.round(ZH/d), {minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter})` |
| levels | `LV = [{d:2,r:1.0},{d:4,r:1.5},{d:8,r:2.2}]`, each with `src` / `tmp` / `out` |
| level sizes | d=2 -> **457 x 169**; d=4 -> **228 x 84**; d=8 -> **114 x 42** |
| blur kernel | 11-tap separable gaussian: `w[0]=0.196; w[1]=0.175; w[2]=0.125; w[3]=0.071; w[4]=0.032; w[5]=0.011;` offset `uDir*uTexel*float(i)*uRad` |
| chain | level 0 blurred at `uRad = 1.0`; each next level is fed from the previous `out` (a horizontal pass at `uRad=1.0` into `src`, then `blurInto` at that level's own `r`) |
| composite weights | `uW = new THREE.Vector3(0.55,0.85,1.15)` — rising toward the wider layers |
| white-hot term | `float core=dot(a,vec3(0.299,0.587,0.114)); sum += vec3(1.0)*core*core*uHot;` with `uHot = 0.55` |
| gain | `uGain = 1.0` |
| composite blend | `transparent:true, blending:THREE.AdditiveBlending, depthTest:false, depthWrite:false` |
| draw order | base `scene` to the default framebuffer, then `renderer.autoClear=false` and the composite quad additively on top; `autoClear` restored from `oldAC` |

That is 1 glow pass + 3 levels x (1 downsample H + 1 H + 1 V) + 1 base + 1
composite, per card, per frame — which is why the visibility gate in 5.9 exists.

---

### 5.7 The iridescence: ramp, wave equation, resolution, ripple origin

> **On the GLSL quoted in this section.** The shaders live in the source as JS
> string concatenation — `VERT_HEAD` at `index.html:4639-4645`, `VERT_BODY` at
> `4646-4668`, `FRAG_HEAD` at `4669-4675`, `FRAG_CALC` at `4676-4693`, and the
> three `.replace(...)` injection strings at `4751-4756` (main material) and
> `4777-4780` (glow material). The **verbatim** form,
> `"…\n"+` wrappers and all, is in the full module in 5.5 above. Blocks below
> that are single lines are the GLSL exactly as written inside those string
> literals; the two multi-line blocks marked RECONSTRUCTED have had the wrappers
> stripped, been re-indented and had comments added, and are **not** verbatim.

#### The colour ramp

There is no palette array and no gradient texture. The hue is computed per
fragment in HSV and converted in-shader (`hsv2rgb`, the standard
`K = vec4(1., 2./3., 1./3., 3.)` form, `index.html:4673-4675`). The one line that
IS the ramp, GLSL exact, `index.html:4680`:

```
vec3 high=hsv2rgb(vec3(fract(0.52+tH*0.72+uTime*0.05+vOff.x*0.0004),0.88,0.72));
```

| term | value | effect |
|---|---|---|
| base hue | `0.52` | cyan at rest |
| height term | `tH*0.72` | `tH = clamp(vHeight/uMaxHeight, 0.0, 1.0)`; a full-height crest sweeps 0.72 of the wheel: cyan -> blue -> violet -> magenta -> red -> orange -> yellow-green |
| time drift | `uTime*0.05` | 0.05 turns of the wheel per second, one full cycle every 20 s |
| spatial drift | `vOff.x*0.0004` | across the 913.33-unit zone that is 0.365 of a turn corner to corner, so the two ends of a card are never the same hue |
| saturation | `0.88` | |
| value | `0.72` | never full white — the white comes from the bloom's `core*core*uHot` term |

The source comment claims the sweep is "cyan -> blue -> violet -> pink"; that is
the first ~half of the `0.72` span. The formula is what ships.

Three more shaping terms, all in `FRAG_CALC` (`index.html:4677`, `4681`, `4686`,
`4693` — GLSL exact, the trailing `//` comments are mine):

```
float tH=clamp(vHeight/uMaxHeight,0.0,1.0);
float tE=pow(tH,uTintPow);                                 // uTintPow = 2.6
float tD=pow(clamp(-vHeight/uMaxHeight,0.0,1.0),0.85);     // trough depth
float side=1.0-abs(vNrm.y);                                // object space: 1 on walls, 0 on caps
```

and the two injected lines that consume them, GLSL exact, `index.html:4754` and `index.html:4756`:

```
diffuseColor.rgb=mix(uColorBase*(1.0-tD*uDepth),high,tE)*(1.0-side*uSide);
totalEmissiveRadiance += high*tE*uGlow*0.55;
```

- `tE = tH^2.6` biases the tint hard toward the crest: at half height `tE = 0.165`, so most of the grid stays card-coloured and only the crest goes iridescent.
- `tD` is the other half of the range. `tH` clamps at 0, so without `tD` every trough resolved to `uColorBase` exactly and only the lighting on the tilted normals separated a depression from the flat grid. `uDepth = 0.55` is deep because a near-black card moves far less in absolute terms under a proportional cut than a light one.
- `side` isolates the vertical WALL of each cube — the sliver of its own 26-unit height exposed as it rises. `uSide = 0.38` darkens it. That wall is what visually separates one cell from the next; the top caps are all the same shade. At rest the walls are sub-pixel, so it appears only as the cells lift.
- `vHeight = dsp` **only**. The breath term below is added to the geometry but NOT to `vHeight`, so the ambient motion moves the surface without tinting it. Only the pointer ripple colours.

#### The wave equation

Per cube, in the VERTEX shader, and only for vertices with `position.y > 0.0` —
so the cube STRETCHES upward from a fixed base rather than translating.

**RECONSTRUCTED** from `VERT_BODY`, `index.html:4646-4668` — re-indented, JS
string wrappers stripped, comments added. The verbatim form is in 5.5:

```
vec2 worldXZ = aOffset + hash2(aOffset)*uJitter;      // uJitter = 3.5
for (int i=0; i<64; i++) {
  if (i >= uTrailCount) break;
  vec4  td      = texture2D(uTrailTexture, vec2((float(i)+0.5)/64.0, 0.5));
  float dist    = length(worldXZ - td.rg);            // td.rg = trail point world XZ
  float relDist = dist - uWaveSpeed*td.b;             // td.b  = age in seconds
  float window  = exp(-(relDist*relDist)/(uWaveWidth*uWaveWidth));
  float fade    = exp(-td.b/uFadeTime);
  float atten   = 1.0/(1.0 + dist*0.0057);
  float weight  = fade*window*atten*td.a;             // td.a  = pointer-speed strength
  waveHeight   += weight*cos(uWaveFreq*relDist);
  totalWeight  += weight;
}
waveHeight /= max(totalWeight, 1.0);                  // AVERAGE, do not stack
float dsp = clamp(waveHeight*uAmplitude, -uMaxHeight, uMaxHeight);
```

- The wavefront for trail point `i` is the circle of radius `uWaveSpeed * age` = `105 * age` run-2 units. `relDist` is signed distance from that moving front.
- `window` is a gaussian of sigma `uWaveWidth = 52.5` around the front, so only a band travels.
- `cos(uWaveFreq*relDist)` puts ripples inside that band; wavelength `2pi/0.0686 = 91.6` units.
- `fade = exp(-age/2)` never hard-cuts, so the tail cannot pop off. JS still splices a point at `age > FADE*4 = 8 s`, by which point `fade = e^-4 = 0.018`.
- `atten = 1.0/(1.0+dist*0.0057)` is the distance falloff. At the far corner of the zone (~970 units) that is 0.64. Note `0.0057` is a literal in the shader, not a uniform.
- `waveHeight /= max(totalWeight,1.0)` is the line the source calls load-bearing: overlapping waves AVERAGE instead of summing, which is what makes a fast pointer sweep read as one coherent surface instead of chaos. The `max(...,1.0)` means that when total weight is under 1 (few or weak points) no normalisation happens and the wave simply fades out.
- `uJitter = 3.5` knocks each cube off the exact lattice when sampling, so the wavefront is not a perfect circle of identical cells.

The ambient motion, added on top and unconditional — no pointer needed. GLSL exact, re-indented, `index.html:4665-4667`:

```
float breath=sin(worldXZ.x*0.021+worldXZ.y*0.015+uTimeV*0.75)*3.1
           + sin(worldXZ.x*0.009-worldXZ.y*0.013+uTimeV*0.51)*2.1;
transformed.y+=dsp+breath; vHeight=dsp;
```

Two crossed sines, amplitudes 3.1 and 2.1 run-2 units, temporal frequencies 0.75
and 0.51 rad/s (periods 8.38 s and 12.32 s). `worldXZ.y` here is the Z
coordinate, not screen Y.

#### Grid resolution and time scale

- 86 columns x 34 rows = **2924 instanced cubes per card**; pitch 10.6 run-2 units (12.72 design px); gap 0.18 units.
- Render buffer 1096 x 405 at `min(2, devicePixelRatio)`.
- `uTime` and `uTimeV` are both set to `now/1000` from the rAF timestamp — absolute, never accumulated, so they cannot drift.
- Ages advance by `dt = Math.min(0.05, (now-prev)/1000)`: a stall is clamped to 50 ms so the ripple cannot jump on a dropped frame.

#### The ripple origin — how pointer position feeds it

It does, and it is the only interaction in the section. The listener is on
`canvas.parentElement`, which is the `.price__card` div. Verbatim,
`index.html:4857-4868`:

```
    const trail=[]; let last=null;
    const zone=canvas.parentElement;
    zone.addEventListener("pointermove",e=>{
      const r=canvas.getBoundingClientRect(); if(!r.width)return;
      const x=((e.clientX-r.left)/r.width-.5)*ZW, z=((e.clientY-r.top)/r.height-.5)*ZH*KZ;
      let dd=0;
      if(last){ dd=Math.hypot(x-last.x,z-last.z); if(dd<SPACING) return; } else { last={x,z}; return; }
      if(trail.length>=MAXT) trail.shift();
      trail.push({x,z,age:0,dd:Math.min(1.6,dd/12)});
      last={x,z};
    });
    zone.addEventListener("pointerleave",()=>{ last=null; });
```

- Pointer client coords are normalised against the canvas's live bounding rect and mapped to `[-ZW/2, ZW/2]` x `[-ZH/2*KZ, ZH/2*KZ]`. The Z axis carries the extra `*KZ` so screen-vertical distance maps to the same world distance as screen-horizontal under the 26deg tilt. Because it reads `getBoundingClientRect()` every event, the mapping is correct through the wrapper's `scale(0.71523186)` and the two 180deg rotations without knowing about any of them.
- The first `pointermove` after entering only seeds `last` and returns — no ripple from a single touch-down.
- A new point is only pushed once the pointer has travelled `SPACING = 3.0` run-2 units since the last one, so a slow drag cannot flood the 64-slot buffer.
- Strength `dd = Math.min(1.6, dd/12)` is proportional to pointer speed, capped at 1.6. It becomes `td.a`, the last multiplier in `weight`, so a fast flick makes a stronger wave.
- The trail is FIFO capped at `MAXT = 64` (`shift()` on overflow) and additionally aged out at 8 s.
- `pointerleave` clears `last` only; existing points keep expanding and fading normally.

There is no auto-ripple, no click handler, no scroll-driven ripple. Everything
except the breath comes from the pointer.

---

### 5.8 cornerSmoothing / squircle — what the file actually does

There are two different corner situations here and only one of them is
unverified.

**1. The cards themselves — resolved, and they ARE squircles.** Every corner on
both cards is a generated squircle path at `cornerSmoothing 1.0`, never a
`border-radius`. The smoothing is legible in the path data: a plain 24px circular
corner would be a single `a 24 24 0 0 1` arc, whereas these paths spend
`22.6274` + `7.0294` units of straight/curve easing either side of a degenerate
`a 24 24 0 0 1 0 0` arc — which is what figma-squircle emits at smoothing 1.0.
The 4px corners do the same with `3.7712` + `1.1716`. That path appears in five
places and is identical in all of them:

- `assets/svg/card-top.svg` — fill path, `clipPath id="ctop"`, stroke path
- `assets/svg/card-top-edge.svg` — `clipPath id="cetop"`, stroke path
- `assets/svg/card-top-mask.svg`
- the inlined `mask-image` data-URI on `.price__card:nth-child(1) .price__cv` (`index.html:2399-2401`)
- and the `card-bot*` equivalents for card 2

The CSS states the reason at `index.html:2368-2372`: "cornerSmoothing is 1.0, so
these are squircles — border-radius would give a circular arc and read visibly
tighter at the 24px corners."

The same fact drives two other decisions:

- the open/close animation uses `clip-path: inset(...)` in PERCENT, never a `scaleY`, because a `scaleY` flattens all four squircle corners into ellipses for the whole of the growth and arrives true only on the last frame;
- once fully open, `setExit` writes `clip-path: 'none'` rather than holding the rounded inset — the rounded `inset()` corner is a CIRCULAR arc and the squircle sits slightly OUTSIDE it, so holding the clip would shave a hair off all four corners permanently. It has to be the keyword `none` and not `''`, because `''` falls back to the stylesheet, which is the SHUT state.

**2. `.work__seed` — the white frame, Figma `533:5504` — UNVERIFIED.** The
source comment, `index.html:2217-2222`:

```
   NOT VERIFIED: cornerSmoothing. The pricing cards in this file are squircles
   at smoothing 1.0 and are drawn as generated paths for exactly that reason;
   this node was read through codegen, which reports the radius and drops the
   smoothing, and the REST probe needs a token this machine does not have. At
   20px on a 1733px box the two are a sub-pixel apart, so it ships as a plain
   radius — but if this frame is ever used at a smaller size, check it.
```

The circular-fit evidence is in `README.md:1583-1588`: "The circle fit to the
render came back at rms 0.82px, which is what a plain radius looks like, so it
ships as one. Check it if the frame is ever used smaller." So `.work__seed`
ships as a plain `border-radius`-style rounded `inset()` corner (written per
frame by `setExit` as `round calc(rad * var(--u))`, `rad` starting from
`XP.rad = 12.8` screen px at the 180deg pose divided by `EXIT_S`), and the two
`.price__card` clips ship as squircle-radius `inset()` corners. Neither the
cards' squircle-ness nor the frame's non-squircle-ness is in doubt in the code;
what is unverified is only whether the FRAME's Figma node actually carries
smoothing that the codegen dropped.

---

### 5.9 The CDN dependency

The module has exactly one remote dependency. Verbatim, `index.html:4622-4623`:

```
  let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }
  catch(e){ console.warn("[prwave]",e); return; }
```

- URL: **`https://esm.sh/three@0.185.1`**, exact version pinned.
- No addons, no examples modules, no loaders. The whole effect is core three.js plus two `onBeforeCompile` shader-chunk substitutions.
- Failure is a `console.warn("[prwave]", e)` and an early `return`. Because `.price__cv` is `opacity:0` until a frame renders, the cards then simply stay as their flat SVG.

The offerings glass ring imports from the same origin and version, and says so.
Verbatim, `index.html:10925-10933`:

```
  /* ---- three.js ------------------------------------------------------
     The same CDN import the pricing cards use. If it fails the ring stays as
     the flat masked film, which is what Figma draws anyway — the canvas never
     un-hides, and backdrop-filter keeps its CSS fallback blur. */
  var THREE, SVGLoader, BGU;
  try {
    THREE     = await import('https://esm.sh/three@0.185.1');
    SVGLoader = (await import('https://esm.sh/three@0.185.1/examples/jsm/loaders/SVGLoader.js')).SVGLoader;
  } catch (e) { console.warn('[offglass] three', e); return; }
```

So the browser fetches `https://esm.sh/three@0.185.1` once and both subsystems
share the module instance. The glass ring additionally pulls
`https://esm.sh/three@0.185.1/examples/jsm/loaders/SVGLoader.js` (required) and
`https://esm.sh/three@0.185.1/examples/jsm/utils/BufferGeometryUtils.js`
(optional) — the pricing cards need neither.

`README.md:2614` records the offline consequence: without the CDN the cards fall
back to the flat SVG.

---

### 5.10 Hover / interaction — what arms what

There is **no `:hover` rule anywhere on `.price__card`, `.price__cv` or
`.price__edge`**, and no `cursor` declaration on any of them. The only
interaction is the wave grid's pointer trail, and it is gated in CSS, not in JS.

The gate, verbatim from `index.html:2331-2341`:

```
/* ---- THE RIPPLE ONLY WAKES ONCE THE MOVE IS OVER ----
   The wave grid's pointer trail is the section's interaction, and it has no
   business firing at a card that is still a sliver inside a rotating frame.

   The gate is pointer-events and not a flag inside the module, so the events
   genuinely never reach it - there is no trail to arrive part-built, and no
   listener work on a surface nobody can see. .work__seed sets
   pointer-events:none for the whole subtree; this is the one thing that takes
   it back, and only once setExit has put .is-hot on. */
.work__seed .price__card{pointer-events:none;}
.work__seed.is-hot .price__card{pointer-events:auto;}
```

`.work__seed` itself carries `pointer-events:none` (`index.html:2236`), so the
whole subtree is inert by default. `.is-hot` on `.work__seed` is the ONLY thing
that re-enables hits, and only on `.price__card` — `.price__edge` re-disables
itself with its own `pointer-events:none`, and the base `<img>` and the
`<canvas>` are hit-transparent children whose events bubble to `.price__card`,
which is exactly the element the wave module attached its listener to
(`canvas.parentElement`).

Note also `.work.is-exiting .work__meta{... pointer-events:none;}`
(`index.html:2205`) — the copy row goes inert during the exit, so nothing
competes for the pointer.

#### Who arms `.is-hot`

The WORK EXIT subsystem (`index.html:8959-9782`) owns it. Its tuning constant,
`index.html:9051-9056` (the literal is on `index.html:9056`):

- `cardIn = 0.18` — the fraction of the frame's GROWTH the cards wait through before they open.
- Two names for it, and the code uses the second: `XD` (`index.html:9051-9057`) is the frozen DEFAULTS table; `XP` (`index.html:9058`, `var XP = {}; for (var xk in XD) XP[xk] = XD[xk];`) is the runtime copy, overwritten per-key from `localStorage[XKEY]` where `XKEY = 'cnvrt.wkexit.v1'` (`index.html:9023`, read at `9059-9062`, written by `xsave()` at `9063`). Every read at run time is `XP.cardIn`, never `XD.cardIn`.
- It is also exposed as a dev-panel slider, `index.html:9467`: `['cardIn', 0, 0.95, 0.01, 'cards open from  (growth)']` — range 0-0.95, step 0.01. `localStorage.removeItem(XKEY)` at `index.html:9527` is the reset.

The radii it writes, verbatim `index.html:9184-9189`:

```js
  /* Same radii as the stylesheet above, kept as strings so the per-frame write
     is a concatenation and not a rebuild. */
  var CARD_R = [
    'round calc(24 * var(--u)) calc(24 * var(--u)) calc(4 * var(--u)) calc(4 * var(--u))',
    'round calc(4 * var(--u)) calc(4 * var(--u)) calc(24 * var(--u)) calc(24 * var(--u))'
  ];
```

The frame write that immediately precedes it — and the ONLY place
`#wkSeed`'s inline `visibility` is set to `'visible'`, which is the wave
module's entire render gate — verbatim `index.html:9291-9312`:

```js
    if (open <= SEAM_OPEN) {
      var x = BORN.x + (SEED.x - BORN.x) * g,
          y = BORN.y + (SEED.y - BORN.y) * g,
          w = BORN.w + (SEED.w - BORN.w) * g,
          h = BORN.h + (SEED.h - BORN.h) * g;
      /* THE CORNER ARRIVES LATE. It is a hard-edged sliver for most of the
         growth and only rounds off as it reaches its edges — rounding from birth
         makes a 2px hairline read as a lozenge, and the whole point of the
         hairline is that it is the screen's own straight edge. Smoothstepped so
         the corner does not appear with a visible kink at radIn. */
      var rt = Math.min(Math.max((g - XP.radIn) / (1 - XP.radIn), 0), 1);
      var rad = (XP.rad / EXIT_S) * rt * rt * (3 - 2 * rt);
      seedEl.style.visibility = 'visible';
      seedEl.style.clipPath =
          'inset(' + ((y - SEED.y) / SEED.h * 100).toFixed(3) + '% '
                   + ((SEED.x + SEED.w - x - w) / SEED.w * 100).toFixed(3) + '% '
                   + ((SEED.y + SEED.h - y - h) / SEED.h * 100).toFixed(3) + '% '
                   + ((x - SEED.x) / SEED.w * 100).toFixed(3) + '% '
                   + 'round calc(' + rad.toFixed(3) + ' * var(--u)))';
      seedEl.style.background =
          toWhite(lightCol, XP.seamLift + (1 - XP.seamLift) * Math.min(g / SEAM_WHITE, 1));

```

`SEED` is the frame's resolved rect, `BORN` the hairline it grows from, `g` the
growth (0..1) of the second half of the turn, `EXIT_S = 1.398148` the exit zoom,
`XP.rad = 12.8` screen px, `XP.radIn = 0.62`, `XP.seamLift = 0.35`. The cards'
write below is the `if (open <= SEAM_OPEN)` branch's continuation, i.e. it only
runs on frames where the frame itself is visible.

The per-frame write that opens them, verbatim `index.html:9313-9370`:

```js
      /* THE PRICING CARDS OPEN INSIDE IT. Each one from its OWN horizontal
         centre line, up and down, across its full width - so the two read as
         two things being born rather than as one block splitting at the seam
         between them.

         It crosses the frame on purpose. The frame is a vertical hairline
         opening sideways; the cards are horizontal hairlines opening
         vertically. Two axes, one move.

         The frame LEADS: the cards wait through the first XP.cardIn of the
         growth and then both land on the same frame, at g = 1. Smoothstepped
         off that remapped value so they do not start with a visible kink at
         cardIn, the same shaping the corner gets a few lines up.

         They need no clip of their own to stay inside the frame - they are its
         children, so its clip-path already contains them. This one is only the
         elongation. And it is insets in PERCENT of each card's own box rather
         than a scaleY, because these are cornerSmoothing 1.0 squircles drawn as
         generated paths: a scaleY flattens all four corners into ellipses for
         the whole of the growth and arrives true only on the last frame. */
      var ct = Math.min(Math.max((g - XP.cardIn) / Math.max(1 - XP.cardIn, 1e-4), 0), 1);
      var cg = ct * ct * (3 - 2 * ct);
      var shut = ((1 - cg) * 100).toFixed(3);
      if (shut !== lastCardClip) {
        lastCardClip = shut;
        /* index 0 is the top card and opens upward off the seam, index 1 is the
           bottom one and opens downward off it. Only ONE inset moves on each -
           the edge that faces the seam is pinned, which is what makes the pair
           read as one line splitting rather than as two cards unrolling. */
        if (cg >= 1) {
          /* Fully open: hand the silhouette back to the card art. The rounded clip
             is a CIRCULAR arc and the card is a cornerSmoothing 1.0 squircle,
             which sits slightly OUTSIDE that arc - so holding the clip here
             would shave a hair off all four corners for good. Dropping it can
             only ever reveal card, never remove it. It has to be the keyword
             and not '', because '' falls back to the stylesheet, which is the
             SHUT state. */
          cardEls[0].style.clipPath = cardEls[1].style.clipPath = 'none';
        } else {
          cardEls[0].style.clipPath = 'inset(' + shut + '% 0 0 0 ' + CARD_R[0] + ')';
          cardEls[1].style.clipPath = 'inset(0 0 ' + shut + '% 0 ' + CARD_R[1] + ')';
        }
      }
      /* THE RIPPLE WAKES ON THE LAST FRAME OF THE MOVE, and not before. The
         tolerance is there because cg is a smoothstep of an eased value and
         reaches a true 1 only at the exact end of the sweep; 0.999 is inside
         half a pixel of the cards' final height. The gate is pointer-events in
         CSS, so until this lands no pointermove reaches the wave grid at all.

         NOTE, and it is the one thing this section is short of: there is no
         hold segment after the turn, so "done" is the last scroll position of
         the pin. The cards stay hot as the panel scrolls away - e clamps to 1
         - but there is no scroll room to sit and hover in. One HOLD pushed onto
         SEG after EXITV is the whole fix if that is wanted. */
      if (seedHot !== (cg > 0.999)) {
        seedHot = cg > 0.999;
        seedEl.classList.toggle('is-hot', seedHot);
      }
```

And the branch that shuts them again on the way back, verbatim `index.html:9371-9386`:

```js
    } else {
      seedEl.style.visibility = 'hidden';
      /* SHUT THEM AGAIN, and not just because the frame above them is hidden.
         This branch is the whole of the first 90deg, and the exit is scrubbed -
         so on the way BACK the cards would otherwise keep whatever inset the
         deepest frame reached and sit there part-open behind a hidden frame,
         waiting to be revealed by the next forward pass at the wrong size. The
         guard string has to be cleared with them or the next real write, which
         may well ask for the same number, is swallowed. */
      if (lastCardClip !== 'shut') {
        lastCardClip = 'shut';
        cardEls[0].style.clipPath = 'inset(100% 0 0 0 ' + CARD_R[0] + ')';
        cardEls[1].style.clipPath = 'inset(0 0 100% 0 ' + CARD_R[1] + ')';
      }
      if (seedHot) { seedHot = false; seedEl.classList.remove('is-hot'); }
    }
```

And the full teardown when the exit is scrolled out of entirely, verbatim `index.html:9196-9207`:

```js
    if (on !== exitOn) { exitOn = on; sec.classList.toggle('is-exiting', on); }
    if (!on) {                                     // scrolled back out - hand it all back
      exitEl.style.transform  = '';
      seedEl.style.visibility = 'hidden';
      seedEl.style.clipPath = seedEl.style.background = '';
      /* back to the CSS default, which is shut. Clearing to '' rather than
         writing inset(50%...) so the stylesheet stays the one definition of
         where they start from. */
      cardEls.forEach(function (el) { el.style.clipPath = ''; });
      lastCardClip = '';
      if (seedHot) { seedHot = false; seedEl.classList.remove('is-hot'); }
      scrEl.style.clipPath = gridEl.style.clipPath = ''; lastClip = '';
```

#### The three states of the interaction, in order

| state | condition | `.work__seed` | `.price__card` clip | `.is-hot` | pointer events reach the grid? |
|---|---|---|---|---|---|
| exit not running (`e === 0`) | `setExit(0)` | `visibility:hidden`, inline `clipPath`/`background` cleared | inline cleared -> stylesheet default = SHUT | removed | no |
| first 90deg of the turn (`g <= 0`) | the `else` branch | `visibility:hidden` | forced back to `inset(100% 0 0 0 …)` / `inset(0 0 100% 0 …)` per card | removed | no |
| growing (`0 < cg < 1`) | | `visibility:visible`, per-frame `clipPath` + `background` | `inset(shut% 0 0 0 round 24 24 4 4)` / `inset(0 0 shut% 0 round 4 4 24 24)`, `shut = ((1-cg)*100).toFixed(3)` | removed | no |
| open (`cg > 0.999`) | | `visibility:visible` | `clip-path:none` on both — the keyword, never `''` | **added** | **yes** |

`cg = ct*ct*(3-2*ct)` (smoothstep) where
`ct = clamp((g - XP.cardIn) / max(1 - XP.cardIn, 1e-4), 0, 1)`, `XP.cardIn = 0.18`.
The `0.999` tolerance exists because `cg` is a smoothstep of an eased value and
reaches a true 1 only at the exact end of the sweep; 0.999 is inside half a pixel
of the cards' final height.

The source flags the one thing missing: there is no HOLD segment after the turn,
so "done" is the last scroll position of the pin. The cards stay hot as the panel
scrolls away (`e` clamps to 1) but there is no scroll room to sit and hover in.

#### `.is-live` — the canvas activation

Separate mechanism, and it is not scroll-driven at all. The last line of the
per-card `render` closure, `index.html:4880`:

```
      canvas.classList.add("is-live");
```

It is called unconditionally after the first successful `bloom()`, so the class
lands on the first rendered frame and the `.45s ease` opacity transition runs
from there. Because the render gate is the frame's own `visibility` (below), the
first rendered frame lands while the cards are still a hairline, so the 450 ms
fade is spent by the time there is anything to see. If three.js never loads or
`build()` throws (no WebGL context), the class is never added and `opacity:0`
leaves the plain card SVG standing rather than a black hole.

#### The render gate

Verbatim, `index.html:4884-4907` — this is the whole "when does it run"
policy, module tail included:

```js
  let waves; try{ waves=cvs.map(build); }
  catch(e){ console.warn("[prwave]",e); return; }          // no WebGL context
  if(REDUCE){ const n=performance.now(); waves.forEach(w=>w(n)); return; }
  /* WHEN IT RUNS. The cards live inside the work section's white frame now, and
     that frame sits in a sticky panel that owns the viewport for the whole
     1485vh of the section - so an IntersectionObserver on anything around them
     reports "in view" for the entire section and this would render nine draw
     calls per card, plus a four-level bloom chain, against a hidden element for
     all of it. On the Intel UHD 620 this is built for that is not affordable.

     The gate is the frame's own visibility instead. setExit writes it to
     'visible' the instant the shutting screen is narrower than the hairline,
     which is exactly when the cards are born, and back to 'hidden' whenever the
     turn is not running. Reading an INLINE style property is a plain string
     lookup - no computed style, no forced layout - so it is free per frame,
     unlike the getComputedStyle this used to do once at init.

     The first rendered frame lands while the cards are still a hairline, so the
     .is-live fade-in (450ms) is spent by the time there is anything to see. */
  (function tick(now){
    if(seed.style.visibility==="visible" && !document.hidden) waves.forEach(w=>w(now));
    requestAnimationFrame(tick);
  })(performance.now());
})();
```

Read out:

- `REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches` -> render exactly ONE frame at `performance.now()` and never start the rAF loop. The cards get a static wave grid with the breath frozen at that instant.
- otherwise: `(function tick(now){ if(seed.style.visibility==="visible" && !document.hidden) waves.forEach(w=>w(now)); requestAnimationFrame(tick); })(performance.now());`

The gate is `#wkSeed`'s **inline** `style.visibility`, not an
`IntersectionObserver` and not `getComputedStyle`. The reasons the source gives:

- the cards live inside a sticky panel that owns the viewport for the whole 1485vh of the work section, so an IntersectionObserver would report "in view" for the entire section and render the full bloom chain against a hidden element for all of it — not affordable on the Intel UHD 620 this is built for;
- reading an inline style property is a plain string lookup: no computed style, no forced layout, free per frame;
- `setExit` writes `visibility` to `visible` the instant the shutting screen is narrower than the hairline, which is exactly when the cards are born, and back to `'hidden'` whenever the turn is not running.

`document.hidden` additionally stops it in a background tab.

---

### 5.11 Integration contract

#### DOM the JS reaches for

| selector / id | read by | how |
|---|---|---|
| `#prCards` (`.price__cards`) | PRICING wave module, `index.html:4618` | `document.getElementById("prCards")` — bails with a silent `return` if absent |
| `#wkSeed` (`.work__seed`) | PRICING wave module, `index.html:4618` | `document.getElementById("wkSeed")` — bails if absent; then polled every frame as `seed.style.visibility === "visible"` |
| `.price__cv` | PRICING wave module, `index.html:4620` | `wrap.querySelectorAll(".price__cv")` -> one WebGL context per canvas; bails if the list is empty |
| `canvas.parentElement` (= `.price__card`) | PRICING wave module, `index.html:4858-4868` | `pointermove` / `pointerleave` listeners |
| `.price__card` | WORK EXIT, `index.html:9068` | `sec.querySelectorAll('.price__card')` -> `cardEls`, indexed `[0]` = top, `[1]` = bottom. **Order-dependent.** |
| `#wkSeed` | WORK EXIT, `index.html:9067` | `document.getElementById('wkSeed')` -> `seedEl` |
| `#pricing` (`.wk-anchor`, `index.html:4593`) | TOP NAV / SIDE NAV | the scroll target for "PRICING"; it is a bare anchor div, not part of the card DOM |

#### Data attributes

| attribute | element | read by | values in this build |
|---|---|---|---|
| `data-top` | `canvas.price__cv` | `canvas.dataset.top` | `#2F2F2F` (card 1), `#272727` (card 2) |
| `data-bot` | `canvas.price__cv` | `canvas.dataset.bot` | `#272727` (card 1), `#181818` (card 2) |

Both are consumed twice per card: as the two stops of the 4x128 background
gradient canvas, and through `baseOf()` as `uColorBase`.

#### Classes written at runtime

| class | on | written by | meaning |
|---|---|---|---|
| `is-live` | `canvas.price__cv` | PRICING wave module (`classList.add`, never removed) | a frame has rendered -> `opacity:1` over `.45s ease` |
| `is-hot` | `.work__seed` | WORK EXIT `setExit` (`classList.toggle` / `remove`) | the cards are fully open -> `pointer-events:auto` on `.price__card` |
| `is-exiting` | `.work` | WORK EXIT `setExit` (`classList.toggle`) | kills `.work__meta` / `.work__rule` transitions and pointer events during the turn |

#### Inline styles written at runtime

| property | element | writer |
|---|---|---|
| `visibility` | `#wkSeed` | WORK EXIT — `'visible'` / `'hidden'`; also the wave module's render gate |
| `clipPath` | `#wkSeed` | WORK EXIT — 4 percentage insets + `round calc(rad * var(--u))` |
| `background` | `#wkSeed` | WORK EXIT — `toWhite(lightCol, …)`, the seam colour |
| `clipPath` | `.price__card` x2 | WORK EXIT — `inset(shut% 0 0 0 ROUND)` / `inset(0 0 shut% 0 ROUND)`, or `'none'`, or `''` |

Nothing in the pricing subsystem writes an inline style itself; the canvas is
sized by `renderer.setSize(1096, 405, false)`, which deliberately does NOT touch
the element's CSS size (CSS holds it at `inset:0; width:100%; height:100%`).

#### CSS custom properties

| property | read | written | by |
|---|---|---|---|
| `--u` | yes — every `calc(N * var(--u))` in `.price__*` and `.work__seed*`, and inside the `CARD_R` strings the exit JS concatenates into `clip-path` | no | defined at `:root` as `calc(100vw / 1920)` (`index.html:34`) and refined in JS to `root.clientWidth/1920 + 'px'` (`index.html:7435`) |
| `--ucap` | no | no | not used by this subsystem — the cards scale with the viewport all the way up |

The pricing subsystem **defines no custom properties of its own** and publishes
none.

#### What must exist for this to work

1. `#wkSeed` in the DOM with an inline `visibility` that some other code writes, and `#prCards` inside it with at least one `.price__cv`. Missing any of these and the module returns silently.
2. `--u` defined on `:root` (or any ancestor) — every geometric number is `calc(N * var(--u))`.
3. `.work__seed__cards` at `rotate(180deg)` between the frame and `.price__cards` — without it the cards render upside down inside the 180deg frame.
4. Exactly two `.price__card` children of `#prCards`, in top-then-bottom order — both the `nth-child` CSS and `cardEls[0]` / `cardEls[1]` depend on it.
5. Each canvas carries `data-top` and `data-bot`. Missing them, `baseOf()` throws on `slice` of `undefined` inside `build()`, which is caught by `catch(e){ console.warn("[prwave]",e); return; }` around `cvs.map(build)` — so both cards silently fall back to flat SVG.
6. `https://esm.sh/three@0.185.1` reachable, and a WebGL context available.
7. The WORK EXIT subsystem present and driving. Its chain is: **`window.SY`** -> `SY.sub(measure)` -> `measure()` reads `SY.y` -> `setExit(e)` -> writes `#wkSeed` visibility/clip/background, both `.price__card` clip-paths, and `.is-hot`. The pricing cards have no scroll listener of their own and never read `SY` directly.

#### What it publishes

- `.price__cv.is-live` — a purely visual signal; nothing else in the file reads it.
- Nothing on `window`. No custom events. No custom properties.
- One WebGL context per canvas (two total on this page, plus one for the offerings glass ring), sharing the single `https://esm.sh/three@0.185.1` module instance with that ring.

---

### 5.12 UNVERIFIED

- **`cornerSmoothing` on `.work__seed` / Figma `533:5504`.** Stated as unverified in the source itself (`index.html:2217-2222`) and in `README.md:1583-1588`: read through codegen, which reports radius and drops smoothing; the REST probe needs a token the authoring machine did not have. Ships as a plain radius. The *cards'* smoothing is not in doubt — it is legible in the generated paths.
- ~~**`assets/img/work-seed.webp` intrinsic size.**~~ RESOLVED — no longer unverified. The VP8 lossy keyframe header parses unambiguously to `2688 x 1520` (aspect 1.76842); see 5.4 for the byte-level read. The CSS comment at `index.html:2242-2244` claiming "a true 16:9 at 1.7778" is simply wrong, and `object-fit:cover` makes it immaterial for layout either way.
- **The "Gap is ~0.25px" comment** at `index.html:4612`. The literal in the code is `0.18` run-2 units = `0.216` cnvrt design px. The comment is approximate; the code is authoritative.
- **The "cyan -> blue -> violet -> pink" comment** at `index.html:4678-4679`. The formula sweeps `0.72` of the hue wheel, which runs past pink into red / orange / yellow-green at full crest height. The comment describes roughly the first half of the range. Not a bug, just an imprecise comment.
- **RFL run-2.html / `SC.05b` / franky-adl/3d-wave-grid** are named as the upstream source. I did not have `D:\ultron jits\rfl\run-2.html` in this project tree, so the claim "both shader bodies and every tuned constant are verbatim" is taken from the source comment and `README.md:1732-1734` and is not independently checked here.
- **`card-top-mask.svg` / `card-bot-mask.svg` are unreferenced** by `index.html` (verified by grep for `card-top-mask` and `card-bot-mask`, zero hits). Whether some external build step consumes them is not determinable from this tree.
- **Runtime behaviour** — nothing in this document was observed in a browser. Every number is read out of the source.


## 6. FOUNDATIONS — scroll driver, unit system, tokens, asset manifest

Nothing in §1–§5 runs without this section. Two things in it are load-bearing for
every other subsystem on the page:

* **`window.SY`** — the *only* window `scroll` listener and the only scroll
  number. Every driver subscribes to it instead of reading `window.scrollY`.
* **`--u`** — one Figma design pixel. Every coordinate, size, blur radius,
  letter-spacing and offset in the file is a literal Figma number multiplied by
  it. There are **660** `var(--u)` reads in `index.html`: 629 inside the one
  `<style>` block, 15 in inline `style=` attributes in the markup, and 16 inside
  CSS strings assembled by JS.

Port order: `--u` (CSS `:root` + the JS refinement), then `window.SY`, then the
fonts, then the shared chrome layer. Then §1–§5 in any order.

---

### 6.1 `window.SY` — the page's single scroll value

> *SMOOTH THE INPUT, NOT THE PAGE. That distinction is the whole design.*

#### 6.1.1 Source, verbatim

The whole `<script>` block, including the `docTop` helper that precedes `SY` and
the `past-top` subscriber that follows it. It is a **classic** script (no
`type=module`), so it runs synchronously at parse time and `window.SY` exists for
every script tag below it.

`index.html:4049-4157`

```html
<script>
/* Document-absolute top of an element. Kept as a helper rather than reverting
   every caller to offsetTop: it stays correct no matter what wraps the page,
   which offsetTop stops being the moment anything above it gains a transform. */
function docTop(el){
  return el.getBoundingClientRect().top + window.scrollY;
}

/* =========================================================================
   SY — the page's single scroll value
   =========================================================================
   SMOOTH THE INPUT, NOT THE PAGE. That distinction is the whole design.

   The obvious smoother translates a wrapper to hold the content back. It
   cannot work here, and the hero's own notes already say why: content moved by
   BOTH native scroll (compositor, instant) and a transform (script, a frame
   late) resolves at two different latencies, and a frame-stale transform lands
   the page at

       visual = -y(N-1) - deltaScrollY(N)

   That last term is the raw per-frame scroll delta — the very thing smoothing
   removes — added back in and changing every frame. It is not a tuning
   problem. It was built twice and it bounced both times.

   What makes the alternative work is that EVERY major panel on this page is
   already pinned by the compositor: .hero__panel is fixed, and the OFFERINGS,
   SECTION 2 and WORK panels are sticky. While pinned they do not move with the
   document AT ALL — every pixel of their visible motion is a transform written
   by script. So there is nothing for a script value to race. Ease the NUMBER
   those drivers read and the whole page eases, with no second mover anywhere.

   ONE loop, ONE value, ONE ordering. Every driver subscribes here instead of
   keeping its own scroll listener, so within a frame they cannot disagree
   about where the page is — which is what "no conflicts" actually requires.
   The loop stops the moment the eased value catches the real one, so a settled
   page costs nothing.
   ========================================================================= */
window.SY = (function () {
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = REDUCED ? 1 : 0.14;   // catch-up per 60Hz frame; 1 = no smoothing
  var STOP = 0.05;                 // px at which we call it caught up

  var y = window.scrollY, subs = [], running = false, last = 0;

  function emit() { for (var i = 0; i < subs.length; i++) subs[i](y); }

  function frame(now) {
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    last = now;
    var t = window.scrollY;
    /* Frame-rate independent, the same form the rest of the file uses: a flat
       per-frame lerp settles twice as fast at 120Hz as it does at 60. */
    y += (t - y) * (1 - Math.pow(1 - EASE, dt * 60));
    if (Math.abs(t - y) < STOP) y = t;
    emit();
    if (y === t) { running = false; return; }   // caught up: stop burning frames
    requestAnimationFrame(frame);
  }

  /* No document.hidden guard: rAF already does not fire in a hidden tab, and a
     guard here means a scroll arriving while hidden never restarts the loop. */
  function kick() {
    if (running) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { y = window.scrollY; emit(); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    /* Returning to a tab that was scrolled while hidden, land on the new
       position rather than easing across the whole gap. */
    if (!document.hidden) { y = window.scrollY; emit(); }
  });

  return {
    get y() { return y; },
    /* Subscribers are called every frame while easing AND once immediately, so
       a driver never has to seed itself from window.scrollY separately. */
    sub: function (f) { subs.push(f); f(y); },
    kick: kick
  };
})();

/* ---- THE HERO'S RESTING CHROME ----
   The logo and the DECK/CONTACT pair are in the design at the top of the hero
   and nowhere after it, so they leave on the first real scroll. See the CSS on
   .logo/.nav for the exit itself and for why the menu triangle and the ticker
   are not in this.

   RAW scrollY, not SY.y. This is not authored motion tracking a scrubbed
   timeline - it is the answer to "has the reader moved at all", and the eased
   value answers that late by design. The subscriber is only how it gets a
   frame to ask on; SY calls it every frame while it is easing and once
   immediately, which covers a reload that restores a scrolled position.

   Hysteresis: out above 24px, back only under 4. A single threshold sitting on
   the boundary flickers the 260ms fade on every trackpad twitch. */
(function () {
  var root = document.documentElement, past = null;
  SY.sub(function () {
    var v = scrollY > 24 ? true : (scrollY < 4 ? false : past);
    if (v === past) return;
    past = v;
    root.classList.toggle('past-top', !!v);
  });
})();
</script>
```

#### 6.1.2 Public surface

`window.SY` is an object literal with exactly three members.

| member | kind | signature / value | behaviour |
|---|---|---|---|
| `SY.y` | getter | `number` (px) | The **eased** scroll position. Not `window.scrollY`. Lags the real value by design while the loop is running; exactly equal to it once settled. |
| `SY.sub(f)` | method | `f(y:number) => void` | Push `f` onto the subscriber list **and call it once immediately with the current `y`**. That immediate call is the contract that lets a driver skip seeding itself from `window.scrollY`; it also covers a reload that restores a scrolled position. There is no `unsub`. |
| `SY.kick()` | method | `() => void` | Start the rAF loop if it is not already running. Called internally on `scroll`/`resize`; exposed so a driver that changes layout can force a pass. The only external call is the TOP NAV at `index.html:13154`. |

Everything else is closure-private: `EASE`, `STOP`, `y`, `subs`, `running`,
`last`, `emit`, `frame`.

#### 6.1.3 The numbers

| constant | value | line | meaning |
|---|---|---|---|
| `REDUCED` | `matchMedia('(prefers-reduced-motion: reduce)').matches` | `4088` | |
| `EASE` | `REDUCED ? 1 : 0.14` | `4089` | catch-up fraction **per 60 Hz frame**. `1` = no smoothing at all. |
| `STOP` | `0.05` | `4090` | px at which the eased value snaps to the real one and the loop stops. |
| dt clamp | `Math.min((now - last) / 1000, 0.1)` | `4098` | 100 ms ceiling, so a tab-switch stall cannot produce one enormous step. |
| first-frame dt | `1 / 60` | `4098` | |
| the lerp | `y += (t - y) * (1 - Math.pow(1 - EASE, dt * 60))` | `4105` | frame-rate independent. A flat per-frame lerp settles twice as fast at 120 Hz as at 60; this form does not. |
| `past-top` hysteresis | out above `24` px, back only under `4` px | `4151` | on **raw** `scrollY`, not `SY.y`. |

#### 6.1.4 rAF ownership

* `SY` owns exactly one rAF chain. `frame()` re-arms itself only while
  `y !== t`; when it catches up it returns without re-arming and the page goes
  fully idle. A settled page costs nothing.
* There is **no `document.hidden` guard**, deliberately: rAF already does not
  fire in a hidden tab, and a guard would mean a scroll arriving while hidden
  never restarts the loop (`index.html:4110-4111`).
* `visibilitychange` → on becoming visible, `y = window.scrollY` plus one
  `emit()`, so returning to a tab that was scrolled while hidden **lands** on
  the new position instead of easing across the whole gap.
* `resize` → the same hard set, plus `emit()` plus `kick()`.
* Both `scroll` and `resize` listeners are `{ passive: true }`.

**There is exactly one window-level `scroll` listener in the entire 13,783-line
file** — `index.html:4117`. The only other `addEventListener('scroll', ...)` is
`index.html:13298`, and that is on the side nav's own internal scrolling list
element, not the window.

#### 6.1.5 Why it works here and would not work elsewhere

Every major panel on the page is already pinned by the compositor:
`.hero__panel` is `position:fixed`, and `.off__panel` / `.sec2__panel` /
`.work__panel` are `position:sticky`. While pinned they do not move with the
document at all — every pixel of their visible motion is a transform written by
script. So easing the *number* those drivers read eases the whole page with no
second mover to race. The rejected alternative (translate a wrapper to hold the
content back) fails because content moved by both native scroll (compositor,
instant) and a transform (script, a frame late) lands at
`visual = -y(N-1) - deltaScrollY(N)` — the raw per-frame scroll delta, the very
thing smoothing removes, added back in and changing every frame. See the comment
block at `index.html:4056-4086`. It was built twice and it bounced both times.

#### 6.1.6 Every consumer of `SY` in the file

Built by grepping `SY.` — comment-only mentions listed separately at the end.

| line | expression | subsystem |
|---|---|---|
| `4150` | `SY.sub(function () { ... })` | FOUNDATIONS — `html.past-top` hysteresis. Uses **raw** `scrollY` inside; `SY` is only the frame source. |
| `5449` | `var raw = travel > 0 ? (SY.y - heroTop) / travel : 1;` | §1 HERO state 1→2 |
| `5523` | `SY.sub(paint);` | §1 HERO state 1→2 |
| `6539` | `if (smoothY === null) smoothY = SY.y;` | §1 HERO phase 2 (shader) |
| `6548` | `smoothY += (SY.y - smoothY) * sk;` | §1 HERO phase 2 (shader). `P.smoothScroll` is 1 so `sk` is 1 and this is a plain copy — `SY` has already smoothed it and two smoothers in series compound. |
| `7978` | `SY.sub(paint);` | OFFERINGS relay (which in turn ticks §2's entrance) |
| `9661` | `var p = Math.min(Math.max((SY.y - startY) / span, 0), 1);` | §3 WORK exit |
| `9667` | `var mid = SY.y + innerHeight / 2;` | §3 WORK exit |
| `9769` | `SY.sub(measure);` | §3 WORK exit |
| `10166` | `var u = SY.y - secTop;` | SECTION 2 |
| `10272` | `SY.sub(paint);` | SECTION 2 |
| `12543` | `if (!nav \|\| !window.SY) return;` | TOP NAV — hard dependency guard |
| `12711` | `var frontY = (sec2Top - SY.y) - gap;` | TOP NAV |
| `12932` | `SY.sub(function () { var y = SY.y; ... });` | TOP NAV |
| `13154` | `SY.kick();` | TOP NAV — the only external `kick()` |
| `13587` | `if (!sec \|\| !window.SY) return;` | FAQ — hard dependency guard |
| `13762` | `SY.sub(function () { ... });` | FAQ |
| `13768` | `var line = reduced ? 1e9 : (SY.y + vh * 0.80) - top;` | FAQ |

Comment-only mentions of `SY` — 25 of them, verified line by line against
`grep -nE 'SY'`: `11`, `2204`, `2597`, `4058`, `4140`, `4143`, `5446`,
`5520`, `6544`, `6546`, `6629`, `7835`, `7845`, `8541`, `9601`, `9631`, `9652`,
`9674`, `9676`, `9677`, `9680`, `9684`, `10158`, `12698`, `12699`.
(`5544` is a **blank line** and is not an `SY` mention; `6544` and `10158` are.)

**Subsystems with NO `SY` subscription:** §5 PRICING (`4596-4908`) and §4 FOOTER
starfield (`5089-5295`) run free-running rAF loops of their own; §4 FOOTER lens
(`6695-7021`) is driven by pointer/hover state, not scroll; §2 WORK entrance
(`8268-8958`) is ticked by the OFFERINGS relay's `paint` (`7978`) plus its own
per-element `requestAnimationFrame(tick)` transitions.

#### 6.1.7 The documented exceptions — where a driver must use raw `scrollY`

Three places deliberately ignore `SY.y`:

* `index.html:4140-4148` — the `past-top` chrome hysteresis. *"This is not
  authored motion tracking a scrubbed timeline — it is the answer to 'has the
  reader moved at all', and the eased value answers that late by design."*
* `index.html:7835-7845` — the offerings relay's own tick. *"`SY` still drives
  the tick; only the value it hands over is ignored."*
* `index.html:9674-9684` — anything that has to track the **sticky panel**. The
  panel is held by the compositor against the *raw* scroll; `SY.y` lags it, so
  mixing them puts two latencies on one element. *The animation still runs on
  `SY.y`* — that is authored motion and wants the eased value.

---

### 6.2 The `--u` unit system

This is the single most reusable idea in the file.

#### 6.2.1 The declaration

`index.html:29-42` (the head of the `:root` block)

```css
:root{
  /* One design pixel. The whole hero is authored in Figma's 1920px space and
     scaled from this single unit, so every measurement below is the literal
     number read off the Figma node. JS refines it to clientWidth so a vertical
     scrollbar (once more sections land) can't push --u out of sync. */
  --u: calc(100vw / 1920);

  /* The same unit, CAPPED at 1:1. Above a 1920 viewport this stops growing, so
     anything measured in it holds its design size instead of scaling up with
     the window. The footer re-declares --u as this for its whole DOM subtree:
     the reticle and the starfield there are screen-relative and want the room,
     the type does not. Nothing else uses it yet. */
  --ucap: min(1px, calc(100vw / 1920));

```

`--u` is **one Figma design pixel expressed as a CSS length**. The design is
authored in Figma's 1920 px-wide space; `--u` is `viewport / 1920`, so every
measurement in the CSS is the literal number read off the Figma node multiplied
by it.

`--ucap` is the same unit **clamped at 1:1**. Above a 1920 viewport it stops
growing, so anything measured in it holds its design size rather than scaling up
with the window.

#### 6.2.2 The JS refinement — required, not optional

`100vw` includes the scrollbar gutter. Once the page is taller than one viewport
the CSS fallback drifts by ~15 px worth of scale, so JS overwrites both
properties with `clientWidth`-derived values on load and on every resize.

`index.html:7427-7442`

```html
<script>
/* Keep --u locked to the real content width. 100vw includes the scrollbar
   gutter, so once this page grows past one viewport the CSS fallback would
   drift by ~15px worth of scale. */
(function () {
  var root = document.documentElement;
  function sync() {
    var u = root.clientWidth / 1920;
    root.style.setProperty('--u', u + 'px');
    // capped twin — see the :root declaration. Refined here too, or the footer
    // column would keep the CSS fallback's scrollbar drift after --u lost it.
    root.style.setProperty('--ucap', Math.min(1, u) + 'px');
  }
  sync();
  addEventListener('resize', sync, { passive: true });
})();
```

The value written is a **px string** (`"0.75px"`), not a bare number, so
`calc(N * var(--u))` yields a length exactly as the CSS fallback does.

#### 6.2.3 Design-space → screen-space maths

```
--u    = clientWidth / 1920      px       (JS; CSS fallback calc(100vw / 1920))
--ucap = min(1px, --u)           px

screen_px = figma_px * --u
```

**Worked example — the logo, `index.html:351-369`.** Figma node `423:1522` is
32.002 x 32 at (14, 14) in the 1920 frame; the built rule reads
`left:calc(260 * var(--u)); top:calc(14 * var(--u)); width:calc(33 * var(--u)); height:calc(32 * var(--u))`
with `clip-path:inset(0 calc(0.9976 * var(--u)) 0 0 round calc(3.5636368 * var(--u)))`.

| `clientWidth` | `--u` | `left` | `top` | `width` | `height` | clip radius |
|---|---|---|---|---|---|---|
| 1920 | `1px` | 260 px | 14 px | 33 px | 32 px | 3.5636368 px |
| 1440 | `0.75px` | 195 px | 10.5 px | 24.75 px | 24 px | 2.6727276 px |
| 2560 | `1.3333333px` | 346.667 px | 18.667 px | 44 px | 42.667 px | 4.7515157 px |

Everything scales together — including the sub-pixel `0.9976` gutter shave and
the `3.5636368` corner radius — because it is all one multiply. There are no
breakpoints anywhere in the file.

#### 6.2.4 The cap, and the three places `--u` is re-declared

The design specifies "small type, big picture": at 3840 the hero type block is
still 1508.1 x 439, re-centred, while the background plate goes 2404 → 4324. The
mechanism is a wrapper that re-declares `--u` as `--ucap` for its whole subtree,
so **every child keeps the literal Figma coordinate it already had** and simply
stops growing past a 1920 viewport.

`index.html:306-334`

```css
/* ---- the hero's type block: ABSOLUTE, never relative ----
   Figma 584:9611 specifies this directly. The block is 1508.1x439 at x=206 in
   a 1920 frame and STILL 1508.1x439, at x=1166, in a 3840 one — identical
   size, re-centred — while the background plate goes 2404 -> 4324. So on a
   bigger monitor the type does not grow: the picture does.

   One wrapper does all of it. The box is 1920 design units wide measured in
   --ucap (= --u capped at 1:1), centred, and it re-declares --u as that capped
   unit for everything inside. Every child therefore keeps the literal Figma
   coordinate it already had — nothing below needed rewriting — and simply
   stops growing once the viewport passes 1920.

   Below 1920, --ucap is identical to --u and this wrapper changes nothing at
   all. The block's own centre is design x=960.05 (206 -> 1714.1), i.e. the
   centre of the 1920 box, so centring the box centres the block.

   NOT capped, deliberately: the video, the shader envelope, the vignette and
   the plus frame. Those are the "background gets bigger" half of the spec. */
.hero__type{
  position:absolute; top:0; left:50%;
  width:calc(1920 * var(--ucap));
  height:calc(1080 * var(--ucap));
  margin-left:calc(-960 * var(--ucap));
  --u: var(--ucap);
  /* the wrapper is a positioning box, not a surface — it must not swallow
     hits meant for the video or the section beneath it */
  pointer-events:none;
}
.hero__type a{pointer-events:auto;}
```

`index.html:2433-2438` — the footer does the same for its whole DOM subtree:

```css
.ftr{
  position:relative; height:100vh; overflow:hidden; background:#141414;
  isolation:isolate;
  /* every DOM child of the footer measures in the CAPPED unit */
  --u: var(--ucap);
}
```

`index.html:2540-2546` — and once more for the footer CTA zone:

```css
  position:absolute;
  left:32.5%;         /*  624 / 1920 */
  top:31.2037%;       /*  337 / 1080 */
  width:34.8958%;     /*  670 / 1920 */
  height:36.3889%;    /*  393 / 1080 */
  --u: var(--ucap);   /* the button inside is type, so it stays capped */
}
```

| re-declaration | line | scope | rationale |
|---|---|---|---|
| `.hero__type { --u: var(--ucap) }` | `329` | hero type block | the video, shader envelope, vignette and plus frame are deliberately **not** capped — they are the "background gets bigger" half of the spec |
| `.ftr { --u: var(--ucap) }` | `2437` | whole footer | the starfield and HUD reticle are screen-relative and read no `--u` at all; the type is capped |
| `.btn-contact--ftr { --u: var(--ucap) }` | `2545` | footer CTA zone | *"the button inside is type, so it stays capped"* |

Below 1920 `--ucap === --u` and all three change nothing.

#### 6.2.5 Reading `--u` from JS — and the fifteen sites that recompute it instead

**Only three sites actually read the custom property.** All three use the same
`getComputedStyle` idiom with the same `innerWidth / 1920` fallback.

`index.html:9615-9616`

```js
    var U = parseFloat(getComputedStyle(document.documentElement)
                       .getPropertyValue('--u')) || innerWidth / 1920;
```

| line | shape | subsystem |
|---|---|---|
| `8720-8721` | `var U = parseFloat(getComputedStyle(documentElement).getPropertyValue('--u')) \|\| innerWidth / 1920;` | §2 WORK entrance, line-fold |
| `9615-9616` | identical | §3 WORK exit, `remeasure()` |
| `9624-9625` | `var vhD = innerHeight / (parseFloat(...getPropertyValue('--u')) \|\| innerWidth / 1920);` — the same read, used as a **divisor** | §3 WORK exit, `remeasure()` |

**Everything else recomputes the ratio from scratch instead of reading the
property.** This is the single most surprising thing in the unit system and a
porter must know it before touching `--u`: changing the definition of `--u` in
CSS alone will silently desynchronise fifteen JS call sites. Full census
(`grep -n "clientWidth / 1920\|clientWidth/1920\|innerWidth / 1920"`):

| line | expression | subsystem | notes |
|---|---|---|---|
| `6573` | `hero.clientWidth/1920` | §1 HERO shader | measures the **hero element**, not the root |
| `7434` | `var u = root.clientWidth / 1920;` | **FOUNDATIONS** | this is the sync itself — the definitive value |
| `7745` | `var u = document.documentElement.clientWidth / 1920;` | OFFERINGS relay | |
| `8082` | `function unit() { return document.documentElement.clientWidth / 1920; }` | `.btn-contact` magnetism | |
| `10011` | `uPx = window.innerWidth / 1920;` | SECTION 2, `build()` | **`innerWidth`, not `clientWidth`** — includes the scrollbar gutter, so this value disagrees with `--u` by ~15 px / 1920 ≈ 0.8% whenever a vertical scrollbar is present. See §6.12. |
| `12113` | `var u0 = document.documentElement.clientWidth / 1920;` | OFFERINGS glass ring | |
| `12127` | `var u = document.documentElement.clientWidth / 1920;` | OFFERINGS glass ring | |
| `12689` | `function measureU() { uCache = root.clientWidth / 1920; }` | TOP NAV | cached, re-measured on resize |
| `12710` | `var gap = 290 * (heroEl.clientWidth / 1920);` | TOP NAV | measures the **hero element** |
| `13103` | `var u = root.clientWidth / 1920;` | footer-CTA magnetism (in the TOP NAV script) | feeds `--cmx` / `--cmy` |
| `13126` | `wordI.getBoundingClientRect().width / (root.clientWidth / 1920)` | TOP NAV | screen px → design px |
| `13131` | `(r.left + r.width / 2) / (root.clientWidth / 1920)` | TOP NAV | screen px → design px |
| `13240` | `function u() { return root.clientWidth / 1920; }` | SIDE NAV | the `U` that feeds `--marky` at `13313` |
| `13502` | `function u() { return root.clientWidth / 1920; }` | VERTICAL MENU | `13520` records why: *"clientX / (clientWidth/1920), and clientWidth excludes the …"* |
| `13763` | `var vh = innerHeight, u = root.clientWidth / 1920;` | FAQ | |

Twelve of the fifteen use `documentElement.clientWidth / 1920` (`root` and
`document.documentElement` being the same node), i.e. they reproduce the JS
refinement's formula at `7434` exactly and stay in step with `--u`. Two
(`6573`, `12710`) measure the **hero element's** `clientWidth` instead, which is
the same number only because `.hero` is full-bleed and would diverge the moment
it gained a horizontal inset. One (`10011`) uses `window.innerWidth` and is the
one genuine divergence.

**Port rule:** publish the unit once — e.g. `window.U = () => root.clientWidth / 1920`
next to the `setProperty` call — and have every driver call that, instead of
re-deriving `clientWidth / 1920` in fifteen places.

#### 6.2.6 Usage census

| token | `var()` reads in `index.html` |
|---|---|
| `var(--u)` | **660** |
| `var(--ucap)` | 6 |

---

### 6.3 `:root`, the reset, and the page ground

#### 6.3.1 Source, verbatim

`index.html:14-25` — the file's Figma-to-CSS conversion rules, which §1–§5 all
depend on:

```css
<style>
/* ============================================================================
   cnvrt hero — run 3
   Built 1:1 from Figma node 423:1499 (1920x1080).
   Buttons follow component sets 423:1206 (primary) and 425:1746 (secondary).

   Figma -> CSS conversions applied throughout (verified against Figma's own
   SVG export, which writes stdDeviation = radius / 2):
     LAYER_BLUR      radius R  ->  filter: blur(R/2)
     BACKGROUND_BLUR radius R  ->  backdrop-filter: blur(R/2)
     DROP_SHADOW     radius R  ->  text-shadow blur R          (1:1)
   ========================================================================= */
```

`index.html:27-92` — reset, `:root`, page ground:

```css
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}

:root{
  /* One design pixel. The whole hero is authored in Figma's 1920px space and
     scaled from this single unit, so every measurement below is the literal
     number read off the Figma node. JS refines it to clientWidth so a vertical
     scrollbar (once more sections land) can't push --u out of sync. */
  --u: calc(100vw / 1920);

  /* The same unit, CAPPED at 1:1. Above a 1920 viewport this stops growing, so
     anything measured in it holds its design size instead of scaling up with
     the window. The footer re-declares --u as this for its whole DOM subtree:
     the reticle and the starfield there are screen-relative and want the room,
     the type does not. Nothing else uses it yet. */
  --ucap: min(1px, calc(100vw / 1920));

  --cream:      #FAE5D8;   /* rgba(250,229,216) — headline / body text        */
  --orange:     #FF4208;
  --orange-lt:  #FF5A27;
  --grad-a:     #FF5409;   /* secondary-button text gradient, top             */
  --grad-b:     #FF3907;   /* secondary-button text gradient, bottom          */

  --ease: cubic-bezier(.22,.61,.36,1);
  /* expo-out — long tail, no overshoot. Reads as weight settling rather than
     as a linear size change, which is what makes the expand feel deliberate. */
  --expo: cubic-bezier(.16,1,.3,1);
  /* the curve from the Figma interaction panel (Smart animate, 800ms).
     y1 = 1.03 puts a hair of overshoot in — legal in CSS, only x is clamped. */
  --pop-ease: cubic-bezier(0, 1.03, 0, .99);
  --pop-dur: 800ms;

  /* the nav's curve, taken from the Figma interaction panel. A hard S:
     it barely moves for the first beat, crosses almost all of the
     distance in the middle third, then eases out long. That is what
     makes an expansion read as ONE mass being pushed rather than as a
     box being resized, and it is why the contents can start while the
     plate is still travelling without looking asynchronous. */
  --nav-ease: cubic-bezier(0,.99,.01,.99);
  /* NOTE: this one is near-vertical off the origin — ~99% of the travel
     happens in the first few percent of the duration, then it settles
     for the rest. It belongs to the TOP NAV's collapse/expand only.
     Anything that slides a large surface (the side panel) reads as a
     jump on it and uses --expo instead. */

  /* hero.mp4 is 3832x2164 — NOT the 1920x1083 of the Figma still. The overlay
     box below is driven off this, so replacing the clip means updating it. */
  --video-ar: 1.770795;
}

html{background:#000}
body{
  background:#000;
  /* clip, NOT hidden: overflow-x:hidden makes body a scroll container, which
     kills position:sticky on the offerings panel and stops window.scrollTo
     from moving the page at all. clip suppresses the same overflow without
     establishing one. */
  overflow-x:clip;
  -webkit-font-smoothing:antialiased;
  -moz-osx-font-smoothing:grayscale;
  /* Only MD Thermochrome 500/600 and OffBit 700 are supplied. Never let the
     browser fake a weight it doesn't have — a synthetic bold would silently
     break the Medium/Semibold distinction the design depends on. */
  font-synthesis:none;
}

img{display:block}
```

Three things in there are not decoration:

* `overflow-x:clip` on `body`, **not** `hidden`. `overflow-x:hidden` makes
  `body` a scroll container, which kills `position:sticky` on the offerings /
  section-2 / work panels and stops `window.scrollTo` from moving the page at
  all. `clip` suppresses the same overflow without establishing a scroll
  container.
* `font-synthesis:none`. Only MD Thermochrome 500/600 and OffBit 700 are
  supplied; a synthetic bold would silently break the Medium/Semibold
  distinction the design depends on.
* `html` and `body` are both `#000` (`index.html:76`, `78`). Every section below
  the hero is `#141414` — but **`.sec2` itself carries no background at all**:
  it lives on `.sec2__panel` (`920`) alone, because a second opaque box on the
  section would defeat the panel's fade-then-hide handover to OFFERINGS. The
  other section fills: `.off` `1023`, `.work` `1576`, `.work__panel` `1582`,
  `.faq` `3713`, `.ftr` `2434`.

#### 6.3.2 Complete `:root` custom-property table

All 13 are declared in one block, `index.html:29-74`.

| name | value | line | what reads it |
|---|---|---|---|
| `--u` | `calc(100vw / 1920)` | `34` | **660 `var()` reads across the file.** Overwritten by JS (`7435`) with `clientWidth/1920 + 'px'`. Re-declared on `.hero__type` (`329`), `.ftr` (`2437`), `.btn-contact--ftr` (`2545`). Read from JS at `8721`, `9616`, `9625`. |
| `--ucap` | `min(1px, calc(100vw / 1920))` | `41` | `326`, `327`, `328`, `329`, `2437`, `2545` — 6 reads. Overwritten by JS (`7438`) with `Math.min(1, u) + 'px'`. |
| `--cream` | `#FAE5D8` | `43` | `379` (`.ticker`), `581` (`.hl__text`), `644` (`.sub__copy`) — 3 reads. Comment gives it as `rgba(250,229,216)`. |
| `--orange` | `#FF4208` | `44` | **0 `var()` reads.** The literal `#FF4208` appears 20 times instead. Declared-but-unused. |
| `--orange-lt` | `#FF5A27` | `45` | **0 `var()` reads.** Declared-but-unused. |
| `--grad-a` | `#FF5409` | `46` | `439` — secondary-button text gradient, top stop |
| `--grad-b` | `#FF3907` | `47` | `439` — secondary-button text gradient, bottom stop |
| `--ease` | `cubic-bezier(.22,.61,.36,1)` | `49` | **54 reads.** The file's default transition curve. |
| `--expo` | `cubic-bezier(.16,1,.3,1)` | `52` | **35 reads.** expo-out: long tail, no overshoot. Reads as weight settling rather than a linear size change, which is what makes an expand feel deliberate. |
| `--pop-ease` | `cubic-bezier(0, 1.03, 0, .99)` | `55` | `502`, `507`. From the Figma interaction panel (Smart animate, 800 ms). `y1 = 1.03` puts a hair of overshoot in — legal in CSS, only `x` is clamped. |
| `--pop-dur` | `800ms` | `56` | `502`, `507` |
| `--nav-ease` | `cubic-bezier(0,.99,.01,.99)` | `64` | **0 `var()` reads.** Near-vertical off the origin — ~99% of the travel happens in the first few percent of the duration, then it settles. It belongs to the TOP NAV's collapse/expand only; `index.html:3052` explicitly says *"`--expo`, not `--nav-ease`"* for the side panel, because a large sliding surface reads as a jump on it. Declared-but-unused in this snapshot. |
| `--video-ar` | `1.770795` | `73` | `240`, `241`. `hero.mp4` is **3832 x 2164** (read from the file's own `tkhd` box), **not** the 1920 x 1083 of the Figma still. 3832/2164 = 1.7707948... Replacing the clip means updating this. |

#### 6.3.3 Page-scoped properties declared outside `:root` that other subsystems read or write

| name | value / default | declared at | written by | read by |
|---|---|---|---|---|
| `--hero-travel` | `159` (unitless vh) | `.hero`, `110` | — | CSS `124`: `height:calc((var(--hero-travel) + var(--hero-dwell) + 100) * 1vh)`. JS `getComputedStyle(hero).getPropertyValue('--hero-travel')` at `5436` (fallback **`250`**) and `5715` (fallback **`159`**). |
| `--hero-dwell` | `45` (unitless vh) | `.hero`, `117` | — | CSS `124`; JS `5716` (fallback `0`). Dead scroll between the state settle finishing and the shimmer starting. |
| `--hero-creep` | `0px` via `var(--hero-creep, 0px)` | `.hero__panel`, `151` | §1 shader draw loop, `6632`: `(-creepY*P.heroPar).toFixed(2) + 'px'` | `transform:translateY(var(--hero-creep, 0px))` |
| `--hero-dark` | `0` via `var(--hero-dark, 0)` | `.hero__panel::after`, `176` | §1 shader draw loop, `6633`: `(raw*HERO_DARK).toFixed(4)` | `opacity:var(--hero-dark, 0)` |
| `--vig-top` | `105.5vh` via `var(--vig-top, 105.5vh)` | `.hero__vig` (selector at `205`), `207` | §1 `applyCss()` on `document.documentElement.style`, `6434`: `P.vigTop + 'vh'` | `top:var(--vig-top, 105.5vh)` |
| `--env` | — | — | `documentElement`, `6435`: `P.env` | **UNVERIFIED:** no `var(--env)` read exists in `index.html` |
| `--fade` | — | — | `documentElement`, `6436`: `P.fadeLen` | **UNVERIFIED:** no `var(--fade)` read exists in `index.html` |
| `--mw` | `max(calc(2404 * var(--u)), 100vw, calc(100vh * var(--video-ar)))` | `.hero__media`, `240` | — | `241`, `243`, `248` |
| `--mh` | `calc(var(--mw) / var(--video-ar))` | `.hero__media`, `241` | — | `244`. **Derived** from `--mw`, never `max()`'d independently — two independent `max()` calls can each pick a different branch and silently break the aspect ratio, which unwelds the `.tv` overlay. |
| `--tvu` | `calc(var(--mw) * 0.00051665)` | `.hero__media`, `248` | — | `301`, `302`. One design px of the 1920 x 1083 still the TV overlay was drawn against, as a pure fraction of the media box, so it survives the box changing size. |
| `--hx --hy --hr --hsx --hsy` | `0 0 0 1 1` | `.hero__media`, `258` | §1 scroll loop, `5461-5465` | the state-1→state-2 transform at `259-264`. **The defaults ARE state 2**, so the settled hero is correct before a single frame has run. |
| `--rx --ry --rr --rs` | — | roundframe rule | §1, `5468-5471` | roundframe pose (element currently pulled — see §6.6.5) |
| `--px --py --pr --ps` | — | plus frame, `756` | §1, `5474-5478` | plus-frame pose |
| `--s2-fs` | `48` | `.sec2`, `892` | — | `956` |
| `--mx` / `--my` | `0px` | `.btn-contact` | `8102-8103`, `8112-8113`, `8121-8122` | button magnetism offset |
| `--cmx` / `--cmy` | `0px` | footer CTA | `13108`, `13110-13111` | button magnetism offset |
| `--piece` | — | `.work` | `8934` | the glow colour for the work piece |
| `--gmask` / `--gplatemask` | — | `.off` | `10392`, `12087-12088` | offerings glass ring masks |
| `--marky` | — | side-nav rail | `13313`: `(cy - 7 * U).toFixed(1) + 'px'` | rail marker y |
| `--pb-max` | `calc(12 * var(--u))` | `.snav__fade`, `3171` | — | effective blur ~= 1.15x this = 13.8 |
| `--gpad` / `--gpadc` | — | `.off`, `1323-1324` | — | offerings glass ring padding |

Purely local one- and two-letter properties (`--a --b --c --l --r --i --g1 --g2
--o --x --lh --idx --slide --shot --film --refract` and friends) belong to their
own components and are documented in §1–§5.

---

### 6.4 The stacking / layer map

Built by grepping `z-index` across `index.html` — **22 actual `z-index:`
declarations** (18 in the `<style>` block, 4 inside the dev panels' `cssText`
strings), plus 18 further comment-only mentions — and by reading the body-level
source order.

#### 6.4.1 Body-level source order

| line | element | position | z-index |
|---|---|---|---|
| `3910` | `<svg width=0 height=0 style="position:absolute">` — `clipPath` (`3911`) / SVG-filter `<defs>` (`#hudLens`, `3923`) | `absolute` | auto |
| `3950` | `<section class="hero" id="hero">` | `relative` | **auto** |
| — | `.hero__panel` (child) | `fixed` | auto — `fixed` already forms a stacking context |
| `4047` | `<canvas id="env">` — the shader | `fixed`, `inset:0` | **auto, deliberately** |
| `4165` | `<section class="sec2" id="sec2">` | `relative` | **2** |
| `4203` | `<section class="off" id="offerings">` | `relative` | **1** |
| `4279` | `<section class="work" id="work">` (pricing lives inside it) | `relative`, `margin-top:-128vh` | **2** |
| `4930` | `<section class="faq" id="faq">` | `relative` | **2** |
| `5017` | `<section class="ftr" id="contact">` | `relative`, `isolation:isolate` | **auto** |
| `7029` | `<div class="chrome">` | **`static`** | **auto, deliberately** |
| `7092` | `<div class="tnav" id="tnav">` | `fixed` | **6** |
| `7282` | `<div class="snav" id="snav">` | `fixed`, `inset:0` | **8** |
| `7383` | `<div class="vnav" id="vnav">` | `fixed` | **7** |

#### 6.4.2 The map

| z | element / selector | line | owner | why |
|---|---|---|---|---|
| `100000` | work-exit dev panel | `9483` | dev-only | `position:fixed;right:0;top:0;bottom:0;width:330px` |
| `99999` | offerings glass-ring dev panel | `12443` | dev-only | |
| `99999` | work-lens dev panel | `8431` | dev-only | |
| `99999` | offerings-relay dev panel | `8016` | dev-only | |
| **8** | `.snav` (side nav) | `3010` | SIDE NAV | above the top nav's 6 and above `.sec2` / `.work` (2) |
| **7** | `.menu, .menu__bars` | `3481` | SHARED CHROME | lifted out of `.chrome`'s `auto` so the triangle is reachable over `.off`/`.sec2`/`.work`, all of which fill the viewport with opaque `#141414`. **Giving these a z-index does not break their blends** — the recorded trap is an *ancestor* forming a stacking context, which is why the button is empty and the lit layers are its siblings. |
| **7** | `.vnav` (vertical menu) | `3512` | VERTICAL MENU | level with the menu button it mirrors |
| **6** | `.tnav` (top nav) | `2702` | TOP NAV | must clear `.off` (1), `.sec2` (2), `.work` (2) |
| **2** | `.sec2` | `997` | SECTION 2 | above `.off` |
| **2** | `.work` | `1576` | §2/§3 WORK | the -128vh overlap puts this box inside `.off`'s, and `.off` carries z 1 and an opaque background |
| **2** | `.faq` | `3712` | FAQ | *"same as `.work` — must cover the fixed hero"* |
| **1** | `.off` | `1022` | OFFERINGS | clears `#env`. Without it the section paints **under** the fixed shader canvas, which is opaque black over the stretch just after section 2 — the long "gap" between the two sections was the whole composition sitting mid-rise behind the envelope. Proved by hiding `#env`. |
| **auto** | `.chrome` | `349` | SHARED CHROME | `position:static`, and it must stay `z-index:auto` so its blended children (`mix-blend-mode:exclusion` on `.logo`, `screen`/`plus-lighter` on the button glows) composite against the *page* rather than an isolated context |
| **auto** | `#env` (shader canvas) | `193` | §1 SHADER | *behind section 2 by plain source order.* `.sec2` is what clips it, and that is the point: the two share one fill (`#000`), so the section's top edge cuts the shader off invisibly and the effect reads as emerging upward out of it. An earlier version lifted this above everything and clipped it with `inset()`, which put a hard full-width horizontal edge across the hero wherever the clip landed. |
| **auto** | `.hero` / `.hero__panel` | `109` / `131` | §1 HERO | `.hero__panel` is `fixed` for **both** phases; `index.html:154-176` records the two bugs that fixed |
| **auto** | `.ftr` | `2433` | §4 FOOTER | `isolation:isolate`, last section in source order |

#### 6.4.3 Component-internal stacking (side nav only)

| z | selector | line |
|---|---|---|
| `3` | `.snav__fade` | `3176` |
| `3` | `.snav__idx` | `3334` |
| `2` | `.snav__pill--g1`, `.snav__pill--g2` | `3314`, `3315` |
| `1` | `.snav__list` | `3228` |
| `1` | `.snav__label` | `3285` |
| `0` | `.snav__glow` | `3226` |
| `0` | `.snav__pill--base` | `3313` |

#### 6.4.4 The rule that is easy to break

`position:fixed` already creates a stacking context. Adding `isolation` on top
of it, or putting a z-index on an **ancestor** of a blended layer, walls that
layer's blend off from the page. That is why:

* `.chrome` is `position:static` with no z-index;
* `#menuBtn` is an **empty** `<button>` and the three lit `.menu__bars` are its
  **siblings**, not its children;
* `.btn-contact` may never carry a `transform` — the centring in the footer is
  done with a negative margin instead (`index.html:2626-2640`).

An element carrying its **own** z-index still composites against its parent
stacking context's backdrop, so `screen` and `plus-lighter` keep reaching the
page. Only an ancestor breaks it.

---

### 6.5 Fonts

#### 6.5.1 How they load

`index.html:7`

```html
<link rel="stylesheet" href="assets/fonts/fonts.css">
```

`assets/fonts/fonts.css` is **182,309 bytes** / 47 lines (line 47 is empty; the
block below is the whole file) and holds five `@font-face` rules
whose `src` is a base64 `data:` URI. That is deliberate: on a `file://` page a
cross-origin font fetch is blocked, so the page would fall back to `monospace`
when opened straight off disk.

#### 6.5.2 The five `@font-face` blocks

Everything below is verbatim from `assets/fonts/fonts.css` **except** the base64
payload inside each `src:url(...)`, which is replaced with a marker giving its
exact character count. Those payloads were decoded and MD5-compared against the
files on disk; results in the table underneath.

`assets/fonts/fonts.css:1-46`

```css
/* cnvrt hero — fonts embedded as data URIs so the page renders when opened
   directly from disk (file:// blocks cross-origin font fetches). */

@font-face{
  font-family:'OffBit Trial';
  font-weight:700;
  font-style:normal;
  font-display:block;
  src:url(data:font/woff2;base64,‹17020 base64 chars elided›) format('woff2');
}

@font-face{
  font-family:'MD Thermochrome';
  font-weight:500;
  font-style:normal;
  font-display:block;
  src:url(data:font/woff2;base64,‹16268 base64 chars elided›) format('woff2');
}

@font-face{
  font-family:'MD Thermochrome';
  font-weight:600;
  font-style:normal;
  font-display:block;
  src:url(data:font/otf;base64,‹53512 base64 chars elided›) format('opentype');
}

@font-face{
  font-family:'OffBit 101';
  font-weight:700;
  font-style:normal;
  font-display:block;
  src:url(data:font/woff2;base64,‹13980 base64 chars elided›) format('woff2');
}

/* PP NeueBit Bold — the face Figma actually specifies for section 2's copy.
   Present on the machine as ppneuebit-bold.otf; converted to woff2 and inlined
   here for the same file:// reason as every other face in this file.
   upem 4096, usWeightClass 700, hhea asc/desc 2194/-585. */
@font-face{
  font-family:'PP NeueBit';
  font-weight:700;
  font-style:normal;
  font-display:block;
  src:url(data:font/woff2;base64,‹80248 base64 chars elided›) format('woff2');
}
```

| `font-family` | weight | format | base64 chars | decoded bytes | identical to |
|---|---|---|---|---|---|
| `'OffBit Trial'` | `700` | `woff2` | 17,020 | 12,764 | `assets/fonts/OffBitTrial-DotBold.woff2` (MD5 match) |
| `'MD Thermochrome'` | `500` | `woff2` | 16,268 | 12,200 | `assets/fonts/MDThermochrome0.3-Medium-Trial.woff2` (MD5 match) |
| `'MD Thermochrome'` | `600` | `opentype` | 53,512 | 40,132 | `assets/fonts/MDThermochrome0.3-Semibold-Trial.otf` (MD5 match) |
| `'OffBit 101'` | `700` | `woff2` | 13,980 | 10,484 | `assets/fonts/OffBitTrial-101Bold.woff2` (MD5 match) |
| `'PP NeueBit'` | `700` | `woff2` | 80,248 | 60,184 | **no file on disk** — `fonts.css` is the only copy |

All five carry `font-style:normal` and `font-display:block`.

#### 6.5.3 The four font files in `assets/fonts/`

| path | bytes | face it supplies |
|---|---|---|
| `assets/fonts/MDThermochrome0.3-Semibold-Trial.otf` | 40,132 | `'MD Thermochrome'` 600 |
| `assets/fonts/OffBitTrial-DotBold.woff2` | 12,764 | `'OffBit Trial'` 700 |
| `assets/fonts/MDThermochrome0.3-Medium-Trial.woff2` | 12,200 | `'MD Thermochrome'` 500 |
| `assets/fonts/OffBitTrial-101Bold.woff2` | 10,484 | `'OffBit 101'` 700 |

**None of these four is referenced by `index.html` or by `fonts.css` at runtime**
— they are the sources the data URIs were built from. They can be dropped from a
shipping build, or `fonts.css` can be rewritten to point at them if the target is
a real HTTP server rather than `file://`.

`PP NeueBit Bold` — 60,184 bytes, the face Figma actually specifies for section
2's copy — exists **only** as the base64 blob. `assets/fonts/fonts.css:36-39`
records: *"Present on the machine as ppneuebit-bold.otf; converted to woff2 and
inlined here for the same `file://` reason as every other face in this file.
upem 4096, usWeightClass 700, hhea asc/desc 2194/-585."*

#### 6.5.4 Every `font` shorthand the five subsystems use

Every one has the form
`font: <weight> calc(<size> * var(--u))/calc(<line-height> * var(--u)) '<family>',monospace`.
The fallback is `monospace` in every single declaration in the file.

**§1 HERO (CSS `15-820`) + SHARED CHROME**

| selector | line | weight | size | line-height | family | letter-spacing | colour |
|---|---|---|---|---|---|---|---|
| `.ticker` | `377` | 500 | `16 * --u` | `19.2 * --u` | MD Thermochrome | `.06em` | `var(--cream)` @ `.6` |
| `.btn-deck__num, .btn-deck__label` | `435` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.06em` | `linear-gradient(180deg,var(--grad-a) 0%,var(--grad-b) 100%)` clipped to text |
| `.btn-contact__num, .btn-contact__label` | `538` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.06em` | `#fff` |
| `.hl__text` (headline) | `579` | 700 | `80 * --u` | `64 * --u` | **OffBit Trial** | `0` | `var(--cream)` |
| `.sub__copy` | `642` | **600** | `16 * --u` | `20.8 * --u` | MD Thermochrome | `.06em` | `var(--cream)` @ `.7` |
| `.hnav a` | `668` | 500 | `14 * --u` | `13 * --u` | MD Thermochrome | `.06em` | `#fff` |

**§2 WORK entrance (CSS `1511-2138`)**

| selector | line | weight | size | line-height | family | letter-spacing | colour |
|---|---|---|---|---|---|---|---|
| `.work__num` | `1970` | 700 | `80 * --u` | `64 * --u` | **OffBit Trial** | `-.01em` | `#FFF1E9` @ `.4` |
| `.work__head` | `1975` | 700 | `32 * --u` | `32 * --u` | **OffBit Trial** | `-.01em` | `#FFF1E9` |
| `.work__tags span` | `1989` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.09em` | `#FFAF2F`, plus two drop shadows: `0 0 calc(6 * var(--u)) rgba(255,177,53,.7)` and `0 0 calc(14 * var(--u)) rgba(255,154,53,.4)` |
| `.work__desc` | `1997` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.09em` | `#FFF1E9` @ `.7` |
| `.work__view__num, .work__view__label` | `2032` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.06em` | `#fff` |
| `.work__nav` | `2044` | **600** | `16 * --u` | `24 * --u` | MD Thermochrome | `.09em` | `#FFF1E9` |
| `.work__date, .work__url` | `2061` | 500 | `16 * --u` | `24 * --u` | MD Thermochrome | `.09em` | `#FFF1E9` @ `.7` |

**§3 WORK → PRICING exit (CSS `2139-2342`)** — no font declarations. All type in
the turn-out is §2's, carried through.

**§5 PRICING cards (CSS `2343-2407`)** — **no font declarations at all.** The card
copy is baked into `assets/svg/card-top.svg` and `assets/svg/card-bot.svg`.

**§4 FOOTER HUD (CSS `2408-2669`)** — all `PP NeueBit` 700, and the whole section
measures in `--ucap`.

| selector | line | weight | size | line-height | family | letter-spacing | colour |
|---|---|---|---|---|---|---|---|
| `.ftr__strap` | `2475` | 700 | `20 * --u` | `14.2822 * --u` | **PP NeueBit** | `calc(1.2 * var(--u))` | `#fff` |
| `.ftr__grp-h, .ftr__lnk` | `2489` | 700 | `20 * --u` | `14.2822 * --u` | **PP NeueBit** | `calc(1.2 * var(--u))` | `#fff` |
| `.ftr__meta` | `2518` | 700 | `20 * --u` | `14.2822 * --u` | **PP NeueBit** | `calc(1.2 * var(--u))` | `#fff` |
| `.btn-contact--ftr .btn-contact__label` | `2654` | **600** | inherits `538` (`16 * --u` / `24 * --u`) | | MD Thermochrome | `.06em` | `#fff` |

The footer's letter-spacing is in **design units** (`calc(1.2 * var(--u))`), not
`em` — Figma's absolute tracking carried through the unit system. That is the
*majority* convention for absolute tracking but **not** unique to the footer:
`letter-spacing:calc(N * var(--u))` appears **7 times** in the file — `957`
(`.sec2__line`, `1.92`), `991` (`1.44`), `2476` / `2490` / `2519` (footer, `1.2`),
`2502` (`.ftr__lnk:focus-visible`, `1.9`) and `3728` (FAQ heading, `-0.64`).
The other 42 `letter-spacing` declarations are in `em` (`.06em` dominant, `.09em`
in §2 WORK, `-.01em` on the OffBit headings, `.03em` on `.snav__label`). Both
forms are live; do not "normalise" one into the other when porting — the `--u`
form is Figma's absolute px tracking and does **not** scale with font-size.

**Whole-file family census**, counting `font:` shorthand declarations only:
`PP NeueBit` 21, `MD Thermochrome` 13, `OffBit Trial` 8, `OffBit 101` 1
(`.off__num`, `index.html:1212`, 700 / `32 * --u` / `32 * --u`). Section 2's
`.sec2__line` (`index.html:956`) is the only rule with a two-face stack:
`font:700 calc(var(--s2-fs) * var(--u))/1 'PP NeueBit','MD Thermochrome',monospace`.

---

### 6.6 Full asset manifest

Every file under `assets/`. Byte sizes from `wc -c`; pixel dimensions parsed from
the file headers (PNG IHDR, JPEG SOF, WebP VP8/VP8L/VP8X, SVG `width`/`height`/
`viewBox`, MP4 `tkhd`). **Ref** is the first `index.html` line that names the
file; an em dash means the file is never referenced anywhere in the page.

Subsystem key: **1** shader / **2** work entrance / **3** work→pricing exit /
**4** footer HUD / **5** pricing cards / **F** foundations /
**o** other (offerings, section 2, navs, FAQ — not extracted in this pass).

#### 6.6.1 `assets/video/` — 24.1 MB, 61% of the page

| path | bytes | pixels | ref | used by |
|---|---|---|---|---|
| `assets/video/hero.mp4` | 24,105,060 | **3832 x 2164** (`tkhd` *and* `avc1`), 361 frames, 15.042 s, 24 fps, H.264 Main profile / level 5.1 | `3955` (the `<video>`), `6226` (shader upload); also named in comments at `71` and `5670` | **1** |

`--video-ar: 1.770795` is derived from exactly these dimensions.

#### 6.6.2 `assets/img/` — 14.5 MB

| path | bytes | pixels | ref | used by |
|---|---|---|---|---|
| `assets/img/work-panel.png` | 5,650,052 | 2736 x 1923 | `4349` | **2** |
| `assets/img/work-grid.png` | 4,810,793 | 2598 x 1359 | `4382` | **2** |
| `assets/img/blue-chip.png` | 1,627,469 | 1224 x 1224 | `4218` | o (offerings) |
| `assets/img/work-seed.webp` | 1,179,810 | 2688 x 1520 | `4471` | **3** |
| `assets/img/pricing-bg.jpg` | 329,669 | 2022 x 1144 | — | **ORPHAN** |
| `assets/img/work/04.jpg` | 180,683 | 1732 x 906 | `4376` | **2** |
| `assets/img/work/03.jpg` | 178,958 | 1732 x 906 | `4375` | **2** |
| `assets/img/work/05.jpg` | 170,438 | 1732 x 906 | `4377` | **2** |
| `assets/img/work/02.jpg` | 144,938 | 1732 x 906 | `4374` | **2** |
| `assets/img/work/01.jpg` | 132,773 | 1732 x 906 | `4373` | **2** |
| `assets/img/work-still-c.webp` | 74,932 | 1735 x 1263 | `4390` | **2** |
| `assets/img/work-still-r.webp` | 14,810 | 1735 x 1263 | `4389` | **2** |
| `assets/img/avatar.png` | 6,384 | 96 x 96 | — | **ORPHAN** |
| `assets/img/work-still-soft.webp` | 5,004 | **868 x 632** (half the other two) | `4391` | **2** |

`work-panel.png` + `work-grid.png` + `work-seed.webp` = 11.6 MB. `PERF.md` counts
"four PNG/WebP bakes" as 13.3 MB of the page's 39.7 MB.

#### 6.6.3 `assets/js/`

| path | bytes | lines | ref | status |
|---|---|---|---|---|
| `assets/js/hud-frames.js` | 289,568 | — | `5299` | **required by §4** — two `data:` URIs on `window.CNVRT_HUD_REST` / `window.CNVRT_HUD_FULL` |
| `assets/js/perf-probe.js` | 18,249 | 438 | `13` | ships; inert unless armed — see §6.10 |
| `assets/js/fps-meter.js` | 14,353 | 334 | `13780` | dev overlay, one line to delete — see §6.10 |
| `assets/js/sec2-fg-frame.js` | 3,759 | 14 | — | **ORPHAN** — no `<script src>` for it and `window.SEC2_FG` is never read |

#### 6.6.4 `assets/fonts/`

| path | bytes | ref | status |
|---|---|---|---|
| `assets/fonts/fonts.css` | 182,309 | `7` | **required by everything** |
| `assets/fonts/MDThermochrome0.3-Semibold-Trial.otf` | 40,132 | — | source of an inlined data URI; not loaded at runtime |
| `assets/fonts/OffBitTrial-DotBold.woff2` | 12,764 | — | ditto |
| `assets/fonts/MDThermochrome0.3-Medium-Trial.woff2` | 12,200 | — | ditto |
| `assets/fonts/OffBitTrial-101Bold.woff2` | 10,484 | — | ditto |

#### 6.6.5 `assets/svg/` — 44 files

Dimensions are the `width`/`height` attributes where present, otherwise the
`viewBox`.

| path | bytes | dimensions | ref | used by |
|---|---|---|---|---|
| `assets/svg/ftr-wordmark.svg` | 114,348 | 1392 x 186 | `5050` | **4** |
| `assets/svg/arrow.svg` | 10,902 | 15 x 17 | `4024`-`4026` | **1** (hero nav, 3 copies) |
| `assets/svg/vert-rfl.svg` | 9,369 | 60 x 20 | `7419`-`7421` | o (vertical menu) |
| `assets/svg/hero-roundframe.svg` | 5,366 | 723.437 x 723.439 | — | **ORPHAN** — `index.html:3970-3972` records the roundframe as *"pulled for now"*; the CSS, the S1 pose and `getElementById('heroRound')` (`5321`) all survive against a `null` element. **Both** write sites are null-guarded: `if (round)` at `5467` and at `5505`. See §6.12. |
| `assets/svg/work-screen-mark.svg` | 4,687 | 118 x 92 | `4368` | **2** |
| `assets/svg/vert-standardcraft.svg` | 3,526 | 61 x 15 | `7407`-`7409` | o |
| `assets/svg/contact-union.svg` | 3,517 | 111 x 32 | `5070`, `7064` | **F** (chrome, 2 glow copies) + **4** (footer CTA) |
| `assets/svg/agentbar-union.svg` | 3,282 | 243 x 34 | — | **ORPHAN** |
| `assets/svg/logo.svg` | 2,512 | 33 x 32 | `7038` | **F** (chrome) |
| `assets/svg/sec2-foreground.svg` | 2,352 | 1564 x 1092 | — | **ORPHAN** — source of truth for `assets/js/sec2-fg-frame.js`, itself an orphan |
| `assets/svg/tv-panel-a.svg` | 2,313 | 282 x 243 (viewBox 201.9994 x 162.8323) | `3962` | **1** |
| `assets/svg/tv-panel-b.svg` | 2,313 | 282 x 243 (viewBox 201.9994 x 162.8323) | `3963` | **1** |
| `assets/svg/dot-mark.svg` | 2,304 | 9 x 9 | `3998`, `4002` | **1** (headline full stop) |
| `assets/svg/faq-ask-plate.svg` | 2,107 | 327 x 43 | `4991` | o (FAQ) |
| `assets/svg/tv-logo.svg` | 2,006 | viewBox 201.9994 x 162.8323 | `3960` | **1** |
| `assets/svg/tv-logo-glow.svg` | 2,006 | viewBox 201.9994 x 162.8323 | `3961` | **1** |
| `assets/svg/card-top.svg` | 1,981 | viewBox 1096 x 405 | `4489` | **5** |
| `assets/svg/card-bot.svg` | 1,981 | viewBox 1096 x 405 | `4494` | **5** |
| `assets/svg/nav-gear.svg` | 1,908 | 18 x 14 | `7213` | o (top nav) |
| `assets/svg/testimonial-union.svg` | 1,563 | 180 x 109 | — | **ORPHAN** |
| `assets/svg/menu-bars.svg` | 1,359 | 17.5209 x 15.0154 | `7034`-`7036` | **F** (chrome; 3 copies for the glow stack, `<img width=18 height=15>`) |
| `assets/svg/card-top-edge.svg` | 1,337 | viewBox 1096 x 405 | `4491` | **5** |
| `assets/svg/card-bot-edge.svg` | 1,337 | viewBox 1096 x 405 | `4496` | **5** |
| `assets/svg/ico-facehappy.svg` | 1,335 | 18 x 18 | `4253`-`4255` | o (offerings) |
| `assets/svg/ico-spaceship.svg` | 1,146 | 20 x 20 | `4229` | o |
| `assets/svg/view-union.svg` | 1,059 | 146 x 32 | `4421`-`4423` | **2** |
| `assets/svg/hero-gridmark-r.svg` | 1,003 | 9.11035 x 9.11035 | `4016` | **1** |
| `assets/svg/hero-gridmark-l.svg` | 992 | 9.11035 x 9.11035 | `4014` | **1** |
| `assets/svg/sec2-dots.svg` | 854 | 10 x 10 | `4169` | o (section 2) |
| `assets/svg/bracket-right.svg` | 771 | 3 x 25 | `7047` | **F** (chrome, DECK button, 3 copies) |
| `assets/svg/bracket-left.svg` | 752 | 3 x 25 | `7044` | **F** (chrome, DECK button, 3 copies) |
| `assets/svg/agentbar-icon.svg` | 689 | 22 x 22 | — | **ORPHAN** |
| `assets/svg/ico-plant.svg` | 629 | 18 x 18 | `4241` | o |
| `assets/svg/nav-hud-r.svg` | 573 | 34 x 84 | — | **ORPHAN** — the top nav's HUD furniture is inline `<g id="tnavHud">` at `index.html:7157` |
| `assets/svg/card-bot-mask.svg` | 572 | viewBox 1096 x 405 | — | **ORPHAN** — the mask is inlined as a `data:` URI in the CSS at `index.html:2402-2404` |
| `assets/svg/card-top-mask.svg` | 572 | viewBox 1096 x 405 | — | **ORPHAN** — inlined at `index.html:2399-2401` |
| `assets/svg/faq-tab-b.svg` | 551 | 26 x 43 | `4989` | o |
| `assets/svg/faq-tab-a.svg` | 544 | 27 x 43 | `4990` | o |
| `assets/svg/nav-hud-l.svg` | 536 | 34 x 83 | — | **ORPHAN** |
| `assets/svg/ico-linkedin.svg` | 499 | 14 x 14 (viewBox 24 x 24) | `7225` | o (top nav) |
| `assets/svg/piece-glow.svg` | 465 | 34 x 33 | — | **ORPHAN** — named only in comments (`4336`, `8932`); the vectors are baked into the work bakes |
| `assets/svg/nav-close.svg` | 399 | 24 x 24 | `7305` | o (side nav) |
| `assets/svg/work-tick.svg` | 378 | 20 x 11 | `4453` | **2** |
| `assets/svg/ico-x.svg` | 280 | 14 x 14 (viewBox 24 x 24) | `7228` | o |

#### 6.6.6 Orphan summary — 13 files, 355,782 bytes

`assets/img/pricing-bg.jpg` (329,669) · `assets/img/avatar.png` (6,384) ·
`assets/js/sec2-fg-frame.js` (3,759) · `assets/svg/hero-roundframe.svg` (5,366) ·
`assets/svg/sec2-foreground.svg` (2,352) · `assets/svg/agentbar-union.svg` (3,282) ·
`assets/svg/agentbar-icon.svg` (689) · `assets/svg/testimonial-union.svg` (1,563) ·
`assets/svg/nav-hud-l.svg` (536) · `assets/svg/nav-hud-r.svg` (573) ·
`assets/svg/card-top-mask.svg` (572) · `assets/svg/card-bot-mask.svg` (572) ·
`assets/svg/piece-glow.svg` (465).

The four `assets/fonts/*.woff2|.otf` source files are a separate category: not
loaded, but they are the inputs to `fonts.css`'s data URIs.

#### 6.6.7 External dependencies

The page has **no CDN `<script src>`, no `<link>` to any external host, and no
import map.** Three module scripts reach out via dynamic `import()`, each inside
a `try` with a fallback.

| line | subsystem | exactly as written in source |
|---|---|---|
| `4622` | **§5 PRICING** | `let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }` |
| `5122` | **§4 FOOTER starfield** | `let THREE; try{ THREE=await import("https://esm.sh/three@0.185.1"); }` |
| `10931` | OFFERINGS glass ring | `THREE     = await import('https://esm.sh/three@0.185.1');` |
| `10932` | OFFERINGS glass ring | `SVGLoader = (await import('https://esm.sh/three@0.185.1/examples/jsm/loaders/SVGLoader.js')).SVGLoader;` |
| `10937` | OFFERINGS glass ring | `BGU = await import('https://esm.sh/three@0.185.1/examples/jsm/utils/BufferGeometryUtils.js');` |

**three.js version `0.185.1`, served from `esm.sh`, in all five imports.** §1 (the
hero shader) is raw WebGL and imports nothing. §2 and §3 import nothing.

---

### 6.7 The shared chrome fixed layer

One fixed layer shared by every section, so the logo and the DECK/CONTACT pair
persist across the scroll instead of each section carrying its own copy.

#### 6.7.1 Markup, verbatim

`index.html:7023-7085`

```html
<!-- =====================================================================
     SHARED CHROME — one fixed layer for every section.
     Must stay a direct child of <body>: position:fixed still PAINTS inside
     its ancestor's stacking context, so leaving these in .hero (isolate +
     overflow:hidden) would trap the logo's exclusion blend against the hero.
     ================================================================== -->
<div class="chrome">
  <!-- 506:3161 — the button is EMPTY and the three lit layers are its siblings.
       position:fixed makes a stacking context, so a blended child inside the
       button would composite against that context instead of the video. -->
  <button class="menu" id="menuBtn" type="button" aria-label="Menu"></button>
  <img class="menu__bars"                  src="assets/svg/menu-bars.svg" alt="" width="18" height="15" aria-hidden="true">
  <img class="menu__bars menu__bars--g1"   src="assets/svg/menu-bars.svg" alt="" width="18" height="15" aria-hidden="true">
  <img class="menu__bars menu__bars--g2"   src="assets/svg/menu-bars.svg" alt="" width="18" height="15" aria-hidden="true">

  <img class="logo" src="assets/svg/logo.svg" alt="CNVRTLABS" width="33" height="32">

    <nav class="nav">
  
      <a class="btn-deck" href="#deck">
        <span class="btn-deck__layer">
          <img class="btn-deck__brk btn-deck__brk--l" src="assets/svg/bracket-left.svg"  alt="" width="3" height="25">
          <span class="btn-deck__num">[1]</span>
          <span class="btn-deck__label">DECK</span>
          <img class="btn-deck__brk btn-deck__brk--r" src="assets/svg/bracket-right.svg" alt="" width="3" height="25">
        </span>
        <span class="btn-deck__layer btn-deck__layer--g1" aria-hidden="true">
          <img class="btn-deck__brk btn-deck__brk--l" src="assets/svg/bracket-left.svg"  alt="" width="3" height="25">
          <span class="btn-deck__num">[1]</span>
          <span class="btn-deck__label">DECK</span>
          <img class="btn-deck__brk btn-deck__brk--r" src="assets/svg/bracket-right.svg" alt="" width="3" height="25">
        </span>
        <span class="btn-deck__layer btn-deck__layer--g2" aria-hidden="true">
          <img class="btn-deck__brk btn-deck__brk--l" src="assets/svg/bracket-left.svg"  alt="" width="3" height="25">
          <span class="btn-deck__num">[1]</span>
          <span class="btn-deck__label">DECK</span>
          <img class="btn-deck__brk btn-deck__brk--r" src="assets/svg/bracket-right.svg" alt="" width="3" height="25">
        </span>
      </a>
  
      <a class="btn-contact" href="#contact">
        <img class="btn-contact__shape btn-contact__shape--g1" src="assets/svg/contact-union.svg" alt="" width="111" height="32" aria-hidden="true">
        <img class="btn-contact__shape btn-contact__shape--g2" src="assets/svg/contact-union.svg" alt="" width="111" height="32" aria-hidden="true">
        <span class="btn-contact__backdrop" aria-hidden="true"></span>
        <!-- inlined so the face gradient can animate on hover -->
        <svg class="btn-contact__shape" viewBox="0 0 111 32" fill="none" aria-hidden="true" focusable="false">
          <path d="M109.946 5.07625C110.302 5.44833 110.5 5.94302 110.5 6.4575V26.5015C110.5 27.605 109.606 28.5 108.503 28.5015L46.6112 28.5892C46.0045 28.59 45.4309 28.8663 45.052 29.3402L44.6005 29.9049C44.221 30.3796 43.6462 30.6559 43.0384 30.6559H3.82843C3.29799 30.6559 2.78929 30.4452 2.41421 30.0702L1.10243 28.7584C1.03624 28.6922 0.946398 28.6551 0.852779 28.6553C0.658056 28.6556 0.5 28.4979 0.5 28.3032V2.65296C0.5 1.54956 1.39361 0.654609 2.49701 0.652958L104.718 0.500002C105.265 0.499183 105.789 0.72282 106.167 1.11876L109.946 5.07625Z"
                fill="url(#gContactFace)" stroke="#FF4208" stroke-opacity="0.4" stroke-width="1"/>
          <defs>
            <linearGradient id="gContactFace" x1="0.5" y1="15.578" x2="110.5" y2="15.578" gradientUnits="userSpaceOnUse">
              <stop class="cf-a"/>
              <stop class="cf-b" offset="1"/>
            </linearGradient>
          </defs>
        </svg>
        <span class="btn-contact__num">[2]</span>
        <span class="btn-contact__label">CONTACT</span>
      </a>
  
    </nav>

</div>

```

#### 6.7.2 The rules that govern it

`index.html:336-395`

```css
/* =====================================================================
   TOP BAR
   ===================================================================== */

/* Figma 423:1522 'Frame 22' — 32.002x32 @ (14,14), vector fill #FAE5D8 */
/* ---------------------------------------------------------------- chrome ---
   Logo and nav are one fixed layer shared by every section, so they
   persist across the scroll instead of each section carrying its own copy.
   They live as direct children of <body>: a fixed element still PAINTS inside
   its ancestor's stacking context, so leaving them in .hero (isolate +
   overflow:hidden) would have trapped the logo's blend against the hero alone.
   None of them may gain a z-index — position:fixed already creates a stacking
   context, and adding isolation on top is what breaks the screen glows. */
.chrome{position:static}

.logo{
  position:fixed;
  /* Requested: exclusion. result = a + b - 2ab, so the cream mark stays light
     over the dark plate and inverts to dark if it ever crosses a bright frame
     of the video — which is the point of using it over a moving backdrop. */
  mix-blend-mode:exclusion;
  /* 501:2799 — the mark moved off the corner to make room for the menu button */
  left:calc(260 * var(--u));
  top:calc(14 * var(--u));
  width:calc(33 * var(--u));
  height:calc(32 * var(--u));
  /* 423:1522 is a CLIPPING frame: radius 3.5636368 + clipsContent. The vector
     inside only carries a 0.64 radius of its own, so without this the four
     corners keep ~1.2 design px of cream that Figma cuts away. The exported
     canvas is 33 wide while the glyph ends at 32.0024, so shave that 0.9976
     gutter first — rounding the raw 33px box would put the right-hand arcs a
     full design px outboard of the real frame edge. */
  clip-path:inset(0 calc(0.9976 * var(--u)) 0 0 round calc(3.5636368 * var(--u)));
}

/* Figma 423:1525 — MD Thermochrome Medium 16/19.2, ls 6%, #FAE5D8, layer opacity .6 */
.ticker{
  left:calc(822 * var(--u));
  top:calc(16 * var(--u));
  width:calc(277 * var(--u));
  height:calc(19 * var(--u));
  font:500 calc(16 * var(--u))/calc(19.2 * var(--u)) 'MD Thermochrome',monospace;
  letter-spacing:.06em;
  color:var(--cream);
  opacity:.6;
  white-space:nowrap;
}

/* ---- the top bar over the WORK section ----
   Figma's work frames carry no chrome at all, and the one thing that reads as
   "top left" is the MENU BUTTON — it is the only item actually in the corner.
   The logo sits at x=260 (it was moved off the corner to make room for the
   button), the ticker at 822 and the nav cluster at 1456, so those three go and
   the button stays. Driven by a class on <html> from the work module, because
   the chrome is a sibling of every section rather than a child of any of them.
   pointer-events too: a faded-out CONTACT button is still clickable. */
.logo, .ticker, .nav{transition:opacity .35s var(--ease);}
html.wk-solo .logo,
html.wk-solo .ticker,
html.wk-solo .nav{opacity:0; pointer-events:none;}
```

`index.html:2590-2623` — the exit, shared with the footer HUD's own open state:

```css
/* ---- and they belong to the hero's RESTING state, nothing else ----
   The mark and the DECK/CONTACT pair are in the design at the top of the hero
   and in no section after it. They were fixed and shared by the whole page,
   which put them over the footer - where the design has nothing at all - and
   the only thing that took them away there was the HUD opening.

   So they now leave on the first real scroll and come back only at the top.
   html.past-top is written by the module under SY.

   It reuses hud-open's exit exactly - rise, blur, fade, on hud-open's shorter
   durations - so the two states cannot drift into two different gestures, and
   a scroll that happens to open the HUD does not fight itself.

   HYSTERESIS, not a single threshold: leaves above 24px and only returns below
   4. One threshold sitting at the boundary flickers a 260ms fade on every
   trackpad twitch.

   THE MENU TRIANGLE IS NOT IN HERE. It is the side nav's only trigger, so
   hiding it strands that navigation - the same reason the work section's own
   wk-solo strips back TO the menu button rather than past it. The ticker is
   left alone too; it keeps whatever it did before. */
body.hud-open .logo,
body.hud-open .nav,
html.past-top .logo,
html.past-top .nav{
  opacity:0; filter:blur(calc(3 * var(--u)));
  transition-duration:.26s, .44s, .26s;
  transition-delay:0s, 0s, 0s;
  pointer-events:none;                  /* nothing invisible stays clickable */
}
body.hud-open .logo,
html.past-top .logo{transform:translateY(calc(-26 * var(--u)));}
body.hud-open .nav,
html.past-top .nav {transform:translateY(calc(-26 * var(--u))); transition-delay:.04s, .04s, .04s;}
```

#### 6.7.3 DOM contract

| id / class | element | reached by |
|---|---|---|
| `.chrome` | `<div>` wrapper, `position:static`, no z-index | CSS only. **Must stay a direct child of `<body>`** — `position:fixed` still PAINTS inside its ancestor's stacking context, so leaving these in `.hero` (isolate + overflow:hidden) would trap the logo's exclusion blend against the hero. |
| `#menuBtn` | empty `<button class="menu" type="button" aria-label="Menu">` | `document.getElementById('menuBtn')` — SIDE NAV, `index.html:13186`. It is the side nav's **only** trigger. |
| `.menu__bars`, `.menu__bars--g1`, `.menu__bars--g2` | `<img src="assets/svg/menu-bars.svg" width=18 height=15>` x3 | CSS glow stack; **siblings** of the button, never children |
| `.logo` | `<img src="assets/svg/logo.svg" alt="CNVRTLABS" width=33 height=32>` | CSS: `mix-blend-mode:exclusion`, `clip-path:inset(0 calc(0.9976 * var(--u)) 0 0 round calc(3.5636368 * var(--u)))` |
| `.nav` | `<nav>` | CSS |
| `.btn-deck`, `.btn-deck__layer`, `--g1`, `--g2` | `<a href="#deck">` + three identical layers | hover / glow CSS |
| `.btn-deck__brk--l` / `--r` | `<img src="assets/svg/bracket-left.svg\|bracket-right.svg" width=3 height=25>` | |
| `.btn-deck__num` / `.btn-deck__label` | `[1]` / `DECK` | |
| `.btn-contact` | `<a href="#contact">` | `document.querySelector('.btn-contact')` — magnetism, `index.html:8072` |
| `.btn-contact__shape--g1` / `--g2` | `<img src="assets/svg/contact-union.svg" width=111 height=32>` | |
| `.btn-contact__backdrop` | `<span aria-hidden="true">` | `clip-path:url(#clip-contact-union)` |
| `.btn-contact__shape` (inline `<svg viewBox="0 0 111 32">`) | inlined so the face gradient can animate on hover | `fill="url(#gContactFace)" stroke="#FF4208" stroke-opacity="0.4" stroke-width="1"` |
| `#gContactFace` | `<linearGradient x1="0.5" y1="15.578" x2="110.5" y2="15.578" gradientUnits="userSpaceOnUse">` | CSS hover: `#gContactFace .cf-a` / `.cf-b` |
| `.cf-a` / `.cf-b` | `<stop>` / `<stop offset="1">` | |
| `.btn-contact__num` / `.btn-contact__label` | `[2]` / `CONTACT` | `btn.querySelector('.btn-contact__label')` — scoped to the `.btn-contact` found at `8072`, not a document query — `index.html:8133` |
| `#clip-contact-union` | `<clipPath clipPathUnits="objectBoundingBox">` at `index.html:3911`, inside the hidden `<svg width=0 height=0>` at `3910` | `.btn-contact__backdrop`. A normalised 0..1 copy of the union outline so `backdrop-filter` stays clipped to the shape at any scale. |
| `.ticker` | `<div class="abs ticker">- RETREIVEING DATA FROM MAY 26 ... -</div>` — **NOT in `.chrome`**; it lives inside `.hero__type` (opened at `index.html:3989`) at `index.html:3991` | CSS only (`.ticker` rule at `372`) |

#### 6.7.4 Root/body classes this layer reacts to

| class | on | written by | effect |
|---|---|---|---|
| `past-top` | `<html>` | **FOUNDATIONS**, `index.html:4154` | `.logo` and `.nav` leave: `opacity:0`, `filter:blur(calc(3 * var(--u)))`, `transform:translateY(calc(-26 * var(--u)))`, `pointer-events:none`; `transition-duration:.26s, .44s, .26s`; `.nav` delayed `.04s, .04s, .04s` |
| `wk-solo` | `<html>` | §3 WORK exit, `index.html:9671` | `.logo`, `.ticker`, `.nav` → `opacity:0; pointer-events:none` over `transition:opacity .35s var(--ease)` (`index.html:392-395`) |
| `snav-open` | `<html>` | SIDE NAV, `index.html:13350` | side nav open state |
| `hud-open` | `<body>` | §4 FOOTER HUD, `index.html:6750` (`document.body.classList.toggle('hud-open',v)`) | the same exit rule as `past-top`, *"so the two states cannot drift into two different gestures, and a scroll that happens to open the HUD does not fight itself"* |

The menu triangle is deliberately **not** in `past-top` or `wk-solo`: it is the
side nav's only trigger, so hiding it strands that navigation.

#### 6.7.5 What foundations publishes for other subsystems

| published | where | consumed by |
|---|---|---|
| `window.SY` | `index.html:4087` | §1, §3, section 2, offerings relay, top nav, FAQ (§6.1.6) |
| `docTop(el)` — global function | `index.html:4053` | `5438` (§1), `6363` (§1), `7807` (offerings relay, guarded `typeof docTop === 'function'`), `9614` (§3), `10064` (section 2, guarded) |
| `html.past-top` | `index.html:4154` | CSS `2613-2623` |
| `--u`, `--ucap` on `documentElement` | `index.html:7435`, `7438` | 660 + 6 CSS reads, 3 JS reads |
| `#menuBtn` in the DOM | `index.html:7033` | SIDE NAV `13186` |
| `#clip-contact-union` | `index.html:3911` | `.btn-contact__backdrop` in chrome and footer (read at `index.html:531`) |

---

### 6.8 The reduced-motion contract

`@media (prefers-reduced-motion: reduce)` appears **6 times in CSS**;
`matchMedia('(prefers-reduced-motion: reduce)')` appears **14 times in JS**.

#### 6.8.1 The global CSS kill switch

`index.html:2666-2668`

```css
@media (prefers-reduced-motion: reduce){
  *{transition-duration:.01ms !important; animation-duration:.01ms !important}
}
```

`.01ms !important` on both `transition-duration` and `animation-duration` for
`*`. Every other CSS branch is a *narrowing* of that — `transition:none` where
the shorthand override does not reach, plus two structural changes.

#### 6.8.2 Every CSS branch

| lines | selectors | effect |
|---|---|---|
| `1505-1508` | `.off__glass--refract` | `-webkit-backdrop-filter:none; backdrop-filter:none` |
| | `.off__glass--cv` | `display:none` — **the whole three.js glass ring is removed from the page** |
| `2666-2668` | `*` | `transition-duration:.01ms !important; animation-duration:.01ms !important` |
| `2987-2990` | `.tnav__link, .tnav__soc, .tnav__contact, .menu__bars` | `transition:none` |
| | `.tnav__drift` | `animation:none` |
| `3459-3462` | `.snav__panel, .snav__scrim, .snav__stag, .snav__mark, .snav__close, .snav__pillSvg, .snav__idx, .snav__v a` | `transition:none` |
| `3694-3696` | `.vnav__bar, .vnav__row, .vnav__ptr, .vnav__hit` | `transition:none` |
| `3901-3903` | `.faq__rise, .faq__a, .faq__chev, .faq__tab, .faq__q` | `transition:none` |

Note `.menu__bars` appears in the `2987` block — the shared chrome's glow layers
are covered by the TOP NAV's reduced-motion rule, not by one of their own.

#### 6.8.3 Every JS branch

| line | binding | subsystem |
|---|---|---|
| `4088` | `var REDUCED = ...` → `EASE = REDUCED ? 1 : 0.14` | **FOUNDATIONS — `SY` stops smoothing entirely.** This is the one that matters most: with `EASE = 1`, `SY.y === window.scrollY` on every frame, and every scrubbed animation on the page becomes 1:1 with the scrollbar. |
| `4624` | `const REDUCE = ...` | §5 PRICING wave-grid |
| `5124` | `const REDUCE = ...` | §4 FOOTER starfield |
| `5328` | `var reduced = ...` | §1 HERO state 1→2 |
| `6725` | `var REDUCE = ...` | §4 FOOTER HUD lens |
| `7514` | `var reduced = ...` | OFFERINGS relay |
| `8074` | `var reduced = ...` | `.btn-contact` magnetism |
| `8252` | `var reduced = ...` | §2 WORK entrance |
| `9879` | `var reduced = ...` | §3 WORK exit |
| `10345` | `var reduced = ...` | OFFERINGS glass ring |
| `12545` | `var reduced = ...` | TOP NAV |
| `13189` | `var reduced = ...` | SIDE NAV |
| `13479` | `var reduced = ...` | VERTICAL MENU |
| `13588` | `var reduced = ...` | FAQ — used at `13768`: `var line = reduced ? 1e9 : (SY.y + vh * 0.80) - top;`, i.e. the reveal line is pushed to infinity so everything is already revealed |

All 14 read the media query **once, at module init**. None of them listens for a
change, so toggling the OS setting requires a reload.

`index.html:13688` records the trap the file already hit: an earlier
reduced-motion branch *"left the whole section blank under
prefers-reduced-motion"*. The rule settled on is **reduced motion removes the
animation, never the content**. `index.html:5258` records the second case: under
reduced motion the footer starfield's shutter *"picks it up on the next frame and
never notices."*

**UNVERIFIED:** what each of the 13 non-foundation flags actually does is inside
§1–§5's own drivers; only the flag's existence and its line are confirmed here.

---

### 6.9 Load order

Every `<script>` tag in `index.html`, in document order. There is no `defer`, no
`async`, and no `type="importmap"` anywhere in the file.

| # | line | type | what | depends on |
|---|---|---|---|---|
| 0 | `7` | `<link rel=stylesheet>` | `assets/fonts/fonts.css` — the five `@font-face` rules | — |
| 1 | `13` | classic, `src` | `assets/js/perf-probe.js` | **must be the first script in the document.** It wraps `requestAnimationFrame` before anything registers a callback with it, and puts an accessor on `window.SY` so it can wrap `sub` at the moment the scroll engine assigns itself. Move it below either and it goes deaf. |
| 2 | `4049-4157` | classic, inline | `docTop()` + `window.SY` + the `past-top` subscriber — **FOUNDATIONS** | nothing |
| 3 | `4596-4908` | **module**, inline | §5 PRICING iridescent wave-grid | `#prCards`, `#wkSeed`, `.price__cv`; dynamic `import` of three.js `0.185.1`. Modules are deferred by spec, so this runs after the document parses. |
| 4 | `5089-5295` | **module**, inline | §4 FOOTER starfield / hyperwarp | `#contact`, `.ftr__stars`, `#ftrCta`; same three.js import |
| 5 | `5299` | classic, `src` | `assets/js/hud-frames.js` — `window.CNVRT_HUD_REST` / `window.CNVRT_HUD_FULL` | must precede script 8 |
| 6 | `5300-5525` | classic, inline | §1 HERO state 1 settles into state 2 | `SY`, `docTop`; `#hero`, `#heroMedia`, `#heroRound`, `#heroPlus`, `#heroPlus path`, `#hudLensWarp`, `#hudLensBlur`, `#hudLensR`, `#hudLensB` |
| 7 | `5527-6693` | classic, inline | **§1 HERO PHASE 2 — the shader** | `SY`, `docTop`; `#env`, `#hero`, `#comp`, `#vig`, `.sec2` (falling back to `.off`) |
| 8 | `6695-7021` | classic, inline | §4 FOOTER HUD lens, two states (`455:4267` / `455:4528`) | `window.CNVRT_HUD_*` from script 5; `#contact`, `.ftr__lens`, `#ftrZone`, `#ftrCta` |
| 9 | `7427-9782` | classic, inline | **`--u` / `--ucap` JS refinement (`7427-7442`)**, then OFFERINGS relay (`7444-8267`), §2 WORK entrance (`8268-8958`), §3 WORK exit (`8959-9782`) | `SY`, `docTop` |
| 10 | `9784-10279` | classic, inline | SECTION 2 | `SY`, `docTop` |
| 11 | `10284-12523` | **module**, inline | OFFERINGS glass ring | three.js `0.185.1` + `SVGLoader` + `BufferGeometryUtils` |
| 12 | `12526-13164` | classic, inline | TOP NAV | `window.SY` (guarded at `12543`) |
| 13 | `13166-13460` | classic, inline | SIDE NAV | `#menuBtn` from the shared chrome markup at `7033` |
| 14 | `13462-13564` | classic, inline | VERTICAL MENU | `#vnavPtr`, `#vnavHit` |
| 15 | `13566-13775` | classic, inline | FAQ | `window.SY` (guarded at `13587`) |
| 16 | `13780` | classic, `src` | `assets/js/fps-meter.js` — dev overlay, last line before `</body>` | — |

Three module scripts (3, 4, 11) are deferred by the module spec and therefore run
**after** every classic script above, regardless of position. The eleven classic
inline scripts run in source order at parse time, which is why `SY` at position 2
is available to all of them.

**The `--u` refinement is at position 9, not position 2.** Between parse and that
point the CSS fallback `calc(100vw / 1920)` is in force, which differs from the
JS value by the scrollbar gutter (~15 px of viewport) once the page is taller
than one screen. All three JS reads of `--u` (`8721`, `9616`, `9625`) happen
after it, and every CSS read re-resolves when the property is overwritten, so the
drift is only ever a first-frame artefact. Moving the refinement up next to `SY`
costs nothing and removes the window entirely.

**Port order that follows from this table:** `fonts.css` → `:root` + reset →
`--u`/`--ucap` refinement → `window.SY` + `docTop` → shared chrome markup → then
§1–§5 in any order.

---

### 6.10 Dev-only vs required

| file | ships? | verdict |
|---|---|---|
| `assets/js/perf-probe.js` | **yes — it is in the shipping page, in `<head>`** | **Inert unless armed.** `?probe=1` arms it for one load and remembers it in `localStorage` under key `cnvrt.probe`; `?probe=0` disarms. Disarmed it is one flag check and a `return` that sets `window.__probe = { armed:false }`, which is why it can sit in `<head>`. It **must** stay the first script (see §6.9). Feeds `tools/dash.html`. Constants: `BAND = 100` px of scroll per bucket, `GRACE = 250` ms after the last movement that still counts as scrolling, `SAVE = 2000` ms between `localStorage` writes; trace key `cnvrt.perf.trace`. It wraps every rAF callback and every `SY` subscriber, identifying each **once** by parsing the call site out of a stack, so the fifteen drivers hanging off the one scroll loop appear as fifteen separate lines. Time is **self** time, tracked with a stack. It also wraps the synchronous stalls by name — **five `hook()` calls covering four API names** (`perf-probe.js:181-185`): `HTMLCanvasElement.prototype.toDataURL`, `.toBlob`, `CanvasRenderingContext2D.prototype.getImageData`, and `readPixels` on **both** `WebGLRenderingContext.prototype` and `WebGL2RenderingContext.prototype` (reported separately as `readPixels` / `readPixels2`). It cannot see style, layout, paint, compositing, GPU time or decode — all of that lands in `unattributed`, which on this page is frequently the largest line and is itself the finding. |
| `assets/js/fps-meter.js` | **yes, and it is ON by default** | **Dev overlay, top-left.** Shift+F toggles, Shift+R resets the worst-frame record; the choice is remembered in `localStorage`; `?fps=0` / `?fps=1` overrides for one load. Publishes `window.FPS = { show, toggle, reset, ... }`. `index.html:13776-13779` calls it *"One line to delete for a shipping build."* Fields: `fps` (throughput, not 1/mean), `Hz` (the panel, inferred from the fastest frames seen, ratchets down only), `ms` (median / p95 / worst), 180 square-root-scaled bars, `LT` (long tasks >50 ms in the last 2 s), `y` (scroll px + vh + section), `max`, `drop`, `heap`. **Observer effect, stated in its own header:** it asks for a frame every frame while visible, so a settled page no longer goes fully idle — `SY`'s loop stops the moment it catches `scrollY`, this one does not. Hide it before measuring idle. It reads frozen under `tools/shot.js` (hidden tab, no rAF) and reads the harness's cadence under `tools/perf.js`; do not quote it out of either. |
| `assets/js/sec2-fg-frame.js` | **no — it is not loaded at all** | 14 lines. Defines `window.SEC2_FG = { w: 1564, h: 1092, uri: 'data:image/svg+xml;base64,...' }` — section 2's extreme foreground, generated from `assets/svg/sec2-foreground.svg` (1564 x 1092 canvas, 1561.71 x 1089.49 ink, opacity 0.7 baked into the path). **There is no `<script src>` for it in `index.html`, and `SEC2_FG` is never read.** `index.html:4186-4194` still carries the markup comment describing the element; the element itself is gone. Orphan. |
| `assets/js/hud-frames.js` | **yes — required by §4** | 289,568 bytes, two `data:` URIs. **REST is 1839 x 976 at (46,68)** in the 1920 x 1080 plate; **FULL is 1849 x 954 at (35.5,63)**. Those boxes are hard-coded in the lens at `index.html:6875-6876` — `plate(window.CNVRT_HUD_REST,[46,68,1839,976])` and `plate(window.CNVRT_HUD_FULL,[35.5,63,1849,954])` — keep them in step. They are `data:` URIs and not `.svg` files because WebGL's `texImage2D` **hard-errors** on a canvas a cross-origin image has touched (canvas2d only taints silently), and on `file://` every local file is cross-origin. To change either: re-export the node as SVG, round coordinates to 2 dp, percent-encode, replace the string. |

The four dev panels inside the page (`z-index` 99999 / 100000 at `index.html:8016`,
`8431`, `9483`, `12443`) are built by JS behind flags inside §1–§5's drivers, not
separate files.

---

### 6.11 The performance contract (`PERF.md`)

Two whole-page numbers, quoted from `PERF.md`:

* **The page is 39.7 MB.** `hero.mp4` is 24.1 MB of that, and four PNG/WebP bakes
  are another 13.3 MB — 94% of the bytes are five files.
* **The hero's full-screen shader runs for 94% of the scroll.** It is visible for
  about 1,400 px of 30,400.

The four ranked items, in order:

| # | change | where | why it is ranked there |
|---|---|---|---|
| 1 | Gate the hero on occlusion — `var off = (offTop <= 0)` | `index.html:6592` | one condition kills a 2.07 Mpx fragment pass for 27,100 px of scroll, drops the 24 MB video's 8.29 Mpx-per-frame decode, and removes three blurred blended overlays from the composite. Proven no-look-change by pixel diff. |
| 2 | Slow the offerings ring's encode rate — `POSEQ`, `MAPRES`, or get the PNG encoder off the main thread | `index.html:10329-12470` | the only place on the page where a **360-615 ms synchronous task** lands on the scroll path. 168 `toDataURL` calls over 1,660 px. The page runs at 11-25 fps through it regardless of GPU. |
| 3 | Clear the filter on `exitGroup`'s `t >= 1` branch | `index.html:10200-10221` | two lines; removes a 2.0 Mpx sigma=26 Gaussian sitting at `opacity:0` for 216 px of scroll |
| 4 | Pre-bake the two work-section lens maps | `index.html:9088-9127` | parser-blocking; measured **574 ms → 99 ms** on the target machine |

The measurement rules that constrain any port:

* **A window driven from a script is presentation-throttled.** Frame *interval*
  then measures the presentation cadence and nothing about the page. On the
  target machine every configuration — including "every canvas hidden" and
  "nothing scrolling at all" — came back at 62.5 ms, nine intervals of a 144 Hz
  panel. Do not report FPS from a harness.
* **Read work duration out of a trace instead**, and **do not sum the whole
  trace**: `DXGISwapChainImageBacking::Present`, `SwapBuffers` and
  `Graphics.Pipeline` are the swap chain *waiting* — a page doing nothing waits
  longer, so they run backwards against the thing being measured — and
  `RunTask` / `Scheduler::RunTask` double-count everything inside them. The
  metric has to be a whitelist of real work.
* `tools/shot.js` runs `--headless=new --enable-unsafe-swiftshader` (software
  rasterisation) and **cannot answer a GPU question**. It is right for geometry,
  state and correctness; wrong for cost.
* The live meter (`assets/js/fps-meter.js`) is the one place a frame rate is
  real, and only in a window a person is scrolling by hand.

`SY`'s idle behaviour is part of this contract: the loop stops the moment the
eased value catches the real one, so a settled page costs nothing — unless the
fps meter is up.

---

### 6.12 UNVERIFIED / discrepancies found

* **UNVERIFIED: `--env` and `--fade` have no reader.** `index.html:6435-6436`
  writes both onto `document.documentElement.style` from the shader's
  `applyCss()`. Grepping `var(--env)` and `var(--fade)` across `index.html`
  returns nothing. They appear to be leftovers from the standalone `shader.html`
  tuning harness, which the comment at `index.html:6429-6433` explicitly
  distinguishes from the page.
* **Discrepancy: the two `--hero-travel` JS fallbacks disagree.**
  `index.html:5436` reads
  `parseFloat(getComputedStyle(hero).getPropertyValue('--hero-travel')) || 250`
  while `index.html:5715` reads the same property `|| 159`. The declared value is
  `159` (`index.html:110`), so `250` only bites if the CSS rule goes missing —
  but if it ever does, the two §1 drivers will disagree about the scrub
  denominator by 57%. `index.html:104-108` calls `--hero-travel` *"the single
  source of truth"* and says the scroll loop reads it off the rule *"rather than
  carrying its own copy, so the section height and the progress denominator
  cannot drift apart"*; the `250` fallback is the one place that promise is not
  kept.
* **Discrepancy: SECTION 2 derives its unit from `innerWidth`, not
  `clientWidth`.** `index.html:10011` — `uPx = window.innerWidth / 1920;` —
  inside `build()`. Every other derivation in the file (thirteen sites, §6.2.5)
  and the JS refinement itself (`7434`) use `documentElement.clientWidth / 1920`.
  `innerWidth` includes the scrollbar gutter, which is the exact drift the
  refinement at `7427-7442` exists to remove, so section 2's internal unit is
  ~0.8% larger than `--u` on any machine that paints a classic scrollbar. It is
  the same class of bug the `--u` comment at `index.html:31-33` warns about.
* **`--nav-ease`, `--orange` and `--orange-lt` are declared and never read.**
  Zero `var()` reads each. The literal `#FF4208` (the value of `--orange`)
  appears 20 times in the file. `index.html:3052` explicitly rejects
  `--nav-ease` for the side panel in favour of `--expo`.
* **RESOLVED (was UNVERIFIED): `assets/svg/hero-roundframe.svg` / `#heroRound`
  is safely absent.** `index.html:3970-3972` says the roundframe is *"pulled for
  now. The CSS, the S1 pose and the scroll-loop wiring are all still in place and
  null-guarded, so putting this element back is the only step needed to restore
  it."* That claim has now been traced end to end. `getElementById('heroRound')`
  at `5321` returns `null`; there are exactly **two** write sites and **both** are
  inside an `if (round)` guard — `5467-5472` (the `--rx --ry --rr --rs` pose) and
  `5505` (`if (round) round.style.filter = lensCss;`). `index.html:5499` states
  it outright: *"#heroRound does not exist in this document — only #heroPlus
  does"*. The `.svg` is a true orphan and the page throws nothing.
* **`assets/fonts/fonts.css` base64 payloads are elided** in §6.5.2 — 181,028
  characters across five rules. They were verified by decoding: four match the
  files in `assets/fonts/` by MD5; `'PP NeueBit'` 700 (60,184 bytes) has no
  counterpart on disk. Every other byte of `fonts.css` is reproduced verbatim.
* **RESOLVED (was partly UNVERIFIED): `hero.mp4` is fully parsed.** The `tkhd`
  box gives 3832 x 2164; the `avc1` visual-sample-entry width/height fields (file
  offset 457, entry size 156) give the **same** 3832 x 2164 — the earlier
  parse failure was a false `avc1` hit inside the `ftyp` compatible-brands list at
  offset 24. Both match the comment at `index.html:71-72` and
  `--video-ar: 1.770795` (3832/2164 = 1.7707948...). Also now checked:
  `mvhd` timescale 1000 / duration 15042 → **15.042 s**; `mdhd` timescale 12288 /
  duration 184832 → the same 15.0417 s; `stts` has one entry, **361 samples of
  512 ticks each → exactly 24 fps**; `avcC` reports profile_idc **77 (Main)**,
  constraint byte 96, level_idc **51 (5.1)**. `PERF.md:454` independently records
  *"3832x2164, 361 f, 15.04 s"*, and the 8.29 Mpx-per-frame decode figure in
  §6.11 is 3832 x 2164 = 8,292,448 px.
* **Per-subsystem reduced-motion behaviour** — §6.8.3 confirms each flag's
  existence and line number only. What each driver does with its flag lives in
  §1–§5.
* **`.hero__type` and `.ftr` are the only two `--u` re-declarations with a
  documented rationale.** The third (`.btn-contact--ftr`, `index.html:2545`) has
  a one-line comment and no Figma citation; it is included because it is a real
  re-declaration, not because its provenance was confirmed.


## 7. ASSET MAP — every file under `assets/`, and who uses it

Generated from disk + a basename grep over `index.html`. Sizes and pixel
dimensions are read off the real files, not claimed.

### 7.1 Inventory

```
PATH                                                BYTES  DIMENSIONS
assets/fonts/MDThermochrome0.3-Medium-Trial.woff2      12200  
assets/fonts/MDThermochrome0.3-Semibold-Trial.otf      40132  
assets/fonts/OffBitTrial-101Bold.woff2              10484  
assets/fonts/OffBitTrial-DotBold.woff2              12764  
assets/fonts/fonts.css                             182309  
assets/img/avatar.png                                6384  96x96
assets/img/blue-chip.png                          1627469  1224x1224
assets/img/pricing-bg.jpg                          329669  2022x1144
assets/img/work-grid.png                          4810793  2598x1359
assets/img/work-panel.png                         5650052  2736x1923
assets/img/work-seed.webp                         1179810  2688x1520
assets/img/work-still-c.webp                        74932  1735x1263
assets/img/work-still-r.webp                        14810  1735x1263
assets/img/work-still-soft.webp                      5004  868x632
assets/img/work/01.jpg                             132773  1732x906
assets/img/work/02.jpg                             144938  1732x906
assets/img/work/03.jpg                             178958  1732x906
assets/img/work/04.jpg                             180683  1732x906
assets/img/work/05.jpg                             170438  1732x906
assets/js/fps-meter.js                              14353  
assets/js/hud-frames.js                            289568  
assets/js/perf-probe.js                             18249  
assets/js/sec2-fg-frame.js                           3759  
assets/svg/agentbar-icon.svg                          689  22x22 vb[0 0 22 22]
assets/svg/agentbar-union.svg                        3282  243x34 vb[0 0 243 34]
assets/svg/arrow.svg                                10902  15x17 vb[0 0 15 17]
assets/svg/bracket-left.svg                           752  3x25 vb[0 0 3 25]
assets/svg/bracket-right.svg                          771  3x25 vb[0 0 3 25]
assets/svg/card-bot-edge.svg                         1337  vb[0 0 1096 405]
assets/svg/card-bot-mask.svg                          572  vb[0 0 1096 405]
assets/svg/card-bot.svg                              1981  vb[0 0 1096 405]
assets/svg/card-top-edge.svg                         1337  vb[0 0 1096 405]
assets/svg/card-top-mask.svg                          572  vb[0 0 1096 405]
assets/svg/card-top.svg                              1981  vb[0 0 1096 405]
assets/svg/contact-union.svg                         3517  111x32 vb[0 0 111 32]
assets/svg/dot-mark.svg                              2304  9x9 vb[0 0 9 9]
assets/svg/faq-ask-plate.svg                         2107  327x43 vb[0 0 327 43]
assets/svg/faq-tab-a.svg                              544  27x43 vb[0 0 27 43]
assets/svg/faq-tab-b.svg                              551  26x43 vb[0 0 26 43]
assets/svg/ftr-wordmark.svg                        114348  1392x186 vb[0 0 1392 186]
assets/svg/hero-gridmark-l.svg                        992  9.11035x9.11035 vb[0 0 9.11035 9.11035]
assets/svg/hero-gridmark-r.svg                       1003  9.11035x9.11035 vb[0 0 9.11035 9.11035]
assets/svg/hero-roundframe.svg                       5366  723.437x723.439 vb[0 0 723.437 723.439]
assets/svg/ico-facehappy.svg                         1335  18x18 vb[0 0 18 18]
assets/svg/ico-linkedin.svg                           499  14x14 vb[0 0 24 24]
assets/svg/ico-plant.svg                              629  18x18 vb[0 0 18 18]
assets/svg/ico-spaceship.svg                         1146  20x20 vb[0 0 20 20]
assets/svg/ico-x.svg                                  280  14x14 vb[0 0 24 24]
assets/svg/logo.svg                                  2512  33x32 vb[0 0 33 32]
assets/svg/menu-bars.svg                             1359  17.5209x15.0154 vb[0 0 17.5209 15.0154]
assets/svg/nav-close.svg                              399  24x24 vb[0 0 24 24]
assets/svg/nav-gear.svg                              1908  18x14 vb[0 0 18 14]
assets/svg/nav-hud-l.svg                              536  34x83 vb[0 0 34 83]
assets/svg/nav-hud-r.svg                              573  34x84 vb[0 0 34 84]
assets/svg/piece-glow.svg                             465  34x33 vb[0 0 34 33]
assets/svg/sec2-dots.svg                              854  10x10 vb[0 0 10 10]
assets/svg/sec2-foreground.svg                       2352  1564x1092 vb[0 0 1564 1092]
assets/svg/testimonial-union.svg                     1563  180x109 vb[0 0 180 109]
assets/svg/tv-logo-glow.svg                          2006  vb[0 0 201.9994 162.8323]
assets/svg/tv-logo.svg                               2006  vb[0 0 201.9994 162.8323]
assets/svg/tv-panel-a.svg                            2313  282x243 vb[0 0 201.9994 162.8323]
assets/svg/tv-panel-b.svg                            2313  282x243 vb[0 0 201.9994 162.8323]
assets/svg/vert-rfl.svg                              9369  60x20 vb[0 0 60 20]
assets/svg/vert-standardcraft.svg                    3526  61x15 vb[0 0 61 15]
assets/svg/view-union.svg                            1059  146x32 vb[0 0 146 32]
assets/svg/work-screen-mark.svg                      4687  118x92 vb[0 0 118 92]
assets/svg/work-tick.svg                              378  20x11 vb[0 0 20 11]
assets/video/hero.mp4                            24105060  

TOTAL FILES: 68   TOTAL BYTES: 39394566
```

### 7.2 Which subsystem uses what

```
ASSET                                      USED BY (index.html line -> zone)
----------------------------------------------------------------------------------------------------
assets/fonts/fonts.css                     ?; sec2                            [7, 845]
assets/img/blue-chip.png                   offerings                          [4218]
assets/img/work-grid.png                   2 work entrance                    [4382]
assets/img/work-panel.png                  2 work entrance                    [4349, 4357]
assets/img/work-seed.webp                  2 work entrance                    [4471]
assets/img/work-still-c.webp               2 work entrance                    [4390]
assets/img/work-still-r.webp               2 work entrance                    [4389]
assets/img/work-still-soft.webp            2 work entrance                    [4391, 8333]
assets/img/work/01.jpg                     2 work entrance                    [4373]
assets/img/work/02.jpg                     2 work entrance                    [4374]
assets/img/work/03.jpg                     2 work entrance                    [4375]
assets/img/work/04.jpg                     2 work entrance                    [4376]
assets/img/work/05.jpg                     2 work entrance                    [4377]
assets/js/fps-meter.js                     ?                                  [13777, 13780]
assets/js/hud-frames.js                    1 hero/shader                      [5299]
assets/js/perf-probe.js                    ?                                  [13]
assets/svg/arrow.svg                       1 hero/shader                      [4024, 4025, 4026]
assets/svg/bracket-left.svg                6 foundations                      [7044, 7050, 7056]
assets/svg/bracket-right.svg               6 foundations                      [7047, 7053, 7059]
assets/svg/card-bot-edge.svg               2 work entrance                    [4496]
assets/svg/card-bot.svg                    2 work entrance                    [4494]
assets/svg/card-top-edge.svg               2 work entrance                    [4491]
assets/svg/card-top.svg                    2 work entrance                    [4489]
assets/svg/contact-union.svg               4 footer HUD; 6 foundations        [5070, 5071, 7064, 7065]
assets/svg/dot-mark.svg                    1 hero/shader                      [3998, 4002]
assets/svg/faq-ask-plate.svg               nav/faq                            [4991]
assets/svg/faq-tab-a.svg                   nav/faq                            [4990]
assets/svg/faq-tab-b.svg                   nav/faq                            [4989]
assets/svg/ftr-wordmark.svg                4 footer HUD                       [5050]
assets/svg/hero-gridmark-l.svg             1 hero/shader                      [4014, 4015]
assets/svg/hero-gridmark-r.svg             1 hero/shader                      [4016, 4017]
assets/svg/ico-facehappy.svg               offerings                          [4253, 4254, 4255]
assets/svg/ico-linkedin.svg                nav/faq                            [7225]
assets/svg/ico-plant.svg                   offerings                          [4241, 4242]
assets/svg/ico-spaceship.svg               offerings                          [4229, 4230]
assets/svg/ico-x.svg                       nav/faq                            [7228]
assets/svg/logo.svg                        1 hero/shader; 6 foundations       [3960, 7038]
assets/svg/menu-bars.svg                   6 foundations                      [7034, 7035, 7036]
assets/svg/nav-close.svg                   nav/faq                            [7305]
assets/svg/nav-gear.svg                    nav/faq                            [7213]
assets/svg/sec2-dots.svg                   sec2                               [4169, 4170]
assets/svg/tv-logo-glow.svg                1 hero/shader                      [3961]
assets/svg/tv-logo.svg                     1 hero/shader                      [3960]
assets/svg/tv-panel-a.svg                  1 hero/shader                      [3962]
assets/svg/tv-panel-b.svg                  1 hero/shader                      [3963]
assets/svg/vert-rfl.svg                    nav/faq                            [7419, 7420, 7421]
assets/svg/vert-standardcraft.svg          nav/faq                            [7407, 7408, 7409]
assets/svg/view-union.svg                  2 work entrance                    [4421, 4422, 4423]
assets/svg/work-screen-mark.svg            2 work entrance                    [4368]
assets/svg/work-tick.svg                   2 work entrance                    [2094, 4453, 4454]
assets/video/hero.mp4                      1 hero/shader; 6 foundations       [71, 3955, 5670, 6226]

--- NOT REFERENCED BY BASENAME IN index.html ---
   assets/fonts/MDThermochrome0.3-Medium-Trial.woff2
   assets/fonts/MDThermochrome0.3-Semibold-Trial.otf
   assets/fonts/OffBitTrial-101Bold.woff2
   assets/fonts/OffBitTrial-DotBold.woff2
   assets/img/avatar.png
   assets/img/pricing-bg.jpg
   assets/js/sec2-fg-frame.js
   assets/svg/agentbar-icon.svg
   assets/svg/agentbar-union.svg
   assets/svg/card-bot-mask.svg
   assets/svg/card-top-mask.svg
   assets/svg/hero-roundframe.svg
   assets/svg/nav-hud-l.svg
   assets/svg/nav-hud-r.svg
   assets/svg/piece-glow.svg
   assets/svg/sec2-foreground.svg
   assets/svg/testimonial-union.svg
```


## 8. THE THREE.JS FIX — removing the remote dependency

**Status: fixed, built and verified.** The working files are in
`cnvrt run 4/vendor/`. This section is the what and the why.

---

### 8.1 The problem

Run 3 imported three.js from a CDN in three separate places:

| Where | Line | What breaks without it |
|---|---|---|
| Pricing cards — wave-grid ripple | `index.html:4622` | cards stay flat SVG, no serene background |
| Footer starfield / hyperwarp | `index.html:5122` | no stars, no warp on CTA hover |
| Offerings glass ring | `index.html:10931-10937` | ring stays flat; also needs `SVGLoader` + `BufferGeometryUtils` |

All three:

```js
await import("https://esm.sh/three@0.185.1")
```

Three problems with that:

1. **It is a runtime dependency on a third party.** If `esm.sh` is slow, down,
   blocked, or the user is offline, three sections of the page silently lose
   their main visual.
2. **The failure is invisible.** `index.html:4623` is
   `catch(e){ console.warn("[prwave]",e); return; }` — it warns to the console
   and gives up. The card falls back to flat SVG and nothing tells the user
   anything is missing. A visitor just sees a worse site.
3. **It downloads three.js three times** in three separate module scopes, or at
   best relies on the browser HTTP cache to dedupe it.

### 8.2 Why the obvious fix does not work

The natural fix is to vendor the file and import it by relative path:

```js
await import("./vendor/three.module.js")     // ✗ fails on file://
```

**This does not work on a `file://` page.** ES module imports are fetched under
CORS, and on `file://` every local file counts as cross-origin, so the import is
blocked (see §0's `file://` table). That is *why* run 3 went to a CDN in the
first place — a remote https module is a legal CORS origin where a local one is
not.

Classic `<script src>` is exempt from CORS. So the fix has to be a classic
script, which means the bundle must assign globals rather than export an ES
module.

> If your new build will **only ever** be served over http(s), you can skip all
> of this and just `npm i three@0.185.1` and `import * as THREE from 'three'`.
> The bundle below is what you need if `file://` must keep working.

### 8.3 The fix

An esbuild IIFE bundle of three@0.185.1 — the exact version run 3 pinned — that
sets `window.THREE` and `window.THREE_EXTRAS`, loaded by a classic script tag.

**Files, in `cnvrt run 4/vendor/`:**

| File | Size | What it is |
|---|---|---|
| `three-bundle.js` | 766 KB (199 KB gzipped) | the IIFE bundle — three r185 + the four `examples/jsm` helpers |
| `three-bundle.entry.js` | 853 B | the entry point it was built from; edit this to add/remove helpers |
| `three-loader.js` | 3 KB | the shim that gives call sites one `await` to use |
| `test-three.html` | 4 KB | the verification page — open it to confirm the vendored copy works |

**Load order** — classic scripts, before any module that needs THREE:

```html
<script src="vendor/three-bundle.js"></script>
<script src="vendor/three-loader.js"></script>
```

**Call sites change by one line.** Replace each CDN import with:

```js
// index.html:4622 (cards) and :5122 (footer stars) become:
let THREE; try{ THREE=await window.loadTHREE(); }
catch(e){ console.warn("[prwave]",e); return; }
```

```js
// index.html:10931-10937 (glass ring) becomes:
THREE     = await window.loadTHREE();
SVGLoader = THREE.SVGLoader;
BGU       = THREE.BufferGeometryUtils;
```

`loadTHREE()` hangs the `examples/jsm` helpers off the THREE namespace, so one
object carries everything and the three call sites share one instance instead of
three.

**The entry point** — `vendor/three-bundle.entry.js`:

```js
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
window.THREE = THREE;
window.THREE_EXTRAS = {
  SVGLoader, BufferGeometryUtils,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass,
};
```

The four postprocessing helpers are included because §5's card module runs a
bloom chain. Drop any you do not use and rebuild — the bundle shrinks.

**Rebuild command:**

```sh
npm i three@0.185.1 esbuild
npx esbuild vendor/three-bundle.entry.js --bundle --format=iife \
    --minify --target=es2020 --outfile=vendor/three-bundle.js
```

### 8.4 The CDN is kept as a fallback, not the path

`three-loader.js` tries `window.THREE` first and only falls back to
`https://esm.sh/three@0.185.1` if the bundle is missing, warning loudly when it
does. That means a stripped checkout still renders instead of silently losing
three sections — but the normal path never touches the network.

Delete the fallback if you want a hard guarantee of zero remote calls; it is one
`if` block.

### 8.5 Verified

`vendor/test-three.html` loads the bundle, resolves `loadTHREE()`, checks every
class each of the three subsystems needs, then builds a real `WebGLRenderer`,
renders a frame, and **reads a pixel back off the GPU** to prove it actually
drew rather than merely not throwing.

Run against headless Chrome over `file://`:

```
protocol: file:
PASS  window.loadTHREE exists
PASS  THREE resolved
PASS  loaded from LOCAL bundle, not CDN  (source=local)
PASS  revision is 185  (REVISION=185)
PASS  pricing cards: all classes present  (9 classes)
PASS  footer stars: all classes present  (4 classes)
PASS  glass ring: all classes present  (4 classes)
PASS  WebGL actually rendered a frame  (centre pixel rgb(115,25,1))
PASS  InstancedMesh renders (cards use ~5800 instances)
ALL CHECKS PASSED — vendored three.js works on file:
```

The centre pixel `rgb(115,25,1)` is the lit orange test cube (`0xFF4208` under a
directional light), which is what confirms a real rasterised frame rather than a
cleared buffer.

Open the same file over http(s) as well before shipping — it reports the
protocol it ran under, and both paths should pass.

---

---

## Provenance

Extracted from `D:\ultron jits\cnvrt website run 3` — `index.html`
(13,783 lines), `shader.html` (1,680 lines), and `assets/`.

Every code block is a verbatim copy from those files, cited by line range.
The shader parameter cross-check in §1(d-gen) and the asset map in §7 were
generated by parsing the sources mechanically rather than by transcription.
Each section was extracted and then re-checked against source by a separate
adversarial pass that verified code blocks against their cited line ranges,
confirmed every asset path and dimension on disk, and removed unverifiable
claims. Anything that could not be confirmed is marked `UNVERIFIED:`.

Not covered here (present in run 3, out of scope for this pass): the
offerings glass ring (`index.html:10284-12523`, three.js), section 2
(`9784-10279`), top nav (`12526-13164`), side nav (`13166-13460`), vertical
menu (`13462-13564`), FAQ (`13566-13775`).
