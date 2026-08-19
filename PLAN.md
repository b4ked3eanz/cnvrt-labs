# cnvrt run 4 — hero build log

Built from Figma `B1cmOLvPovPPNLZUWg0I5s`, node **784:12627** ("hero", page `dev`),
design frame 1920×1200 with the 100vh line at design y=1080.

Current fidelity vs Figma's own render: **2.52% differing pixels, mean delta 4.27**
(`shots/diff-09.png`). Every element measures within 1px of its Figma box.

---

## Files

```
index.html                 the page
assets/css/hero.css        hero styling; tunable knobs live in :root
assets/css/offerings.css   section 2
assets/js/squircle.js      Figma cornerSmoothing -> clip-path (incl. evenodd rings)
assets/js/glass.js         Figma GLASS material -> real refraction + dispersion
assets/fonts/fonts.css     4 faces, base64 woff2 (file:// safe)
assets/img/bg-frame.jpg    the bg FRAME at its own 2291x1526, overhang intact
assets/img/bg.jpg          superseded: the hero frame flattened to 1920x1200
assets/img/{mark.svg,mocha.png,logos/}
ref/                       Figma renders, node JSON, research, glass params
assets/js/offerings.js     section 2's construction lines + their animation
assets/js/textreveal.js    the type reveal — now a FACTORY, one field, two calls
assets/css/work.css        section 3 ("work")
assets/js/work.js          section 3's pin, entrance, items and construction
assets/css/studio.css      section 4 ("studio")
assets/js/studio.js        section 4's construction, focus ladder and HUD
assets/img/monitor.png     the television (Figma's RGBA copy of r3_FINAL)
assets/img/crt-grid.png    `image 989`, the LED dot matrix, cropped per its fill
assets/img/work/           the five project shots + the Abacor mark
assets/img/icons/          plant, arrow-download, pinpaper-cross (Figma SVG)
tools/                     shot.js (CDP screenshot), pixel-diff.py, sxs.py, probes
tools/vid-mask.html        recovers the reference reveal's alpha mask from the mp4
tools/probe-tr*.js         the type reveal: park, field, run, cost, mid-run
tools/probe-cons*.js       the construction after the Figma update
tools/probe-zoom.js        proves the bigger hero zoom-out pulls in no bare frame
tools/probe-o2fix.js       section 2's trigger: starts early, finishes, never replays
tools/probe-o2trigx.js     the exact scroll it fires at, at any viewport height
assets/css/pricing.css     the three pricing cards, and how they open
assets/js/prwave.js        the ripple on each card's left column (demon.md 5.5)
assets/css/loader.css      the loader
assets/js/loader.js        the 5s floor and the warm pass inside it
assets/img/pricing-bg.png  the pricing plate (Figma 937:176 = pine-4)
assets/img/icons/px-*.svg  the three badge glyphs + the bullet rosette
ref/exit-plan.md           the turn-out: every number, and the build order
ref/cards-open-node.json   Figma 943:2493, the two card-opening keyframes
ref/pricing-node.json      Figma 937:174, the finished pricing section
vendor/three-bundle.js     three@0.185.1 as an IIFE — no CDN, works on file://
ref/glasset.svg            section 2's asset, exported: the ring + the mark
ref/sb-aligned.png         Figma's render of the storyboard's aligned frame
tools/probe-glasset.js     the asset at the anchor: eye vs button, to the 1/100
tools/probe-ga-motion.js   the travel: the -135 keyframe, the 150%, the run-on
tools/probe-ga-perf*.js    what the lens costs, and which primitive costs it
tools/probe-bdf.html       does filter:blur() blur a backdrop-filter? (it does)
text reveal.mp4            the reference clip the type reveal was built from
shots/                     build screenshots + diffs
```

Run it: `python -m http.server 8811` then `http://127.0.0.1:8811/`.
It also works opened straight off disk — verified **byte-identical** (0.0% diff)
between `file://` and `http://`.

---

## What was built

### Layer order (bottom → top)
`bg` → `line grid` → `plus field` → `scrim` → `contentbox` → `100vh marker`.

No `z-index` anywhere in the hero: they are all positioned with `z-index:auto` and
paint in DOM order. Deliberate — stamping a z-index on the content box opens a
stacking context that cuts the logo strip's `plus-lighter` off from the photo.

### The three different scaling rules (per your brief)
| layer | behaviour |
|---|---|
| `.hero__bg` | scales with the viewport (cover); its oversized contents also shrink on scroll (`--hero-zoom`) |
| `.hero__grid`, `.hero__plus` | fixed px pitch — a bigger screen gets MORE cells, not bigger ones |
| `.hero__content` | locked to 1600px, centred, never scales |

Below 1600px the page scrolls sideways rather than cropping the content box
(`body { min-width }`). Say the word if you'd rather it scale down.

### bg
Two boxes. `.hero__bg` is the **hero frame** — `100vh × 1200/1080` anchored top,
so the visible 100vh frames design y 0..1080 exactly at any viewport height, and
the extra 120 design px sits below the fold where the shader front starts. It
carries no image itself; it is the coordinate space the real one sits in.

Inside it is the Figma **`bg` FRAME** (784:13579), 2291×1526 at (−302,−300) with
`clipsContent: false` — the photo plus the two subtract-blend marks on the TV
screen, still baked together, but at the frame's own size with the overhang
intact instead of cropped to the fold. `bg-frame.jpg`, 4582×3052, 1.06MB.
That overhang is what the scroll zoom-out eats into; see the shader section.

`bg.jpg` (3840×2400, 770KB) is the old flattened hero frame. Nothing references
it now — kept only because it is the asset the 0-diff reference shots were taken
against, and it is regenerable from `ref/bg-export@2x.png` anyway.

#### The zoom-out, and why the origin is off centre

`HERO_ZOOM` in shader.js drives `--hero-zoom` from 1 down as the black front
rises, shrinking the oversized contents INSIDE the frame — not the frame — so
it is a zoom with no edge, eating into the overhang rather than opening a
margin.

The ceiling is set by the tightest overhang. The image spans design x -302..1989
against a frame of 0..1920, so it clears the right edge by only 69px against 302
on the left. Scaling about the visible frame centre (960,540) that edge reaches
the frame at `s = (1920-960)/(1989-960) = 0.9329`, and the shipped 0.06 landed
on 0.940, just inside it.

Asked for 17% more shrink, 0.0702 lands on **0.9298** — 3.2 design px PAST that
floor, which would pull a bare sliver of frame into shot on the right. Rather
than cap the number, the transform-origin moved: at design x **1010** instead of
960, the left overhang's spare room pays for the right's, and 0.9298 puts the
right edge on 1920.3. The whole cost is that the frame centre pans 3.5px across
the entire scroll, which is invisible. Measured live rather than trusted —
`tools/probe-zoom.js` walks the scroll and reports the gap between the image's
right edge and the frame's: it bottoms out at **-0.27px**, i.e. still
overhanging, at every scroll position.

`HERO_ZOOM` and the `transform-origin` in `.hero__bg img` are one calculation.
Change either and the other has to be redone; going further than this needs a
wider source, not a bigger number.

### Line grid and plus field — generated, not traced
Both are pure math, no vectors copied from the file.
- Grid: 1px white @ 0.2, **14px pitch**, anchored `50% 100%` so rows land flush on
  the bottom edge and a taller viewport just reveals more going up. Fades out by
  30% up (`--grid-fade-hold/-end`).
- Pluses: the 6×6 union path exported from Figma, tiled on a 200×170 pitch,
  centred, at **0.7 opacity** (`--plus-opacity`).

### Fonts — verified exact, not assumed
| use | face | weight |
|---|---|---|
| headline 96px | OT Marmo Regular | 400 |
| pitch 32 / field 24 | OT Scholar Regular | 350 |
| "Recently:" / "Recieve our deck." 16px | Neue Montreal Medium | 500 |
| nav / availability 14px | VCR OSD Mono Regular | 400 |

Pulled off your machine, converted to woff2, base64-embedded in `fonts.css`
(120KB) because an `@font-face url()` is fetched under CORS and every local file
is cross-origin on `file://` — a plain path would silently fall back to Georgia.

Weights were **verified by advance width**, which antialiasing cannot shift:
Marmo 1.009, Scholar 1.003, Neue Montreal 1.004, VCR 1.013 vs Figma. Text still
*looks* heavier than Figma's render (ink ratio 1.08 at 96px rising to 1.48 at
16px) — that inverse-with-size signature is Chrome's rasteriser, not the wrong
weight, and it is what the real browser will do.

### Logo strip — static, not a marquee
The bar's fill and hairlines fade at both ends; **the logos do not fade** and stay
full strength, per your instruction. Logos use `object-fit: fill` to match Figma's
default (ServiceBell is a 256×256 canvas holding a 199×88 lockup — `contain`
letterboxed it down to 40px wide).

### Cards
`cornerSmoothing 1.0`, per-corner radii 16/16/4/4 and 4/4/16/16, gradient fill,
and a **gradient stroke** `#727272@0.6 → #000@0.5` — the bottom card carries an
extra `opacity: 0.5` on that stroke. The codegen reports this as a flat
`rgba(114,114,114,0.6)` border; the gradient only showed up in the REST node JSON.

### Glass — real refraction, not a mimic
`assets/js/glass.js`. The backdrop is genuinely resampled: a displacement map is
built from the **signed distance field** of each element's rounded rect, baked to
canvas, and fed to `feDisplacementMap` inside `backdrop-filter`. Three passes at
staggered scales, isolated per channel, recombined — that is the chromatic
dispersion. Proof over hard stripes: `shots/glass-proof2.png` (dispersion 1 shows
the colour split, dispersion 0 isolates pure refraction, no-glass passes through).

Applied to the two nodes that actually carry `effects:[{type:GLASS}]` — the
"Recently:" pill `784:14026` and the "Enter Email" field `784:14022`. The cards do
**not** have glass (`effects: []`).

Figma panel values → implementation:

| Figma | value | maps to |
|---|---|---|
| Refraction | 80 → 0.8 | `scale_px = depth × refraction` |
| Depth | 100 px | clamped to `min(halfW,halfH)−1` = 17px (pill) / 25px (field) |
| Dispersion | 100 → 1.0 | Aave's spread: R=S(1+0.2c), G=S(1+0.1c), B=S |
| Frost | 4 px | `blur(2px)` — Figma radius halves into CSS |
| Light | −45° @ 80% | the specular rim |

Depth is effectively saturated here: 100, 40 and 20 all clamp to 17 on a 36px-tall
pill and render identically (`shots/glass-depths.png`), so Figma's 100 is safe.

Two encodings that silently ruin this if you get them wrong, both handled:
`feDisplacementMap` shifts by `scale × (ch/255 − 0.5)`, so the scale **attribute**
must be `2 × peak_px`; and `color-interpolation-filters` must be `sRGB` or the
default linearRGB remaps neutral 128 and injects a constant phantom offset.

The specular rim was first measured off Figma's render (top .50, left .44,
right/bottom .27). Once real refraction was generated those two stacked and it
read too opaque — solved by rendering with the rim off to get the refraction-only
baseline and solving per edge for the residual. Median k = 0.69, so the rim is now
`.345 → .186`. Result: median 1.047× Figma across all eight edges.

**Browser support:** `backdrop-filter: url(#svg)` is Chromium-only. Safari and
Firefox accept the property and silently drop the SVG part, so they keep the
`blur()` and the rim and simply do not refract. Degrades on its own — the blur is
in the same declaration, so no feature detection is needed.

### Squircles
`cornerSmoothing` is not `border-radius`: a smoothed corner eats `(1+s) × radius`
along each edge. Validated against Figma's own SVG export — XOR mismatch was a
1-pixel AA fringe with **zero** strong-mismatch pixels, i.e. geometrically exact.
Per-element: cards 1.0, pill 1.0, field 1.0, favicon 0.0.

---

## The shader envelope (phase 2)

Ported from run 3 per `demon.md` §1. A bright, uneven, warm-white line rises up
the viewport and eats the hero from the bottom; below it is flat black floored
at `#141414`, above it is untouched hero, and the only thing blending the two is
a band of beige torn-paper crumbs on the boundary.

```
assets/js/scroll.js       SY — the page's single eased scroll value, + docTop()
assets/js/shader.js       DEFAULTS, the GLSL, and the driver
assets/img/bg-frame.jpg   the Figma 'bg' FRAME, overhang intact (see below)
tools/probe-shader.js     scrolls to #sy=N and reports what the driver publishes
```

**Every uniform is run 3's shipped value**, transcribed from `demon.md`'s
generated checksum (§1 d-gen) rather than the hand-written table, including the
post-`DEFAULTS` override `smoothScroll 1`. The fragment shader is verbatim,
black floor `0.078431` included.

### What differs from run 3, and why

**1. The front starts at the hero's bottom edge, not the 100vh line.** Run 3
normalised `raw` against the fold. Run 4's frame runs to design y=1200 against a
fold at 1080, so `raw` is normalised against `START = vh * 1200/1080`. At `p=0`
the front sits 120 design px below the fold, off-screen and drawing nothing.
`base` is **not** renormalised — it is the front's real canvas row and stays
welded to `.sec2`'s top edge, `HERO_GAP() = partDown * 2.5 = 290` design px
above it. Both derive from `frontY`, so the creep taper, the jump sawtooth and
the lead/lag stay in step with the visible boundary exactly as in run 3.

**2. #env paints ABOVE section 2.** Run 3 put the canvas underneath so the next
section's top edge would clip it — there, the clip was the seam-hider. Here that
is exactly backwards: section 2 has content of its own now, and letting it paint
over the canvas meant its headline was readable while the hero was still only
half eaten. Above the section, the shader's black covers section 2 until the
envelope fades, so the section is **revealed by the effect finishing** rather
than arriving through the middle of it.

**2b. `fadeLen` is divided by 100 — a real bug in the verbatim run-3 driver.**
The parameter is documented in vh (the harness slider runs 0..80, and demon.md's
table says "vh for the shader to fade out once p=1") but the driver reads it as
a bare multiplier, `P.fadeLen * vh`, which at 34 asks for **36,720px** of travel
before alpha reaches 0. The envelope never finished fading in run 3 either — it
simply did not show, because section 2 painted over the canvas and hid whatever
it was still drawing. With the canvas on top it showed at once: section 2 sat
under a 92%-alpha black sheet. Divided by 100 it is what the units say,
34vh = 367px, and the fade completes. **This is the one place shader.js
knowingly departs from the verbatim driver.**

**3. The hero is not pinned.** `heroPar 0.20`: it travels up at 20% of the page
from the first pixel while `.sec2` rises at 100% and closes on it. Run 3's
`HERO_T()` hand-off is gone with the dwell it gated.

**3. The zoom-out is scoped to the contents of the Figma bg frame.** Not the
photo alone, not the whole composition — the `bg` FRAME (784:13579), which is
2291×1526 at (−302,−300) with `clipsContent: false`, i.e. deliberately larger
than the frame that clips it. It carries the photo (2131×1526) and the two
TV-screen overlay marks. The grid, the plus field and the content box hold their
size.

This needed a new asset. `bg.jpg` was the *hero frame* flattened to 1920×1200 —
the overhang was already cropped away, so shrinking it revealed background
instead of more image. `bg-frame.jpg` is the bg frame exported at its own size
with the overhang intact, and that overhang is what the zoom eats into.

The amount is geometry, not taste. The tightest overhang is the **right edge**,
1989 against a frame ending at 1920 — 69 design px. Scaling about the visible
frame centre (960,540) it reaches the frame at

```
s = (1920 - 960) / (1989 - 960) = 0.9329
```

so `HERO_ZOOM 0.06` lands at 0.940, just inside the floor. **Going further needs
a wider source, not a bigger number.**

### Two heights that are derived, not dialled in

`.hero` is `calc(100vh * var(--bg-overscan) + var(--hero-gap))` = **1490px** at
1080. That is forced: `frontY(0)` is `heroHeight − HERO_GAP`, and it has to land
exactly on `START` for the envelope to open at `raw = 0`. The two terms live in
different spaces on purpose — `--bg-overscan` is height-driven because the fold
is, `--hero-gap` is width-driven because `HERO_GAP()` scales by
`clientWidth/1920` — and the CSS mixes them precisely because the JS does.

`.hero__panel` is **1200 design px, not 100vh**. Since the panel drifts up, its
bottom edge rises into shot and bare `.hero` shows below it. At 100vh that edge
started on the fold, immediately outran the front, and opened a growing strip of
flat `#141414` under the hero with a hard horizontal line on top — made worse by
`.hero__grid` anchoring its last row flush to it. At 1200 the edge starts where
the front starts, and since the front descends at 1× scroll while the edge only
rises at 0.2×, **the front is at or above it at every scroll position**, so the
edge is always under the shader's own black. Measured before and after at
`sy=60`: a flat `[20,20,20]` band with a hard step, then image content to
y=1079 and no step at all.

Children measured against the fold are pinned to `100vh` explicitly rather than
to `100%` of the taller panel: `.hero__content`, `.hero__grid`, `.hero__plus`,
`.hero__scrim` (`top: calc(100vh - 278px)`, = design y 802) and `.vhline`.

### Section 2's travel — one clock, one scroll, one boundary

It **rises with the shader**, at its own speed, visible the whole way. The hero's
height was already derived so that section 2's top sits exactly `HERO_GAP` below
the front at scroll 0, so leaving it alone *is* the weld: it climbs in lockstep
with the boundary eating the hero. Only once its top lands on the screen top
does it slow to **0.60**.

**It never covers the effect because it has no fill.** `background: transparent`
is what stops it overtaking the shader, not stacking order — behind it is either
the shader's own `#141414` while the envelope runs or the body's identical
`#141414` afterwards, and its whole box is always at least `HERO_GAP` below the
front, so what shows through is always devoured black and never live hero.
Lifting `#env` above the section instead was tried and is worse: the black then
covers the section and nothing in it can be seen until the fade finishes.

**The frame is `position: fixed`, exactly like `.hero__panel`, and for exactly
the same reason.** This is where the judder came from and it is worth recording
in full:

| arrangement | result |
|---|---|
| in flow + transform from `SY` | visual position carries `(SY − scrollY)`, the easing lag, changing every frame. **Measured 204px of movement on a jump.** The failure `scroll.js` says cannot be tuned out |
| in flow + transform from raw `scrollY` | shrinks the error but does not remove it — the write still lands a frame after the compositor has already moved the element |
| **pinned + position written from `SY`** | the element does not move with the document at all, so the transform is not a correction against native scroll, it **is** the whole position |

Verified by residual rather than by eye: sampling `SY` and the frame's visual top
together across a hard jump and a fast 55px/frame drag, the position matched
`f(SY)` alone to **0.000px over 40 samples**, including where `scrollY` and `SY`
were 41px apart. One clock for the hero's creep, the shader front and this.

`--sec2-y` is therefore an absolute viewport position, not a delta, and is
written through `SY.sub` — the integration point `scroll.js` exists to provide:
every frame while the eased value moves, once immediately, and it stops when the
page settles.

**Total document 3907px at 1080.** `.offerings` is now a plain spacer:
`100vh` to arrive in, plus `802 / 0.6 = 1337` of runway for the landed phase.

### One boundary, nothing overlapping

At `scrollY = offTopDoc` (1490 at 1080) everything happens at once — the
envelope has finished, the hero is hidden, section 2's top lands on the screen
top, its speed switches, and the canvas **retires**: the rAF loop stops and
`#env` is set `display: none`. Past that point there is no pixel of it that can
be seen again, and keeping it alive would clear and re-upload 24 uniform vectors
a frame to draw nothing, over a full-viewport composited layer. A single
comparison on scroll revives it on the way back up.

That alignment is *derived*, not tuned. Once `raw` hits 1 the front still has
exactly `HERO_GAP` left to travel before the section lands, so the fade is spent
over that distance and `alpha` reaches 0 on the same frame the section arrives.
`P.fadeLen` is no longer read — see the note in the driver for why it was
unusable as shipped.

### The scroll budget

At a 1080px viewport: doc 8227, max scroll 7147, envelope over 0..1200.

| scroll | raw | `--hero-dark` | `--hero-zoom` | drift |
|---|---|---|---|---|
| 0 | 0 | 0 | 1.000 | 0 |
| 300 | 0.25 | 0.155 | 0.985 | −60 |
| 800 | 0.667 | 0.413 | 0.960 | −160 |
| 1200 | 1.00 | 0.620 | 0.940 | −240 |
| 1490 | 1.00 | 0.620 | 0.940 | −298 |

The hero is set `data-off` at **raw = 1**, not when the canvas has finished
fading. At raw=1 the shader's black covers the viewport so hiding it is
invisible — but waiting for alpha would let the darkened hero surface back
through the fade instead of the section behind it.

---

## Section 2 — "offerings" (Figma 851:15112)

1920x1080, `clipsContent: true`, fill `#141414` — the same black the shader
floors to, which is why the hand-off is seamless. Column **1400, centred**
(x 260..1660). Built: the construction lines, the text and the vectors. **The
asset** (`Frame 2085667846`, the big glass form bottom-left) **is deliberately
not built yet.**

```
assets/css/offerings.css     layout, type, the opacity field
assets/js/offerings.js       generates the construction, runs the animation
assets/img/icons/*.svg       plant, arrow-download, pinpaper-cross (exported)
tools/probe-sec2*.js         geometry / animation-state probes
```

Retargeted from `820:14438` to **`851:15112`**: the frame grew from 802 to
1080 and every child moved down by exactly **201px**. x is untouched, the column
is still 1400 centred, and the construction geometry is identical — Figma has
since wrapped the four arcs in a `Union`, which is the same single curve this
already drew.

### The construction is generated from the math, not traced

Reading the four arc vectors out of the file showed what they actually are: a
**Fibonacci square tiling — 200, 320, 520, 840** (each the sum of the two before
it), which packs naturally into **1360 x 840**, stretched horizontally by
**1400/1360 = 35/34** to fill the column.

The interesting part is how the stretch was absorbed. The circles were **not**
squashed into ellipses. Each arc is a **true quarter circle of radius N** plus a
short **straight segment of length N/34** making up the difference — which is
why arc 5's box is 205.88 wide against a 200 radius and arc 8's is 864.71
against 840: `200/34 = 5.88` and `840/34 = 24.71`, exactly. All four chain
end-to-end into one continuous spiral from (1400,0) inward to (535.294,200).

Verified against the `strokeGeometry` the REST API returns for `820:14443` — the
centreline of every arc matches to 3 decimal places.

**The plus marks are computed, not transcribed.** The file places five by hand,
and every one of them sits where two construction lines cross. So rather than
copying those five, the rule is derived: take every edge of every construction
rectangle, intersect all the horizontals against all the verticals, and mark
each crossing. That recovers **all five of the file's own marks** — the check
that the rule is the right one — and finds **ten more**, for fifteen in total.
Dedupe is 3px, because the rectangles are drawn at round numbers a pixel apart
in places (535 against 536) and two marks a pixel apart read as one smudge.

They live in their own group, outside the opacity field: in the file they are
`#D9D9D9` at full strength, not construction lines, and leaving them inside the
mask sank them to 8% and all but erased them.

The four construction **rectangles are not the arc squares**: the designer drew
them at round numbers (335/200/865/641/536/505) beside the exact ones
(329.41/205.88/864.71/535.29). Both are in the file and both are visible, so
both are reproduced literally rather than reconciled. Figma strokes them
`INSIDE`, so each is inset half a pixel to put the centreline where Figma puts
the stroke. The 6x6 corner marks are the **same union path the hero tiles**
across its plus field, at the same size and the same `#D9D9D9`.

### The file changed under us: `Line 278` and the fading strokes

Pulled fresh from `851:15112` after the section was built (the cached
`ref/file-full.json` predates it, which is how the diff was made). Two changes,
both saying the same thing — the construction now **fades out as it rises behind
the headline**:

| | before | now |
|---|---|---|
| `Rectangle 869555626`, the big dashed frame | opacity 0.20, stroke SOLID white | opacity **0.30**, stroke **GRADIENT_LINEAR** white 0 -> white 1, fading to transparent upward |
| `Line 278` (868:15180) | did not exist | a vertical 4/6 dashed line at frame x=795, y -50..443, opacity 0.30, with the same upward fade |

Both gradients were read off `gradientHandlePositions` rather than by eye. The
rect's alpha-0 point is `0.16927 x 576 = 97.5` down from its own top edge, so
frame y -39.5; the line is stored rotated -90deg with size (493,0), so its own
u axis runs bottom-to-top and `0.91278 x 493 = 450` up from the bottom puts
alpha 0 at frame y -7 — meaning the top 43px of that node's box is simply
invisible, and the visible line runs y -7..443.

x=795 is column 535, the seam between the 200 and the 865 rectangle. The line is
authored bottom-to-top here so its draw-on wipe grows UP out of the construction
into its own fade, rather than starting life in the invisible end.

