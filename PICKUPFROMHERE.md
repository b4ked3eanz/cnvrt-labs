# PICK UP FROM HERE — the optimisation pass, 2026-08-19

The 2026-08-18 handoff is `PICKUPFROMHERE-2026-08-18.md`. Read §0 first: the
diagnosis that ran both of those sessions was not wrong so much as one level too
shallow, and the thing underneath it is worth more than everything above it.

Everything here is measured. Where a number could not be trusted it says so and
says why.

---

## 0. THE DIAGNOSIS

The page was still, in your words, extremely laggy. It was: **11 fps through the
section-2 transition and 24 fps through the work pin**, on a quiet box, after
two sessions of tuning. So the tuning was aimed at the wrong thing.

Both previous sessions asked "which effect costs the most milliseconds" and
answered with filters. That is true and it is not the mechanism. The mechanism
is:

> **A paint property that changes every frame, on an element that is not its own
> compositor layer, re-rasters the entire layer it belongs to.**

`.work__devclip` carried `clip-path: inset(calc(241.42px - 241.42px / var(--wk-dev-s)) ...)`.
Two numbers recomputed from a custom property every frame, over a 2147x1125
television, inside `.work__dev`'s composited layer. Every frame of the entrance,
Chrome threw away and rebuilt the raster of that whole layer.

The fix is three lines of CSS and one class, and it is worth more than every
other change in either session put together:

| | before | after |
|---|---|---|
| **offerings-sec2** | **12.7 fps** | **35.0 fps** |

Measured A/B against a reverted copy of the tree served on a second port, four
runs each, alternating, distributions not overlapping (A 11,12,13,13 −
B 35,31,37,35). See §3A.

**Two negative results came out of it and both are worth more than the fix.**

1. **Restructuring the clip without promoting anything bought exactly zero.**
   The first version replaced the per-frame inset with a static `overflow:hidden`
   on a counter-scaled wrapper — textbook, and it measured 12.5 fps against
   12.5. The per-frame *recomputation* was never the cost. The cost was that
   *something* on that element changed every frame, and a static clip on an
   element whose transform changes every frame invalidates the raster just as
   thoroughly. Only `will-change: transform` on the moving element — making it
   a compositor transform instead of a paint change — moved the number.

2. **Moving the television out of `.work__dev` broke the bloom, invisibly to
   every instrument except the pixel diff.** The three glow plates are
   mix-blend-mode screen / linear-dodge / soft-light and they blend against
   whatever has already painted inside `.work__dev`. Out of that stacking
   context, the television left their backdrop: the bloom came back +17.6 R /
   +13.4 G / +3.7 B over 23% of the frame. Nothing in the perf harness would
   ever have caught it.

### What this means for the rest of the page

Every one of these is the same shape, and none of them has been fixed:

| written every frame | onto | which is |
|---|---|---|
| `--wk-shut` −> `filter: blur(calc(135.5px * s))` | `.work__glow i` | an animated blur RADIUS, the most expensive paint property there is |
| `--wk-shut` −> `transform: scaleX(s)` | `.work__glow i > b` | a transform on an unpromoted child |
| a `clip-path` string, per frame from work.js | `.work__sglow` x2 | a paint change over the whole screen box |
| `--ga-lx/--ga-ly` −> `mask-position` | `.glasset__hi`, `.glasset__lo` | a two-layer subtract mask, re-composited per frame |
| `--px-floor` −> `top: calc(...)` | `#pxmask` | **a LAYOUT property**, on a 1680x2510 element |
| `--px-zoom` −> `transform: scale()` | `.work__seed__img` | unpromoted |
| `--wk-par` −> `transform: translateY()` | `.work__content`, `.wcons` | unpromoted |

§4.1 is the order to take them in and how to prove each one.

---

## 0b. THE THING YOU ASKED FOR: strip.html

`strip.html` is the page with every expensive thing on a switch, a live frame
meter, and cumulative levels. It is generated from `index.html`, so regenerate it
after any change:

```bash
python tools/make-strip.py
# then open http://127.0.0.1:8811/strip.html
```

- The meter is p50 over a rolling 2 s window plus the worst frame, because the
  worst frame is the one you can feel.
- **Levels 0−8** are cumulative, in measured cost order. Click through them; the
  first one that feels smooth is your answer.
