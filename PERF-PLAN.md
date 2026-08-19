# cnvrt run 4 — the optimisation plan

Measured 2026-08-18 in real Chrome, **real GPU** (ANGLE / Intel UHD Graphics
0x00009BC4 / D3D11), served over HTTP at 1440×900, on a **quiet box** — 0 other
Chrome processes, 3 GB free.

Every number below is measured unless it says otherwise. Reproduce any of them:

```bash
node tools/perf.mjs --mode=all --w=1440 --h=900 --warm --out=ref/perf.json
node tools/perf.mjs --mode=sections --stacks --sections=work-pin --w=1440 --h=900
```

`tools/perf.mjs` is the harness `PERF-FINDINGS.md` promised and never delivered.
It carries a **canary** — a fixed CPU spin loop timed in Node before and after
the run. ~11–17 ms means the box was quiet. Anything much higher means another
process was competing and **that run's numbers are inflated**. Check it before
you believe anything.

> The previous audit (`PERF-FINDINGS.md`, 2026-08-17) reported 137.4 ms average
> and ~7 fps on scroll. That was taken while the measuring fleet was itself
> running dozens of Chrome instances. The real figure is **48.3 ms**. It is
> still bad — it is 21 fps against a 60 fps target — but it is not 7 fps, and
> chasing the wrong magnitude sends you at the wrong things.

---

## The headline

| | avg | p50 | p95 | worst | fps | frames >16.7 ms |
|---|---|---|---|---|---|---|
| idle (3 s) | 8.0 ms | 7.0 | 13.9 | 20.9 | 125 | 1% |
| **full-page scroll** | **48.3 ms** | 34.7 | 125.1 | 208.4 | **20.7** | **81%** |

**Idle is genuinely fine, with the shader running.** That single split rules out
the WebGL, the payload and the three.js bundle as the cause and points
everything at the scroll path.

### And it is not evenly spread — this is the most useful table here

| band | avg | fps | p95 | layout reads |
|---|---|---|---|---|
| `offerings-sec2` | **105.7 ms** | **9.5** | 166.7 | 137 |
| `work-pin` | **95.0 ms** | **10.5** | 166.7 | **3228** |
| `pricing-turn` | **94.8 ms** | **10.6** | 180.5 | 249 |
| `studio-envelope` | 59.4 ms | 16.8 | 104.2 | 252 |
| `work-release` | 48.6 ms | 20.6 | 90.2 | 123 |
| `studio-spacer` | 47.6 ms | 21.0 | 69.5 | 749 |
| `hero` | 47.3 ms | 21.1 | 76.5 | 322 |
| `faq` | 18.0 ms | 55.6 | 34.7 | 1011 |
| `footer` | **6.9 ms** | **144** | 7.1 | 371 |

Three bands carry the page: **offerings, the work pin, and the pricing turn**,
all at 9–11 fps. The footer runs at 144 fps and the faq at 56; neither is worth
a minute of anyone's time.

*(The sections pass in `--mode=all` ran last and its canary closed at 38 ms, so
those three worst figures are somewhat inflated. A dedicated re-run with a
canary of 21 put `offerings-sec2` at 66.5 ms and `work-pin` at 42.6 ms. The
ranking held in both runs; treat the absolute values as a band, not a point.)*

## The diagnosis, in one paragraph

Engine time across the full scroll:

```
RecalcStyleCount        3671
LayoutCount             3295
RecalcStyleDuration    3.306 s   ─┐
LayoutDuration         0.391 s   ─┴─ 3.70 s of 6.09 s TaskDuration = 61%
ScriptDuration         0.825 s        ← the JS logic is 13.5%
TaskDuration           6.094 s
```

**This is a style-recalculation problem.** Not a "too much JavaScript" problem —
script execution is an eighth of it — and, note, not primarily a *layout*
problem either: recalc is 3.31 s against layout's 0.39 s, an 8:1 split. Every
`getComputedStyle` in a scroll handler forces a full style recalc, and there are
several running every frame.

---

## The plan, in execution order

### 1. Three modules read `--sec2-y` back out of CSS, every frame 🔴

**The single biggest win, and the cheapest.**

```js
// assets/js/footer.js:143
// assets/js/faq.js:269
// assets/js/studio.js:366   — all three identical
function stageY() {
  return parseFloat(getComputedStyle(offRoot).getPropertyValue('--sec2-y')) || 0;
}
```

