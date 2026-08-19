# cnvrt run 4 — performance findings

Measured 2026-08-17 in real Chrome (headless, **real GPU** — ANGLE / Intel UHD
Graphics / D3D11, not software rendering), served over HTTP at 1440×900.
Method: CDP instrumentation injected before any page script ran, wrapping
`requestAnimationFrame`, `addEventListener`, and every layout-forcing DOM
accessor, plus `Performance.getMetrics` deltas. Every number here was taken off
the running page.

Fixes are cross-referenced to [optimizer.md](optimizer.md).

---

## The headline

| | idle (3s) | scrolling (6s) |
|---|---|---|
| avg frame | 12.8 ms | **137.4 ms** (~7 fps) |
| p50 | 13.9 ms | **104.1 ms** |
| p95 | 20.9 ms | **340.2 ms** |
| worst | 35.1 ms | **507 ms** |
| frames over 16.7 ms | 15% | **93%** |
| frames over 50 ms | 0 | 30 |

**Idle is basically fine. Scrolling is broken.** That single split is the most
useful fact in this document — it rules out the shader, the payload, and the
three.js bundle as the cause, and points everything at the scroll path.

Engine time over the 6-second scroll:

```
LayoutCount            1652          (~275 layouts/sec)
RecalcStyleCount       1757
RecalcStyleDuration    0.817s   ─┐
LayoutDuration         0.221s   ─┴─ 1.04s of 1.84s total task time = 57%
ScriptDuration         0.314s        ← your JS logic is NOT the problem
TaskDuration           1.837s
```

Script execution is 17% of task time. Style and layout are 57%. **This is a
layout-thrashing problem, not a "too much JavaScript" problem.** Peak measured:
**536 layout-forcing reads inside a single frame.**

---

## 1. `work.js:431` — 84% of all layout thrash 🔴

The single biggest win available. `scramble()` measures glyph advances by
writing to a DOM probe and reading its rect back, one character at a time:

```js
// assets/js/work.js:431
function w(c) { probe.textContent = c; return Math.round(probe.getBoundingClientRect().width * 100); }
var byChar = {}; POOL.split('').forEach(function (c) { byChar[c] = w(c); });   // 62 glyphs
var pool = text.split('').map(function (ch) { var tw = w(ch), ... });          // + one per character
```

Write → read → write → read. Each read forces a synchronous reflow because the
write before it invalidated layout. That is **62 + text.length forced reflows
per call**, and `paintLines()` calls it from the scroll path every time a line
crosses its hysteresis threshold (`work.js:531-532`).

Measured on the live page: **1579 of 1883 layout reads (83.9%)** came from this
one line.

**Cost, benchmarked on the real page with the real font:**

| approach | per call |
|---|---|
| DOM probe (current) | **8.94 ms** |
| `canvas.measureText()` | 0.60 ms — **15×** |
| cached per font | 0.01 ms — **~900×** |

One call is over half a 16.7 ms frame budget. Several lines crossing in the same
frame is the 340 ms p95.

**Fix.** Two changes, both safe:

1. Measure with a canvas 2D context instead of the DOM. No layout is involved at
   all.
2. Cache `byChar` keyed on the resolved font string — it depends only on the
   font, yet it is currently rebuilt on every single call.

```js
var _advCache = {};
function advances(font, letterSpacing) {
  var key = font + '|' + letterSpacing;
  if (_advCache[key]) return _advCache[key];
  var ctx = advances._ctx || (advances._ctx = document.createElement('canvas').getContext('2d'));
  ctx.font = font;
  var by = {};
  for (var i = 0; i < POOL.length; i++) by[POOL[i]] = Math.round(ctx.measureText(POOL[i]).width * 100);
  return (_advCache[key] = by);
}
```

**Verified equivalent:** I compared the advance *groupings* — which glyphs the
two methods consider interchangeable — between the DOM probe and
`measureText()` on this page's actual font. They are **identical**. The
advance-matched pool that stops the block reflowing is preserved exactly; this
is a pure speedup, not a behaviour change.