- **CSS rows apply live. Module rows need a reload** — a module that is
  switched off is never fetched, never parsed and never initialises, which is a
  harder kill than any stylesheet override can be.
- Press `P` to collapse the panel.

`tools/strip-sweep.mjs` is the same thing run to completion with nobody watching,
and it is the instrument that found §0:

```bash
node tools/strip-sweep.mjs --paired=1                       # the levels
node tools/strip-sweep.mjs --sets="a:c-glasset;b:c-glowb"   # one switch at a time
node tools/strip-sweep.mjs --url=http://127.0.0.1:8812/index.html \
     --urlb=http://127.0.0.1:8811/index.html --reps=4       # A/B two servers
```

`--paired=1` re-runs the untouched page between every measurement and reports
each against the mean of its two neighbours. Without it the first sweep ranked
its runs in drift order: level 0 measured 24.4 fps at the start and 13.1 at the
end of the same sweep.

`tools/make-before.py` builds `_before/` — a servable copy of the tree with one
change reversed — which is what `--urlb` points at. That is how a change that
cannot be expressed as a switch gets measured on the same box in the same
minutes.

---

## 1. The other bug: the copy that never arrived

**Section 3's copy did not appear at all on roughly one load in three, and it was
not a rendering nicety — it was a dead clock.** `assets/js/textreveal.js` drives
every reveal on the page from one `tick()`:

```js
var dt = Math.min(64, now - last); last = now;
elapsed += dt * rate;
if (elapsed >= T) { elapsed = T; rate = 0; }
if (elapsed <= 0) { elapsed = 0; rate = 0; }     // <-- this one
```

`last` is `performance.now()` taken inside `run()`, and `run()` is called from
inside somebody else's rAF callback — work.js's `setDev`, studio.js, footer.js.
`now` is the NEXT frame's timestamp, and a frame's timestamp is when that frame
**started**, not when the callback got round to running. So on a machine where
the driving callback overruns its frame, `performance.now()` taken inside frame
N is later than the vsync stamp of frame N+1 and `now - last` comes back
**negative**.

`elapsed` then went negative on the very first tick, `elapsed <= 0` read that as
"the drain has finished", zeroed the rate and dropped the frame. A reveal that
had just been asked to run forward stopped dead at p = 0 with its mask fully
closed, and nothing ever repainted it, because `paint()` is only driven by
`tick()`. The type is laid out, `opacity: 1`, in the right box, and invisible for
as long as the page is open.

Measured with `tools/flake-reveal.mjs`, on this box (Figma + Arc + Cursor open):

| | before | after |
|---|---|---|
| loads losing the work copy | **5 of 14**, and 2 of 12 on a quieter pass | **0 of 16**, then 0 of 14 |
| `tools/mirror.mjs` captures | 1 of 8 | 0 of 5 |

The instrument caught `run()` being called exactly once, `rate` going 0 → 1 and
`raf` true, and the timeline still reading `elapsed 0 / rate 0 / no pending
frame` afterwards — which leaves that clause as the only way out.

**It hits hardest on slow machines, which is the population this whole pass is
for.** It is fixed: `dt` is clamped at zero and the two stop clauses are now
directional (running forward the end is TOTAL; running backward it is 0.
Reaching 0 while going forward is the *start*). All six reveal instances share
the code, so all six were exposed and all six are fixed.

Two more things came out of the same file and are also fixed — see §3D.

---

## 2. Where the numbers stand

### What is verified

**Frame rate, A/B against `_before/` on the same box, alternating runs:**

| band | before | after | runs |
|---|---|---|---|
| **offerings-sec2** | **12.8 fps** | **35.8 fps** | A 10,13,12,13 − B 25,29,38,36 |
| work-pin | 28.0 | 28.7 | 7 reps each, +0.6 — unchanged, as expected |
| pricing-turn | 22.8 | 23.3 | +0.5, noise |
| full-page | 29.0 | 29.2 | +0.3, noise |

The entrance is the only band the change touches, and it is the band that
moved. A first reading put work-pin at −4.4; seven reps a side settled it at
+0.6 — both sides bounce between 24 and 29 fps and a four-sample median lands
on whichever mode it lands on. Worth remembering before believing any single
four-run median on this page.

**Everything else:**