**Two masks on one element.** Neither of these can be drawn with
`stroke-dashoffset` — that channel already carries the dash pattern — so each
gets a reveal mask, a fat stroked copy dash-animated to wipe it in. But they
also need the vertical fade, and an element takes only one `mask` attribute. So
they nest: the fade on a wrapping `<g>`, the reveal on the path inside it. SVG
multiplies the two, which is exactly right — the wipe runs, and whatever it has
revealed is then faded by height.

**The opacity field had to be rescaled, and that is one change not two.** The
file used to stroke everything at 20%; it now puts these two at 30% while the
rectangles and arcs stay at 20%. The field is a mask and a mask cannot exceed 1,
so it could not simply be pushed above the brightest element — instead the field
went up 1.5x to .30/.075/.36 and every solid line now carries
`stroke-opacity: .6667` to cancel it. Net effect on the solids: nothing.
`.30 x .6667 = .20` drawing, `.075 x .6667 = .05` resting, `.36 x .6667 = .24`
under the cursor — the same three values as before, to the digit. Confirmed
against Figma's own render: with the field flattened to the file's levels
(`tools/probe-cons-flat.js`, which also kills the draw glow and the spotlight,
both deliberate deviations) the solid rect lines measure **0.93-0.99 of Figma**.

`Line 278` lands on the file's coordinates exactly — `tools/probe-cons.js`
reports screen x 795.0 and y -50..443 against Figma's 795 / -50..443. It renders
across TWO pixel columns at half intensity each on a 1x display, and that is
correct rather than a bug: the stroke is `CENTER`-aligned on an integer
coordinate, so its 1px width genuinely straddles the pixel boundary. Summed
across both columns the ink matches Figma within 1.06-1.25x, and on any 2x
display it resolves crisp — which is exactly how Figma's own render was made.

### The animation

Trigger, not scrub — an `IntersectionObserver`, then it runs on its own clock.