Note `measureText` ignores CSS `letter-spacing`, but so does the grouping —
letter-spacing adds the same constant to every glyph, so glyphs that matched
before still match. Keep it in the cache key anyway in case that changes.

→ optimizer.md **§2 Never read layout in a hot path**

---

## 2. No shared scheduler — every module runs its own loop 🔴

Measured on the live page:

```
resize listeners      14
scroll listeners       4   (all passive — good)
pointermove listeners  5
rAF registrations   2236
```

Ten separate files call `requestAnimationFrame`, at 19 call sites:
`glass, loader, offerings, prwave, scroll, shader, squircle, studio, textreveal,
work`. Each runs its own loop, each reads its own geometry, none of them know
about each other.

Fourteen resize listeners is the worst of it — a window drag runs fourteen
independent re-measure passes, each forcing its own layout flush.

**Fix.** The `boot.js` pattern from the retrieval project: one rAF, one resize,
one `scrollY` read at the top of the frame, handed to every subscriber. Modules
register a callback and get an unsubscribe closure back.

This is a refactor rather than a one-liner, but it is the structural fix — it
collapses 19 loops into 1 and makes every later optimisation measurable.

→ optimizer.md **§1 One loop, one resize, for the whole page**

---

## 3. `studio.js:252` — cross-module state passed through CSS 🟠

```js
function stageY() {
  return parseFloat(getComputedStyle(offRoot).getPropertyValue('--sec2-y')) || 0;
}
```

`offerings.js` writes `--sec2-y`, `studio.js` reads it back via
`getComputedStyle` — in the scroll path. The comment even notes the coupling
("script order guarantees it is current"), which is the tell: this is a module
boundary being crossed through the style system.

`getComputedStyle` forces a style recalc. Doing it per frame to fetch a number
that another JS module already has in a variable is paying the most expensive
possible price for a value that was free.

**Fix.** Publish it in JS — a shared store, an event, or the scheduler context
object. Keep writing the CSS variable if something in CSS consumes it, but never
read it back as the source of truth.

→ optimizer.md **§2**, and **§1** for where the shared value should live

---

## 4. `shader.js` re-reads canvas geometry 🟠

`shader.js:1161-1162` and `:1209` read `cv.clientWidth` / `cv.clientHeight` /
`hero.clientWidth` — 57 reads during a 5-second scroll, meaning `resize()` is
running several times a second while scrolling, not only on actual resize.

**Fix.** Cache the canvas dimensions and DPR-derived render size; recompute only
in the resize handler. This is exactly the cached-`bounds` pattern.

Worth noting what `shader.js` already gets right: `Math.min(devicePixelRatio, 2)`
plus an explicit `pxBudget` cap on total pixels. That is the correct instinct and
should stay.

→ optimizer.md **§2** (cache what a hot path needs), **§7** (DPR clamping)

---

## 5. Images are far larger than anything that draws them 🟠

| file | on disk | intrinsic | decoded in RAM |
|---|---|---|---|
| `bg-frame.jpg` | 1.04 MB | **4582 × 3052** (14.0 MP) | **~53 MB** |
| `monitor.png` | 1.31 MB | 2147 × 1125 | ~9.7 MB |
| `pricing-bg.png` | 1.37 MB | 1344 × 752 | ~4.0 MB |

`bg-frame.jpg` is the standout: 14 megapixels for something that renders at most
at viewport size. Decode cost and memory scale with **source** pixels, not
displayed pixels — the file size understates the damage by a wide margin.

**Fix.**

- Resize each to the largest size it is actually drawn at (×2 for DPR at most).
- `pricing-bg.png` and `monitor.png` are photographic — PNG is the wrong format.
  WebP or AVIF typically cuts these 60–80%.
- Serve `srcset` variants if they render at very different sizes across
  breakpoints.

Reference point from the retrieval project: resizing artwork to the size it was
actually painted at took an inlined image set from **3.81 MB → 0.63 MB** and
removed most of a ten-second cold start.