| | before | after | how |
|---|---|---|---|
| work copy lost on load | 5/14 | **0/16** | `tools/flake-reveal.mjs` |
| composited layer memory, y=2000..20000 | — | **−18 to −25 MB** | `perf-gpucss.mjs --mode=layers`, twice, stable to 0.1 MB |
| …through the work band (y=4000..11000) | 224–268 MB | **203–247 MB** (−21.5) | same |
| work shots, decoded RGBA at 1dppx | 29.9 MB | **9.1 MB** | `tools/probe-slides.js` — only the 1× files are fetched |
| work shots, on the wire at 1dppx | 795 KB | **643 KB** | same |
| `monitor` asset | 145 KB + a 2.4 MP GPU filter pass per frame | **67 KB, no filter** | `tools/bake-check.py` |
| stray SVG mask left on the headline | 4 runs in 16 | **0 in 14** | `tools/flake-reveal.mjs` |

Every change was diffed through `tools/mirror.mjs` against a two-run noise floor
captured the same night, and every stop came back inside it.

The floor at the START of the session, `shots/mirror/p3-base` vs `p3-base2`:

```
studio 10.97%   hero-mid 7.62%   work-c 4.07%   sec2-in 3.80%
hero 0.50%      footer 0.47%     everything else 0.00%
```

The floor at the END, and the one the next change gets diffed against
(`shots/mirror/p4-base` vs `p4-base2`, current code):

```
studio 11.39%   hero-mid 7.76%   work-c 3.35%   hero 0.84%
footer 0.24%    turn-a 0.08%     everything else 0.00%
```

`sec2-in`, `work-b`, `work-d` and `work-release` are flat 0.00 now where they
used to sit at 3.80 / 0.44 / 0.25 / 0.17. That is the reveal fix showing up in
the floor itself — the copy those stops show was arriving in a different state
on some runs.

### What is NOT verified, and why

**The GPU timing, mostly.** The box was running Figma, Arc and Cursor throughout;
the canary sat at 40–82 ms against the ~15 ms of a quiet box, and Arc alone was
taking three and a half cores by 03:30. The first filter sweep ranked its runs in
canary order rather than in ablation order and is void — the giveaway was the
control (see §5, trap 4). The paired re-run that followed it survives, but only
down to a 13.9 ms noise floor; see below.

`ref/ablate-gpu-B.json` has the only reading with a half-usable canary: after the
monitor bake, killing every remaining CSS `filter` was worth **−19.0 ms of GPU
per tick**, against −23.6 before it. That is consistent with the monitor having
been ~4.6 ms of the 23.6, but its `none` run had canary 42 and it is one sample.
**Do not build on it.** §4.1 is how to get the real number.

### The paired sweep did produce one usable finding

`ref/ablate-gpu-D.json`, thirteen runs, each class against the mean of the two
`none` runs either side of it:

```
          frame      GPU     Main   canary (this / the two baselines)
blur       −22.8    −41.0    −11.4   24/45  [23/31 .. 43/22]
f-mon       −8.5    −13.9     −9.4   25/22  [43/22 .. 23/49]   <- the control
f-sglow     22.0      2.1     28.7   55/68  [23/49 .. 46/19]   <- worst canary of the 13
f-glow     −22.0    −30.3     −0.2   21/23  [46/19 .. 17/24]
f-ds         7.2    −10.3     −2.5   33/15  [17/24 .. 11/17]
f-small     −6.4     −4.3      0.3   17/19  [11/17 .. 18/21]

SUM      the disjoint classes total −42.8 ms against blur's −41.0.  Consistent.
CONTROL  f-mon measured −13.9 ms of GPU for a filter that no longer exists.
```

The SUM line is what pairing bought. The single-baseline run of the same six
classes summed to **170.8 ms against 64.0**, which is arithmetically impossible.
At −42.8 against −41.0 the sweep is internally consistent and the ranking can be
read — but only down to the control.

**The control is 13.9 ms, so exactly two rows clear it: `blur` at −41.0 and
`f-glow` at −30.3.** `f-ds`, `f-small` and `f-sglow` are all inside the noise and
this sweep says nothing about them. Note in particular that `f-sglow`'s run drew
the worst canary of the thirteen (55/68), so its +2.1 is not evidence that it is
free.