| | |
|---|---|
| trigger | fires once **40% of section 2's own content column** is on screen — 321px of `.offerings__col`'s 802, i.e. its top at viewport y `vh - 321` (759 at 1080), i.e. **scroll 731**. The column, not the section, because the section is a spacer whose ratio could never reach 0.4 against a 100vh viewport — and not the *frame* either, which is now the 3240px shared stage. See below |
| draw-on | `stroke-dashoffset` per stroke, staggered so each starts well before the one before it lands. Rects 1100ms from +140ms at 115ms apart; the spiral 2200ms from +620ms |
| while drawing | **20%** (the file's own value) with a `drop-shadow` glow |
| once settled | **5%** |
| cursor | a radial spotlight the pointer carries, lifting lines to **24%** |
| reset | **none — once per session.** The observer disconnects on the first play and there is no rewind path. It used to rewind once the block was fully out of view and replay from zero on the way back; removed by request |

**The trigger broke when the frame became the stage, and this is how.** The
test was an intersection **area ratio** — `intersectionRatio >= 0.4` against
`.offerings__frame`. That was right while the frame WAS section 2's box at 802px.
The frame then grew to 1080, and then to **3240** when it became the shared stage
carrying work and studio (the SEAM note in work.css). An area ratio is a fraction
of *the target's own size*, so 0.4 of 3240px is 1296px of viewport — more than
there is. Measured: the ratio tops out at **0.333** at a 1080 viewport, the
threshold was never crossed, and **the construction never drew at all**. Above
~1296px of viewport it does cross, but only once the section has fully arrived
and is being carried off — measured at **scroll 1800 on a 1440 viewport**,
against the 731 it wants, which is the "starts late, then leaves" that reported
it.

The fix is the target and the shape of the rule, not the number. `.offerings__col`
is still exactly 802 tall and measures at **offset 0 inside the frame**, so its
top IS section 2's top; and the rule is now stated **vertically** — the root's
bottom edge is shrunk by `0.4 * the box's own height`, so "intersects at all"
means exactly "40% of it is on screen". That cannot drift again if the stage
grows a fifth section, and it does not weaken on a window narrower than the 1400
column the way an area ratio would. Verified at three viewport heights: it fires
with the column's top at 473/753/1112 against a predicted 479/759/1119.

**One thing downstream had to be held still.** `work.js` gated section 3's
landing on `headY <= vh && (s2 || raw >= 1)`, where `s2` is section 2 having
settled. Read as written that is not a guard, it is a permissive OR — and it had
never once been exercised, because `is-settled` never appeared. Every landing
this section was tuned against ran on `raw >= 1`. Repairing section 2 made `s2`
true at scroll ~1800 and pulled section 3 **800px earlier**, 3300 to 2500, which
nothing asked for. The term is gone and the rule is the one that has always
actually run; `s2` is still read and still logged in `LANDLOG`. Section 3 lands
at scroll 3300, `SY` 3293, before and after — the same numbers.

**The spiral is one path.** Figma stores the four arcs as separate vectors, but
their endpoints chain — 840 ends where 520 begins, 520 and 320 share a point,
320's tail runs into 200's. Emitted as a single `d` so it draws as one
continuous curve from (1400,0) inward instead of four pieces appearing
separately. Closing the chain needs the 320 arc reversed (Figma runs it 320->0,
the spiral needs 0->320) which flips its sweep flag. Its `getTotalLength()` is
**3008.8**, exactly the sum of the four separate arcs (1344.4 + 832.2 + 512.1 +
320.1) — the merge loses nothing.

**The plus marks needed a wrapper, not a transform.** `.cons__cross` carries a
CSS `transform` for its pop-in scale, and a CSS transform **overrides the SVG
`transform` attribute outright** rather than composing with it — so with the
translate on the same element, all fifteen marks collapsed onto the origin and
only one was ever visible. The translate lives on a wrapping `<g>` now: two
elements, one transform each.

### The type reveal

`assets/js/textreveal.js`. Built from `text reveal.mp4` — a screen recording of
Immersive Garden's site — dissected frame by frame rather than eyeballed.
`tools/vid-mask.html` is that dissection: it registers each frame against the
fully-revealed one (the clip smooth-scrolls throughout, so every frame sits at a
different y; dy is solved by correlating row-ink profiles) and divides ink-now
by ink-when-finished per pixel. That ratio **is** the reference's alpha mask.
`shots/tr-ref-mask.png` is the heat map, `shots/tr-ref-zoom.png` the 4x.

| measured | consequence |
|---|---|
| the boundary cuts **through** glyphs — the 4x zoom shows a left-bright/right-dark ramp inside a single `e` | a per-pixel mask, **not** a per-character opacity stagger |
| alpha is **not monotonic in x** — patches ignite ahead of the front, holes linger behind (line 2 at 2.567s reads `-###.    :    ..`) | a static 2D field displacing a threshold. This is the "chunks" |
| mean alpha .06 .14 .21 .36 .45 .51 .69 .78 at even 66ms steps | progress against time is very nearly **linear** |
| glyphs identical between registered frames | alpha only. Nothing moves, nothing blurs |

So `alpha(x,y,t) = soak( clamp( (p(1+E) - order(x,y)) / E ) )`, with `order` a
static greyscale texture and `p` the only animated quantity.

**The field.** A single fbm gives round, soapy blobs and reads as a gradient
wipe. Ink on paper does four specific things and each is its own term:

| | what it is | how it is produced |
|---|---|---|
| fingering | a wet front in a porous medium breaks into lobes (Saffman-Taylor) | **domain warping** — the field is sampled at (x,y) displaced by a second noise field (iq's warped fbm). This bends chunk boundaries into lobes and inlets instead of circles |
| fiber-following | ink wicks along fibres, so tendrils run with the flow | **anisotropic sampling** — every octave carries its own cellX and cellY |
| feathering | the wet edge is ragged at the paper's grain, not smooth | a **ridged** octave (1-abs(2n-1) creases noise into veins) plus a fine octave at stroke scale |
| soak | ink arrives faint and then darkens; it does not fade up linearly | **not spatial at all** — a second `feComponentTransfer`, `type="table"`, holding three quarters of the band under alpha 0.3 and then snapping |

Three things had to be right and two of them were wrong first, so they are worth
stating plainly:

- **An amplitude only means anything divided by `edge`.** That ratio is how much
  alpha an octave can swing. Under 1 it cannot cross the transition band at all.
  The first pass had every octave under 1 and produced a smooth gradient wipe
  with no chunks whatsoever.
- **Value-noise fbm never spans its nominal 0..1**, so every amplitude quietly
  did about half what it said. Each octave is now normalised to its own measured
  range before its amplitude is applied, which makes the knobs honest.
- **Cells must be anisotropic.** Our sentences are single 56px lines, so only a
  1-D slice through the field is ever visible. With an isotropic cell the field
  is near-constant over a line's height and the mask edge comes out as a
  straight vertical wall; a cellY well under the line height is what makes the
  edge cut glyphs at different heights, which is the reference's signature.
  cellX/width near 0.15 is the reference's own proportion, and puts 6-7 lobes
  across a line rather than 3.

A wide band plus the back-loaded table is the bleed: a long faint mottled fringe
creeping ahead of a near-solid core. `type="gamma"` was tried there first — it
dims the fringe but cannot hold it flat and then break, so it still reads as a
plain opacity fade.

**How it is applied without giving up real DOM text.** The texture goes into an
SVG `<mask>` as an `<image>` and the threshold is an `feComponentTransfer` over
it: `slope = -1/E`, `intercept = p(1+E)/E`. Animating the whole reveal is two
attribute writes per sentence per frame. The text stays real DOM text —
selectable, in flow, in its own faces — with no rasterisation, no canvas double
and no font re-embedding, which is what sank all three earlier attempts.

Each sentence carries its **own** texture at 1:1, sized to its own box. Two
reasons, both load-bearing: the grain octave is at stroke scale and a texture
stretched over the whole 1400x802 column could not resolve it, and each sentence
needs its own local ramp so it performs a complete fill of *itself* rather than
catching a slice of one column-wide sweep. The noise is still sampled in COLUMN
coordinates, so no two sentences get the same pattern of chunks. Each is
normalised over its own in-box texels; normalising over anything larger wastes
the ends of the clock, because the field's extremes land outside the type.

**The stagger** is one timeline in ms, of length `(N-1)*stagger + inMs`, run
forward at rate 1 and backward at whatever rate empties it in `outMs`. Sentence
*i* reads it `stagger` later than sentence *i-1*. That makes the stagger
inherent rather than four timers to keep in sync, lets an interrupt reverse from
wherever it stands, and makes the rewind drain bottom-up in the order the fill
arrived. Shipped: 2200ms a sentence, 470ms apart, 3760ms end to end.

**Trigger, not scrub.** Two `IntersectionObserver`s on the headline at -25% and
-8% bottom `rootMargin`; the 17vh between them is the hysteresis. Fractions of
the viewport deliberately — the construction triggers on `.offerings__frame`'s
`intersectionRatio`, which works there but could not work here, because that
frame is 1080px and fixed so its ratio tops out at `vh/1080`: on a viewport
under ~675px tall it could never reach a 0.45 threshold and the reveal would
simply never fire.

The observers only **wake** the module; the decision is made by re-reading the
anchor's live geometry. Driving the state straight off the entries is a real bug
and it bit: the two observers deliver independently, so the stale
`!isIntersecting` entry from before the fill can arrive *after* the fill has
started, flip the flag, and leave the genuine exit later with nothing to do —
the reveal fills and then never drains. Reading live geometry cannot get out of
order. It also gets "leaving upward is not a reverse" for free: once the
headline is off the top its `top` is negative, which satisfies the fill test and
fails the drain test, so scrolling on past the section leaves the type filled
rather than draining it on the way out.

Cost, headless SwiftShader at dpr 1, measured at ONE scroll position with the
shader already retired so nothing else varies: **+0.9ms/frame median** with all
four sentences mid-transition at once (18.2 against 17.3). Chrome caches the
filter result while the attributes hold still, so a finished reveal is free. An
earlier figure of +14.5ms was taken across two different scroll positions and
was really the shader, not the mask.

Verified: `tools/probe-tr.js` parks the timeline at any fraction, takes tuning
knobs straight off the URL hash, and reports the geometry each mask was built
with (every offset matches its Figma coordinate — lede 0,322; head 0,389; note
705,668); `tools/probe-tr-field.js` draws the order field and the masks it
produces with no text in the way, which is the only way to tell a weak field
from a strong one that the soak curve is crushing; `tools/probe-tr-run.js`
scrolls it and confirms fill 0->1, drain 1->0 and re-fire;
`tools/probe-tr-cost.js` isolates the cost; `tools/probe-tr-mid.js` freezes it
mid-run at a real scroll position. `shots/tr-sweep.png`, `shots/tr-live.png`.

Two encodings that silently ruin this, both handled — one of them the same trap
the removed passes hit:

- `mask: url(#id)` is the **shorthand**, not `mask-image` — Chrome ignores an
  SVG `<mask>` reference given to `mask-image` alone, looks for an image, finds
  none, and renders the element unmasked.
- `color-interpolation-filters` must be **sRGB**. The default linearRGB remaps
  the texture before the transfer sees it and bends the ramp.

#### The three passes this replaced

An SVG `feTurbulence` blot, then a single WebGL front sweeping left to right,
then ink-drop blobs clipped to the glyphs by a coverage texture rasterised out
of the DOM. All three were pulled by instruction, not because they failed. One
finding from that work still bounds what is possible here: an SVG `<mask>`
holding a `<foreignObject>` clone of the text **renders nothing** in Chrome and
masks the element away entirely, and serialising the text to an SVG data URL
needs the whole 167KB of base64 font inlined before an `<img>` will render it.
Exact glyph coverage has to be rasterised from the DOM's own per-character
`Range` rects — which is exactly the cost the mask-plus-threshold route avoids.

---

## Performance

The shader was the whole cost. Measured frame times, headless SwiftShader at
dpr 1 — absolute numbers are far worse than a real GPU, but the ratio is the
signal:

| phase | before | after |
|---|---|---|
| envelope running | **82.5ms** | **19.9ms** |
| retired, section 2 alone | 7.0ms | **7.5ms** |

Section 2 — its SVG, the masks, the reveal filters, the cursor spotlight — was
never the problem: it all fits inside that 7ms floor.

Three changes, in ascending order of what they bought:

**1. Skip work that was already being multiplied away.** The particle envelope
does not depend on the seed loops, but was computed after them, and everything
the loops produce is multiplied by it. Hoisting it lets both loops sit behind an
`if (env > 0.0)`. The crumb band is roughly 430px of a 1080px viewport, so about
60% of pixels were paying 18 seed evaluations each to contribute nothing. Layer
2 is skipped outright when `partAmount2` is 0, which is the shipped value —
`demon.md` flags that it "still costs its full 3x3 kernel loop". **Output
identical by construction.** 82.5 -> 51ms.

**2. Bake the screen-space fields.** Three of the four `devField()` calls depend
on nothing but where the pixel is — the resistance field the front is
thresholded against, and the two reach fields. They are rendered once into an
RGB texture whenever the canvas resizes and sampled instead: 48 of ~70 noise
evaluations per pixel become one fetch. Half-float where the extension exists,
because the r channel is multiplied by `devAmp` (345) and 8 bits would quantise
the boundary into 1.35px terraces. The only thing given up is `devDrift`, which
`demon.md` argues should have been 0 anyway — "the front moves, the field must
not". 51 -> 43ms.

**3. The silhouette is a per-column value, so compute it per column.** Every
term that warps the front — the fbm ridge, the sway, the lead/lag differential
and its taper, the leaping cells, the fine tear — is a function of x and two
per-frame scalars. Not one reads the pixel's y. They cost ~25 noise lookups on
every pixel of a column for an answer identical all the way down. They now
render into a texture **one texel wide per column** and are tapped once: ~2000
evaluations a frame instead of ~2 million. `fbm()`, `hash11()` and `lagAt()`
left the fragment shader entirely — the bias pass is their only caller. 43 ->
21ms.

All three are the same idea the code already used for the falloff curve, which
run 3 put in a 256x1 LUT rather than Newton-solving a bezier per pixel.

### A latent bug the optimisation exposed

`raw` was **1.3e-5 at scroll 0**, not 0. `START` is a design figure
(`100vh x 1200/1080`) while `frontY` comes off a laid-out box, and the two
cannot agree to the bit — `--bg-overscan` is 1.111111 to six digits and layout
rounds to 1/64px, so the hero measures 1489.984 where the arithmetic says 1490.

That sounds harmless and is not. `creepTaper` is 0.05, and `pow(4p(1-p), 0.05)`
is already **0.607** at p = 1e-5 — the taper is essentially fully on, lead and
lag come up to 60% strength instantly, the boundary warps by hundreds of pixels,
and crumbs render across the hero before you have scrolled at all. It had been
latent since the envelope was built and only became visible once the field was
baked. Guarded now on half a pixel of actual front travel: far below anything
that can be seen, far above the sub-pixel the layout is uncertain by.

---

### Fidelity

Diffed against Figma's own render of `820:14438`, with the un-built asset region
and the text masked out, and the construction forced to Figma's 20% so the
comparison measures geometry rather than the 12% resting state:

**0.015% of construction-line pixels differ by more than 40; mean delta 0.074.**

Every box measures exact: column (260,0) 1400x802, lede (260,121) 1265x56, head
(260,188) 1105x56, pill (442,394) 172x38, note (965,424) 533x152, pin
(965,424) 32x32. The plant wrapper lands at x=1227 against Figma's 1228 — the
headline text rasterises 1px narrower and the flex gap carries it.

Text differs more than the lines do (worst clusters are the Scholar 32px block
and the headline), which is the same Chrome-rasteriser signature already
recorded for the hero, not a placement error.

---

## PARKED — the asset, and the plan to finish it

The asset is built, tuned and **hidden**: `.glasset__l { display: none }` at the
foot of offerings.css, and the tuner's `<script>` commented out in index.html.
Delete that one rule and un-comment that one line to bring both back. Nothing
else is disabled, and the shipped values are in the markup.

### Why it is parked

It costs **~110ms a frame**. Profiled, not guessed:

| | cost |
|---|---|
| page without it | 27.7ms |
| the lens | +31.6ms |
| the two blooms, in-filter | +78ms |

A `backdrop-filter` re-samples the page every frame and cannot cache, and every
primitive after the displacement chain is another full-region pass. That is the
whole story — box size and dispersion passes are ~10-19ms each, noise against it.

### What was tried, and why it was backed out

Baking the blooms out of the filter into additive CSS layers **worked on cost** —
137ms to 55ms, with the wide bloom dropping from 85ms to 4ms. It was reverted
because it did not hold the look: a baked glow blurs the silhouette, where the
in-filter one blurs the bright refracted TEXT behind the ring. Measured on the
band, that is the difference between the type being obliterated and the type
reading through — the one thing that was a hard no. The optimisation is only
free where the backdrop is dark; over the headline it is not.

That result is the argument for D rather than against optimising: the cheap
routes all trade away the same thing.

### D — move the asset into the WebGL pipeline

`shader.js` already runs a full WebGL2 pipeline on this page (the devour front),
so the context, the scroll clock and the render loop all exist. The asset
becomes a second pass in it.

**Why it fixes the cost.** The client's own observation is the key: section 2's
content barely changes, so re-sampling it 60x a second is the waste. In WebGL we
capture it ONCE into a texture and every frame just sample that texture through
the displacement. No backdrop re-read, no filter graph, no full-region passes.
Expect **1-2ms**, and nothing has to be given up — the blooms can bloom the real
refracted text because it is all in the same shader.

**The pieces, in order:**

1. **Get section 2's content into a texture.** The hard part, and worth solving
   first. It is type in three custom faces, an SVG construction, and two icons.
   Options, cheapest first:
   - Render the construction + type to a 2D canvas with the same geometry the
     DOM uses (offerings.js already generates the construction from math, and
     the type metrics are known), upload as a texture. Deterministic, no DOM
     capture, but the type has to be drawn twice — once in DOM, once in canvas.
   - Or draw section 2 ENTIRELY in WebGL and drop the DOM copy. Cleaner, loses
     selectable text and the existing text-reveal implementation.
   - Re-upload only when the reveal or the construction animation changes state,
     not per frame.

2. **Port the lens.** The displacement field is already a baked texture
   (`buildMapPath`); sample it in the fragment shader and offset the lookup.
   The three colour passes become three taps of one texture — nearly free in a
   shader, where in SVG they are three full passes.

3. **Port the blooms.** Two Gaussians, separable, at quarter resolution — this
   is what GPUs are for. Additive with the exact `.8` and the file's radii, and
   they bloom the refraction properly because the refracted image is right there
   in the pipeline.

4. **Port the rim.** The emboss is `shape minus shape-offset-along-the-light`;
   in a shader that is two texture taps and a subtract, with the light vector
   passed as a uniform so it stays screen-fixed for free (no counter-rotation
   trick needed).

5. **Keep the driver.** Position and rotation stay in offerings.js and are
   passed in as uniforms. The verified geometry does not change: centre
   (521.5, 613.5) at rotation 0, eye on the button, 1.5x of the section's speed.

**Estimate:** a day. Step 1 is most of it.

### What must still be true afterwards

These are verified today and should be re-checked after the port:

- shape box at **(225.99, 317.98)** against Figma's (226, 318)
- eye on the Get manifesto button, **dx -1.45 / dy +1.34** (Figma's own slop)
- storyboard keyframe reproduced: **-135.019 deg, centre 1279.99, bbox 835.80**
- scroll ratio **1.5000** in both the arriving and the LANDED phase
- the hero unchanged, **0% of pixels differing by more than 8**
- nothing legible showing through the ring where it crosses the type

---

---

## Section 3 — "work" (Figma 876:15298)

1920x1080, `clipsContent: true`, fill `#141414`. Column **1400, centred**
(x 260..1660) — the same column section 2 uses, and section 3's four verticals
are that column's own edges and its 235px end cells.

```
assets/css/work.css          layout, the device, the glass boxes, the chips
assets/js/work.js            the pin, the entrance, the items, the construction
assets/img/monitor.png       the television, 2147x1125 (Figma's RGBA copy)
assets/img/crt-grid.png      `image 989`, the LED dot matrix
assets/img/work/0[1-5].jpg   the five project shots (run 3's, unchanged)
assets/img/work/abacor.png   `image 11163`, the one brand mark the file supplies
assets/img/icons/work-mark.svg  876:15427, the mark on the screen
assets/img/icons/work-tick.svg  the scroller's tick
tools/probe-wk.js            every box against its Figma coordinate
tools/probe-wk2.js           layer-by-layer: rects, blends, filters
tools/probe-seam.js          what actually crosses the section 2/3 boundary
tools/probe-wkswitch.js      the item handover, parked anywhere in its gesture
tools/probe-tr3*.js          section 3's reveal: state, per-element, parked
tools/probe-wkperf.js        frame-time census across the section's phases
```

**Fidelity: 4.95% differing pixels, mean delta 6.74** against Figma's own render
(`shots/wk-diff-final.png`), with every box on its Figma coordinate to 0.1px.
The residual is almost entirely the LED grid's moire — a 1536x1024 dot
photograph downscaled to 1171x782 aliases differently than Figma's rasteriser
does it — plus the bloom under the screen. Both are texture, not geometry.

### The seam — section 2 and section 3 are one stage

The headline change, and the reason section 2's CSS moved at all. Both sections
were `position:fixed` 1080px frames with `overflow:hidden`. Three things the
design needs cross that boundary and could not:

| | authored | cut at |
|---|---|---|
| section 2's construction | runs to frame y **1279** (the 536x505 rectangle's bottom edge, and the spiral with it) | 1080 |
| section 3's four verticals | y **-441..1521**, i.e. 441px above its own top edge | 0 |
| section 3's screen bloom | a 271 blur on a plate starting at y 163, reaching ~108px above the frame | 0 |

Rather than punch three holes in two clips, the two frames became **one**.
`.offerings__frame` is now a **2160px stage**: section 2 at y 0..1080, section 3
at y 1080..2160, and the only clip left is the stage's own — at the top of
section 2 and the bottom of section 3, which is where the design wants one.
`.work__col`'s `top:1080px` is the entire offset. Nothing else in section 2
changed, and `tools/probe-seam.js` reports all three crossings live: the
construction **crosses down 199px**, the verticals **cross up 441px**, the bloom
**crosses up 934px**.

One transform, one clock, one clip for both sections — which is also the only
arrangement `scroll.js` permits: the stage is pinned, so `--sec2-y` is not a
correction against native scroll, it *is* the whole position.

Verified as a non-regression rather than assumed: against the pre-change shot,
section 2 is **0.00-0.10% different above y=700** and the difference ramps to
87% only in the bottom band — which is section 3's bloom coming through the
open seam, and is the change itself. The hero is **0.10% / mean 1.28**, i.e.
antialiasing.

### The pin, and the one number that was wrong

`window.WORK_PIN` is published by work.js and `offerings.js` clamps the stage's
position through it. With work.js absent it is the identity and the travel is
exactly what it was.

`pinT` — where we are inside the pin — is measured in **scroll pixels, not stage
pixels**. That distinction is not cosmetic and it cost a debugging pass: the
stage travels at `LANDED = 0.60`, so a `pinT` derived from the stage's own `v`
advances at 0.6 of the wheel and every budget in the file is silently 1/0.6
longer than it reads. Nothing moves during the pin, so its clock runs at the
scroll's. The release is still expressed against `LANDED` so `v` stays
continuous across the far end.

```
[ sec2 arrives 100vh ][ sec2 landed -> sec3 lands 1800px ][ PIN 0.8vh + 5 x 1.2vh ][ runway 1800px ]
                                                             ^ hard pin; the copy
                                                               and lines drift 0.01
```

**The television is nailed and the section is not.** Drifting the whole stage was
tried first — 0.04 (294px over the pin, a quarter of the screen above the fold
by item 5) and 0.01 (73px) — and both move the piece out of its own frame. What
ships instead is a **differential**: the stage is a hard pin, and `.wcons` and
`.work__content` carry a `translateY` of `parallax x pinT` on their own. The
device does not move at all while five transitions play in front of it; the
lines and the copy creep up at 1% of the wheel behind it.

They move TOGETHER because they are one system — the horizontals are measured
off the content frame's own row boundaries, so anything that moves one has to
move the other or the lines come off their rows. Measured across the run:

| through the pin | the screen | the copy | the construction | item |
|---|---|---|---|---|
| 0.00 | 163 | 593 | 0 | 0 |
| 0.50 | **163** | 556 | -37 | 2 |
| 1.00 | **163** | 520 | **-73** | 5 |

The scroller does NOT drift, and the copy does, so the line-crossing test is
done in one space: `measureLines()` records each line's y with the parallax
added back, and `paintLines()` is handed `yLift + par`. Re-measuring every frame
would be twenty rect reads a frame for the same answer. `WORK_TUNE.parallax`.

**The pin is not a hard stop.** `drift` keeps the whole stage creeping upward at
4% of the wheel for the entire item run, so the composition is never nailed to
the viewport while five transitions play in front of it — the section reads as
still moving, slowly, rather than as a video in a frozen frame. It is a speed
and not a second animation: the release picks up from wherever the drift left
off, so `v` is continuous either side.

Measured across the run:

| through the pin | section 3's top | the screen | item |
|---|---|---|---|
| 0.0 | 0 | 163 .. 652 | 0 |
| 0.4 | -29 | 134 .. 622 | 1 |
| 0.8 | -59 | 104 .. 593 | 4 |
| 1.0 | **-73** | **90** .. 578 | 5 |

**0.01**, i.e. 73px over the 7344px pin. Enough that the section is visibly not
nailed down, and well inside the **0.0222** at which the top of the screen would
start leaving the fold before the last item — at 1.0 the screen still sits a
clear 90px below it. 0.04 was tried first and cost 294px, which put a quarter of
the screen above the top by item 5. `WORK_TUNE.drift`.

The 1800 is not a new number: section 2's spacer already runs `1080 / 0.60 =
1800` past its first viewport, so section 3 lands with nothing added. `.work`
supplies only the pin and the runway, and its height is written from the same
expression that drives the clamp so the two cannot drift.

### The device

Figma order inside `Frame 2085667936` is monitor -> screen glow -> screen, and
the glow paints **over** the monitor, which is right: a CRT's bloom spills onto
its own bezel.

**The monitor's fill carries image adjustments, and they are most of the look.**
876:15410's visible image fill has
`filters: { exposure: -0.98, contrast: 0.29, saturation: 0.19 }` — reported by
the REST API *inside the fill object*, with nothing in the node's `effects` to
show for it. A build that reads effects alone ships a bright silver television
against Figma's dark bronze one; measured, the chassis came out **3.2x too
bright**. Reproduced as `brightness(.365) contrast(1.545) saturate(1.19)`, the
two constants being a least-squares fit of the transfer curve between the source
PNG and Figma's render, sampled only where the asset is opaque and more than
760px from the screen centre so the bloom cannot contaminate it — 9 luminance
bins, **rms 2.8/255**.

The asset is **Figma's own copy** (imageRef `e02b43`), not
`monitor-asset/final/r3_FINAL.png`. They are the same picture to a mean delta of
1.03/255, but the local one is RGB with the black background baked in and
Figma's is RGBA with it cut out — drawn opaque, the television sits in a black
rectangle rather than on the section's `#141414`, which reads as a 1027px panel
edge across the bottom of the frame.

**Figma's blur radius is not CSS's.** `filter: blur(<len>)` sets the Gaussian's
*standard deviation*; Figma's `LAYER_BLUR` radius is about **two sigma**. Taken
literally the 271 plate reached ~800px past the screen and washed the whole
chassis warm. Every blur in this section is written as `figma / 2` for that
reason and no other.

**CSS applies `filter` BEFORE `clip-path`**, so a blur and a clip on one element
gives a blurred shape cut back to its own outline — the 271 bloom never left the
screen's box and the bezel stayed unlit. Measured: the chassis at x=300 came out
at exactly the veil's value with *zero* contribution from a plate that should
have been washing it. Each plate is two elements now: the inner one is the
shape, the outer blurs and blends what the inner drew.

**`image 989` is a CROP.** Its fill carries
`imageTransform [[0.7969,0,0.09457],[0,0.625,0.16152]]` — the source is a
photograph of a real LED panel complete with its mounting frame and a loom of
cables in the bottom right, and the crop is what removes them. Drawn whole, the
frame reads as a bright rectangle inside the picture and the cables as a blob in
the corner, which is exactly what the first build put on screen.

**The mask is `Vector 83` and it is permanent.** `isMask: true` in the file, and
it is not a rounded rectangle — a hand-drawn CRT bulge whose left edge bows out
14px at the top and whose bottom sags 1.5px in the middle. The same path is the
two bloom plates: one shape, three uses, so the lens, the mask and the bloom
cannot drift. Work items switch **inside** it and nothing in there ever draws
outside it.

### The glow is the average colour of what the screen is showing

It is, and it is a rule rather than a swatch:

1. sRGB -> linear light
2. gain the whole triple so its luminance reaches `Y* = 0.937` — a fixed
   exposure, which is what makes a bright screen bloom harder than a dim one
3. **clip to 1. The clip is the point:** it is what turns a saturated orange into
   amber, because red saturates first and the other two keep rising
4. back to sRGB, then **14% white** for the veiling glare

Neither constant is tuned by eye. They are solved against the file's own pair:
876:15298 fills `Vector 82`/`Vector 84` with **#FF9738**, and the screen it is
blooming off averages **#FE4808**. This rule maps that average to **#FF9638** —
one unit of green off Figma's own number — so the shipped section is the file,
and every other item follows the same physics instead of needing a second
hand-picked colour. `Ellipse 32`'s #FF8C2E is the same colour pulled 12% back
toward the average.

The five shots' averages are **baked**, because on `file://` a canvas readback
of a local image throws `SecurityError` and there is no way around it. Where the
page *is* served, `sample()` re-derives them from the decoded image and
overwrites the baked value — same numbers, but the data cannot go stale if a
shot is replaced.

The screen's own internal bloom (`rectangle glow`) takes the item's colour too.
876:15298 only ever draws the logo card, so its #FF5A27 -> #FF4F19 is that
card's own colour; screened at full strength over a photograph it stops being a
bloom and becomes an orange wash that takes the picture with it.

### The construction is generated from MEASURED geometry

Two arcs (6608px circles, `Ellipse 28`/`Ellipse 29`), four dashed verticals,
three full-bleed horizontals, and the plus lattice where they cross.

**The four verticals do not run the same length**, and the file was updated to
say so mid-build:

| | x | was | now |
|---|---|---|---|
| `Line 284` | 260 | -441 .. 1521 | **0 .. 1521** |
| `Line 286` | 1660 | -441 .. 1521 | **0 .. 1521** |
| `Line 283` | 495 | -441 .. 1521 | **773 .. 1521** |
| `Line 285` | 1425 | -441 .. 1521 | **774 .. 1521** |

The two column edges now start on the section's own top edge; the two inner ones
— the 235px end cells' inside edges — start at the SECOND row boundary. The 1px
between 773 and 774 is the file's own and it is one boundary, taken from the
measured row so an extra line of copy moves both with the horizontal they start
on.

**That change is what makes the plus lattice come out right.** Marking every
crossing used to put four marks on the head box's top edge where the file draws
two; now the inner verticals do not exist at y 593 at all, so the same rule
produces the file's own placement with no special case — 2 marks on that edge
and 4 on each of the three below, 14 in total. Figma's own 12 are all of them;
the extra two are where the inner verticals begin on `Line 280`, which are
genuine crossings. — the same 6x6 union path the hero tiles and section 2 marks its crossings
with.

The horizontals sit on the content frame's **real row boundaries, read off the
DOM**. That is the whole reason it is computed: every row is `min-height`, never
`height`, so an extra line of copy grows its box and the lines and their plus
marks travel with it. The plus lattice is every horizontal against every vertical
whose x it covers — the file's own twelve fall out of it, which is the check that
the rule is right, and the crossings it leaves unmarked get marked too.

The SVG is authored in **viewport pixels**, not design space: the horizontals are
full-bleed by instruction (Figma draws them 2192 wide against a 1920 frame,
already running off the artboard both sides) and a viewBox stretched to the
window would drag the verticals off the column with it.

#### It was not animating, and the numbers said it was

The draw-on ran for months of build time with **most of it invisible**, and the
flag reported success the whole way. Measured at three points into the gesture:

| | +250ms | +800ms | +2400ms |
|---|---|---|---|
| the four dashed verticals (their masks) | 1521 / 747 | 84 / 75 / 134 | 0 |
| **both arcs, both solid horizontals** | **0** | **0** | 0 |
| **all fourteen plus marks** | **scale(1)** | **scale(1)** | scale(1) |

Writing a from-state and then a to-state inside one `requestAnimationFrame` does
**not** reliably start a transition: both writes land in the same task, the
browser coalesces them into a single style recalculation, sees only the final
value and jumps to it. The dashed verticals were the exception only because
their strokes are freshly cloned elements whose first render IS the from-state.

`drawCons()` is two passes with a forced flush between them now — every
from-state written with `transition:none`, **one** `getBoundingClientRect()` read
to force the recalculation, then the transitions and to-states. One reflow for
the whole construction rather than one per stroke. Re-measured: solids
12433 -> 104 -> 0, masks 1521 -> 39 -> 0, marks scale 0 -> 1.043 (the bounce
overshoot) -> 1.

`WK.redraw()` replays it from wherever the page is standing, because the draw
fires once and runs 2.1s and otherwise the only way to watch it is to scroll
fast enough to be unable to look at it.

#### It runs on section 2's own numbers, not an approximation of them

Copied out of `offerings.js` rather than matched by eye, because "like section
2" is a specification and not a feeling:

| | section 2 | section 3 |
|---|---|---|
| stroke easing | `cubic-bezier(.22,.61,.36,1)` | same |
| the long stroke(s) | the spiral, 2200 | the two arcs, 2200 |
| the plus marks | 420ms on `cubic-bezier(.34,1.56,.64,1)` | 460ms, same curve |
| glow while drawing | `drop-shadow(0 0 6px rgba(255,255,255,.7))`, 800ms ease | same |
| settle | field .30 while drawing -> .075/.36 after, 700ms ease | **the same field, same three numbers** |
| `is-drawing` held until | `LAST + 60` | same |

**BOTH THE CONSTRUCTION AND THE COPY FIRE 40% INTO THE DEVICE'S OWN SETTLE.**
`DEV_MARK = 0.40` against `raw`, which is 0 at first contact and 1 where the
section lands — a fraction of the piece arriving rather than a scroll distance,
so it moves with the settle if the settle is ever retimed. Both used to wait for
`raw >= 1`, the end, which put them after the piece had completely stopped and
read as two things happening TO a static image instead of one arrival.

The construction carried a second term, `headY <= vh` — the glass box's top edge
reaching the bottom of the screen, nominally frame y 593. That was right while
the trigger was the END of the settle, because it is the tighter of the two. At
a 0.40 mark it is the LOOSER one and it binds instead: measured, it held the
draw-on to devP **0.6312** while the reveal went at **0.4039**, splitting one
event across a quarter of the settle. It is gone; `headY` is still read and still
logged in `LANDLOG`. Measured after: construction, reveal and `landed` all flip
on the same frame at devP **0.4036**, with the column top at viewport y ~793, so
the top ~290px of the construction is on screen as it starts.

**THE ORDER IS AUTHORED, not fallen into.** `strokes` is built arcs, verticals,
horizontals, and reading a delay straight off the index gave that order by
accident — with both arcs on an identical delay so they fired as one, and the
verticals starting *before* the arcs they are drawn inside. It assembled in no
particular order at all. Staged outward-in and structure-before-detail, which is
the principle `offerings.js` states for section 2:

| | delay | dur | |
|---|---|---|---|
| the two arcs | 0, 200 | 2200 | the widest and most ambient — they open the frame |
| the verticals | 520, 660, 800, 940 | 1500 | **outward-in**: 260, 1660, then 495, 1425 |
| the horizontals | 1060 .. 1450 | 1200 | top to bottom, the content assembling downward |
| the plus marks | 1780 + 55i | 460 | last, pinning the crossings the lines just made |

Every stroke gets its own duration as well: the verticals are the longest paths
in the section (1521 and 748 units) and the 1100 that suits a horizontal makes
them look hurried. Marks held to 1780 because the horizontals they sit on do not
finish until 2650, and a mark that lands before its own line has arrived reads
as a dot with nothing under it.

Verified by parking: at +400 the arcs are alone and already 200ms apart from
each other, at +900 the verticals join staggered, at +1500 the horizontals, at
+2200 the marks begin. Whole run 3015ms against section 2's 2890.

**One bug found by checking the tail rather than the head.** `LAST` was read back
out of the transition *string* with a regex — and `cubic-bezier(.22,.61,.36,1)`
has commas in it, so the pattern never matched, `LAST` stayed 0 and
`is-drawing` came off after **60ms**. The glow never appeared at all and the .30
settled to .20 before anything had finished drawing. Each entry carries its own
end time now. Measured after: glow at full .7 from 1000 to 2800, then
`is-drawing` off at 3015 and the strokes settling .30 -> .20 as it fades.

It ran on `140 + 90i` at `cubic-bezier(.22,1,.36,1)` before — a quintic at a
tighter pitch, which is a snappier curve AND a shorter queue, and it read as
fast because it was both. Whole run is ~2.9s now against ~1.6s.

**The settle is most of what was missing.** Section 2 does not merely draw its
lines, it draws them BRIGHT and lets them fall back, and that fall is what makes
a draw-on read as settling rather than as stopping.

This first reproduced it without section 2's gradient-field machinery, on the
grounds that the section had no other use for it: one `stroke-opacity`, .30 while
drawing and .20 at rest, .20 being 876:15298's own value for every stroke, so the
section settled ONTO its specification. **It now carries section 2's field
itself** — measured .30 flat while drawing, **.075 resting, .36 under the
cursor**, the same three numbers to the digit, plus the same radial spotlight the
pointer carries. That gives up the file's .20, deliberately: the two
constructions sit either side of an open seam and reading as one system beats
each matching its own node's stroke value.

Two details the port needed. The field is a mask on a **wrapping group**, not on
the strokes — the dashed ones already carry a per-element `mask` for their wipe
(`#wkm<i>`), and a second mask attribute would overwrite it, where nested masks
multiply, which is the compositing wanted. And section 2's extra `.6667`
cancelling factor is **not** ported: that exists because its file splits 30% and
20% across different strokes and a mask cannot exceed 1. This file strokes
everything the same, so the stops land directly.

**The arcs are drawn as their visible span, not as whole circles.** A 6608px
circle is 20758 units around and perhaps 2000 of them are ever in frame, so
animating a whole one spends 90% of the run off screen and snaps the visible
piece in during a sliver of the timeline. Cut to the frame they sweep across it
the way the spiral does. The sweep-flag differs between the two because one
bulges down and the other up — the lower runs 7 -> 6 -> 5 o'clock, which is
counter-clockwise on a y-down canvas, and the upper runs 11 -> 12 -> 1.

Verified by **pausing** it rather than by screenshotting it: CSS transitions are
real `Animation`s in Chrome, so `tools/probe-park.js` scrubs all 31 of them to
an exact point — the only way to capture a 2.9s one-shot when the screenshot
happens on its own schedule.

| parked at | the arcs | the masks | the marks |
|---|---|---|---|
| +500ms | 2032 (untouched) | 442 / 340 / 511 / 1464 | scale(0) |
| +1300ms | 639 | 0 / 1 / 6 / 40 | scale(0) |
| +2200ms | 65 | 0 | scale(1) |
| +3000ms | 0 | 0 | scale(1) |

#### What it waits for

Two conditions, and both are on other animations rather than on scroll position:

1. **Section 2's construction has settled.** `offerings.js` puts `is-settled` on
   `#offerings` when its own draw-on finishes, so this reads that rather than
   guessing at a duration — two sets of construction lines drawing themselves at
   once across a seam that is deliberately open reads as one confused system,
   not as two sections.
2. **The device is half settled** — `devP >= 0.5`. The piece has to be most of
   the way to being a television before lines start being drawn around it.

**The trigger is the glass headline box's own top edge reaching the bottom of
the screen** — and because `armCons()` holds every stroke at its full dash
offset from the moment it is built, "not yet" means genuinely not on screen
rather than merely not moving. The edge is READ, not assumed: that box is
`min-height`, so its top moves the moment the copy takes another line.

| section 3's top | the glass box's top | drawn | hidden |
|---|---|---|---|
| 1681 .. 540 | 2274 .. 1133 | no | **4/4 strokes, every mark at scale(0)** |
| **478** | **1071** — the fold | **yes** | — |

The fallback matters as much as the rule: if section 3 lands with section 2 still
unsettled — a deep link, or a jump that skips it — the lines draw anyway at
`devP >= 1`. A gate that can never open is worse than one that opens late.

Dashed strokes cannot use `stroke-dashoffset` — that channel already
carries the dash pattern — so each gets a reveal mask: a fat stroked copy of the
same path, dash-animated to wipe it in. The same arrangement `Line 278` needs in
section 2.

### The entrance — Figma's own prototype, scrubbed

`911:16041` draws the section twice with a **SMART_ANIMATE** between the frames,
and the whole move is in there:

| | |
|---|---|
| start | `911:15909` |
| rest | `911:16010` (identical to 876:15298) |
| duration | **2400ms** |
| easing | `CUSTOM_CUBIC_BEZIER` **(.14406779, .81355929, .25423729, .99152541)** |

Every layer in the start frame is the rest frame's times **1.16903**, and it
agrees to five figures four different ways: monitor 2509.8/2147, screen
1090.7/933, glow 1478.8/1265, the group itself 1906.6/1631. So it is a uniform
scale and nothing else — **no rotation**; both frames are axis-aligned.

The **fixed point** falls out of solving `p' = c + s(p - c)` for each layer's
centre: the screen wants `c_y = -15.68`, the monitor `-15.56`, the glow `-15.62`.
That is `Frame 2085667936`'s own top edge at frame y **-16**, and sure enough its
top edge is identical in both frames while its centre is not. The piece grows
from its own **top-centre**, which is why it reads as arriving rather than as
zooming: the top of the television stays put and everything below it swells
downward. `transform-origin: 50% -16px`.

**IT IS A SCRUB, and its window is derived rather than dialled in.** It opens at
first contact — the television's own top edge, POSED, touching the BOTTOM of the
screen — and closes when section 3's top lands on the TOP of the screen. Both
ends are things the layout already knows, so there is no duration anywhere in
this module: the piece is at 1.16903 the instant it appears and at 1 the instant
its section has arrived, and everything between is where the wheel is.

At **1912px** that window is the prototype's 2400ms at a normal scrolling speed,
which is the point — the file's number is honoured by the length of the gesture
rather than by a clock. Scrolling back retraces it, which a transition could
never do, and it is the rule the rest of the page already follows.

`transform` is written from `SY` every frame, and legally: `.work__dev` sits
inside the pinned stage, so it does not move with the document at all and there
is nothing for the write to race. **CSS `cubic-bezier()` is a transition
primitive**, so the file's curve is solved in JS instead — Newton-Raphson on x
with a bisection fallback, the shape Chrome's own solver uses.

**THE FILE'S CURVE IS NOT USED, and that is deliberate.** An easing function
maps TIME to progress; it exists to give a fixed-duration playback its pacing.
When the driver is the wheel the user already supplies that pacing, so applying
a time-domain ease on top double-counts it. The prototype's curve is a severe
ease-out — x1 .144 against y1 .814, 45% of the travel inside the first 6% — and
scrubbed it collapsed the whole settle into the stretch before any of the
television was on screen. Measured: at 20% of the window the scale was already
**1.05 of 1.169**, and the screen itself does not clear the fold until 23%.
There was nothing left to watch.

Linear against position, therefore — the scale is exactly proportional to how
far the piece has travelled, which is what a scrub is for:

| section 3's top | p | scale | |
|---|---|---|---|
| 1480 | 0.000 | 1.4182 | |
| **1320** | 0.000 | 1.4182 | the television's top touches the fold |
| 960 | 0.273 | 1.3041 | the screen clears the fold |
| 600 | 0.545 | 1.1901 | |
| 420 | 0.682 | 1.1330 | the screen is fully in frame |
| 240 | 0.818 | 1.0760 | |
| **0** | **1.000** | **1.0000** | the section lands |

The bezier solver stays, and `WORK_TUNE.devBez` still takes control points, if a
shaped scrub is ever wanted — the shipped four are the identity.

**The clip now tracks the scale exactly.** It used to be a transition, and
custom properties do not interpolate, so `--wk-dev-s` snapped to 1 while the
transform animated — correct at both ends and up to 2.7px early in between. A
scrub writes the property per frame, so that compromise is gone.

**The copy speaks only once the piece has finished arriving.** `p >= 1` is the
end of the settle and, because the settle ends where the section lands, it is
also the first moment the whole content frame is on screen — one condition doing
the work of the two it used to take.

Traced across the approach, which is the only way to know it fires where it says:

| scroll vs `.offerings` top | section 3's top | monitor's top | settled | construction | reveal |
|---|---|---|---|---|---|
| -900 .. -200 | 1980 .. 1280 | 1868 .. 1168 | no, held at 1.169 | no | no |
| **-100** | 1180 | **1080 — the fold** | **fires** | **fires** | no |
| +200 | 960 | 982 | 1.000 | drawing | no |
| +900 | 540 | — | 1.000 | drawn | no |
| **+1500** | **180** | — | 1.000 | drawn | **fires**, 0.32 |
| +1800 | 0 | — | 1.000 | drawn | 0.67 |

**The reveal waits for two things, not one:** the settle to have finished AND the
copy to actually be on screen. First contact is early enough that the content
frame — frame y 593 — is still a viewport and a half below the fold when the
piece lands, and firing on the settle alone would spend the whole reveal on type
nobody can see.

**One trigger for the whole section.** The piece settles, the construction draws
on, and — `devMs` later — the type reveal runs. Three things on three clocks,
one moment, in sequence rather than on top of each other: two 2.4s gestures
running over each other read as one busy moment, where run in order they read as
the section arriving and then speaking.

#### Three bugs this replaced, all worth stating

**A horizontal seam across the whole frame, at the row the clip starts.** The
background stepped `(20,20,20) -> (14,14,14)` right across the viewport, and 14
is 0.7 x 20 — which is the giveaway. `.work__monitor--veil` borrows
`.work__monitor`'s box and was borrowing its **image adjustments** with it:
`brightness(.365)` then `contrast(1.545)` takes `#141414` to 7.3 and then clips
it to **black**, so a fill that should be invisible over the section's own
`#141414` was compositing as black at 30% and multiplying the ground to 0.7 of
itself. Figma applies fill adjustments to the IMAGE fill only; the solid fill
stacked above it is untouched. `filter: none` on the veil. Measured after: a
uniform `(20,20,20)` across the band, largest remaining step 1.1 units and that
is the soft-light plate's real gradient.

**The glow came unstuck from the screen.** An earlier pass swapped the 271 bloom
plate for a radial gradient for the duration of the flight, to dodge a blur
re-raster. The swap changed the plate's **box** (1475x1031 against the 933x489 it
clips from) as well as its rasterisation, so the moment the entrance started the
bloom became a different shape in a different place and visibly detached from
the screen it belongs to. Nothing replaces it now; an optimisation is not
allowed to move anything. Verified by measurement rather than by eye: through
the settle the screen's and the bloom's top edges are **identical at every
sample** — 298.6/298.6, 206.2/206.2, 178.3/178.3, 174.3/174.3, 173.8/173.8.

**Only the glow leaks into section 2, and that is a clip and not a hope.**
`overflow:hidden` on the monitor's wrapper is wrong: it clips to that element's
box, and that element rides the entrance's transform, so at scale s the "section
box" it cuts to is s times too big and the top bezel rides up into section 2.
Solved by inverting the transform — the origin sits at y = -16, so a local y
maps to `-16 + s(y + 16)`, and asking which local y lands on 0 and which on 1080
gives the two `inset()` values. Both collapse to 0 at s = 1; the top one goes
slightly negative while the piece is large, which is correct.

Custom properties do not interpolate, so `--wk-dev-s` snaps to 1 when the
transition is written while the transform animates on the compositor — the clip
therefore holds the rest value through the move. Deliberate: the error is at
most **2.7px** and it errs by cutting *earlier*, so nothing leaks at any point,
and the alternative is registering the property with `@property` and pulling a
2.4s transform onto the main thread with two large blurs riding on it.


### The items — the transition run 3 already built

Six: the logo card the file draws, then the five projects.
`screen item (replacable)` is the file saying these swap.

Ported from `demon.md` 2.2/2.4, unchanged in substance:

- **the scroller** (538:6046) — run 3's, down to its **`#FF5638`**, which is
  fixed and deliberately NOT `--wk-glow`: the scroller is page furniture that
  happens to run across the piece, not part of the screen, so it does not take
  the item's colour the way the bloom does. `work-tick.svg` carries the same
  orange in its own path. One of them, never at rest anywhere visible. At
  `w = 0` it sits a clear frame-height below the fold, so during an item's hold
  there is no scroller on screen at all; the gap between two of them IS the gap
  between two picture transitions. It drives the copy line by line and then the
  picture, both off its own y rather than off two schedules.
- **the 26-strip wipe** — uneven heights drawn per transition, thresholds laid
  out bottom-up, `OVER = 0.5` so each part-open strip fills the gap the strip
  below has not closed yet, and the two monotonicity passes that stop a short
  strip overtaking a taller one.
- **the scramble** — advance-matched, because our faces are proportional and a
  random glyph would reflow the block under the randomiser. `lineFold()` freezes
  both strings' line breaks first, so "the line the scroller just crossed" has a
  partner on the other side.

Nothing runs on a clock, which is why scrubbing back retraces it for free and
there is no direction flag anywhere. Verified parked at four points across one
handover: scroller 926 -> 595 -> 264 -> 11, strips 0 -> 5 -> 26 open, the glow
switching from #FF9638 to the incoming item's #F5F9FE at the halfway line, and
the copy scrambling into place line by line.

### The type reveal — one field, two instances

`textreveal.js` was written against section 2 and nothing about the field is
section-2-specific, so rather than a second copy of a 700-line noise
implementation it is now a **factory**, and the five things that were hard-wired
are arguments: root/col, targets, anchor, the filter/mask id prefix (two
instances in one document cannot both own `#tr-m0`), and `once`.

Section 2's call passes exactly what the module used to hard-code — verified
unchanged. Section 3's passes `once: true` and `manual: true`:

- **`once`** — the copy there is replaced on every item, and a second reveal over
  a scramble would be two treatments fighting for the same glyphs. First arrival
  gets the shader; every switch after it gets the randomiser.
- **`manual`** — the section has one trigger and this hangs off it, `devMs` after
  the piece has landed. A second observer here would be a second opinion about
  when the section arrived.

**A finished `once` reveal takes its mask off, and that is a correctness fix
rather than a tidy-up.** The mask is an `<image>` baked at the element's box plus
a 12px margin, and an SVG `<mask>` is BLACK outside its own content — so anything
the element grows into afterwards is not merely unmasked, it is *erased*. The
first item's headline is one line and the next one's is two: the second line laid
out correctly, took its place in the flow, and then vanished, which reads as the
box clipping its own text. At p = 1 the mask is alpha 1 everywhere inside itself,
so removing it is pixel-identical — and it costs a filter per element less.

For the same reason nothing in the copy carries a fixed width any more. Figma
measures the headline at 1360 and the description at 759 because that is how long
*those* strings are; both fill their cell instead, and every row is `min-height`.

Verified parked: `TR3.park(0.14)` shows the front cutting *through* glyphs with
the mottled fringe running ahead of it — the reference's own signature.

### Performance

Frame-time census, headless SwiftShader at dpr 1 — absolute numbers are far
worse than a real GPU, the ratio is the signal:

| phase | median | p90 |
|---|---|---|
| section 3 pinned, settled | **7.0ms** | 20.8 |
| mid item handover (wipe + scroller + scramble) | 13.7ms | 21.0 |
| pinned with the reveal and the draw-on both running | 20.7ms | 23.7 |
| the entrance's 2400ms | 7.0ms | 48.6 |

**Settled, section 3 costs the same 7ms floor section 2 does.** Chrome caches
the two large blurs while nothing about them changes, so they are free at rest
and only re-raster while the piece is moving — which is what the `is-flying`
gradient swap exists to bound.

### What the ffsbruh property probe caught that the build had missed

Run against 876:15298 after the section looked finished, because "looks about
right" is how the invisible properties ship broken. Two real misses:

- **The mark has three properties, not one.** `876:15427` is `SOLID #000000`
  **plus** a `GRADIENT_LINEAR #FF5409 -> #FF3907` at 30% **plus** an
  `INNER_SHADOW #FF3907, blur 6.5669`. Built flat black it read as a dead
  cut-out instead of a shape the screen is glowing through. Rebuilt with both
  fills and an SVG inner-shadow filter at `stdDeviation = 6.5669 / 2`.
- **The brand mark's holder is a 28x28 frame with a WHITE fill, radius 3.6129
  and `clipsContent`** (`898:15681`), and the image inside it is 29.06x28.9
  starting 0.9px to the left — it overflows and is cut. `object-fit: cover` on a
  28 box is that; radius 4 was a guess and it is 3.6129.
- **The screen mark's PAINT ORDER is load-bearing**, which is a checklist item
  (#11, blend modes) rather than a property. `screen item (replacable)` sits
  ABOVE `rectangle glow` in the file and below `image 989`; built under the
  bloom instead, and both bloom plates being `screen` — and screen over black
  being white — the near-black mark came out the colour of the screen. It
  measured **(255,121,46) against Figma's (90,33,11)** until it moved up, and
  **(78,25,4) after**. It is one element above the plates now rather than a
  child of its slide, which is also why it is shown with the base rather than
  parented to it.
- **A thin shape cannot take a fat inner shadow.** The mark's `INNER_SHADOW` is
  blur 6.5669, and at the usual figma/2 = 3.28 sigma it floods the whole thing:
  this shape's limbs are ~14px wide, so a shadow reaching 10px in from every
  edge meets itself in the middle. Measured against the render, the interior
  sits at (90,33,11) against a black-plus-30%-gradient base of (76,25,3) — i.e.
  almost no shadow inland at all. **1.5 sigma** ships.

And a clean bill on the rest, which is worth recording because each one is a
line of the checklist that did NOT bite here: **no `cornerSmoothing` anywhere in
this section** (every radius is plain, so no squircles — unlike the hero), **no
`BACKGROUND_BLUR`**, **no `DROP_SHADOW`**, **no rotation on any node**, and the
only mask is `Vector 83`.

One thing the probe does NOT surface and that cost the most: **image-fill
adjustments**. `filters: {exposure, contrast, saturation}` lives inside the fill
object and appears in neither `effects` nor the probe's dump — see the device
section for the 3.2x-too-bright television it produced.

### One tooling fix that belongs here

`tools/shot.js` now sends `Network.setCacheDisabled`. The profile in
`tools/cprofile` persists between runs and Chrome will happily serve an asset
that changed a second ago; it read as "the refactor did nothing" and cost a pass
of chasing an early return that was not there.


## How this was verified

Nothing here was accepted on "looks about right":
- `tools/shot.js` — headless Chrome over CDP, no extension needed.
- `tools/pixel-diff.py` — diff % + mean delta + worst-region map.
- `tools/sxs.py` — stacked Figma-above/build-below crops.
- `tools/probe.js` — in-page geometry, so every box is checked against its Figma
  rect numerically rather than by eye.

That is what caught the scrim being 120px high, the cards being 1.7px short (the
1px inside stroke wasn't in flow), ServiceBell letterboxing, and the rim
double-count.

---

## Open / next

1. ~~**Second section** is a deliberately empty full-vh placeholder.~~ **Done** —
   it is now `.shaderspace.sec2`, `#141414`, and the shader front is welded to
   its top edge. Still visually empty; it is the run-out, not a designed section.
   Three things it leaves open:
   - ~~**`data-off` never fires.**~~ Section 3 landed, and the document now runs
     ~9,100px past the envelope, so `alpha` reaches 0 and the canvas retires
     normally. The note is kept because the *reason* still holds: the fade needs
     34vh of scroll past `raw = 1` and it is the document's length that supplies
     it, so anything that shortens the page below section 2 brings this back.
   - **The vignette is inert.** `#vig` exists and `buildVig()` fills it, but at
     the shipped `vigTop: 105.5vh` it sits below the panel's 100vh clip. That is
     exactly what it did in run 3; reproduced rather than corrected because the
     brief was the shipped values. Drop `--vig-top` below 100 to bring it in.
   - **Narrow viewports.** `.hero__panel` is `position:fixed`, so below 1600px it
     no longer scrolls sideways with the body the way the old in-flow hero did —
     it clips instead. Same tradeoff run 3 made; folds into open item 4 below.
2. **Grid density and fade** are `--grid-pitch` / `--grid-fade-hold` /
   `--grid-fade-end`. Currently 14px, 4%, 30%.
3. **Nav position** — Figma places it at the content box's top *right* (x=1390 of
   1600); you described it as top left. Built per Figma. Flag if it should move.
4. **Narrow viewports** — currently scrolls sideways below 1600. Could scale instead.
5. **Progressive blur** on the logo strip: Figma has a `LAYER_BLUR` of type
   `PROGRESSIVE` on both the bar (right edge) and the logo row (left edge). The
   bar's is reproduced as a symmetric mask; the row's is deliberately omitted
   because you asked for the logos not to fade.
6. **The reveal covers the type, not the furniture.** `.offerings__lede`,
   `.offerings__head`, `.offerings__note-t`, `.offerings__note-b`. The
   "Get manifesto" pill and the pin marker still just appear — the pill is left
   out on purpose, it carries `backdrop-filter` and a mask over a backdrop
   filter is its own fight. Say the word and they join the same front (they are
   two more entries in `TARGETS`, the field already covers their coordinates).
   Knobs are the `P` block at the top of `textreveal.js`. `TR.park(f)` in the
   console holds the whole staggered timeline at any fraction and `TR.tune({...})`
   re-bakes the field live, which is the fastest way to try a number.
7. **Section 2's asset** — built, tuned, and PARKED (hidden). It costs ~110ms
   a frame as a CSS filter; the plan to finish it in WebGL is the section above.
   One CSS rule and one commented `<script>` bring it and its control panel
   back.
8. **Figma holds two variants of section 2** side by side inside 829:14565:
   `820:14438` (built) and `820:14487`. The construction geometry is byte-identical
   between them; they differ only in the asset's size and position and a 3px
   shift on the note block. Say which is canonical if it is not the first.
9. **Section 3's verticals do not MORPH out of section 2's, they CONTINUE.**
   Two of the four are literally shared — 260 and 1660 are the 1400 column's own
   edges and both sections draw them — and with the seam open they are one
   unbroken line through both. The other two (495 and 1425) grow *down* out of
   section 2's construction, because they are authored 441px above their own
   section and their draw-on runs top to bottom. What is NOT built is an
   animated x-morph of section 2's 595 and 795 into section 3's 495 and 1425:
   that needs a decision about which maps to which (section 2 has five verticals
   at column 0/335/535/536/1400 and section 3 four at 260/495/1425/1660), and
   guessing it would look like a mistake rather than a transition. Say the
   pairing and it is a lerp on two `d` attributes across the handover.
10. **Four brand marks are missing.** 876:15298 supplies Abacor's (`image
   11163`, shipped as `assets/img/work/abacor.png`) and no others, so
   Superreach, Sigma City, Tokenrain and Higgsfield fall back to the cnvrt mark
   on the item's own average colour. That reads as a deliberate placeholder
   rather than a broken image, but it is the one asset the section still wants.
11. **The glass panel values are in `ref/glass-params.md`, and exactly one of
   them does not transfer.** Light -45deg @ 80%, Refraction 100, Depth 70,
   Dispersion 100, Frost 0, Splay 25, read off the Figma panel by hand because
   the REST API strips every one. Refraction, Dispersion, Frost and the light
   are strengths and they are kept **literal**. Depth is not a strength — it is
   the **width of the refracting band in px** (`wid = depth * (0.06 + 0.94 *
   splay)`) and `glass.js` scales its displacement with it, so 70 on a 180px box
   does four times the work it does on the hero's ~44px pill those numbers were
   authored against. Wholly literal it came out **9.01% and INVERTED** — the top
   of the headline box went dark where Figma's is bright, because the bend was
   wide enough to drag the black below the box up over the screen showing
   through it. **1 / 24 / 0.5** ships at 4.97%; the sweep is in
   `ref/glass-params.md`.
12. **`ABC Monument Grotesk` is substituted.** Figma sets it Medium 16 on
   "AI for Accountants." and the date; the face is not on the machine and not in
   `fonts.css`, so Neue Montreal Medium stands in — same class of neutral
   grotesk, same weight. The only substitution in the section.
13. **Two chip colours are additions.** The file specifies three — Product
   `#B168FF`, Website `#686AFF`, Launch Video `#FFA150`. Run 3's copy also uses
   BRANDING and GTM, which have no colour anywhere, so `#FF6FB1` and `#58D6A8`
   were picked in the same register. Replace them the moment the file has an
   opinion.
14. **The item copy and dates are run 3's**, recased for this design; item 1's
   four strings are 876:15298's own. Figma writes item 1's date as a range
   ("May 25 - May 26") and the other four have no range in any file, so they are
   left as the single months run 3 ships.
15. **The item budget is a knob, not a measurement.** `WORK_TUNE.hold0 = 0.80`
   and `.seg = 1.20` viewport heights — 6.8vh pinned in total, against run 3's
   `90 + 5 x 135`. Nothing in Figma sets it; it is the one number here chosen by
   feel and it is a one-line change.
16. **The residual 4.9%** is the LED grid's moire (a 1536x1024 dot photograph
   downscaled to 1171x782 aliases differently than Figma's rasteriser does it)
   and the bloom under the screen. Both are texture, not geometry — every box
   measures on its Figma coordinate.
17. **Rotate the Figma token** — now TWO of them have been pasted into chat and
   are in those transcripts. `~/.claude/secrets/figma.key` holds the current
   one (`figd_FFVH...`, pasted 2026-08-16); the one before it is still live
   unless it has been revoked. Revoke both and re-issue once, straight into the
   file.

---

## SESSION HANDOFF — 2026-08-17

Everything below was built or changed in one session. It is **not finished** and
the list at the end is what is known to be wrong, not a wish list.

### What changed, in order

| # | thing | files |
|---|---|---|
| 1 | section 2's construction trigger was dead — fixed and latched | `assets/js/offerings.js` |
| 2 | section 3's construction + reveal moved to 40% of the device settle | `assets/js/work.js` |
| 3 | section 3's construction took section 2's opacity field + cursor spotlight | `assets/js/work.js`, `assets/css/work.css` |
| 4 | **the release** — the 1% creep becomes 1:1 and the copy leaves | `assets/js/work.js` |
| 5 | **the turn** — rotation, zoom, chromatic lens | `index.html`, `assets/css/work.css`, `assets/js/work.js` |
| 6 | **the frame** — born at the hairline, opens full bleed | same |
| 7 | **the loader** — 5s floor with a warm pass, scroll locked | `assets/css/loader.css`, `assets/js/loader.js` |
| 8 | **the cards** — three, opening off one animated height | `index.html`, `assets/css/pricing.css`, `assets/js/work.js` |
| 9 | **the ripple** — wave grid on each card's left column | `assets/js/prwave.js`, `assets/css/pricing.css` |
| 10 | the glow shutting with the screen — **twice**, see below | `assets/css/work.css`, `assets/js/work.js` |
| 11 | `tools/shot.js` made trustworthy | `tools/shot.js` |

### The knobs, all of them, and which are feel

`window.WORK_TUNE`, live — poke and re-scroll.

| knob | value | measured or feel |
|---|---|---|
| `hold0`, `seg`, `hold` | 0.80 / 1.20 / 0.45 | feel, pre-existing |
| `release` | 1.00 vh | **feel** — enough to clear the copy, nothing more |
| `relFade` | 1.05 | demon.md's own exponent |
| `exit` | 4.50 vh | **feel** — demon.md's own is ~4.48 |
| `hold1` | 1.00 vh | **feel** — it only has to be non-zero |
| `lensAmt`, `glowAmt` | 1 / 1 | debug multipliers, not design |
| `DEV_MARK` | 0.40 | asked for |
| `CARD_IN` | 0.18 | demon.md's own |

Four of those are feel. Nothing in Figma sets them.

### tools/shot.js — three real bugs fixed, and why it matters

It was reporting confidently on the wrong page. All three are fixed and each one
had already cost a wrong conclusion in this session:

1. **Fixed debug port 9333.** A Chrome from an earlier run that had not exited
   still owned it, so the spawn silently failed to bind and every request went
   to the STALE browser. Now `9400 + pid % 400`.
2. **It took the first `type === "page"` target.** The profile is persistent, so
   that was whatever tab was restored — somebody else's. It produced a
   screenshot of an unrelated dashboard and a console full of a React app's
   logs. Now it opens its own tab via `/json/new`.
3. **It never verified the URL.** Now it throws `WRONG TAB` rather than
   returning a screenshot of the wrong page, which looks like a result.

`PAGE ERRORS` reporting already existed and now gets used — it is what caught
the icon 404s.

### Probes added

```
tools/probe-o2fix.js       section 2's trigger: starts early, finishes, never replays
tools/probe-o2trigx.js     the exact scroll it fires at, at any viewport height
tools/probe-wkmark.js      the 40% mark — construction, reveal and landed together
tools/probe-wkfield.js     the opacity field, the grouping, the spotlight
tools/probe-wkrel.js       the release: item freeze, 1:1 slope, device stationary
tools/probe-wkturn.js      the turn against demon.md's three poses
tools/probe-wklens.js      the lens attaches, peaks at 90deg, detaches
tools/probe-wkseed.js      the frame's birth and its landing rect
tools/probe-wkcost.js      which layer costs what, four configurations
tools/probe-wkexitperf.js  frame-time census across the turn
tools/probe-pxopen.js      the cards: H, centre, (H-12)/3
tools/probe-prwave.js      the ripple builds, gates, and lights
tools/probe-pxperf.js      what the ripple costs
tools/probe-loader.js      the loader locks, warms, clears
tools/probe-exitshot.js    hold anywhere in the turn (#e=0.42), + #nosg / #noglow
tools/probe-pxcard.js      one card, magnified (#corner / #badge / #div), + its
                           computed stroke, mask and divider values
tools/probe-pxdiv.js       the columns' real rects, and the ripple over the rules
```

Every probe now waits out the loader first — it locks scroll, and a probe that
starts scrolling while it is up measures nothing and reports 0. That caught me
once.

Two things `probe-exitshot.js` and `probe-pxcard.js` needed from the harness:

**A probe can name its own crop scale.** `window.__clip` may now carry `scale`,
and `CLIP=auto` honours it over the argument. A 1px stroke and a 24px glyph are
not judgeable in a 931px-wide shot; both of the card faults in this session were
found at 8x and neither was visible at 1x.

**AND THE HARNESS IS NOT THE BROWSER.** `tools/shot.js` passes
`--allow-file-access-from-files`, and that flag is the difference between a
`mask-image` on `file://` loading and being silently blocked — so the badge
glyphs rendered under every shot taken while they were broken on the page.
Anything on `file://` that depends on a subresource fetch gets checked with the
flag stripped from a copy of the harness, which is how it was finally caught:

```
sed "s/'--allow-file-access-from-files',//" tools/shot.js > /tmp/shot-nofa.js
```

### KNOWN WRONG / UNFINISHED

**The glow is still not right, and here is exactly what was and was not done.**
It was fixed twice this session: first the emitting shape was scaled with
`--wk-shut`, then the blur RADII were scaled too (a 135.5px sigma blooms 400px
from a hairline, which is why the first fix looked unchanged). What was **never
touched** is the third thing that was asked for: *"the glow must be **behind**
the frame"*. `.work__glow` is still a sibling that paints **over** `.work__devclip`,
which is correct at rest and is what the section's own comment argues for. If the
turn wants it behind, that is a paint-order change gated on `.is-exiting`, and it
was not attempted. Start there.

1. **The bake is not done.** The census says the glow is ~105ms a frame and the
   lens ~47ms, against a 7ms floor. The plan is in `ref/exit-plan.md`: not one
   PNG — the picture must keep clipping and the plates must keep their blend
   modes — but the blur can be pre-baked into a mask so nothing is blurred per
   frame. Headless SwiftShader inflates every number; check on a real GPU first.
2. **The white frame may not read as white.** demon.md has the photo present
   from the first pixel with the background whitening underneath, so the
   whitening is largely invisible. Figma's `533:5504` is a WHITE frame. If the
   hand-off should read as white-then-photo, the photo needs its own ramp.
3. **`cornerSmoothing: 1.0` is not applied to the cards.** All three are full
   squircles in the file; this ships plain `border-radius` because the height
   animates every frame. The honest fix is a generated path once the stack is
   static.
4. **The decorative wireframe overlay is not built** — rules at two heights, a
   dashed vertical at x 1119 dash [4,6], two 2176px circles and four diagonals,
   all `#FFF` at 20%, clipped by each card's right column.
5. **Studio has not been re-spliced.** It still sits at stage y 2160 and open
   item 1 has always said the panel work transforms into goes between work and
   studio. That panel now exists. Studio's `top` and `STAGE_3` have to move by
   whatever `release + exit + hold1` costs.
6. **Two font substitutions** — Neue Haas Grotesk Display Pro Roman 500 is not
   on the machine (Neue Montreal Medium stands in) and OT Scholar is set to 350
   in the file against one 400 face.
7. **The ripple has no bloom** and its cost under a real pointer is unmeasured
   — 78ms under a synthetic sweep is SwiftShader software WebGL, not a verdict.
8. **`assets/img/pricing-bg.png` is 1.4MB** and shipped raw. It wants a jpg/webp.

---

## Work → pricing: the turn-out (in progress)

Plan and every number: `ref/exit-plan.md`. Spec is `demon.md` §3, lines
**6685–8648** — the whole mechanism with its CSS and JS verbatim — plus Figma
`533:5596` for the three poses and `937:174` for what it lands on. Figma `937:51`
is a text node holding the brief for this word for word.

### Beat 1 — the release (done)

The pin used to end with the last item and hand straight to the runway. It now
runs on for `K.release` viewport heights (1.00, so 1080px at 1080) and over that
stretch **the 1% creep becomes 1:1**: the copy and the construction travel at the
scroll's own rate and leave, while the device does not move at all.

That last clause is why this is one extra term and not a rebuild — `--wk-par`
already moved both `.work__content` and `.wcons`, and the television is not on it.

`pinT` now spans two beats, and nothing reads it raw:

| | |
|---|---|
| `itemT()` | the carousel's clock, **clamped at `pinLen`** — nothing may advance, drift or re-fire during the release |
| `parAt()` | `K.parallax` per px for the item beat, then **1:1** for every px of the release |
| `relP()` | 0..1 through the release — the hook the turn hangs off |

Measured across the seam: `par` runs 72.7 at the last item, then 192 → 405 → 598
→ 802 → 997 → 1153 over the release, a slope of **1.003**. The item index holds at
5 throughout. The copy's bottom edge goes 828 → −277, clearing the panel. The
device's top and its screen's top read **0 and 163 on every frame of it**.

**The copy fades, and it has to.** `.work__content` is at frame y 593 and the
television's box starts at 0, so a block travelling a viewport upward crosses the
device on the way out — measured, at `par` 579 the headline sits over the top
bezel and the meta over the screen. Without a fade it reads as the copy climbing
over the television rather than leaving. `1 - relP^1.05` is demon.md's own curve
for its copy row: an exponent just over 1 holds the text readable through the
first half and drops it late. `visibility:hidden` below 0.02, not opacity alone —
the block holds a real link and the View Project button, and an opacity-0 element
is still in the tab order.

### Beats 3 and 4 — the turn and the frame (done)

`.work__lens` wraps `.work__exit`, and `.work__exit` is the only thing that
rotates — it cannot be `.work__dev`, which already carries the entrance's own
transform. The lens is -12.5%/125% of the column and the exit puts itself back
at 10%/80%, so the exit's box is exactly the column's and nothing inside it had
to move.

**The pivot is the screen's own centre, (960.5, 407.3025)** — `.work__screen` is
933 x 488.605 at top 163. Derived the way demon.md derives its own and for the
same stated reason: the screen does not sit at the device's centre, so pivoting
on the device throws it sideways by the offset times the zoom and the hairline
stops coinciding with where the frame is born.

Measured against demon.md's three poses:

| | a | rotation | zoom | picture | room light |
|---|---|---|---|---|---|
| start | 0 | 0deg | 1.000 | open | full |
| 90deg | 0.5 | 90deg | **1.39815** | **hairline** | **cut** |
| 180deg | 1 | **180deg** | 1.39815 flat | shut | out |

The lens is exact: at the peak the three displacement scales read 159.74 /
136.14 / 112.55, so **R - B = 47.19 = 2 x ca x amt** to the hundredth, and the
blur tracks `5.0 x amt`. It **attaches and detaches** rather than sitting at
zero — a zero-strength filter still forces the subtree onto a filtered surface
every frame.

**The frame lands full bleed, at [0, 0, 1920, 1080].** It first landed Figma
`533:5504`'s 1733 x 977 at (94, 32) — solved backwards through the exit
transform — and that was measured exact before being changed to full bleed by
request. The rect is now SOLVED in `solveSeed()` rather than typed, because it
depends on the viewport: the width and height come out as `cw/ZOOM` and
`ch/ZOOM`, the screen divided by the zoom, which is the whole content of it. The
corner is off for the same reason: a radius on a full-bleed frame is four
notches of `#141414` in the corners of the screen. `RAD_PX` is kept as a knob.

**A hold after the turn.** demon.md records its own version as having none, and
this reproduced the fault before fixing it: measured, the frame landed **27px
high** of its mark, because the pin released on the same scroll the pricing
state arrived on and the stage had already started moving. `K.hold1` holds it;
`exitT()` clamps, so every channel simply stays at its final value and the hold
costs one term.

**The television goes last**, at `g >= 0.88`. Faded any earlier it stands there
upside down AROUND the pricing section — which is exactly what the first pass
looked like.

### The glow shuts with the screen

The first pass clipped the PICTURE and the LED sheet to a hairline and left every
glow plate at full width. The result is the one thing that read as broken: a pale
lit rectangle sitting across the whole screen box and washing over the bezel while
the picture narrowed to a line inside it — light with nothing emitting it.

`--wk-shut` is the picture's own `open`, 1 at rest and 0 at the hairline, written
per frame, and both families of plate take `scaleX()` from it.

**It goes on the shape, not on the blurred wrapper.** `.work__glow i` carries the
blur and `.work__glow i > b` is the shape, so scaling the `b` narrows what is
EMITTING before it is blurred: a narrower source with a bloom that narrows with
it. Scaling the blurred result would squash the bloom instead of shrinking the
thing making it. `.work__sglow` is the exception and knowingly so — its blur is on
the element itself, so there the scale does squash the blurred plate; at 10.74px
and 139.61px the difference does not show, and it stays smooth to zero.

**Clipping was the other option and it is wrong here — for the OUTER plates.**
CSS applies `filter` before `clip-path`, so cutting a blurred plate leaves a hard
vertical edge down the middle of a glow. The same rule the section already
records for why each plate is two elements. It is the right answer for the two
INNER plates, and the next section is why.

**AND THE BLUR RADIUS SHRINKS WITH IT.** Narrowing the emitting shape alone was
not enough, and the reason is arithmetic: the far plate carries a **135.5px**
sigma, so a source narrowed to a hairline still blooms ~400px either side of
itself and washes straight over the bezel. That is the pale rectangle sitting
across the whole screen box that survived the first fix — light with nothing
emitting it. Every radius in the glow, both families, is now
`calc(<literal> * var(--wk-shut, 1))`: a smaller emitter has a smaller bloom,
and the light thins WITH the screen instead of spreading over the frame as it
dies.

At rest the variable is unset, every radius is its own literal, and the computed
transform is the identity matrix — the settled section is untouched, checked
rather than assumed.

#### The screen's own bloom is CUT to the picture, not scaled with it

Everything above is the ROOM light — `.work__glow`, three plates that live
outside `.work__screen` and, being earlier siblings than it, paint UNDER the
picture. It was reported a third time as "the glow is coming over the image while
they're both thinning", and this is the half the two earlier passes had wrong:
the two `.work__sglow` plates are INSIDE the screen and paint OVER the picture.
They are `inset: 0` of the screen box and their whole job is to light the
PICTURE.

Measured at exitP 0.25 — `open` 0.897, so the picture has uncovered 48px of bare
glass either side — the two bands beside it came out a pale **grey above the
bezel's own value**, and the picture itself read visibly hazed against the same
frame with the plates hidden. Both were the plates: a screen-blend gradient
sitting on glass that is meant to be off.

**Scaling them was the first fix and it cannot work, for a reason that is
arithmetic and not aesthetic.** The far plate carries a 139.61px sigma. Squashed
to 90% it still carries 125px, so it blooms straight back over the 48px it just
uncovered; the bands stayed lit at every step of the sweep. There is no scale
factor that fixes this, because the bloom is an order of magnitude wider than the
thing being uncovered.

**So work.js writes the PICTURE'S OWN CLIP to both plates** — the same string,
the same frame, next to the two that already go to `.work__pic` and
`.work__grid`. `filter` runs before `clip-path`, so what is cut is the finished
bloom, and the objection above does not apply here: the cut lands exactly where
the picture's own hard edge is, so there is no seam it could show — the picture
already ends on that line, and beyond it the screen is its own `#0b0603`.

The plates are therefore **not transformed and their radii are literals again**.
Inside the slit the picture keeps the lighting it has at rest, which is the whole
point: the screen is not fogging over, it is closing. And neither plate is
re-rasterised per frame through the turn any more, which is 139.61px and 10.74px
of blur off the most expensive beat on the page.

Verified: at exitP 0.25 and 0.45 the closed part of the screen is its own black
and the bloom stops with the picture. Against the same frame before the change,
the near-rest state (exitP 0.05) differs by a **mean of 0.26/255**, with 0.068%
of pixels over 8 — and all of them in 55 columns at x 493-500 and 1425-1427,
which is the clip line landing on a different subpixel. The settled section is
untouched, measured rather than asserted.

### The pricing cards, and how they open

Figma `943:2493` holds two keyframes side by side — `943:2203` partly open and
`943:2348` final. Diffed across all 145 descendants of each, **exactly four
nodes differ and only in `y` and `h`**: the container and the three cards. No
width, opacity, scale, radius, fill, stroke or text change anywhere.

So **one value is animated**: the container's height, and everything else is
layout.

| | shut | Figma's own checkpoint | open |
|---|---|---|---|
| container `H` | 12 | 62 | **928** |
| each card `(H-12)/3` | 0 | **16.667** | **305.333** |

`H0` is 12 rather than 0 because the gap is FIXED at 6: at H = 12 the three
cards are exactly zero. Figma's 62 falls straight out as 16.667 a card, which is
what the file reports — the rule is checked against a number nobody typed in.

**The centre is pinned, and the file proves it.** The container's centre is the
same to four decimals in both keyframes (frame-local y 540, the section's
midline), the middle card's centre does not move at all, and cards 1 and 3 move
equal and opposite 288.667 either side. The two 6x6 plus marks at y 538 are
unmoved in both frames — the designer's own registration marks.

**It is NOT a scaleY, and the file is what rules that out.** A uniform scale
about the centre puts card 1's bottom at 325.5 where the file puts it at
381.333, because a scale takes the gap with it and the gap does not move.
Interpolate the height, let flex do the rest.

**The content never animates.** Each card's row is 929 x 303.397 at (+1,+1),
identical in both keyframes, and the card's `clipsContent` is the only thing
hiding it. At H = 62 no text is visible at all — the first baseline box starts
at card-local y 25, below the 16.667 clip line — which is exactly what the
render shows.

Staged behind the frame at `g >= 0.18`, smoothstepped, so the container opens
first and the stack unfolds inside something that is already there.

**One thing the DOM forces.** A card cannot be shorter than its own 1px stroke
top and bottom, so `flex: 1` bottoms out at 2px and the shut stack is three
hairlines rather than nothing. The stack is `visibility:hidden` until the
opening starts.

Open on the cards:

1. ~~**The badge icons are missing.**~~ **Done, twice** — exported from the
   file's own instances (`937:193` / `937:235` / `937:278`) as `px-presentation`,
   `px-dice4`, `px-camera`, and masked so the card's own colour tints them. Then
   reported missing again, and they were: **a mask is not a plain image.** Chrome
   fetches a `mask-image` under the CORS-enabled rules, and on `file://` every
   local file counts as cross-origin, so `mask: url(../img/icons/px-camera.svg)`
   is BLOCKED on the page as the user opens it — silently, with no 404 and
   nothing in the console, leaving an empty outline. It rendered under
   `tools/shot.js` for one reason only: that harness passes
   `--allow-file-access-from-files`. Proved by running the same shot with the
   flag stripped, which is now the way anything on `file://` gets checked. The
   three glyphs are **inlined as `data:` URIs in `pricing.css`**, the same answer
   `fonts.css` already gives for the same reason; the `.svg` files stay on disk
   as the exported source. One trap inside the fix: `fill="currentColor"` was
   rewritten to `%23000` BEFORE percent-encoding, so the `%` became `%25` and the
   attribute decoded to a literal that is not a colour — an unparseable paint
   falls back to the inherited one, and the root carries `fill="none"`, so the
   glyph was still empty. Write `#000` and escape it exactly once.
2. **The decorative wireframe overlay is not built.** Each right column carries
   rules at two heights, a dashed vertical at x 1119 with dash [4,6], a pair of
   2176px circles and four diagonals, all `#FFF` at 20% and clipped by the
   column. Cheap to add as one absolutely-positioned SVG per card.
3. **`cornerSmoothing: 1.0` is not applied.** All three cards are full squircles
   in the file; this ships a plain `border-radius` because the height animates
   every frame and `squircle.js` would have to regenerate the path with it. The
   honest fix is to swap to a generated path once the stack is open and static.

**Two more the file settles, both found by looking at 8x instead of at the
card.**

**The stroke was a `border-image`, and `border-image` IGNORES `border-radius`.**
It paints a square ring. On a card with a 16px corner the 1px grey ran straight
past the rounded fill and left a wedge of the pricing photograph showing between
the two — a hard grey right-angle with blue inside it, which is what "the stroke
is fucked" was. The stroke is a GRADIENT (`#727272` to transparent black,
strokeAlign INSIDE, weight 1, at the file's own 1 / 0.21 / 0.07 down the stack),
which is why `border-color` was never an option. It is **two background layers**
now — the fill clipped to the padding box, the stroke clipped to the border box,
the 1px border itself transparent so the stroke layer is what shows through it,
and `background-origin: border-box` so the fill's ramp still measures the whole
card. It is the one gradient-border technique that follows the radius, and a
background is the element's own paint, so the card's `overflow: hidden` never
touches it.

**The divider is TWO rules and only one of them was drawing.** `Rectangle
869555620` is 1px of `#000` at column-local x 318..319; `Rectangle 869555621` is
0.5px of `#D9D9D9` at 30% at 319..319.5. Both are INSIDE the 320px column, with
half a pixel of column left beyond them — this had the black flush at `right: 0`
and the highlight at `right: -1px`, which put the highlight outside a column that
is `overflow: hidden`. Checked against the file's own render rather than assumed:
across the seam the exported pixels read 0 then 71 against a column tint of 45,
and `0.15 x 217 + 0.85 x 45 = 70.8` — the arithmetic only closes if the highlight
is over the COLUMN.

And moving it in was not enough, because of the hazard `.price__title` already
carries a `position: relative` for: **`::before` is the column's first child in
paint order and `.price__cv` is an opaque `inset: 0` canvas.** The black rule was
painted and then covered — 43 at the seam with the ripple up, 15 with it hidden —
while `::after` happens to be the last child and survived, which is exactly why
one of the two lines was visible and the other never was. Both carry `z-index: 1`
now. Measured with the ripple live: 15 then 63 then 57 across the seam, against
the file's 0 then 71.
4. **Two substitutions.** `Neue Haas Grotesk Display Pro` Roman 500 is not on the
   machine — Neue Montreal Medium stands in, same class, same weight, the same
   substitution section 3 makes for ABC Monument Grotesk. `OT Scholar` is set to
   350 in the file and `fonts.css` carries one face at 400, already recorded.

### The ripple on the cards

`assets/js/prwave.js`, ported from demon.md section 5.5 (11255-11822). A grid of
extruded cubes in one `InstancedMesh`, displaced in the VERTEX shader, lit by
an iridescent HSV ramp keyed to wave height. Pointer positions go in as a
**64x1 RGBA float DataTexture** — a trail, not a point — carrying x, z, age and
the pointer's own speed, and each cube sums an expanding wavefront over all 64.

Two lines carry the whole feel and both are the reference's:

- `if(position.y > 0.0)` — only the top cap moves, so each cube **stretches
  upward from a fixed base** with its side walls visible rather than floating.
- `waveHeight /= max(totalWeight, 1.0)` — overlapping waves **average, they do
  not stack**, which is what makes a fast sweep read as one coherent surface
  instead of chaos.

Two deliberate departures, both for this page rather than the reference's:

1. **Scoped to the left column.** The reference's cards are empty 1096x405
   panels, so there the grid IS the card. These carry a title, a badge, a price,
   a description and three bullets, and the only clear surface is the 320x303.4
   left column — which is where it was asked for. 86x34 = 2924 instances a card
   becomes **25x26 = 650**. Three cards: 1950, not 8772.
2. **No bloom chain.** The reference re-renders the crests into nine render
   targets, blurs them at 1/2, 1/4, 1/8 and adds them back: 12 draws and 10 FBO
   binds a frame **per card**. Against this page's 125ms turn that is not
   affordable, and it is a pure add-on — it only touches `high*tE`, which the
   emissive term already carries. **2 draws a card.** `PW.bloom` is the hook.

**The gate is the point.** The rAF loop reads `#wkSeed`'s INLINE
`style.visibility` — a string lookup, no `getComputedStyle`, no forced layout —
and pointer events are held off the cards by CSS until work.js puts `.is-hot` on
the frame at `cg > 0.999`. It is a pointer-events gate rather than a flag inside
the module so the events genuinely never arrive: no trail half-built behind a
frame that is still turning. An IntersectionObserver would report "in view" for
the whole pinned section and run the grid against something nobody can reach.

Measured: gate shut mid-turn (`pointer-events: none`), open at the end
(`auto`); canvas lands at 320x303 at viewport (496, 77); all three go `is-live`.
Landed idle **8.3ms** against the 6.9 floor before it existed — the breath is
unconditional, so that ~1.4ms is paid whenever the cards are open. Under a
synthetic sweep it reads 78ms, but that is SwiftShader software-rendering WebGL
with a `pointermove` dispatched every frame; the honest number wants a real GPU.

The pointer maps correctly through the exit's two 180deg rotations and the
0.715 wrapper scale because the handler reads `getBoundingClientRect()` on every
event rather than caching it — and because the two rotations cancel, so the card
is upright at the open state.

**The badge icons are in.** `px-presentation` / `px-dice4` / `px-camera`,
exported from the file's own component instances, in every one of the three
stacked squares so the glyph blooms with the square. They are a `mask` rather
than an `<img>` because the export carries `fill="currentColor"` and an `<img>`
cannot be tinted.

One thing that cost a debugging pass and is worth recording: **a `url()` inside
a custom property resolves against the stylesheet that USES it, not the one that
declares it.** Declared inline in `index.html` these resolved to
`assets/css/assets/img/icons/...` and 404'd twelve times a load, with an empty
badge and nothing saying why. They live in `pricing.css` now, which is where the
`mask` shorthand consumes them. `tools/shot.js` reports page errors for exactly
this reason.

### The loader, and what it can and cannot fix

A five-second floor with a warm pass inside it: the two 256x256 lens maps
generated and parsed, the filter compiled, the three glow plates rasterised, the
device's posed transform exercised at both ends, and eight images `decode()`d —
`decode()` and not `onload`, because onload fires when the bytes are in and
decode resolves when the bitmap is ready to paint, which is the half that costs.
Scroll is locked while it is up; a loader that can be scrolled past is a curtain
with a hole in it.

Verified: it shows, `scrollTo(0, 4000)` leaves `scrollY` at 0, it clears at
4.87s and removes itself.

**It does not fix the settle, and the census says exactly why.** Frame times,
headless SwiftShader at dpr 1 — the absolute figures are far worse than a real
GPU, the RATIO is the signal:

| configuration, scrubbing 30%..52% of the turn | median | p90 |
|---|---|---|
| both on (shipped) | 125.3 | 152.5 |
| lens off | 112.5 | 130.9 |
| **glow off** | **54.8** | 95.1 |
| both off | **7.3** | 13.7 |

The glow is ~105ms of it and the lens ~47ms. The device settle scrubs at 75.8
median WARM, because warming only removes first-time cost: the three plates
carry 10.5px, 135.5px and 271px-worth of blur and every one is re-rasterised
each frame the device scales. `K.lensAmt` and `K.glowAmt` are live multipliers
kept for exactly this measurement.

Next: the bake. Not one PNG — the picture has to keep clipping and the plates
have to keep their blend modes — but the blur can be pre-baked into a mask so
the compositing is unchanged and nothing is blurred per frame.


## Beat 6 — the pricing envelope

Plan and every derivation: `ref/pricing-envelope-plan.md`. The formed pricing
frame gets the hero's treatment — it creeps, its photograph recedes and dims,
and the transition shader's front rises off its own bottom edge and eats it,
handing studio off underneath.

```
assets/js/pxenv.js         the second driver: front, alpha, retire
tools/probe-pxenv.js       walks the beat, checks the weld on every step
tools/probe-envhand.js     the hero against the table above + the retire
```

### It fits in scroll that already existed, for the price of one number

At the end of `hold1` the stage sits at `--sec2-y = -1080` exactly, so studio's
panel — stage y `STAGE_3` — was at viewport `2160 - 1080` = **1080**, the fold
precisely. A front welded to that top would be born 290px above it, already
onscreen and eating a strip before the beat began. The splice moves to
`2160 + HERO_GAP` = **2450** and the front is then born exactly on the pricing
frame's own bottom edge, drawing nothing — the same condition the hero buys with
`--bg-overscan`, whose front starts 120 design px below its fold.

Three numbers move together and the CSS already said which: `.studio__col`'s top,
`STAGE_3` in studio.js, and the stage's height (2450 + 1080 = 3530; the stage
clips). Everything else falls out:

| | | |
|---|---|---|
| `envOpen` | `studioCol.offsetTop − STAGE_2` | **1370** — measured off the panel |
| `envGap` | `HERO_GAP × envLead` | **290** — the lead, section 2's own |
| `ENV_START` | `envOpen − envGap` | **1080** — the front's own starting row |
| `envLen` | `envOpen / envRate` | **1370** — the beat |
| fade | the front's remaining lead | alpha 0 as studio's top lands |

`K.runway`'s 1800 was this same calculation back when studio started on the fold
and rose at LANDED (`vh / LANDED`). It is retired, recorded rather than deleted.
All of these are viewport-INDEPENDENT because the stage is: the panels are 1080
design px whatever the window does.

### The section being handed to rises at the SCROLL's rate, not the stage's

This shipped at `LANDED` — 0.60 — on the reasoning that studio rides the stage
and the stage's landed speed is 0.60. **That is not what the first pairing does**,
and it is the difference that made studio read as overtaking the effect even once
it was properly covered.

Section 2 rises at **1.0 the whole time it is ARRIVING** and slows to 0.60 only
once its top reaches the screen top — "Section 2's travel: one clock, one scroll,
one boundary". At 0.60 the front rose at 0.60 while the frame crept at 0.10, so
the boundary closed on the frame at **0.50** and studio slid up behind the front
at a rate of its own. At `K.envRate = 1.0` it closes at **0.90**: the boundary
eats the frame very nearly at the scroll's own rate and studio arrives WITH it.

`WORK_PIN` therefore carries two rates and the hand-over is the landing — the same
boundary everything else in this beat lands on. `v` is continuous across it; only
its slope changes.

**The stage ends the beat in exactly the same place either way**, which is why
nothing downstream had to move: `envLen × envRate = envOpen = 1370` whichever rate
is used, so `--sec2-y` is −2450 at the end of the beat as before. Only the SCROLL
it takes to get there changed, 2283 → 1370, and the document with it.


### The creep is 0.10 NET, and it is not allowed on `.work__col`

The stage runs at `K.envRate` through the beat, carrying studio up; the frame
takes `+(envRate - envPar) x envT` back, so its net travel is **0.10** — 137px
over the beat, 108 of it by the time the front lands. The hero's own is 0.20. This is the one figure in the beat that
was asked for rather than derived.

**It is not a correction against native scroll.** The stage is `position: fixed`
and `--sec2-y` is an absolute position, so the second term is arithmetic on a
number and the 204px-of-judder failure recorded under THE SEAM does not apply.

**And it goes on `.work__lens`.** `.work__col` carries an explicit instruction not
to become a stacking context — "NO overflow, NO z-index, NO isolation" — and a
transform is exactly that. The lens is inside it and outside `.work__exit`, so a
translate there is in plain viewport px rather than through the turn's
`rotate(180deg) scale(1.398)`, and everything below is already isolated by
`.work__dev`'s own transform. Written and REMOVED rather than parked at zero, so
before the beat the element has no transform and the turn renders as it did.

### The recede runs the other way, and that is the cheap version

`--px-zoom` on `.work__seed__img`, **1.08 -> 1.00**, riding `raw`.

`object-fit: cover` already crops to fill, so at any scale >= 1 there is no value
of this that can pull an edge into shot. The hero buys the same guarantee
expensively — a source exported at its own oversize with 302 design px of overhang
on the left to pay for the 69 on the right, and a `transform-origin` shifted to
design x 1010 to spend one against the other. **Here the crop IS the overhang**, so
there is no new asset and no floor to stay inside of.

It is live from the moment the frame is born, which is what "keep it zoomed in at
the beginning" requires: through the turn the photo is 8% cropped, which on a
landscape photograph is not a readable change of framing, and it is the state the
recede has to start from.

### The veil, and the canvas that has to go above the stage

`--px-dark` 0 -> **0.620**, the hero's figure, read from `ENVKIT.DARK` rather than
copied. One black plate above the photograph and BELOW the cards — where the hero
puts its scrim in `bg -> grid -> plus -> SCRIM -> content`. The hero dims its
picture and not its copy, so the type stays legible until the front takes it.

`#env` sits UNDER section 2 and works because the section has no fill: the black
shows through, so its type rides on the effect. **That cannot work here** — the
thing being eaten is INSIDE the stage, and the pricing frame is an opaque panel
that would paint straight over the front. So `#pxenv` goes above the stage and
studio is revealed by the fade. The hand-off is seamless either way: the shader
floors its black at `#141414`, which is studio's own fill to the byte.

**AND SOURCE ORDER IS NOT WHAT PUTS IT ABOVE.** This shipped placed after the
stage's section with no z-index, on this subtree's own rule that DOM order is the
only z-order — and studio's entire frame was readable straight through the black
a quarter of the way into the beat, which is what "the studio section frame
overtakes the shader" was. Measured: 246 bright pixels below the front, spanning
every row down to 1072 — the headline, the HUD and the construction.

`.offerings`, the section this stage lives in, carries **`z-index: 2`** ("over the
fixed hero panel"). A positioned element at `z-index: auto` sorts as 0, so the
stage always outranked the canvas and tree order never entered into it. Two things
were eliminated before that was found: the stage's `will-change: transform` (drop
it and nothing changes) and the canvas's own `display: none` park. `#pxenv` is
`z-index: 3`, and 3 rather than more because the loader's curtain is 9999 and has
to stay over everything. After it: **51** bright pixels, in rows 400..488 only,
which is the shimmer's own glow and its crumbs.

**The hero pair genuinely does the opposite, and its CSS is the accurate record
where §2 above is stale.** `#env` sits at `z-index: auto` under `.offerings`'s 2,
so section 2's type really does ride up ON the devoured black — measured at
scroll 1210, its lede, its Get-manifesto button and its manifesto card are all
readable across a fully devoured hero. That reads correctly there because section
2's content sits some 500px down inside its own panel, so it only arrives once the
front is already at the top. Studio's content starts at panel-local 252 with its
arcs authored 111px ABOVE its top edge, so it arrives behind a front only a
quarter of the way up. Same arrangement, different content offset, opposite
result — which is the whole reason this canvas is ordered and that one is not.

### One engine, two drivers — and what is actually shared

`shader.js` gained `window.ENVKIT` and **nothing else changed in it**. It exports
VALUES only — `VERT`, `FRAG`, `BIAS`, `BAKE`, the live table `P`, `DARK`, `gap()`.
Not one function, and not by oversight: `drawBias`, `bakeFields`, `uploadCurve` and
`compile` are every one of them closed over the hero canvas's GL context.

`pxenv.js` therefore carries a TRANSCRIPTION of `boot()` — 175 lines of context
plumbing with no hero-specific decision in it — and the uniform upload block
verbatim. Duplicated deliberately rather than lifted: lifting restructures the file
that carries run 3's verbatim uniforms and the hero's measured 0-diff behaviour, to
share code that has not changed since it was written. Both ends say so.

The bookkeeping genuinely differs, which is why this is two drivers and not a
missed abstraction:

| | hero | pricing |
|---|---|---|
| welded to | `.sec2`'s top | `.studio`'s top |
| creep | 0.20 of raw page scroll | 0.10 **net** against a stage at 0.60 |
| normalised against | `vh x 1200/1080` | the front's own starting row |
| zoom | 1 -> 0.9298, into an overhang | 1.08 -> 1.00, out of a crop |
| canvas | under the next section | above the stage |

**Neither reads the stage's transform back.** Both derive the front from `SY.y` and
cached layout, work.js publishing the beat's figures through `WK_BEAT()` — because
a value read off a moving element carries the easing lag, and the front would
separate from the edge it is welded to by exactly that lag on every fast drag.

### The hold was dead scroll, and it is the shader's now

`K.hold1` was **1.00** — a full viewport in which the finished pricing state sat
and nothing moved. Reported as exactly that: *once the pricing section has fully
come into the picture I can still scroll for a while and nothing happens.*

It existed because the pricing state used to land on the last scroll frame of
the pin and the panel released on the same one, so the frame landed 27px short.
That is no longer the shape of the beat: the envelope follows the turn,
`exitT()` still clamps, and at `over == held` the turn is complete with `envPx`
at 0. The frame lands and **the next pixel of scroll starts eating it**.

Measured from the landing, every 200px of scroll now moves studio 200px and the
front with it — 0, 200, 199.4, 199.5, 199.9, 199.2, 198.8 — with no dead stretch
anywhere. Document 20824, down the whole 1080.

### The canvas sits BETWEEN the columns, so studio comes up ON the effect

Above the pricing frame so it can eat it, below studio so studio rides up with
the front welded under its top edge — the hero pair's arrangement. Last child was
tried and covers studio until the fade instead, which is correct by one reading
and wrong by the one that matters: studio should COME UP, not be hidden and then
appear.

**It cannot overtake the front, by construction.** The front IS studio's top edge
less the lead — `frontY = studioTop - gap` — measured **290.00 apart on every
frame** of the beat, through the eat and through the fade. Welded, not raced.

`position: absolute` with `top: calc(-1 * var(--sec2-y))`, because a fixed
descendant of a transformed element resolves against that element rather than
the viewport, so `fixed` would ride the stage.

`.pxmask` is the black FLOOR, not a cover: studio paints over it, which is the
point. It is what makes the devoured region genuinely black without a GL context
— the floor studio rides up on. Its top sits 120px under the front, below the
ragged line's deepest crest and well above studio's top at +290, so the shader
owns the band with the line and the crumbs in it and the plate owns everything
below.

### The frame edge: the turn's clip was cutting on the front's own row

The last thing standing, and the one that survived every change to the layering,
because no z-order can hide an edge the shader is not drawing over.

`.work__col.is-exiting { overflow: hidden }` switches the column's clip on for
the turn, and its comment gives the reason: *the only time anything reaches
outside the panel*. That was true until beat 6 was added after it. `is-exiting`
never comes off — `exitP` is pinned at 1 for the whole envelope — so the column
went on clipping right through the beat.

**And this column's bottom edge IS the front's own row.** Both are
`2160 + --sec2-y`: the column is 1080 tall at stage y 1080, and the front is
studio's top (`2450 + --sec2-y`) less the 290 lead. They are the same number on
every frame, to the pixel.

So the frame was being cut on exactly the line the shimmer wanders around, and
the line's excursion is —60px — measured spread 64px — so every dip exposed the
straight cut: photograph above, hard horizontal edge, black below. Visible at
rest, because the boundary does not need to be moving for the line to be sitting
below the cut.

`.work__col.is-exiting.is-enveloping { overflow: visible }` releases it the frame
the beat opens. The seed's own box then carries on **583px below the front**
(measured at raw 0.6: seed bottom 1015.2, front 432.0), so the ragged line always
has frame under it and the shader's black is what ends the picture. Nothing else
needs the clip by then: the copy has left, the construction is parked, the lens
is detached and the television has faded.

Checked at raw 0.3 / 0.6 / 0.85 — the photograph runs full-bleed into the line at
every one, with no straight edge anywhere near the front.

### Measured

The weld, walking the beat: `290.00` on **every** step, with the derived studio top
matching the measured one to the hundredth.

| raw | envT | frontY | studio top (measured) | weld | creep written | net drift |
|---|---|---|---|---|---|---|
| 0.25 | 270 | 810 | 1100 | **290.00** | 243 | −27 |
| 0.50 | 540 | 540 | 830 | **290.00** | 486 | −54 |
| 0.75 | 810 | 270 | 560 | **290.00** | 729 | −81 |
| 1.00 | 1080 | 0 | 290 | **290.00** | 972 | −108 |

And the far end, one boundary with nothing tuned to make it agree:

| envT | raw | alpha | studio top | canvas |
|---|---|---|---|---|
| 1080 | 1.000 | 1.000 | 290 | block |
| 1188 | 1 | 0.628 | 182 | block |
| 1296 | 1 | 0.255 | 74 | block |
| 1361 | 1 | 0.031 | **9** | block |
| 1370 | 1 | **0** | 0 | **none** |

The frame is hidden at raw = 1, not at alpha 0 — the front covers the viewport
there, and waiting for alpha would let a dimmed frame surface back through the fade
instead of studio behind it. The hero's own rule.

**Nothing upstream moved.** The hero reads `--hero-dark` 0.620 and drift -240 at
scroll 1200, -298 at 1490, `data-off` 1 — exact against the table under THE SCROLL
BUDGET. (That table's `--hero-zoom` column says 0.940 where the file gives 0.9298;
the cell predates `HERO_ZOOM` going to 0.0702 and is stale in the plan, not in the
code.) The cards still open to H = 928, centre pinned at 540, three 305s. Studio's
ladder still sweeps u 0.119 -> 0.376 -> 0.633 -> 0.890 -> 1 across index
0 -> 1 -> 1 -> 2, having MOVED with the splice rather than needing re-dialling —
which is what deriving its `v0` from `STAGE_3` bought.

Document 21904px at 1080 — up 483 from the splice, then down 913 when the beat's
rate went from LANDED to 1.0.

### Open

- **The census has not been re-run.** The turn already scrubs at 125ms median and
  this adds a full-viewport shader pass to the beat after it. They do not overlap
  — the frame is formed and static before the front opens, and the ripple parks on
  `.is-cold` — but the number is not measured. `K.envAmt` is the multiplier to
  measure against.
- `K.envPar` 0.10 and `K.envZoom` 1.08 are the only feel values in the beat.

---

## Section 4 — "studio" (Figma 903:15880)

1920x**824** panel, `#141414`, the band at panel-local y **231**. Column **1400,
centred** (x 260..1660) — the same column sections 2 and 3 use.

> **The 1080/252 pair below is the OLD frame and is kept for the reasoning, not
> the numbers.** The file's `stufio` frame (951:2879 inside 952:2990) is 824
> tall and the band came up 21px with it. See *The 952:2990 pass* at the end of
> this document for what changed and what it was measured against.

```
assets/css/studio.css        the panel, the type, the construction, the HUD
assets/js/studio.js          the construction generator, the focus ladder, the HUD
assets/img/icons/st-*.svg    bracket, faceid, alert glyph, dot cluster
ref/studio-spec.md           the approved design
ref/studio-plan.md           the implementation plan
ref/studio-preflight.md      the ffsbruh property pre-flight + every checkpoint
tools/probe-st.js            every box against its Figma coordinate + the 1.1x delta
tools/probe-stcons.js        construction geometry, arc tangents, containment
tools/probe-stfocus.js       the ladder parked at ten values of u
tools/probe-st-scroll.js     the ladder from REAL scroll, unparked
tools/probe-sthud.js         the HUD's three phases, sampled mid-animation
tools/probe-streveal.js      the third reveal instance, and no id collision
tools/probe-stperf.js        frame-time census
tools/probe-stshot.js        park the panel and a focus, for the diff
```

**Fidelity: 2.16% / mean 2.54 on focus state A, 2.11% / 2.33 on state B**
(`shots/st-diff-a.png`, `shots/st-diff-b.png`), against Figma's own renders of
`903:15746` and `903:15811`. Diffed at **both** focus states, not one.

### The Figma frame is a spec sheet, not a section

`903:15880` holds two copies of the same row — focus on line 1, focus on line 2
— plus `image 11164`, a screenshot of the easing panel reading
**`cubic-bezier(0, 0.93, 0.15, 1.14)`**. There is no 1920x1080 "studio" frame
anywhere in the file, and the `stufio` frames are 1920x**576** crops: the dashed
rect inside them is 636 tall and the dashed vertical 797. Solving each for
symmetry in a 1080 panel gives 246, 252.5 and 268.5, so the band sits at **252**.
Derived from three measurements that agree within 22px, not stated anywhere.

### No pin — the ladder rides the stage

The brief's first answer was a pinned three-beat panel; it was changed to **no
pin**. Nothing publishes to `WORK_PIN` and nothing clamps. The focus index is a
pure function of `--sec2-y`:

```
u     = clamp((v0 - v) / W + 0.5, 0, 1),  v0 = vh/2 - 2160 - listMid
index = 3-step ladder on u, +/-0.04 hysteresis
```

`v0` is derived from the list's own **measured** offset inside the panel
(`listMid = 554.6`), not the panel's — 14.6px apart, and deriving it means a
copy change that moves the list moves the beats with it. `W = 700` stage px
(~1167 scroll px at LANDED 0.60) is **the one number here chosen by feel**;
`ST.tune({W: n})` re-runs it live.

The hysteresis is load-bearing precisely *because* there is no pin: nothing
holds the page still at the moment of a change, so a trackpad resting on a
threshold would otherwise retrigger the whole re-pop every frame.

### The trigger was gated on the wrong thing, twice

Both the construction and the type reveal default to an `IntersectionObserver`,
and **both are wrong for this panel**. It is `position:fixed` inside the stage,
so its own rect never leaves the viewport; and observing the `.studio` spacer
instead — which is what the first pass did, copying section 2 — fires **1080px
late**. At a 1080 viewport the panel is dead centre on screen at scroll 12434
while the spacer's top edge is still at 13514. The construction stayed invisible
for the whole section and drew only after you had scrolled past it.

`--sec2-y` is the clock. It is written every frame, it has already had
`WORK_PIN` applied, and it is the only value that knows where this panel is.
studio.js drives the construction, the reveal (`manual: true`) and the ladder
off that one read, so the section has one opinion about when it arrived.

### The focus is a transform, and every value in Figma's delta is 1.1x

font-size 32 -> 35.2, letter-spacing -0.64 -> -0.704, line-height 43.2 -> 47.52.
That is one layer scaled, not three values chosen, so it is
`transform: scale(1.1)` — no relayout, and the overshoot curve does not thrash
layout at 60Hz. Measured: `focusDelta.ratio = 1.1000`.

**Rendering it natively at 35.2px instead makes no difference** — 41.47 against
42.63 mean on the focused-line band. The transform is not costing sharpness.

### Two elements per row, and the split is load-bearing

`textreveal.js` bakes each mask from its target's `getBoundingClientRect()`,
which on a scaled element returns the **scaled** box. With the transform on the
row itself, line 1 — focused from load — baked a mask 10% too large. So
`.studio__line` is a slot that never transforms and the span inside carries the
scale. The slot is 48 tall and 600 wide so the focused span (47.52 x ~555) is
never clipped by its own mask; Figma's list frame is 505 with a 562-wide focused
line overflowing it and `903:15758` does not clip, so overflowing is the file's
behaviour too.

### The HUD re-pops, and its position is derived

Full re-pop was chosen over a travelling rail. `top` is the focused row's centre
and is **not** transitioned — the move happens while the thing is invisible,
which is the whole point.

- **retract** 140ms, ease-in — blur to 6px, pull 18px inward, fade out
- **reposition**, instant, invisible
- **emerge** 420ms on the ease pic. `y2 = 1.14` **is** the overshoot; measured,
  the bracket's translate passes through 0 to **-0.6px** and settles. Nothing
  was added on top.
- `|delta index| > 1` skips the retract. Verified: the jump case shows no
  retract sample and lands on row 2.

Row centres are measured off the live rows. Figma's two hand-placed HUD
positions are **55px** apart while the rows are **62.5 then 57.5** apart, so
transcribing them would drift ~10px by line three.

### What the diff found that the build had wrong

- **The even 60px pitch was a mistake.** The first pass put the rows at
  221/281/341 arguing that an even pitch reproduced the block's 163 height
  exactly. It does — but so does Figma's own irregular 221/**283.5**/341, since
  the height depends only on the first top and last bottom. The even pitch
  bought nothing and cost 2.5px, which the diff found as a 4px ink offset.
- **A 1px baseline nudge.** Figma's node coordinates and Figma's render disagree
  by 1px on the list's baselines — the head and note match its render *exactly*
  at their node coordinate, the list sits 1px high. A 2-D alignment search put
  every list row at its minimum with dy=+1 in both states. The nudge is on the
  span's margin, so the list FRAME still measures on Figma's 221.

### What is left in the 2.16%, all of it identified

- **The focused line is 3px high and 3px right.** At the right alignment its
  error drops from 52.9 to 10.8, so it is position, not rasterisation. The 3px
  horizontal is **Figma's own**: its focused text node sits at x=**961.75**
  against lines 2 and 3 at 965, in both states, so Figma's render has the
  focused line sticking 3px left of the list. Reproducing that would mean
  scaling about a point 3px into the text, which has no principle behind it, so
  the list stays flush-left.
- **The 3px vertical is the best any consistent rule can do.** Figma anchors
  line 1's **top** when it grows (221 stays, 221+48) and line 2's **bottom**
  (283.5+43 = 326.5 = 278.5+48) — auto-layout artefact, not intent. Measured:
  `left center` leaves line 1 3px high and line 2 2px low; `left top` would fix
  line 1 and cost line 2 five; `left bottom` the reverse.
- **Hairlines land 1px apart.** A 1px CENTER stroke on y=93 covers 92.5..93.5,
  a rounding tie; Figma snaps up-left and Chrome down-right. Both horizontals
  and the vertical show it. The geometry is right — `probe-stcons.js` reads the
  arc tangents at exactly 92 and 450.
- **`OT Scholar` has one face in `fonts.css`.** Figma sets line 2 to weight 400
  and the other two to 350; both resolve to the same face, costing **1.7%** on
  line 2's width (297.8 against 303). Lines 1 and 3 match to 0.4%. Same class of
  note as the ABC Monument Grotesk substitution in section 3.
- **The heading is 2.44px narrow** across three flex children (421.56 against
  424) — Neue Montreal rasterising ~0.6% narrow, the signature already recorded
  for the hero.

### Performance

| phase | median | p90 |
|---|---|---|
| settled | **7.0ms** | 7.3 |
| mid re-pop (HUD + the text focus) | 6.9ms | 7.3 |
| construction drawing | 21.3ms | 33.6 |

Settled, studio costs the same 7ms floor sections 2 and 3 do, and **the re-pop
is free** — it is four small elements with a blur, and Chrome caches everything
else while nothing about it changes. The drawing figure is the `drop-shadow`
glow over the whole construction, which is the same trade section 3 makes.

### Open / next

1. **Studio is not in its final position.** The panel work transforms into goes
   between work and studio. `.studio__col`'s `top: 2160px` and `STAGE_3` in
   studio.js are the splice point; nothing else encodes 2160.
2. **`W = 700`** is feel, not measurement — the one number here chosen that way.
   The beats currently land either side of the moment the list is centred, with
   a long tail on line 3 as the section leaves. `ST.tune({W: n})` then
   `ST.park(f)` is the fastest way to try a number.
3. **No cursor spotlight field.** Section 2 masks its construction with a radial
   gradient resting at 0.05 and boosting to 0.24 under the pointer — a departure
   from its own file value. Studio rests at the file's **0.2** and has no
   spotlight; the brief's enumeration ("growing, glowing, staggered, settle") is
   the draw-on. It is ~20 lines and a mask if it should match section 2 there
   too.
4. **The plus marks are transcribed, not computed.** Section 2 computes its
   lattice and the computed set reproducing all five hand-placed marks is what
   validated the rule. No such rule exists here: the file marks x = 720 (the
   dashed vertical), 960 (where both arcs are tangent — not an edge of
   anything) and 1660 (the column's right edge), and pointedly **not** 260,
   which is an edge.
5. **The section has no tail.** Studio's 1800px spacer is exactly the runway to
   carry its own panel off the top at LANDED, so the panel's bottom edge reaches
   the screen top at max scroll and there is nothing below it. Fine while studio
   is last; whatever follows supplies its own.
6. **Nothing crosses studio's seam**, and the spec initially claimed otherwise.
   With the band at 252 the vertical runs panel-local 141..938 and the arcs
   195..851 — all inside the 1080. The seam is still open (no clip was added),
   there is simply nothing to prove crossing it. `probe-stcons.js` checks
   containment instead.

---

## Section 5 — FAQ (Figma 951:2787 in 952:2990)

1920x1013, fill `#141414`, the FOURTH panel on the shared stage at
`3274` = 2450 + studio's own **824** (it was 3530 against a 1080 slot; see
*The 952:2990 pass*). Plan and every number:
`ref/faq-footer-plan.md`; the property dump is `ref/faq-probe.txt`.

```
assets/css/faq.css              the panel, the heading, the accordion, the field
assets/js/faq.js                the construction generator, the draw-on, the rows
assets/img/icons/faq-chevron.svg  exported, NOT drawn — see below
assets/img/icons/faq-cloud.svg  the 44x44 pixel cloud the heading's inset is for
tools/probe-faq.js              lands the panel and reports its geometry
tools/probe-faqcheck.js         the whole fidelity check: boxes, states, clicks
tools/probe-faqtype.js          which type setting reproduces the file's widths
ref/faq-figma.png               Figma's own render of 951:2787, the diff target
shots/faq-diff3.png             the overlay this section was picked up against
```

### Studio moved with it, and it is one number

The file's studio frame is **824** tall now, not 1080, and its construction
came up 21px. `T` goes 252 -> **231** and everything else in studio.js is
band-local and rides it. Derived three ways rather than nudged: the two
horizontals measure at absolute 324 and 681 against a band-local `HY` of
[93, 450], so T is 231 from either; and the arcs' measured centres,
(960, -2981) and (960, 3983) at r = 3304, put their tangents at 323 and 679 —
the same two rules. Three numbers, one answer.

### The accordion is one animated height, and the file authored both ends

Rows are **73 shut and 179 open**, and BOTH states exist in the file, so the
open height is measured rather than chosen. The answer is laid out at full size
from the first frame and the row's own `overflow` is the only thing hiding it —
the pricing stack's construction exactly, and for the same reason: one value
animates and everything else is layout.

Two things the dump gave that no screenshot would:

- **the last row carries an EMPTY stroke array.** No rule on it at all, where
  every other row has 1px of `#FFF1E9` at 12%.
- **the answer's type is solved, not picked.** The block is 889 x 86 at
  (754, 655) in a row at 587, so it sits 68 down, and 86 over the two lines
  that copy wraps to is a 43.2 line-height — which is the site's own
  `OT Scholar 350 32px/43.2px`, the setting studio already carries. Two
  measurements agreeing is what says it is the right face and not one that
  merely fits.

### The chevron is exported, and the export is the argument

`chevron-right-small` is a 10x6 BOOLEAN UNION. Exported through the images API
it comes back as a **pixel-stepped** chevron — 2x2 blocks in a stair, matching
the site's icon language — not the smooth one anybody would have hand-written.
It sits at (7, 9) inside its 24x24 instance box.

### The construction is generated, and the draw-on is section 2's

Nothing traced. Seven lines, an arc and six marks, all from the measured
geometry — three verticals at x **260** (y -60..1166), **720** (y -60..1137) and
**1660** (y -60..1086), each starting ABOVE the frame and running past its
bottom; four horizontals at y **219** (x 720..1660), **221** and **343** (both
x 260..720) and **276** (x -310..720, which starts off the frame's left edge);
the six 6x6 plus unions; and `Ellipse 30`.

**The arc's centre is derived and then checked.** A 2130 circle at (-344, 342)
has its centre at (721, 1407) with r = 1065, and 721 is the inner vertical at
x 720 to within a pixel — which is what says it was placed against the column
rather than by eye. Only the visible span is emitted, for the reason section 4
records: a whole circle is thousands of px of path the rasteriser culls, and
`getTotalLength()` on it makes the draw-on stagger meaningless.

**And the visible span is not the whole circle — the ellipse is an ARC.**
`arcData` is `{ startingAngle: 3PI/2, endingAngle: PI, innerRadius: 1 }`: a
sweep from the circle's top `(721, 342)` round to its left `(-344, 1407)`, which
is the upper-left quadrant and nothing else. `figma_probe.py` does not print
`arcData` and a screenshot cannot show an absence, so this was the one property
only the REST node JSON had.

Three phases, section 2's own mechanism: the strokes draw in behind a dash
offset, the marks pop once the lines land, then the gradient field settles —
outer stop down to **8%**, inner stop up, so the construction rests dim and
lifts under the cursor. The trigger reads `--sec2-y` rather than an observer,
because this panel is inside a `position: fixed` stage and an
IntersectionObserver reports the STAGE's intersection, not the panel's —
section 4 hit exactly that and records it.

### Verified — against Figma's own render, which is the step that was skipped

`ref/faq-figma.png` is `951:2787` out of the images API at 1x;
`shots/faq-built3.png` is the panel landed by `tools/probe-faq.js`;
`shots/faq-diff3.png` is the overlay.

**2.464% differing pixels -> 1.434%, mean delta 2.94 -> 1.43.**

Measured, not eyeballed — every number below is off the two PNGs:

| | Figma | built |
|---|---|---|
| verticals | 260, 720, 1660 | 260, 720, 1660 |
| row rules | 294, 367, 440, 513, 586, 765 | same, to the pixel |
| construction rule over row 1 | 219 | 219 |
| arc, right branch at x 800/1000/1200/1600 | 20, 20, 20, 20 (bare panel) | 20, 20, 20, 20 |
| plus marks, 6x6 mean | 70.5 .. 73.5 | 77.5 .. 83.4 |
| cloud, px over 128 in its 44x44 | 384 | 374 |
| chevron peak | 255 | 255 |
| heading line 1 ink | x 260..515 | x 260..515 |
| heading line 2 ink | x 314..599 | x 314..599 |
| answer block ink | x 754..1599 | x 754..1599 |

Geometry off the live page: cloud at (260, 304.1) 44x44, head at (260, 222.1),
list at (730, 222.1) 930x616, rows **73, 73, 73, 73, 73, 179, 72**, 8
construction paths and 6 marks, `is-marked` and `is-settled` both reached, one
row open at a time, chevron at `matrix(-1, 0, 0, -1, 0, 0)`, no console errors.
`tools/probe-faqcheck.js` re-runs the whole check.

### What the diff found, and what each one actually was

The five suspects the first pass listed were a reasonable ranking, and four of
the five were wrong about the cause. The diff was worth more than all of them.

1. **The chevron's orientation was never the problem.** The 10x6 union is drawn
   pointing down and Figma's render shows down-when-shut, up-when-open. Down
   plus a 180 rotate was already right. What WAS wrong is that the chevron
   carried `opacity: .7` — the file's 0.70 layerOpacity is on the question's
   TEXT node alone and the instance has none. It measured 185 against Figma's
   255, which is 0.725, which is the .7 showing up in the pixels.
2. **The row rules were the real thing, and the file is explicit.**
   `individualStrokeWeights { top: 0, right: 0, bottom: 1, left: 0 }` with
   `strokeAlign: INSIDE` — bottom only. Built as a `border-top` it put a rule at
   222 that Figma does not have and moved every other one up a pixel:
   222/295/368/441/514/587/766 against Figma's 294/367/440/513/586/765. The rule
   ABOVE row 1 is not a row border at all, it is `Line 287` in the construction.
   Moving it also un-stacked the hover sweep, which was drawing a second line a
   pixel above the rule (97 and 70 where Figma has one 49).
3. **The heading's face was right; its tracking was missing.** NeueMontreal-Medium
   500 56/67.2 was correct, but `letterSpacing: -0.56` was not carried. With it,
   both lines land on Figma's ink to the pixel. Same story on the answer:
   OT Scholar 350 32/43.2 was solved correctly, `-0.64` was missing, and with it
   the block matches at x 754..1599. **The questions are the one type gap left**
   — see below.
4. **The six plus marks were under the field's mask**, exactly as suspected, and
   `offerings.js` already records the same correction in its own words: the
   marks are `#D9D9D9` at full strength, they are not construction lines, and
   they do not carry the lines' 20%/8%. Inside the field they measured 36
   against Figma's 217. They now hang off the svg after `geo`, outside the mask.
5. **Four of the seven construction lines were missing, and the diff is the only
   thing that said so.** `Line 267` (x 720), `Line 284` (x 1660), `Line 268`
   (y 276, running off the frame's left edge) and `Line 287` (y 219, spanning
   the accordion) were all in the dump and none were built. The tell was there
   before the diff and was not read: **every one of the six marks sits on a
   crossing**, and three of those crossings do not exist without 267 and 287. A
   mark floating on nothing should have said the line was missing.

   And a sixth thing nobody listed: **`Ellipse 30` is an arc, not a circle**, so
   the build drew a second branch straight across the accordion that Figma does
   not have at all.

   And a seventh: **the 54px inset on the heading's second line is a SLOT.**
   `wondering...` sits at x 314 because a 44x44 `cloud` instance sits at 260.
   The first pass reproduced the inset and left the hole empty. Exported through
   the images API the cloud comes back **pixel-stepped in 3.667px blocks** — the
   same icon language as the chevron and the plus marks, and the argument for
   exporting rather than drawing it.

### The one gap left, and it is an asset

**The questions want `NeueMontreal-Bold` 700 and the site has no bold face.**
`fonts.css` ships a single Neue Montreal at weight 500, so 700 resolves to a
synthesised bold: the stems thicken, the advances do not. Measured on the page,
every question lands 4-7px short of the file's own box widths — 232 -> 224,
216 -> 208, 173 -> 167, 155 -> 150 — and no letter-spacing closes that honestly,
because widening the tracking to make the total match puts the right width on
the wrong rhythm. Searched: the face is not in `assets/fonts/`, not elsewhere
under `D:/ultron jits/`, not in the Windows font store. Declared at **700 with
`letter-spacing: .32px`** so the day a real `NeueMontreal-Bold.woff2` lands in
`fonts.css` the numbers close on their own. Recorded here beside
`ABC Monument Grotesk` in open item 12 — it is the second substitution in the
build and the only one in this section.

The rest of the residual 1.43% is the **construction's own field**: the lines
rest at 8% where the file draws them flat at 20%, which is section 2's settle
behaviour and what `ref/faq-footer-plan.md` asked for. It is a deliberate
deviation, not a miss, and a static diff can never clear it.

### Open

- The file repeats *"What does CNVRT actually do?"* as rows 1 and 5. Left as
  the file has it rather than invented over — worth a copy pass.
- The bottom status bar (`951:2814`, chips at `cornerSmoothing: 1.0`) is
  authored at y 1176 in a 1013 frame, so Figma cuts it. Not built.
- The footer's three steps (954:3008) are specced in `ref/faq-footer-plan.md`
  and not started.
- **`NeueMontreal-Bold.woff2` is the one asset this section wants.** See above.
- The hover reveal fires `TR.play` per row on `pointerenter`; it has not been
  checked against the reference clip the way section 2's front was.

---

## The 952:2990 pass — the two frames as one wrapper

`952:2990` is the wrapper, 1920x1837 at (-1807, 7320), and it holds exactly two
frames: `951:2879` **stufio** 1920x**824** and `951:2787` **faq** 1920x1013 at
y 8144. 824 + 1013 = 1837, so **the two frames are flush — studio's bottom edge
IS the faq's top edge**, and the verticals the two share (260, 720, 1660) are
one unbroken line through the join. `Line 283` even runs to y 917, 93px past
studio's own bottom, to weld it.

Reference renders: `ref/951-2879-figma.png`, `ref/faq-figma.png`,
`ref/952-2990-figma.png`. Diffs: `shots/st-diff9.png`, `shots/faq-diff5.png`,
`shots/wrap-diff3.png`.

| | before | after |
|---|---|---|
| studio panel vs `951:2879` | 2.990% | **1.117%** |
| faq panel vs `951:2787` | 1.434% | **1.418%** |
| wrapper vs `952:2990` | — | **1.681%** |

The wrapper number is the loosest of the three and deliberately so: at the one
scroll where both panels are on screen together the faq is still behind the
pricing envelope's front, so its type reads at 47% of full. Landed on its own it
measures 255 against Figma's 255 — the front is doing what it is meant to, and
the wrapper shot is there for the SEAM, not for the type.
| seam gap | 256px | **0** |

### 1. The gap, and it was a slot that outlived its frame

`.faq__col` sat at `2450 + 1080` because studio's panel was still declared 1080
tall after the file's frame became 824. That put **256px of black between the
two sections** and cut every shared vertical in half at the join. Three numbers
move together and they are all the frame's own height: `.studio__col`'s
`height`, `.stcons`'s `height` and viewBox, and `studio.js`'s `PANEL_H` to 824;
`.faq__col`'s `top` and `faq.js`'s `STAGE_Y` to **3274**. `probe-wrap.js`
asserts it: studio bottom 925, faq top 925, `seamGap: 0`.

The `.studio` spacer is still 1800 (it was derived as 1080 / 0.60). At 824 the
same derivation gives 1373, so there are ~427 scroll px of slack after the faq
has left. Harmless — the footer is not built yet — but it is slack, not intent.

### 2. Every construction line in studio was replaced, and the build still had the old one

The file no longer has a dashed **rectangle**. It has three dashed verticals and
two solid horizontals:

| node | frame-local | dashes |
|---|---|---|
| `Line 261` | x 260, y 59..824 | **4/5** |
| `Line 283` | x 720, y 59..**917** | 4/6 |
| `Line 284` | x 1660, y 59..824 | **4/5** |
| `Line 260` | y 324, x 260..1660 | solid |
| `Line 254` | y 681, x 260..1660 | solid |
| `Line 281/282` | y 534, 44 wide at x 889 and 1553 | solid, 40% |

The old `RECT` (260,207)-(1660,843) put a rule at y 207 and another at 843 that
Figma has no ink on at all, and its side edges ran 207..843 where the file's
verticals run 59..824. Four separate corrections came out of rebuilding it:

- **the dash pattern is not one pattern.** 4/6 on the middle vertical, **4/5**
  on the two edges. The build had 4/4 on the rect and 4/6 on the vertical.
- **the dash PHASE follows the authoring direction.** The wipe wants the line
  drawn bottom-up; the file authors it top-down, and a dash pattern starts at
  the path's start. Drawn bottom-up the period and duty measured correct — 4 on,
  5 off, right column — and still diffed red the whole way down, because every
  dash sat 2px out. The visible path is now authored top-down and only the
  reveal mask runs bottom-up, plus a 2px `stroke-dashoffset` on the edges. The
  runs now read `ON 1, off 5, ON 4, off 5, ON 4, off 5` in both.
- **the horizontals were half a pixel low.** These are LINE nodes with a CENTER
  stroke, not the rect's INSIDE one: Figma renders y 324 on pixel row 323. Drawn
  at `y + 0.5` both rules sat a row low; it is `y - 0.5`.
- **the arc tangents are NOT the horizontals.** The lower arc was built as
  `HY[1] + r`, i.e. tangent at 681, where the file's `Ellipse 28` is centred at
  (960, 3983) and is tangent at **679**. Two pixels, across the whole frame —
  the reddest thing left after the geometry was right. The tangents are 323 and
  679 where the rules are at 324 and 681, and none of those four are the same
  number.

### 3. `--st-top` was never moved with `T`, and it is 21px

`studio.js` was corrected to `T = 231` when the frame became 824. `studio.css`
still said `--st-top: 252px`, so **the construction drew at the file's y and
every piece of content sat 21px below it** — the heading's ink band measured
381..431 against Figma's 360..410, and all three list lines were the same 21
out. Derived three ways from the file rather than nudged: the heading is
authored at 347 and sits at `+116`, `Not everyone` at 422 at `+191`, the list at
452 at `+221`. `347-116 = 422-191 = 452-221 = 231`. After: heading 360..410,
exactly Figma's.

### 4. THE STAGE WAS RENDERING ON A HALF PIXEL — everything inside it was soft

The largest single finding, and it is not in any one section.

`.offerings__frame` carries `will-change: transform` and
`translateY(var(--sec2-y))`, and `offerings.js` wrote that variable as
`v.toFixed(2)` — **-2743.55px**. That makes it a composited layer whose raster
is then placed on a half pixel, so *everything on the stage* — sections 2, 3, 4
and 5, every glyph and every 1px construction stroke — was drawn soft.

Measured, on the same shot, against Figma's own render:

| | fractional stage | rounded stage | Figma |
|---|---|---|---|
| a 1px 20% rule | rows 29 / 49 / 29 | one row at **67** | one row at **67** |
| studio's 4/5 dash | 6 on, 3 off | **4 on, 5 off** | **4 on, 5 off** |

Both artefacts vanished on rounding and nothing else changed. `--sec2-y` is now
`Math.round(v)`. `work.css:412` and `:442` take `top: calc(-1 * var(--sec2-y))`,
so they get whole pixels out of the same change. The travel is 0.60 of scroll,
so this quantises the stage to 1px steps rather than 0.6px ones — invisible at
scroll speed, where the smear was not. `v` itself stays unrounded for the
asset's lead and rotation, which are continuous.

This is almost certainly a large part of what "the fonts are fucked" was: type
on the stage was permanently half a pixel off its own grid.

### 5. The constructions were arriving late, and it was measured before it was changed

`tools/probe-drawtime.js` scrolls each panel in at ~1200px/s and records the
scroll and ms at which the draw is triggered and at which it settles.

| | trigger (panel visible) | trigger→settled | panel top when it landed |
|---|---|---|---|
| studio, before | 20% | 2373ms / 580px | 274 — i.e. as the panel finished arriving |
| studio, after | **7%** | **1506ms / 520px** | **463** |
| faq, before | 26% | 1131ms / 440px | 555 |
| faq, after | **9%** | **867ms / 380px** | **706** |

Two changes, both in the same spirit. The gate goes from a quarter of the panel
to **8%**, because a quarter of studio's 824 is 343 scroll px after its top has
crossed the viewport bottom and the draw then ran on top of that. And the draw
itself is roughly halved — studio's two arcs alone were 1800ms each starting at
420 and 520. The shape is unchanged: still outward-in, still heavily overlapped
so it reads as one assembly rather than a queue. `window.ST_DRAW.scale` scales
studio's whole timeline live for dialling.

The marks no longer pop at a fixed 1500ms; they are derived from the strokes'
own tail, so changing a duration carries.

### 6. Two type faces are missing, and only two

Full audit in `tools/probe-type.js` — every text node in both frames measured
against the width Figma gives the node (an auto-width TEXT node's box IS its
ink).

| | file | want | got | |
|---|---|---|---|---|
| `Are we for` | NeueMontreal-Medium 56/67.2 ls -0.56 | 243 | 241.6 | -0.6% ✓ |
| `you?` | same | 117 | 115.9 | -0.9% ✓ |
| `Not everyone` | OTMarmo-Book 16/16 ls 0.32 | 109 | 109.2 | +0.2% ✓ |
| `Understands you and…` | OTScholar-Regular 32/43.2 ls -0.64 | 511 | 510.2 | -0.2% ✓ |
| `Executes with ownership.` | same | 356 | 354.4 | -0.4% ✓ |
| `Thinks like a partner.` | **OTScholar-Book** 35.2/47.52 | 334 | 327.5 | **-1.9%** |
| faq questions (x6) | **NeueMontreal-Bold** 16/16 ls 0.32 | 143..232 | | **-3.2 to -4.0%** |

Everything the site has a face for lands inside 1%. The two that do not are the
two faces `fonts.css` does not carry:

- **`NeueMontreal-Bold`** — one Neue Montreal is embedded, weight 500.
- **`OTScholarUnlicensedTrial-Book`** — one OT Scholar is embedded. It was
  declared at weight **400**, which is Book's weight, so the focused line asked
  for 400 and silently got the Regular. It is now declared at its true **350**:
  the pixels today are identical (400 still falls back to it) but the
  declaration is honest and dropping a Book in at 400 fixes the line with no
  other change. The three OT Marmo weights in `fonts.css` are genuinely three
  distinct faces (different byte lengths and hashes), so this is a gap in the
  asset set and not in how it is wired.

Neither face is in `assets/fonts/`, anywhere under `D:/ultron jits/`, or the
Windows font store. Both are declared at the weight the file asks for so they
resolve the moment the files land.

### What is left, and why each one is left

- **`Line 283`'s column.** Figma renders the x 720 vertical on pixel column
  **719** in the studio frame and on column **720** in the faq frame — the same
  authored x, the same frame origin, two different columns. That is Figma's own
  exporter rounding a .5 boundary, and matching it per-line would be encoding a
  rasteriser inconsistency. The build puts all three at `x + 0.5`.
- **The focused list line sits 2px low** (522..556 against 520..554), and the
  HUD tick at y 534 follows it to 536. Both move together and both are on the
  line whose face is missing, so this is not separable from OTScholar-Book until
  that face exists.
- **The alert icon's bloom is slightly tighter than Figma's** — 497 lit pixels
  against 1081 in a 40x40 box. The three stacked copies are all present and the
  glyph and box are on their coordinates; it is the outer 25px LINEAR_DODGE copy
  reading weaker. Pre-existing, not touched in this pass.
- **The faq construction rests at 8%** where the file draws it flat at 20%. That
  is section 2's settle behaviour and what `ref/faq-footer-plan.md` asked for —
  deliberate, and a static diff can never clear it.
- The `.studio` spacer's 427px of slack, above.

### Tools this pass added

```
tools/probe-stpanel.js     lands studio's panel on a WHOLE pixel and clips its 824
tools/probe-wrap.js        both panels at once; asserts the seam gap is 0
tools/probe-drawtime.js    when each construction triggers and lands, in scroll px
tools/probe-type.js        every text node in both frames vs the file's own widths
tools/probe-stlines.js     class, dash, bbox and mask chain of every stroke
tools/probe-stblur.js      walks the ancestor chain for the layer that softens it
ref/_wrap.json             952:2990 at depth 8 — the source for every number above
```

A note on all of them: the stage travels at 0.60 of scroll, so the reachable
panel tops are 0.2px apart and no scroll lands one exactly on a whole pixel.
Before the stage was rounded, every probe here had to snap the residual out with
a translate or it measured the sampling instead of the build — a 4px dash read
as 6, and a 1px rule read as three rows. That is how the half-pixel layer was
found in the first place.

---

## The construction pass — why nothing was ever visible

Reported as "I don't see any construction line happening", and the headline
finding is that for the faq that was **literally true after the first time**.

### 1. The faq construction could not rewind, so it drew once and never again

`faq.js`'s `reset()` restored the dash offset by reading the length back out of
the element's own style:

```js
s.el.style.strokeDashoffset = s.el.style.strokeDasharray.split(' ')[0];
```

The value was written as `"1226 1226"`, but **the browser normalises the inline
string to `"1226, 1226"`** — so the split returned `"1226,"`, with the comma
attached. That is not a valid `<length>`, the assignment was silently dropped,
and the offset stayed at 0. Traced on the page: after `FAQ.reset()` the inline
`strokeDashoffset` still read `"0"`.

So the rewind never rewound. The panel drew on its first arrival and every
later approach found it already complete, with nothing to watch — and because
the gate at the time opened while the panel was still a sliver at the bottom of
the screen, that one and only draw happened off screen. The length is now kept
on the step where it is computed and nothing is parsed back out of a style
string, which is what `studio.js` already did.

**The marks had the same class of bug.** Their transition carries a long delay
so they pop after the lines land, and that delay applies to the way OUT as well
— removing `is-marked` left them at full opacity for the whole delay, by which
time the replay had put the class back. Transition off, snap, transition on, in
both files.

### 2. The gate was 25%, then 8%, and both were wrong

25% fired late. The correction to 8% was worse in the other direction: the draw
ran while the panel was still a sliver at the bottom of the screen and was over
before it was in front of anyone. It is now **40% of the panel on screen** in
both — the same test `offerings.js` uses against its own 802 box. Measured on
the page, the gate now opens with **0.45** of studio and **0.41** of the faq
shown.

### 3. And the pace should never have been cut

The previous pass halved both draws on the theory that the construction was
arriving late. The lateness was the gate; shortening the draw only made the
growth harder to see. Both are back at section 2's pace — it draws over 2820ms
— and staggered enough to read one at a time rather than as one event:

```
studio   verticals   0 / 170 / 340      dur 1100
         horizontals 560 / 760          dur 1200
         arcs        980 / 1180         dur 1800
faq      verticals   0 / 170 / 340      dur len*1.1, 700..1500
         horizontals 560 / 750 / 940 / 1130
         arc         1320
```

Sampled live through each module's own replay hook, lines started/finished:

| t (ms) | studio started/done | faq started/done |
|---|---|---|
| 0 | 3 / 0 | 0 / 0 |
| 810 | 7 / 0 | 5 / 0 |
| 1620 | 10 / 4 | 8 / 7 |
| 2450 | 10 / 5 | 8 / 8 |
| 3300 | 10 / 7, **settled** | 8 / 8, **settled** |

The marks hold at opacity 0 until the lines are down — studio's first lights at
**2929ms** and all six by 3331; the faq's at **2058ms** and all six by 2474.

### 4. Studio had no opacity field at all

This is why it never settled to 8% and why the cursor did nothing there. Its
strokes were a flat `rgba(255,255,255,.2)` with no gradient, no mask and no
pointer handler — section 2's whole mechanism was missing. It now has it:

- the stroke is plain `#fff` and **the field carries the level** (leave the .2
  on the stroke as well and the two multiply to 4%),
- both stops sit at the file's own **.20** while the lines draw, so the
  construction arrives flat and at full strength,
- on settle they split to **.30 under the cursor / .08 away from it**,
- and `pointermove` moves the gradient's centre.

The faq had the field and the 8% but **nothing moving it and no glow**. It has
both now, and its spot radius came down from 760 to **460** — section 2's is 300
in a 1400-wide viewBox, 21% of the width, where 760 in 1920 was 40% and wide
enough that the whole construction sat inside the inner stop and neither the
settle nor the cursor read as anything.

The box behind the spotlight is measured **lazily** in both: scroll and resize
only mark it dirty and the rect is read inside `pointermove`, which is not the
scroll path. `offerings.js` re-reads it on every scroll event, which is the
layout-thrash pattern `PERF-FINDINGS.md` calls out.

### 5. The faq's lines were half a pixel off — soft, and displaced at the seam

They were drawn on integer coordinates. A 1px stroke centred on an integer
straddles two device pixels and renders at half strength in both: measured, each
vertical came out as **two columns of 29** where Figma has **one column of 67**.
Centred on `x + 0.5` each lands on exactly one column — 260.5 to column 260,
720.5 to 720, 1660.5 to 1660, which is where Figma puts all three. Same for the
horizontals: 219.5 to row 219, 276.5 to row 276.

And it is the same convention `studio.js` uses for its verticals. It was not
before, so **the three columns the two frames share were half a pixel apart and
visibly jogged where the panels meet**. Verified on the wrapper shot:

| | studio column | faq column | |
|---|---|---|---|
| x 260 | 260 | 260 | aligned |
| x 720 | 720 | 720 | aligned |
| x 1660 | 1660 | 1660 | aligned |

### 6. The faux bold was mine, from the pass before

Declaring `font-weight: 700` on a family that ships only a 500 makes Chrome
**synthesise** the bold — it smears the 500 outline wider — and the questions
came out visibly chunky. That is worse than the substitution it was meant to
declare honestly. The same applied to studio's focused line once OT Scholar was
re-declared at 350: asking for 400 with no 400 face made Chrome fake it there
too. Both now carry `font-synthesis-weight: none` (and the older
`font-synthesis: none`), so the real face renders untouched and the declared
weight still resolves the day the missing files land. Verified live:
`font-synthesis-weight` computes to `none` on both.

### Where the diffs landed

| | before this pass | after |
|---|---|---|
| studio vs `951:2879` | 1.117% | 1.283% |
| faq vs `951:2787` | 1.418% | **1.347%** |

Studio's rises and that is correct: its construction now RESTS AT 8% where
Figma's render draws it flat at 20%, which is the behaviour that was asked for
and which section 2 has always had. A static diff against a flat render can
never reward it. The faq's falls because the half-pixel correction made every
line crisp and correctly placed, which more than offsets the dimmer rest.

### Tools

```
tools/probe-growth2.js   forces a clean replay and samples every line's progress
tools/probe-final.js     marks vs lines, the settled stops, the spotlight, fonts
tools/probe-faqdraw.js   traces the dash offsets through a reset - this is the
                         probe that caught the "1226," string
```

---

## The column pass, and the footer

### 1. Four sections, four conventions, one visible jog

The verticals are meant to be one column running the height of the page, and
they were not. `tools/probe-columns.js` resolves every construction stroke in
every section into ONE page-space x — each SVG has its own viewBox (work's is
rebuilt in VIEWPORT pixels, section 2's carries a -576 min-y) so a line that is
"1660" in four files can land on four different device columns. It did:

| page column | offerings | work | studio | faq |
|---|---|---|---|---|
| left (260) | 260.5 | 260.5 | 260.5 | 260.5 |
| right (1660) | **1659.5** | 1660.5 | 1660.5 | 1660.5 |

One pixel, running the full height of the page, at every section boundary.

The cause is that `offerings.js` draws its rectangles with the INSIDE-stroke
convention a Figma FRAME actually has — `x + 0.5` on the left, `x + w - 0.5` on
the right — while every other section draws LINE nodes at `x + 0.5`. Faithful
per node, wrong across the page. All four edges are now `+ 0.5`, which costs
each rect one device pixel of width against its own frame and buys the column.

**It also un-doubled three lines.** Rects [0,335] and [335,535] drew their shared
boundary at 334.5 AND 335.5 — two adjacent columns, a 2px smear where the file
has one rule — and at 535 that pair had `Line 278` sitting between them at a
flat 535, straddling two columns at half strength. Three strokes inside one
pixel, which is the "random shit overlapping". With `+0.5` everywhere they
collapse onto the single column they were always meant to be. The remaining pair
at 535/536 is the file's own: rect D is 536 wide where the boundary above it is
535, and that 1px step is authored.

After: **all four sections on 260 and 1660, every stroke on a whole column.**

### 2. The stage was shorter than the things on it

`.offerings__frame` is `overflow: hidden` and was **4543** tall — 3530 + the
faq's 1013, a number that outlived both changes under it. The faq had moved up
to 3274 when studio's panel became its own 824, and the footer then went on at
3274 + 1013 = **4287**. At 4543 the footer had 256px of itself on the stage and
the other 824 clipped away.

**A clipped panel keeps a perfectly correct `getBoundingClientRect`.** Every box
measured right, every computed opacity was 1, `elementsFromPoint` at the CTA
returned the section behind it, and the screenshots came back black except for
the one row of plus marks that fell inside the first 256px. The stage is now
`4287 + 1080 = 5367`, i.e. the last panel's top plus its height.

### 3. The faq's hover reveal has never run — and not for the reason it looked like

`faq.js` fires it as `window.TR && window.TR.play(...)`. `window.TR` **does**
exist: `makeReveal` assigns `window[CFG.name]` and section 2's call passes
`name: 'TR'`, so grepping for `window.TR` in textreveal.js finds nothing while
the object is there at runtime. What is not there is `play` — the instance API
is `{ P, total, state, get, run, park, tune }`. The guard is falsy, so the call
has always been a silent no-op.

It also would not have been the right object: `TR` is SECTION 2's instance,
bound to `.offerings` and its targets. A reveal belongs to the section whose
copy it masks, which is what the footer's two new instances below do.

---

## Section 6 — the footer (Figma `954:3008`)

```
assets/css/footer.css           the panel, the three states, the bar
assets/js/footer.js             the plus lattice, the HUD, the three-beat run
assets/img/footer/sky.png       `sky-2-earth-curvature 1`, the node's own render
assets/img/footer/dumbell.svg   the 80x80 glyph in `Ship _ stronger.`
assets/img/footer/starship.svg  the 80x80 glyph in `Ship _ faster.`
assets/img/footer/social.png    the LinkedIn + X pair, 38x14
ref/footer-hud.json             `hud piece 1` extracted: 19 lines, 4 dots, 4 labels
ref/footfull-937-*.png          Figma's own renders of steps 1 and 3
tools/probe-footer.js           lands the panel at a chosen u and clips its 1080
```

### It is one panel and three keyframes, not three sections

The wrapper is 1920x3712 and holds three 1080-tall `footer` frames at y 0, 1316
and 2632 — `937:1209`, `937:1623`, `937:320`. They share the same sky, the same
plus field and the same HUD in three states, so this is ONE panel on the stage
whose contents move, at 4287, flush behind the faq like every other one.

### What is generated and what is exported

- **The plus field is a lattice**, not a tracing: 6x6 unions on a **200 x 170**
  pitch from (-43, -58) at the file's own 0.40. The file's 11 x 8 = 88 marks
  fall out of those four numbers, which is the check that the pitch is right.
- **The HUD is extracted, not typed.** 19 rules, four 2x2 pixel dots and four
  `00./` labels, pulled out of the node into `ref/footer-hud.json`.
  **Four of the nineteen are DIAGONAL** — `Line 69/74/96/97` are 18.2 x 10.9,
  both dimensions non-zero, and they are the reticle's corner ticks. Emitted as
  horizontals they came out as four stubby rules in the wrong place. Sampled off
  Figma's render the four slopes are +0.59 / -0.60 / -0.60 / +0.59, so a tick
  leans backslash at top-left and bottom-right and slash at the other two.
- **The glyphs are exported** — `Dumbell` and `Starship space` are 80x80
  instances over vectors and come back pixel-stepped, the same icon language as
  the faq's cloud.
- **The sky is ONE plate at two rects**, and that is what "the world comes in"
  means: 3044.5x1717.5 at (-548.3, 458) for the first two frames and
  2049.6x1155.7 at (-50.8, 146) at the third. Bigger and lower to smaller and
  higher. The transform is derived from the two rects rather than dialled —
  scale is the ratio of the widths and the offset is the difference of the
  origins — and it carries `mix-blend-mode: screen`, the file's own blend.
- **The CTA is a squircle carrying GLASS**: 105x29 at (908, 511), radius 7 at
  `cornerSmoothing: 1.0`. Cropped out of Figma's render it is DARKER than the
  panel with a light hairline top and bottom; a flat 10% white fill read as a
  grey rectangle sitting on the artwork, so it is a 4% ground with an inset rim.
- **`website.` is not solid.** The file fills it white at 16% and puts a 1px
  white 50% stroke on it — an outlined word, `-webkit-text-stroke`.

### Verified

**1.636% differing pixels against `937:320`, mean delta 2.58** — the same band
as studio (1.283%) and the faq (1.347%). Off the live page at u = 1: 88 plus
marks, 19 HUD rules, 4 dots, the CTA at (908, 511) and the headline lines at
(557, 439) and (774, 545), all on the file's own coordinates.

A note on the probe, because it cost two wrong readings: `--f-u` is **clamped**
to [0,1], so every scroll past the landing reads exactly 1 and "walk to the
scroll whose u is closest" picked the end of the page, where the panel is far
above the viewport. The clip then started at `scrollY` instead of the panel top
and the whole shot was offset — it read as the sky sitting 47px low. The walk
now targets a panel TOP, which is monotonic and unclamped, and refines to land
it just inside the viewport.

### Open

- **`MDTherm0v3Trial-Medium`** is the HUD's `00./` label face (8/12 at 0.72) and
  the site has no MD Therm. VCR OSD Mono stands in — it is the mono this build
  already uses for every HUD label. Third substitution, after NeueMontreal-Bold
  and OTScholar-Book.
- The deferred footer interaction — moving the mouse to the heart piece once in
  step 3 — is specced in `ref/faq-footer-plan.md` and not built.
- The `.footer` spacer is 2600. The panel's own 1080 needs 1800 at LANDED 0.60
  and the three beats want the rest; it has not been tuned against a real read.

---

## The storyboard — `962:5051`, and the footer's real choreography

The node is 13925x1143 and it is not a design: it is a **storyboard with the
brief written into it**. Five 1920x1080 frames laid out left to right — the faq,
then four footer states — with four TEXT annotations between them and two
easing panels pinned in as images. Everything below is quoted or derived from
it; nothing is chosen.

### What it says

> **1.** "so first treat this as the next section where when i start scrolling
> into it the text does the text reveal animation, and parallelly the pluses
> have scrolled up fast and come to a stop by the time the text gets revealed"
>
> **2.** "then check these two frames and check the hidden layers too so it does
> a quick swap in this manner"
>
> **3.** "then the planet image appears from the bottom after 300ms with this ease"
>
> **4.** "and that would last like 1200ms and while thats happening, on the 750th
> ms the texts can reveal with the text reveal effect and the line can form"

The two pinned assets are Figma's own easing panels, and they carry the numbers:

| | duration | curve |
|---|---|---|
| the swap | **600ms** | `cubic-bezier(0, 0.91, 0, 0.97)` |
| the planet | **1200ms** | `cubic-bezier(0.22, 0.58, 0.25, 0.98)` |

(There are no `visible: false` nodes anywhere in `962:5051` — scanned at full
depth. "the hidden layers" is the two frames themselves: they are the swap's
endpoints, and comparing them is what gauges it.)

### The swap is a CROSS, and both halves are on screen for it

`962:3647` and `962:4022` are the two frames the note points at:

| | 962:3647 | 962:4022 | |
|---|---|---|---|
| headline | 96px | 59px | **x 0.6185** |
| HUD | 2503 x 1328 | 1839 x 976 | **x 1.361 coming in** |
| CTA | 143.7 x 38.8 | 105 x 29 | **x 1.369 coming in** |

So the headline does not blur out and *then* the HUD arrive — they cross, and
both are up while it happens. The first build had the headline blurring to 0.72
and the HUD coming from 1.18; neither number was in the file.

**And the headline scales about a POINT, not its own box.** Solving
`centre_B = P + 0.6185 (centre_A - P)` for each of the two lines independently
gives P = (958.6, 540.0) from either one — the panel's own centre, to within a
pixel and a half. The HUD's 1.361 is about *its* centre, (965.5, 556), which is
what the two rects say when you difference them.

### The beats are TIMED, not scrubbed

The first build scrubbed all three off the scroll position. That cannot honour
"after 300ms" or "on the 750th ms" at all — at a slow read they stretch to
nothing and at a flick they never happen. Scroll now only ARMS each beat and
the beat runs on its own clock:

```
u >= 0.15   beat 1   TRF.run(true), and the field is carried up over the
                     reveal's OWN duration so the two land together
u >= 0.45   beat 2   is-swap        600ms
            +900     is-planet      1200ms   (600 swap + the note's 300 gap)
            +1650    is-bar         TRFB.run(true), and the rule forms
```

The field's travel is the one thing not on a fixed clock: the brief says it
stops *by the time the text is revealed*, and the reveal's length is a live
number — `TRF.total()`, currently 2720ms.

Sampled on the page from the moment the swap fires:

| t (ms) | swap | planet | bar | head scale | head opacity | sky scale |
|---|---|---|---|---|---|---|
| 0 | yes | – | – | 0.664 | 0.12 | 1.485 |
| 405 | yes | – | – | 0.621 | 0.01 | 1.485 |
| 779 | yes | – | – | **0.619** | 0 | 1.485 |
| 1089 | yes | **yes** | – | 0.619 | 0 | 1.201 |
| 1708 | yes | yes | **yes** | 0.619 | 0 | 1.013 |
| 2031 | yes | yes | yes | 0.619 | 0 | **1.000** |

The headline is at the file's 0.6185 inside 800ms, the planet fires between 779
and 1089 against a computed 900, and the bar between 1392 and 1708 against 1650.
The `cubic-bezier(0, .91, 0, .97)` is visible in the first row: 0.664 already,
one frame in, out of 1.0 — that curve is nearly a step, which is the "quick"
in "quick swap".

### Two reveal instances, because the copy arrives twice

`TRF` over the two headline lines and `TRFB` over the bar's five blocks, both
`manual` for the reason studio's is manual — the panel is inside a fixed stage,
so the default observer would watch a rect that never moves, and footer.js
already computes where the panel is every frame. Neither is `once`: the copy is
static and nothing replaces it, so both drain on the way back out.

`window.FOOT.redo()` replays the whole three-beat run from wherever you are.

---

## The footer's timing pass — where the beats fire, and where the page ends

### 1. Everything fired while the panel was still off screen

The first build armed beat 1 at `u = 0.15` and the swap at `0.45`, where `u` was
the panel's travel measured against a viewport height. At 0.15 the panel is a
sliver at the bottom of the screen and the headline — centred at panel y 540 —
is entirely below the fold, so the reveal ran off screen and the swap took it
away again before the panel had arrived. By the time the section was in front of
you it was in its final state.

`u` is now the panel's own travel against its own 1080, so it means the same
thing on every window:

```
u = (vh - top) / 1080      0 = top at the bottom of the screen, 1 = landed
```

and the two arming points moved to where the content is actually being looked
at:

| | fires at | panel top | measured |
|---|---|---|---|
| beat 1 — the reveal | **u 0.50** | 458 | u 0.576 at scroll 20550 |
| beat 2 — the swap | **u 0.90** | 82 | fires on the landing |

Beats 3 and 4 stay on the storyboard's own clock off beat 2 — +300ms for the
planet, +750ms into it for the bar and the rule.

### 2. The field is the one scrubbed thing, and it is exponential

> "as i'm going into it halfway, the pixel maps just come up fast and slow down
> exponentially" … "come to a stop by the time the text gets revealed"

So it travels over exactly the run that ends at beat 1, on `1 - 2^(-10p)` — a
real exponential ease-out rather than a cubic. Measured down the page:

| u | 0.01 | 0.09 | 0.15 | 0.21 | 0.26 | 0.34 | 0.42 | **0.50** |
|---|---|---|---|---|---|---|---|---|
| field offset (px) | 267 | 91 | 38 | 17 | 8 | 3 | 1 | **0** |

Nearly all of the distance in the first fifth, asymptotic after, and stopped
dead at the moment the reveal fires. Nothing else moves before that.

### 3. The page ran 2739px past its own ending

This is the last section, so the document has to stop the moment the panel has
landed. It did not. Measured (`FOOT.fit()` reports all four):

```
landing scroll     21005
document should be 22085
document was       24824      -> 2739px of scrolling with nothing left to see
```

**Two runtime fixes for this were wrong before the static one was right**, and
both are the same mistake — deriving a global from a local sample:

1. Solving from a sample taken at scroll 0, which is where a `load` handler
   runs, uses the wrong branch of `--sec2-y`: above the section it tracks scroll
   1:1 and only below it moves at LANDED. It **lengthened** the page by 7400px.
2. Gating that on a measured slope of `-LANDED` fixed the branch but not the
   PIN. work.js clamps the stage while section 3 scrubs, so there are *two*
   regions with slope -0.6, and extrapolating from the one before the pin
   undershoots by exactly the pin's length. It cut 3000px too many and the
   footer could no longer arrive at all.

The heights are static now and solved rather than dialled, because the target
moves with the viewport — the panel lands when its top reaches `vh - 1080`, the
stage travels at 0.60, and `.work` is `200vh`:

```
want(vh)     = 21005 + (1080 - vh)/0.6 + vh  =  22805 - 0.6667 vh
document(vh) = K + 2vh + footer
footer(vh)   = 3241px - 2.6667 vh            (K = 19564, with .faq giving up 500)
```

`.footer { height: calc(3241px - 266.67vh) }` — 361px at 1080, 41px at 1200, and
growing on shorter windows exactly as the extra travel needs. **Do not replace
it with a constant**: a constant is right at one window height only, and too
short means the footer can never finish arriving.

`.faq`'s spacer pays 500 of it (1400 -> 900). That costs nothing: a spacer's only
job is document length, because the stage's position is a function of `scrollY`
alone — no section's dwell depends on which spacer supplied the scroll.

**After: overshoot 0.** At the very bottom of the page the panel measures
`top: 0, bottom: 1080` — it fills the screen exactly, with nothing after it.

### 4. And the bar's copy was being masked away

At the bottom of the page the two labels were up and the three jump links and
the email under them were simply not there. `.footer__jump` and `.footer__reach`
are TRFB reveal targets, and the reveal bakes its mask from the target's own
box — so an absolutely positioned child hanging below an auto-height parent
falls OUTSIDE the mask and is hidden outright. The file's own frames are 106x79
and 206x41; given those heights the masks cover their children.

---

## The hold — the frame lands, then 200px fires the swap

The brief: scroll in, the text reveals, the frame comes ALL the way in and
stays there, and then 200px of scroll triggers the next step.

The staying is the part that needs machinery. The stage is one moving element,
so without a clamp those 200px carry the panel straight on up and off the top
of the screen — which is why the swap used to be armed at a fraction of the
travel (`u >= 0.90`) instead: it had to fire before the panel left.

**The footer takes the same clamp section 3 takes, CHAINED rather than
replacing it.** `offerings.js` applies exactly one hook — `window.WORK_PIN` —
and work.js already owns it, so footer.js wraps it: whatever work.js returns for
its own pin is passed through and only then floored at the footer's landing.
Overwriting it would silently un-pin section 3's entire scrub, and it would look
like an unrelated bug three sections earlier.

The floor is where the panel is landed — its bottom edge on the screen's bottom
edge, `top = vh - 1080` — so `v = (vh - PANEL_H) - STAGE_Y`, read at call time
because it moves with the window.

The 200 is then **counted from the landing, not solved for**: the first frame at
which the panel's top reaches `vh - 1080` records the scroll, and everything
after it is the hold. Measured rather than derived so it does not care where in
the document the landing happens to fall.

### Verified, walking the page in 25px steps

| | scroll | panel top |
|---|---|---|
| the reveal fires | 20175 | 534 — halfway in |
| the panel lands | 21075 | **0** |
| the swap fires | 21275 | 0, **held = 200** |

and the panel genuinely does not move through it:

```
scroll  21075 21100 21125 21150 21175 21200 21225 21250 21275
top         0     0     0     0     0     0     0     0     0
held        0    25    50    75   100   125   150   175   200
```

At the very bottom: `top 0, bottom 1080`, and all three beats complete. 30px of
scroll left over after the swap fires, which is the rounding.

### And the landing is 21100, not the 21005 that was written down

`FOOT.fit()` extrapolates the landing from a sample taken ~2400px earlier at an
assumed exactly-0.60 slope, and that drifts about 95px over the distance. Walked
directly it is 21100, so the document wants `21100 + vh + 200` and the spacer
constant went 3241 -> **3541**:

```
.footer { height: calc(3541px - 266.67vh) }
```

Section 2 still draws (`is-marked is-settled`, 7 lines, 15 marks), both seams
are still 0, and there are no console errors — i.e. chaining the pin left
work.js's own scrub intact.

---

## The last step did not fire on a fast approach

Reported as "the text reveal ain't happening", and it was not the reveal.

`hold` was counted from the first frame that *looked* landed:

```js
if (top <= landedTop + 0.5) { if (landScroll === null) landScroll = scrollY; }
var hold = scrollY - landScroll;
```

That is only correct if you arrive one frame at a time. Jump to the bottom —
the End key, a fling, or any scroll step bigger than the hold — and the first
landed frame IS the last one, so `hold` starts counting from there, never
reaches 200, and **the swap, the planet and the bar never fire at all**. Traced
at the bottom of the page: `bar: false` and `TRFB` at 0 for six straight
seconds. Scrolling in slowly always worked, which is what made it look like a
reveal problem.

The pin already has the answer. It stashes `v` BEFORE flooring it, and in that
region `dv/dscroll` is `-LANDED`, so the scroll at which the panel actually
landed is exact arithmetic from any single frame — including one you
teleported to:

```js
if (rawV < floor) landScroll = scrollY - (floor - rawV) / LANDED;
else              landScroll = null;
```

Verified by jumping straight to `max` in 500px steps: `is-bar` at t=1633ms and
TRFB filling 0.049 -> 0.213 -> 0.401 -> 0.590 -> 0.779 -> 0.969.

### Still open on this

`TRFB.total()` is **4280ms**. The bar's copy therefore finishes revealing about
six seconds after the swap (1650 + 4280), which is a long time to sit at the
bottom of the page. It is the factory's own default stagger over five targets
and has not been tuned for a block this small — worth a pass.


---

## The starfield warp — the footer's hover state

Figma `963:5052`, the frame immediately right of the storyboard this footer was
built from. Same landed footer, one addition: `963:5497`, a frame filled red at
10% named **`hover state 1 star trigger area`**. It is an annotation, not an
element — the designer marking a hit box.

The behaviour is `demon.md` §4.1–4.9, the original site's footer recorded
verbatim, with three differences: there the starfield is always running and IS
the ground, here it arrives; there is no planet there and here one has to leave;
and demon.md crossfades two HUD plates where this design has one.

Written up in full in `ref/starfield-plan.md`. The numbers, all measured off the
node and none of them dialled:

| | frame-local box | node |
|---|---|---|
| trigger zone | **726 x 351 at (597, 352)** | `963:5497` |
| CTA, a CHILD of it | 105 x 29 at (908, 511) = **(311, 159)** inside | `963:5493` |
| HUD plate | **1839 x 976 at (46, 68)** | `963:5054` |

Two of those fall out rather than being chosen. The zone's centre is (960,
527.5) and `HUD_CX/HUD_CY` — the point the four corner ticks are symmetric about
— is (960, 527); the designer drew the hit box concentric with the instrument.
And the plate's design box is **identical** to demon.md's REST box
`[46, 68, 1839, 976]`. Same design lineage, and the lens's plate maths therefore
transferred with no adaptation at all.

The CTA had to move inside the zone. demon.md §4.7 is explicit and it is not a
layout preference: as a **sibling** the zone takes `pointerleave` the moment the
cursor crosses onto the button, and the HUD collapses exactly as you go to click
it.

### Where the two canvases live

Neither can go inside `.footer__col` — it is `overflow: hidden` and a fixed 1920
wide, and the brief the original was built from (`565:7314`) is explicit that
the HUD and the star field are the parts that must scale with the screen.
`position: fixed` is out for the reason `#pxenv` already records: the stage
carries a transform, and a fixed descendant of a transformed element resolves
against that element rather than the viewport.

So they take work.css:409's arrangement — siblings of the panel inside the
stage, absolutely positioned, negating the stage's own translate. And that box
is never clipped on any window, which is not luck:

```
top + height = -((vh - 1080) - 4287) + vh = 5367
```

exactly the stage's own height, at 900, 1080 and 1200 alike.

**DOM order is the z-order**, this section carrying no `z-index` anywhere:
`#ftrStars` -> `.footer__col` -> `#ftrLens`. The panel hands its `#141414`
background to the star canvas on the same class in the same frame — two
identical colours swapping instantly is invisible, where cross-fading them would
let the page behind show through the middle, since two 50% layers of one colour
compose to 75% and not to 100%.

The lens painting over the CTA was checked rather than assumed. The HUD's
innermost marks end at x=769.7 and x=1152.7, the button is 908..1013, and the
barrel map moves artwork inward by `edge` — 1.2615 at rest, 1.4053 at full warp
— landing them at x=809 and x=825. 83px clear at the worst of it.

### Three departures from demon.md, each with a reason

1. **`window.THREE`, not `esm.sh`.** `vendor/three-bundle.js` is already on the
   page and carries every primitive the field needs. demon.md's CDN import is
   the one dependency it apologises for; here it simply is not needed.
2. **`alpha: true` and a `uFade` uniform.** The field arrives rather than being
   the ground from frame one, so it composites additively while the sky sinks
   and lands on demon.md's end state. This also sidesteps the bug demon.md
   documents at length — `setSize()` reallocates the drawing buffer cleared,
   which under `alpha:false` composites as flat black.
3. **`uCentre` tracks the CTA, not the canvas centre.** demon.md could park the
   vanishing point on the canvas centre because there the button WAS centred on
   the viewport. Measured live at 1440x900, `.footer__col` is `x:0, w:1920,
   transform:none`, so the button sits at screen x ~960 while the screen centre
   is 720. demon.md kept `uCentre` a uniform for exactly this case and never had
   to use it.

**The plate** is built from the live `#footHud` — serialised, viewBox narrowed
to the design box, with its own `<style>` — so the geometry keeps one source of
truth. A `data:` URI, because on `file://` every local image is cross-origin and
`texImage2D` hard-errors with SecurityError on a canvas a foreign image has
touched. The font ships as one global in `assets/js/ftr-hudfont.js`, the way
demon.md's `hud-frames.js` ships its plates: an `<img>`-loaded SVG is an
isolated document the page's stylesheets never reach, fetching would fail on
`file://`, and Chrome throws SecurityError on `cssRules` of a `file://`
stylesheet.

**Bound once.** demon.md binds the CTA twice, once per module, and the two then
ease private copies of the same boolean off the same DOM events. `footer.js`
owns them and publishes on `window.FOOT.hud`; both renderers poll it inside the
rAF they are already running.

### Verified, walked on the live page

| | measured | target |
|---|---|---|
| zone box | 597, 352, 726, 351 | exact |
| CTA box | 908, 511, 105, 29 | exact |
| lens `uFrame` | 46, -112, 1839, 976 | the artwork box |
| lens optical axis | 960.5, 345.5 | the CTA's centre |
| warp speed | **74.97** | 75 |
| warp streak | **3.372** | 3.375 |

and the state machine walks demon.md's states: rest, with **both modules not
running at all** — through zone hover (`ftr-hud ftr-stars`, open 0.997, plate
built, panel background transparent, flat HUD at 0) — through CTA hover
(`ftr-warp`, speed 74.97) — through release, where **warp falls to 0.05 while
open holds at 1**, which is S4 RELAX — to leave, where everything returns and
both loops tear down. Console clean.

The clearing lands on demon.md §4.8's own numbers: jump and reach +34, plus
field +58, addr +26, closer +46, all at opacity 0 and blur 4, and the sky back
out to its step-1 `translate(-497.5px, 312px) scale(1.4854)` — the world leaving
the way it came, which is a number the file already owned rather than a new one.

### Two things caught in review

**The plus field would have smeared on the way out.** Its 620ms transition was
scoped to `.is-bar`, but `is-bar` is not dropped until the panel has gone, and
`field(u)` writes `--f-plusy` every frame — so scrolling back out ran the scrub
0 -> 300px with an eased transition still attached. Inbound it never showed,
because `is-bar` only exists once the field is already at rest. Re-scoped to
`ftr-stars`, which covers exactly the exit and the return and is gone before the
scrub can see it.

**The lens canvas was never hidden.** `#ftrStars` had `visibility: hidden` until
armed and the lens had no equivalent, so a full-viewport canvas stayed
composited for the whole document with nothing drawn in it. It raises and drops
its own visibility around the loop now, so it outlives the pointer by its own
relax rather than being cut off.

---

## And then the beats came out

> "lets kill the step by step footer coming thing bruh, let the final state just
> come directly after faq its fine"

So the three-beat run is gone. It was built, it worked, and it is recorded above
this line for whoever wants it back. What replaced it is one call: the panel
arrives in its **final state**, straight out of the faq.

`settle()` stamps `is-swap is-planet is-bar` on at init, behind an `is-instant`
class that kills every transition for two frames — without it the sky's 1200ms
rise and the swap's 600ms cross both run once at load, 19000px from anything
anyone can see.

What survives is the two scroll-driven things, because neither is a step:

* **the field**, still scrubbed on its exponential ease-out, now over its own
  `K.fieldTo` rather than borrowing `K.arm` from a beat that no longer exists
* **the bar's reveal**, fired at `u >= 0.30` — it is a reveal, not a step, and
  it wants to play as you come to it rather than having finished off screen

### The hold went with them, and the document got shorter

The 200px hold existed only to fire the swap. There is no swap, so there is
nothing to hold for, and that scroll no longer has to exist in the document:

```
.footer { height: calc(3341px - 266.67vh) }     /* was 3541 */
```

3241 base + 100 for the landing being 21100 rather than the 21005 `FOOT.fit()`
extrapolates, and **no 200**. Measured at 1440x900 after the change:

```
landingScroll 19098   documentShouldBe 19998   documentIs 19998   overshoot 0
```

with `maxScroll` also 19098 — the document ends exactly where the panel lands.

**The clamp stayed.** It used to buy the hold; it is kept as the guarantee that
the panel can never ride past its landed position if the spacer is ever
mis-sized, and it still CHAINS `window.WORK_PIN` rather than replacing it —
overwriting it would silently un-pin section 3's entire scrub and look like a
bug three sections earlier.

**The hover's gate moved.** It hung off the `is-bar` beat, which no longer
exists as an event. It is `u >= 0.999` now, and that is exact rather than
approximate: at rest `top` is `vh - 1080`, so `(vh - top) / 1080` is exactly 1
on every window.

### One that cost an hour

Replacing the beats block deleted the hover state machine with it — `var HUD`,
`bindHot`, `aim`, `setZone`, `setCta` all sat between `rewind()` and `frame()`,
inside the range that was swapped out. `node --check` passes on that happily,
because they are only undefined at *runtime*: the page threw
`ReferenceError: HUD is not defined` out of `frame()` on the first scroll frame.
Static syntax checking does not catch a deleted declaration. The probe caught it
in one run.

### Still open

`TRFB.total()` is **4280ms**, unchanged. It now starts at `u >= 0.30` instead of
750ms into a planet beat, which gives it most of the panel's arrival to run in —
but it is still the factory's default stagger over five targets and has never
been tuned for a block this small.

And below 1920 the whole footer composition sits off centre, because the panel
is a fixed 1920 box at x=0 that neither scales nor centres. The starfield
converges on the button correctly at any width, but at 1440 that button is at
screen x 960 against a screen centre of 720. It is the thing `565:7314` asked
for and it is a panel-geometry change, not a starfield one.