`offerings.js` computes this number and writes it to a CSS custom property.
Three other modules then read it *back out of the style system* on every scroll
frame. `getComputedStyle` forces a style recalc — it is the most expensive
possible way to fetch a value another JS module already has sitting in a
variable.

Measured per band, with `--stacks`:

| band | `getComputedStyle` calls |
|---|---|
| `work-pin` | 210 (footer) + 210 (faq) + 107 (studio) |
| `pricing-turn` | 113 + 113 + 62 |
| `offerings-sec2` | 41 + 41 + 21 |

**`PERF-FINDINGS.md` §3 found one of these. There are three.** It flagged
`studio.js` and missed `faq.js` and `footer.js` entirely.

**Fix.** `offerings.js` already has the value; publish it.

```js
// offerings.js, where it currently does root.style.setProperty('--sec2-y', ...)
window.SEC2 = window.SEC2 || { y: 0 };
window.SEC2.y = v;                    // keep the CSS write; CSS still consumes it
```

then in all three consumers:

```js
function stageY() { return (window.SEC2 && window.SEC2.y) || 0; }
```

Keep writing the custom property — `work.css` and `footer.css` both consume it
in `calc()` — but never read it back as the source of truth.

**Effort** ~20 min. **Risk** none: same number, same frame, script order already
guarantees `offerings.js` runs first (it is why the current comment says "script
order guarantees it is current"). **Expected** removes 3 forced style recalcs
per frame across the whole document. Given recalc is 61% of task time, this is
where to start.

**Verify** `node tools/perf.mjs --mode=sections --stacks --sections=work-pin`
— the three `getComputedStyle` rows must be gone from `topSites`.

---

### 2. `work.js:473` — 2632 forced reflows in one scroll band 🔴

`PERF-FINDINGS.md` §1 called this at line 431; it is line **473** today, and it
is **confirmed still present**:

```js
// assets/js/work.js:473
function w(c) { probe.textContent = c; return Math.round(probe.getBoundingClientRect().width * 100); }
var byChar = {}; POOL.split('').forEach(function (c) { byChar[c] = w(c); });
```

Write → read → write → read, once per glyph. Each read forces a synchronous
reflow because the write before it invalidated layout. **Measured: 2632 of the
`work-pin` band's 3735 layout reads (70%) come from this one line**, and
`byChar` is rebuilt on every call despite depending only on the font.

**Fix**, both halves safe:

```js
var _adv = {};
function advances(font, letterSpacing) {
  var key = font + '|' + letterSpacing;
  if (_adv[key]) return _adv[key];
  var ctx = advances._ctx || (advances._ctx = document.createElement('canvas').getContext('2d'));
  ctx.font = font;
  var by = {};
  for (var i = 0; i < POOL.length; i++) by[POOL[i]] = Math.round(ctx.measureText(POOL[i]).width * 100);
  return (_adv[key] = by);
}
```

Canvas `measureText` involves no layout at all, and the result is cached per
font. The previous audit verified that the advance *groupings* — which glyphs
the two methods treat as interchangeable, which is the only thing the scramble
actually depends on — are identical between the DOM probe and `measureText` on
this page's font. `measureText` ignores CSS `letter-spacing`, but so does the
grouping: letter-spacing adds the same constant to every glyph, so glyphs that
matched still match. Keep it in the cache key anyway.

**Effort** ~30 min. **Risk** low, but it touches the scramble's visual
behaviour, so eyeball the work section's line reveals after.
**Expected** removes 70% of the worst band's layout reads.

**Verify** `--mode=sections --stacks --sections=work-pin`; `work.js:473` must
leave `topSites`, and `layoutReads` for that band must fall from 3735 to ~1100.

---

### 3. `prwave.js` — a single 218 ms frame in the pricing turn 🔴

```
pricing-turn  rAF cost:  260.9 ms over 65 calls, max 218.2 ms  — assets/js/prwave.js:292
```

One frame in that band spent **218 ms inside the ripple loop**. That is 13
frames' worth of budget in a single callback and it is the worst individual
number on the page. `scroll.js:47` — the shared dispatcher — is second at
89.4 ms *total* over 61 calls, so this is not aggregate cost, it is one loop.

`prwave.js:292` is the tick:

```js
if (!seed.classList.contains('is-cold')) { waves.forEach(function (w) { w(now); }); }
requestAnimationFrame(tick);
```

**Investigate before fixing** — the 218 ms is likely first-run shader compile or
texture upload inside the wave rather than steady-state cost, in which case the
fix is to warm it during the loader rather than to optimise the loop. Confirm
with `--mode=range --from=10037 --to=14087 --stacks` and look at whether the
spike is the first frame of the band or recurs.

**Effort** 30 min to diagnose. **Expected** unknown until diagnosed; potentially
the whole `pricing-turn` p95.

---

### 4. Per-frame rect reads that are already cacheable 🟠

Each of these is ~1 `getBoundingClientRect` per frame, every frame, all document
long:

| site | calls in `work-pin` |
|---|---|
| `assets/js/work.js:1611` | 107 |
| `assets/js/work.js:988` | 107 |
| `assets/js/work.js:1864` | 103 |
| `assets/js/offerings.js:500` | 103 |

`offerings.js:500` is `remeasure()`, which already looks correct — it caches
`box` and rebinds on resize — so it is being *called* more often than resize
fires. Find the caller.

**Fix.** The pattern the footer's lens already uses: read on resize and on the
state change that can move the box, cache it, never in the frame.

**Effort** ~45 min for all four. **Risk** low, but each needs its own check that
nothing moves the box between reads.

---

### 5. The shader re-reads canvas geometry 🟠

`shader.js:1187` shows `clientWidth` reads during scroll. Small next to items
1–3 — do it while you are in the file, not before them.

Worth stating what `shader.js` gets *right* and must keep:
`Math.min(devicePixelRatio, 2)` plus an explicit pixel budget.

---

### 6. Payload 🟠

Unchanged from `PERF-FINDINGS.md` §5 and §6, and still worth doing — but it is
**load cost, not frame cost**, so it does not move any number in the table
above. Do it after 1–3.

- `assets/img/bg-frame.jpg` — 4582×3052 (14 MP, ~53 MB decoded) for something
  that never draws above viewport size
- `monitor.png`, `pricing-bg.png` — photographic content shipped as PNG
- `assets/fonts/fonts.css` — 166 KB of base64 woff2 in render-blocking CSS,
  with the standalone `.woff2` files sitting unused beside it. Note the footer's
  HUD plate now legitimately needs one inlined copy
  (`assets/js/ftr-hudfont.js`); that one is load-bearing and must stay.
- Two of the six faces are `…UnlicensedTrial`, which is a licensing question as
  well as a payload one.

---

### 7. The shared scheduler 🟡

Measured on the live page: **20 passive resize listeners, 8 passive scroll
listeners, 7 passive pointermove, 2152 rAF registrations** during load alone.

The structural fix is one rAF, one resize, one `scrollY` read at the top of the
frame, published to subscribers. `scroll.js` is already most of the way there —
`scroll.js:47` is a real shared dispatcher and most modules subscribe to it.

**Do this last, not first.** Items 1–3 are specific, measured and cheap; this is
a refactor of everything and its benefit is mostly *preventing regression*
rather than recovering frames. Item 1 in particular is the shape of the problem
this would prevent, and item 1 costs 20 minutes on its own.

---

## Checkpoints

**Re-measure after item 1 alone.** Style recalc is 61% of task time and item 1
removes three recalc triggers per frame; it may re-rank everything below it.

```bash
node tools/perf.mjs --mode=all --w=1440 --h=900 --warm
```

Then again after item 2. Do not do items 4–7 before re-measuring.

## What is NOT the problem

- **The three.js bundle (766 KB).** Download cost, not frame cost.
  `ScriptDuration` is 0.825 s of 6.09 s.
- **The hero shader.** Idle sits at 8.0 ms / 125 fps *with it running* on
  integrated graphics.
- **The footer, including the new starfield and lens.** 6.9 ms, 144 fps, the
  fastest band on the page, and both renderers are inert until hovered.
- **The faq.** 18.0 ms / 56 fps.
- **Total JS volume.** Same reasoning as the bundle.

## A note on measuring this page at all

Two traps, both of which produced confident, wrong numbers during this work:

1. **Measuring under load.** The 2026-08-17 figures were taken while dozens of
   Chrome instances were running. They were off by ~3×. Check the canary.
2. **`--sec2-y` is eased per rAF frame**, so an instant `scrollTo` needs a few
   hundred *frames* to settle, not a few seconds of wall clock. On a loaded box
   a fixed wall-clock wait samples the page mid-flight and reports a section as
   dead. Wait on state, never on the clock.