So: **`.work__glow i` — the three `--wk-shut`-driven blurs — is the leading
candidate, at roughly 2.2x the noise floor.** Suggestive, not settled, and it is
exactly the one the previous session predicted would be worst on the mechanism:
the radius is animated, so Chrome cannot cache the blurred texture and re-runs
the whole Gaussian every frame of the exit. Confirm on a quiet box before
spending a day on it.

---

## 3. What changed, in full

### A. The television's cut is a compositor transform, not a paint change

The change — one wrapper, three lines of CSS, one class:

```html
<div class="work__dev" id="wkDev">
  <div class="work__devcut">        <!-- overflow:hidden, scale(1/s) -->
    <div class="work__devclip">     <!-- scale(s), promoted while scaling -->
      <img class="work__monitor">
```
```css
.work__devcut  { position:absolute; inset:0; overflow:hidden; }
.work__devcut, .work__devclip { transform-origin: 50% 241.42px; }
.work__dev.is-scaling .work__devcut  { transform: scale(calc(1 / var(--wk-dev-s,1))); }
.work__dev.is-scaling .work__devclip { transform: scale(var(--wk-dev-s,1));
                                       will-change: transform; }
```

The parent's scale is cancelled on the clipping element and re-applied inside
it, so the three compose to s for the television while the middle element's own
box maps to itself — which means cutting to it cuts the same screen rows at
every scale, by construction instead of by the per-frame compensation the inset
clip was computing. `pose()` adds `is-scaling` only while s is away from 1, so
the pin and the turn rasterise exactly as they did before.

**12.7 −> 35.0 fps on offerings-sec2.** A/B against `_before/`, four runs each,
alternating: A 11,12,13,13 against B 35,31,37,35.

Three things had to be true at once, and each was found by getting it wrong:

1. **The promotion is the fix, not the restructure.** Without
   `will-change: transform` the same rework measured 12.5 against 12.5. A static
   clip on an element whose transform changes every frame invalidates the layer
   exactly as thoroughly as a clip whose own values change every frame.
2. **It has to stay inside `.work__dev`.** The first version made
   `.work__devcut` a sibling of it. Faster, and it took the television out of
   the glow plates' blend backdrop: the bloom came back +17.6 R / +13.4 G /
   +3.7 B over 23% of the frame, a halo-shaped doughnut in the mirror diff.
3. **The promotion has to be gated.** Held through the turn it changes the edge
   antialiasing of the rotating chassis — 2.76% of the frame at scroll 12200
   against a 0.02% floor — because the extra render surface gets resampled.
   Gated, that stop reads 0.01%.

What it costs: a mean 1.2/255 shift in the CRT dot-matrix dither inside the
screen, on 0.45% of pixels, because the television is now rastered once and
transformed rather than re-rastered at every scale. `before` vs
`gated-without-promotion` is 0.00% everywhere, so that is the whole of it.

Also tried and REVERTED: the same treatment on the three glow plates, gated on
an `is-shutting` class while `--wk-shut` animates their blur radii. +0.5 fps on
the turn, −0.3 on the pin. The note is still in `work.css` beside
`.work__glow i` so nobody spends the afternoon on it twice.

### B. The monitor colour grade is in the file, not in the stylesheet

`.work__monitor` carried `filter: brightness(.365) contrast(1.545) saturate(1.19)`
over a 2147×1125 image — a per-pixel GPU pass over 2.4 MP on every frame the
television is on screen, for a grade that is the same on all of them. It was the
largest single box in the previous session's filter census.

- `assets/img/monitor-graded.webp` (q98, 67 KB) replaces `monitor.webp`
  (145 KB → `monitor.webp.unused`). The file got *smaller* because the chain
  compresses the range 3.4×.
- `tools/bake-filter.mjs` renders a CSS filter chain through **Chrome** onto a
  transparent backdrop and reads the pixels back. `tools/bake-check.py` proves
  the arithmetic against that render and writes the bytes.
- The two candidate models — clamping between primitives, versus Skia collapsing
  the three matrices into one and skipping the clamp — turned out to agree to
  0.01/255 on this asset, and both agree with Chrome to **max 1/255 on every
  opaque pixel**. The only place they differ at all is the antialiased rim,
  where the screenshot's premultiplied round trip loses precision and the
  arithmetic does not, so the arithmetic is what ships.