→ optimizer.md **§9 Load in the order the eye needs**

---

## 6. Fonts are base64'd into render-blocking CSS 🟠

`assets/fonts/fonts.css` is **166 KB** — six `@font-face` blocks, six
`data:font/woff2;base64,…` payloads, zero external `url()`s. The standalone
`.woff2` files are also sitting in `assets/fonts/` alongside it, apparently
unused.

Three costs:

1. CSS is render-blocking. Nothing paints until all 166 KB is downloaded and
   parsed.
2. Base64 inflates binary by ~33%, so ~125 KB of font became ~166 KB.
3. The fonts cannot be cached, preloaded, or fetched in parallel independently
   of the stylesheet — and re-downloading the CSS re-downloads every font.

**Fix.** Point the `@font-face` rules at the `.woff2` files already on disk, add
`font-display: swap`, and `<link rel="preload" as="font" type="font/woff2"
crossorigin>` the one or two faces needed above the fold. That takes the
blocking CSS from 166 KB to a couple of KB.

Also confirm all six faces are actually used — two of them are trial fonts
(`OTMarmoUnlicensedTrial`, `OTScholarUnlicensedTrial`), which is a licensing
question as well as a payload one.

---

## 7. rAF loops that are never cancelled 🟡

`loader.js`, `offerings.js`, `prwave.js`, `scroll.js`, `studio.js` call
`requestAnimationFrame` with no matching `cancelAnimationFrame` anywhere. Across
the codebase: **19 rAF call sites, 6 cancels.**

Nothing unmounts on this page today, so it is not currently costing frames — but
it means no module can be torn down or restarted (on a breakpoint flip, say)
without leaking a live loop. Keep the handle and cancel it.

→ optimizer.md **§10 Tear down properly or pay later**

---

## What is *not* the problem

Worth stating, so effort does not go to the wrong place:

- **The three.js bundle (766 KB).** Big, and worth code-splitting eventually,
  but it is download cost, not frame cost. `ScriptDuration` was 0.31s of 1.84s.
- **The shader itself.** Idle sat at 12.8 ms average *with the shader running*
  on integrated graphics. It is not what makes scrolling 137 ms.
- **Total JS volume (~1.05 MB).** Same reasoning.

The lag is style and layout during scroll, and it is concentrated in a small
number of places.

---

## Suggested order

| # | Fix | Effort | Expected |
|---|---|---|---|
| 1 | `scramble()` → canvas + cache | ~30 min | Removes 84% of layout reads. Biggest single win. |
| 2 | Cache `shader.js` canvas geometry | ~15 min | Small, trivial, do it while you are in there. |
| 3 | `studio.js` stage-Y via JS not CSS | ~30 min | Removes a per-frame style recalc. |
| 4 | Resize + re-encode the three big images | ~1 hr | Faster load, much lower memory. |
| 5 | Fonts external + preload | ~30 min | Faster first paint. |
| 6 | Unify to one scheduler | ~half day | The structural fix; makes everything above hold. |
| 7 | Add the missing `cancelAnimationFrame`s | ~15 min | Prevents future leaks. |

Items 1–3 are where the frame time actually is. **Re-measure after item 1
alone** — it may move the numbers enough to re-rank everything below it.

---

## Reproducing these numbers

The measurement harness is not committed; it was a CDP driver that:

1. Serves this folder over HTTP (`file://` would distort module and font loading).
2. Injects instrumentation via `Page.addScriptToEvaluateOnNewDocument` **before**
   page scripts run, wrapping `requestAnimationFrame`, `addEventListener`,
   `getBoundingClientRect`, `getComputedStyle`, and the `client*` / `offset*`
   accessors, attributing each call to a source line via `new Error().stack`.
3. Samples frame deltas from a raw rAF while driving `scrollTo` on a 16 ms
   interval.
4. Diffs `Performance.getMetrics` across the scroll window.

Ask and I will commit it as a `tools/perf.mjs` so this is repeatable after each
fix rather than a one-off.