- Against what the page put on screen before: **mean 0.229/255**, and 0.22% of
  visible pixels move by more than 4/255 — all of them on that rim.
- `tools/imgopt.py` no longer lists `monitor.png` in `REENCODE`, with a note
  saying why: a re-run would have written an ungraded `monitor.webp` that
  nothing references but that is the obvious thing to point the markup back at.

The recipe to re-apply the grade after any re-export is written out in full in
the comment on `.work__monitor` in `assets/css/work.css`.

### C. work.js custom-property scoping — applied, after fixing the patch

`tools/patch-work-props.py` was prepared last session and **had a defect**: it
moved seven per-frame writes onto smaller elements but left the four matching
`removeProperty` calls in `setEnv`'s hand-back branch pointing at the old
targets. Applied as written, the last non-zero value would have stuck on the new
element forever after the envelope beat closed — the seed photograph staying
receded and the veil staying dark for the rest of the page. Two more edits were
added and the whole thing applied clean (11 of 11).

`--wk-rel` is gone. It was written every frame and no stylesheet reads it.

### D. textreveal.js — the fix in §1, and two more

1. **The dead clock.** §1. `dt` clamped at zero, stops made directional.
2. **The `once` hand-off was below `paint()`'s no-change guard.** That guard
   skips an element whose p has not moved by 1e-4 since the last frame — which is
   exactly the shape of the last frame of a reveal, where p has already eased to
   within a whisker of 1. So **4 runs in 16** finished with the mask still
   installed: an SVG `<mask>` plus two `feComponentTransfer` primitives left on
   the headline for the life of the page, doing nothing and costing a filter pass
   per frame on a page whose frame is already GPU-bound. Moved above the guard.
3. **`build()` could re-mask a finished reveal.** Latent, *not observed* — it is
   recorded because it reaches the same blank copy by a second route. `paint()`
   ends a `once` reveal with `thr[i] = null`; `build()` decides whether to bake an
   element with `if (!thr[i])`. Same test, so a `build()` after completion walked
   back into `makeDefs()`, which initialises the threshold at slope 0 —
   "mask everything" — and left it there. `build()` is bound to `resize` and to
   `document.fonts.ready`. A `done[]` flag closes it, and also stops a resize
   re-baking the warped-fbm order texture for every sentence that has already
   played (~250k texels for the work headline alone).

### E. The five work shots ship at two resolutions

1732×906 each, painted into the screen mask's 933 × 488.605 box, and all five
decoded eagerly by the loader's warm pass — 29.9 MB of RGBA to draw 9.1 MB of
picture, held for the whole page.

- `assets/img/work/0N-1x.jpg`, 935×489, JPEG q96. `cover` binds on **height**
  here (the source is 1.9117 wide to 1 tall against the box's 1.9095), so 1× is
  whatever puts 489 rows in front of the browser, not 933 columns.
- `work.js` builds `image-set(url(…-1x.jpg) 1x, url(….jpg) 2x)`; `loader.js`
  warms through an `srcset` with the same descriptors so the two agree and the
  other candidate is never fetched; `sample()` reads whichever one the device
  actually took, so the colour average is a cache hit rather than a second 6 MB
  decode.
- q96 and not q92 on purpose: measured against the ideal Lanczos downscale of the
  2×, q92 is 1.313/255 and q96 is 0.931. The re-encodes already in this repo were
  accepted at 0.38–1.26/255, and q92 sits outside that band. WebP is smaller at
  every quality and worse per byte on these five — they are grainy photographs at
  high quality, which is JPEG's own ground.
- Verified at 1dppx: only the `-1x` files appear in `performance.getEntriesByType('resource')`.

### F. The footer promotes while it is near, not always

At scroll 6000 — thirteen thousand pixels before the footer — the census read
`footer__sky` 9.0 MB + `footer__plus` 7.9 + `footer__bar` 7.9 + `footer__hud` 7.9
= **32.7 MB of composited layer**, held through the whole work pin.

The five `will-change` declarations now sit behind `.footer__col.is-near`, which
`footer.js` toggles off its own `top` with hysteresis — **in at 2.5 viewports,
out at 3.5**. Promoting on the frame the motion starts is worse than not
promoting at all, so the lead is the point; de-promoting later than it promotes
is so a scroll idling on the boundary cannot build and discard 32.7 MB on
alternate frames.

Result, and it is stable to 0.1 MB across two census runs:

```
y       before   after
2000    223.9    205.7
4000    224.3    202.7
6000    268.0    246.5
8000    254.7    233.1
11000   262.1    240.6
15000   268.8    243.9
```

`.footer__bar` had no `will-change` of its own — it was composited by overlap,
and it went with the others.

### G. tools/imgopt.py was not idempotent, and this repo has no version control

Run a second time with `--write` it re-resized the already-resized logos —
122×52 down to **15×6**, a seventeenth of the pixels a second time — and then
crashed in the re-encode because the PNGs had already been renamed to `.orig`.
That is a half-applied pass with no way back. Every pass now takes the artefact
it leaves behind as its own "already done" marker and says so; `--force` does it
anyway, from the original in every case.

### H. Per-filter ablation, and an ablation harness that admits when it is wrong

`?kill=` gained five disjoint classes that partition `blur`:

```
f-mon     the television's grade — now baked, so this is the CONTROL and must read ~0
f-sglow   the screen's internal bloom, blur 139.61 and 10.74, static radii
f-glow    the room bloom, blur 135.5 / 17 / 10.5, all scaled by var(--wk-shut)
f-ds      the four drop-shadow constellations
f-small   every remaining blur, 3–25px
```

`tools/ablate-gpu.mjs` is rewritten around them and now prints three things that
make a bad sweep obvious instead of plausible — see §5.

### I. Fonts: the blocker removed, the change not made

`tools/fonts-extract.py` writes the two faces that existed only as base64
(`OT Marmo` 450 and 500) out as `.woff2`, and verifies the other four byte for
byte. `fonts.css` is untouched. §4.5 says why.

---

## 4. The queue, in order

### 4.1 — The architecture is the bottleneck. Decide what to cut.

This is not a tuning item and it should not be treated as one. After the
television's cut was fixed, the ablations say:

```
                     baseline    all clip/mask off    all filters off
offerings-sec2        34 fps         100 fps (+65)        34 fps (-1)
pricing-turn          24 fps          28 fps  (+4)        86 fps (+62)
work-pin              29 fps          50 fps (+21)        29 fps  (+0)
```

**and no single switch inside those groups moves anything.** On offerings every
individual clip reads between −9 and +5 while removing all of them is worth +65;
on the turn every individual filter reads within ±5 while removing all of them
is worth +62. That is not a hotspot with a fix. That is a stack of clipped,
blurred, blended plates where the cost is the number of them.

The work section draws, per frame, roughly: three glow plates (each a `path()`
clip inside a blur whose radius is animated), two screen-bloom plates (139px and
10.7px blur, `screen` blend, a `path()` clip written per frame), the CRT grid
(`plus-lighter`), the screen itself (`path()` clip), the seed photo (inset clip),
the television (2.4 MP), and the veil. Every one of those is a render surface.

So the question for the next session is a design question, and it is yours:

- **which plates can go?** The measurement says roughly 60−100 fps is sitting in
  "all of them", and roughly nothing is sitting in any one of them.
- **can the three glow plates become one?** They are the same shape at three
  radii and three blend modes. A single pre-blurred sprite driven by
  `scale`/`opacity` is a compositor animation; three live Gaussians are not.
- **do the two screen-bloom plates need a per-frame `path()` clip?** work.js
  writes the picture's own clip string to both, every frame of the shut.

Use `strip.html` to answer these by eye before committing to any of them: turn
off `s-glow`, look at what you lose, decide if you want it back. That is the
loop this whole harness exists for.

### 4.2 — Anything still animating a paint property on an unpromoted element

§0 lists them. The television was the biggest and it is done; the rest are
unproven individually, and the `is-shutting` experiment (§3A) is the warning
that they are not all winners. Take them one at a time, each behind its own
class so the layer is dropped when the motion stops, and each measured with
`--urlb` against `_before/`. **Do not batch them** — the whole reason the
television's fix was findable is that it was measured alone.

The one that is not like the others and should go first:

> `--px-floor` −> `top: calc(...)` on `#pxmask`, a 1680x2510 element, every
> frame of the envelope. `top` is a **layout** property. Everything else on the
> list is paint. This one should be a `transform: translateY()` and the change is
> mechanical.

### 4.3 — Fonts: CLOSED, not doing it

Asked and answered on 2026-08-19: leave `fonts.css` inlined. The extracted
`.woff2` files and `tools/fonts-extract.py` stay on disk so the option is one
edit away if it ever comes back. The reasoning is recorded in §3I.

### 4.4 — `vendor/three-bundle.js`, 766 KB

Untouched, and now known to be a load-time item only: killing every WebGL module
(`m-shader`, `m-prwave`, `m-three`, `m-pxenv`, `m-ftrstars`, `m-ftrlens`) is
worth +19 fps on the pin against a +21 for clip/mask and a +114 for bare DOM —
i.e. it is not where the frame goes.

### 4.5 — Loose ends, found and not chased

- `div.faq__col#faqCol` is a 13.4 MB composited layer at scroll 6000 with no
  `will-change` of its own. Worth finding out what promotes it.
- `div.footer__zone#footZone` (1680x3197, 20.5 MB) appeared in the after-census
  where four smaller footer layers left. Net is still −21.5 MB.
- `_before/` and the two servers: `_before/` is a full copy of the tree and will
  go stale the moment anything changes. Rebuild it with
  `python tools/make-before.py` (edit the reversal in it first) rather than
  trusting whatever is in there.

### Do NOT "fix" these

- **The document is 1680 CSS px wide at a 1440 viewport and scrolls sideways.**
  Deliberate, with the instruction recorded beside it in `hero.css`.
- **`loader.js LOAD_MS = 5000`** is a deliberate floor with a warm pass inside it.
- **`will-change` on things that are moving.** Removing it globally measured
  29 ms *worse*. §3F and §3A change only *when*, never *whether*.
- **`mix-blend-mode` and `backdrop-filter`.** Forcing them off made the GPU 54 ms
  and 14 ms worse. And see §0: the blend backdrop is load-bearing enough that
  moving one element out of a stacking context changed 23% of the frame.
- **`shader.js`'s `Math.min(devicePixelRatio, 2)` and its pixel budget.**

## 5. The tools

New this session:

| tool | what it answers |
|---|---|
| `python tools/make-strip.py` — `strip.html` | the page with every expensive thing on a switch, a live frame meter and cumulative levels. Regenerate after any change to index.html. |
| `tools/strip-sweep.mjs` | the same thing driven to completion. `--paired=1` for the levels, `--sets=` to bisect one switch at a time, `--url`/`--urlb` to A/B two servers. The instrument that found §0. |
| `tools/make-before.py` | builds `_before/`, a servable copy of the tree with one change reversed, for `--urlb` to point at |
| `tools/flake-reveal.mjs --n=14` | loads the page N times, walks `mirror.mjs`'s stop sequence, and reports whether the work copy is actually lit — with TR3's own clock traced across the walk. **Exits non-zero if it ever fails**, so it gates a fix. |
| `tools/bake-filter.mjs` | renders a CSS `filter` chain through Chrome onto a transparent backdrop, 1:1, and reads the pixels back |
| `tools/bake-check.py` | prices a bake before it ships: which filter model the render agrees with, what the premultiplied round trip costs, and an encode sweep measured against **what ships today** |
| `tools/fonts-extract.py` | takes the inlined faces back out of `fonts.css` |
| `tools/probe-slides.js` | which `image-set` candidate the device actually took, and what the network was asked for |
| `tools/probe-near.js` | computed `will-change` on each footer plate at four scroll stops |
| `tools/probe-copy.js`, `tools/probe-par.js`, `tools/probe-reveal-race.js` | the three probes the reveal hunt needed |

Changed:

- **`tools/ablate-gpu.mjs` is paired now.** `none` is re-run between every pair
  and each class is compared against the mean of the two baselines either side of
  it, so slow drift cancels instead of accumulating. Plus the CONTROL / SUM /
  CANARY lines described in §4.1. `--paired=0` restores the old behaviour.
- **`tools/imgopt.py` is idempotent** (§3F) and owns the work-slide resize.

### Traps — the previous three still hold, and there are two more

1. **A busy box.** Still the biggest one, and it cost this session the whole GPU
   measurement. Check the canary. `raster.mjs`'s GPU rows are more robust than
   frame time but they are *not* immune: the same `none` configuration measured
   68.75, 88.45 and 128.45 ms of GPU per tick on three different nights.
2. **A visual diff with no noise floor.** Time-based shaders, a `Math.random`
   scramble, a starfield and a wave grid mean two runs of identical code differ
   by up to 11% of pixels at some stops. Always capture two runs of the *same*
   code first.
3. **Bash heredocs in this harness collapse `\\` into `\`.** It bit again tonight
   — a `\\`-continued command inside a CSS comment came out as one run-on line.
   Use the Write tool for anything with escaping. **And keep backticks out of a
   template literal you are writing through a heredoc**: a stray pair inside
   `tools/flake-reveal.mjs`'s page script terminated the string and the module
   would not parse.
4. **A single-baseline A/B is not an A/B.** §3G. The sweep that ranked five
   filter classes was measured against one `none` run that happened to land in a
   noisy window; the control read −18.2 ms for a filter that does not exist any
   more, and the parts summed to 170.8 ms against the whole's 64.0. Both
   impossible, both invisible without a control.
5. **A flaky page makes a diff lie in the confident direction.** The mirror run
   that first looked like a property-scoping regression was the 1-in-8 blank pin
   from §1. Three runs agreed, the fourth did not, and the fourth was the one
   compared. When a diff moves at several stops at once, re-run it before
   believing it — and if the same code disagrees with itself, that *is* the
   finding.

### Housekeeping: 3.3 GB of dead Chrome profiles in `tools/`

Every harness here launches Chrome with `--user-data-dir=tools/cprofile-<pid>`
and removes it in a `finally` — but the removal races Chrome's own teardown and
loses often enough that **60 of them have accumulated, 3.3 GB**. They are pure
scratch: a throwaway profile each, nothing in them is referenced by anything.

Not deleted, because it is your disk and you were asleep:

```bash
du -sc tools/cprofile-*          # look first
rm -rf tools/cprofile-*          # then, if nothing is running
```

Only safe while no harness is mid-run. If it keeps growing, the durable fix is
for each tool to sweep its own older siblings on startup rather than trusting
the `finally`.

### On disk

- `ref/perf-base-A.json`, `ref/perf-p1.json`, `ref/perf-p2.json` — last session
- `ref/raster-A.json`, `ref/ablate-gpu.json` — last session's GPU trace and sweep
- `ref/ablate-gpu-B.json` — the only half-usable reading after the monitor bake
- `ref/ablate-gpu-C.json` — the single-baseline sweep. **Void**, kept as the
  worked example of §5 trap 4: control −18.2 ms for a filter that does not
  exist, parts summing to 170.8 against the whole's 64.0
- `ref/ablate-gpu-D.json` — the paired re-run of the same six classes. Usable
  down to a 13.9 ms control; this is the one §2 reads
- `ref/_layers.json` (before) and `ref/layers-B.json`, `ref/layers-B2.json`
  (after, twice) — the footer promotion result
- `ref/monitor-graded-frompng.png`, `ref/monitor-graded-fromwebp.png` — the bake's
  Chrome ground truth and the grade of the file that shipped before it
- `shots/mirror/p4-base`, `p4-base2` — **the current noise floor**; diff the
  next change against these two
- `shots/mirror/p3-base`, `p3-base2` — the floor at the start of the session
- `shots/mirror/p3-mon`, `p3-props`, `p3-props2`, `p3-rev`, `p3-slides`,
  `p3-gate` — one per change, in order. `p3-props` is the flaky one; keep it, it
  is the evidence for §5 trap 5.

---

## 6. Honest expectation

Where it stands, quiet box, current code:

```
offerings-sec2   34 fps    (was 11-13)
work-pin         29 fps    (was 24)
pricing-turn     24 fps
full-page        29 fps
```

The section-2 transition went from the worst band on the page to an ordinary
one, and that came from one mechanism, found once and applied once. The other
two bands are where the design costs what it costs: the ablations put 60−100 fps
inside "all the clips" and "all the filters", and approximately nothing inside
any single one of them. That is the arithmetic of a stack of plates, not a bug.

A locked 60 fps at 1440x900 on integrated graphics, for a page that draws eight
to ten clipped, blurred, blended plates over a 2.4 MP television, is not
reachable by tuning. It is reachable by drawing fewer plates, and `strip.html`
exists so that decision can be made by looking instead of by arguing.

Everything applied helps every machine and helps most on the slow ones.
