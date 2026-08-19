# optimizer

Every trick this project uses to stay at 60fps, with the reasoning attached.
Companion to [mjolnir.md](mjolnir.md) — that one is components you copy, this
one is habits you apply.

Ordered by where frames actually go, worst offender first. Most of these are
not micro-optimisations; they are structural decisions that stop a whole class
of jank from existing.

- [1. One loop, one resize, for the whole page](#1-one-loop-one-resize-for-the-whole-page)
- [2. Never read layout in a hot path](#2-never-read-layout-in-a-hot-path)
- [3. Make motion frame-rate independent](#3-make-motion-frame-rate-independent)
- [4. Do nothing when nothing changed](#4-do-nothing-when-nothing-changed)
- [5. Rent compositor layers, don't buy them](#5-rent-compositor-layers-dont-buy-them)
- [6. Skip work that cannot be seen](#6-skip-work-that-cannot-be-seen)
- [7. GPU: one texture, packed uniforms, one upload](#7-gpu-one-texture-packed-uniforms-one-upload)
- [8. Filters and blurs are rented too](#8-filters-and-blurs-are-rented-too)
- [9. Load in the order the eye needs](#9-load-in-the-order-the-eye-needs)
- [10. Tear down properly or pay later](#10-tear-down-properly-or-pay-later)
- [11. Measure it, don't configure it](#11-measure-it-dont-configure-it)
- [12. Reduced motion is a performance lever](#12-reduced-motion-is-a-performance-lever)

---

## 1. One loop, one resize, for the whole page

The single highest-leverage decision in the runtime. The site has ~70
scroll-driven rules and 63 parallax rigs. Giving each its own `scroll` listener
is how a page starts dropping frames on a trackpad — you get N handlers per
event, each doing its own reads, at wheel-event frequency rather than frame
frequency.

Instead one scheduler owns the frame and every module subscribes.

```js
// src/assets/js/boot.js
function tick() {
  frame = 0
  var y = window.scrollY
  for (var i = 0; i < scrollSubs.length; i++) scrollSubs[i](y)
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(tick)   // coalesces N events into 1 frame
}

window.addEventListener('scroll', schedule, { passive: true })
```

Three things are doing work here:

- **`if (!frame)`** — the guard is the whole point. A trackpad fires scroll
  events far faster than 60Hz; without it you queue a dozen rAFs per frame.
- **`{ passive: true }`** — tells the browser it never has to wait on this
  handler to decide whether to scroll. Non-passive scroll/touch listeners block
  compositing. Use `passive: false` **only** when you genuinely call
  `preventDefault()`, as the carousel's wheel handler does
  (`work-section.html:2155`) because it hijacks the wheel entirely.
- **Read `scrollY` once, at the top, and pass it down.** Every subscriber gets
  the same number, so nobody re-reads and nobody disagrees.

Resize is the same shape, and deliberately also fires on `load` and on
`document.fonts.ready` — a font swapping in changes every measured offset on the
page, and that is a real source of "the reveals trigger in the wrong place on a
cold load".

---

## 2. Never read layout in a hot path

Reading `getBoundingClientRect()`, `offsetTop`, `elementFromPoint()` or
`getComputedStyle()` forces the browser to flush pending layout. Do it inside a
loop that also writes styles and you get layout thrashing: write, forced
reflow, write, forced reflow, once per element.

**Split reads from writes into separate passes.**

```js
// src/assets/js/parallax.js — measure()
for (k = 0; k < rigs.length; k++) { ...clear inline transforms... }   // pass 1: writes
for (k = 0; k < rigs.length; k++) { ...getComputedStyle(rig.el)... }  // pass 2: reads
```

One flush for the whole set instead of one per rig.

**Cache anything a pointer handler needs.** The carousel tracks the pointer on
every move and needs the canvas origin to do it:

```js
// work-section.html:1881
// Cached: the pointer is tracked on every move, and reading the rect each
// time is a forced layout. Only a resize can invalidate it.
const bounds = { left: 0, top: 0 };
```

**If you must do an expensive read, do it once per frame, not once per event.**
The custom cursor needs `elementFromPoint` to know what it is hovering:

```js
// src/assets/js/chrome.js:489
// `elementFromPoint` forces layout, so it runs once per frame — the library
// samples it the same way, through a single read callback.
needsResolve = true
schedule()
```

The pointer handler sets a flag; the rAF tick does the read.

**Pick the cheaper geometry primitive when it is also the more correct one.**
The reveals system uses `offsetTop` summed up the `offsetParent` chain rather
than `getBoundingClientRect()`. That is cheaper, but the actual reason is
better: `offsetTop` **ignores ancestor transforms**, and the parallax layer is
transforming those ancestors. A rect-based trigger would move every trigger
point on a parallaxed section as you scroll.

---

## 3. Make motion frame-rate independent

Anything written as "move 8% of the way there each frame" runs at double speed
on a 120Hz display and crawls when a frame is dropped. Correct for real elapsed
time:

```js
// work-section.html
// Relaxation factor toward a target. Rates are written per 60fps frame and
// corrected for real frame time, so the feel holds at any refresh rate.
const chase = (dt, rate) => 1 - Math.pow(1 - rate, dt * 60);
```

Same correction for exponential decay of velocity:

```js
spinVel *= Math.pow(params.damping, dt * 60);   // damping authored per-60fps-frame
```

You keep authoring in the intuitive unit ("0.94 of the velocity per frame") and
it stays true on any monitor.

**Clamp `dt`.** A backgrounded tab resumes with an enormous gap since the last
frame, and every spring in the page explodes on the first tick back:

```js
// work-section.html:2820
const dt = Math.min(0.05, (now - prevT) / 1000);   // 50ms ceiling
```

**Know when per-event beats per-frame.** Not everything should move to rAF — the
mouse-tracked counters in `chrome.js` smooth per *event* on purpose, because a
rAF version settles at a visibly different speed. Frame-pacing is a tool, not a
rule.

---

## 4. Do nothing when nothing changed

The cheapest frame is the one where every handler early-returns. Every module
here keeps last-applied state and bails.

```js
// src/assets/js/parallax.js
if (y === rig.lastY && on === rig.lastOn) continue
```

```js
// src/assets/js/reveals.js
function apply(rig, state) {
  if (state === rig.current) return   // no classList churn, no style recalc
  ...
}
```

Writing an identical value to `style.transform` is not free — it dirties the
element and can trigger a style recalculation. Guard it.

**Stop scheduling when settled.** A spring that has arrived should stop the
loop, not idle in it forever:

```js
// src/assets/js/chrome.js — the cursor spring
var settled = Math.abs(node.x - pointer.x) < 0.05 && Math.abs(node.vx) < 0.5 && ...
if (!settled) schedule()
else { node.x = pointer.x; node.vx = node.vy = 0 }   // snap and let the loop die
```

**Only recompute the expensive thing when its input changes.** The goo morph
skips entirely when the text is identical, and doesn't even switch its filter on
(`mjolnir.md`). The carousel gates the label morph on the ring actually
settling — `!dragging && !picking && spinVel === 0 && shown !== announced` — so
labels do not thrash while cards flick past.

---

## 5. Rent compositor layers, don't buy them

`will-change` is a promise to the compositor that costs memory per layer. The
rule used here is: **promote only while the thing is actually moving.**

```js
// src/assets/js/parallax.js
// The original adds this exactly while the effect is enabled, not permanently:
// it is one compositing layer per rig, and octaves has 25 of them.
if (rig.when) rig.el.style.willChange = on ? 'transform' : ''
```

25 permanently promoted layers is real memory and real compositing cost for
elements that are static most of the time.

**The exception: promote up front when the toggle itself is the expensive
part.** The goo filter flips on and off on every label change, and creating and
destroying a layer each time is worse than holding one:

```css
/* work-section.html:215 */
.meta-goo {
  /* Promoted up front, so switching the goo on and off is not also a
     compositor layer being created and thrown away. */
  will-change: filter;
}
```

Both rules come from the same question — *which is more expensive, holding the
layer or churning it?* — and they land in opposite places. Ask it each time.

**Compose transforms in the right order.** The parallax prepends its
`translateY` to the element's own transform rather than appending:

```js
rig.el.style.transform = 'translateY(' + y + 'px)' + (rig.base ? ' ' + rig.base : '')
```

Two translations commute so the order looks arbitrary — but 30 of the 63 rigs
carry a `rotate()`, and a rotation does *not* commute with a translation.
Appending would swing the artwork around an arc as you scroll. Cheap to get
right, invisible until it is wrong.

---

## 6. Skip work that cannot be seen

`src/` keeps both breakpoint subtrees in the document and hides one with
`display: none`, where Framer had unmounted it. Driving a hidden copy is
invisible but not free.

```js
// src/assets/js/parallax.js
rig.live = rig.el.getClientRects().length > 0
```

`getClientRects().length === 0` is the cheap, reliable "is this actually
rendered" test — it covers `display:none` on the element *or any ancestor*,
which a `style.display` check does not.

For deeper cases the reveals system walks only the ancestors a rig names in its
own `scope`, "so this costs one walk per rig per resize rather than a style read
per element" — and only on resize, never in the scroll path.

There is a correctness trap underneath the perf one: a hidden element's
`offsetTop` reads **0**, so every scroll trigger in a hidden subtree would fire
at once. Skipping invisible work and getting the right answer are the same fix
here.

---

## 7. GPU: one texture, packed uniforms, one upload

From the WebGL carousel. These generalise to any shader-driven UI.

**One atlas, not N textures.** Eighteen images pack into a single canvas that
becomes one `CanvasTexture`. The forcing reason is a hard limit — ESSL 1.00
cannot index an array of samplers with a non-constant index — but it is also
simply fewer bind calls and one upload.

**Upload once, not per image.**

```js
// One upload at the end for everything else. Marking dirty per image would
// re-send the whole sheet eighteen times for cells nobody is looking at yet.
const ready = Promise.all([first, ...rest]).then(() => { texture.needsUpdate = true })
```

The one exception is cell 0 — the only thing on screen during the entry — which
uploads the moment it lands.

**Pack uniform arrays.** Every element of a uniform array costs a full vec4 row
whether you use it or not:

```js
// work-section.html:666 / :1773
// Each element of every uniform array below costs a fragment uniform slot.
// The guaranteed WebGL2 minimum is 224 vec4s, so the link parameters are
// packed into one vec4 array and the image index is derived arithmetically
// rather than passed as a tenth array.
uScale: { value: ... new THREE.Vector4(0, 0, 1, 0) }   // xy scale, z brightness, w atlas cell
```

Four loose `float` arrays cost four vec4 rows per plane. One `vec4` array costs
one. At 32 planes that is the difference between fitting in the budget and not.

**Clamp device pixel ratio.**

```js
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
```

A 3x phone renders 9x the pixels of a 1x screen for a difference almost nobody
can see. Cap at 2. This is the single biggest fillrate win available on mobile.

**But oversample small canvases where softness shows.** The opposite call, for a
different reason:

```js
// work-section.html:1502 — the glyph canvases
// Above display resolution — type is the first thing to show softness and
// these canvases are tiny.
const dpr = Math.min(window.devicePixelRatio, 2) * 2;
```

Cap the thing that costs fillrate; oversample the thing that costs a few KB.

**Scale, don't re-rasterise.** On resize the heading does not rebuild its glyph
textures:

```js
// The heading is rasterised per glyph, so it cannot be re-sized without
// rebuilding every texture mid-animation. Scaling the group costs
// nothing and stays sharp — the glyphs are drawn at 2x display already.
textGroup.scale.set(k, k, 1);
```

**Bind a placeholder so the sampler is never null.** A 1×1 white `DataTexture`
stands in until the atlas arrives, so frame one renders instead of erroring.

**Resolve per-pixel work once.** In the fragment shader: *"Resolved once per
pixel rather than per plane: it costs one `length()`."* With 32 planes in the
loop, hoisting one operation out of it is 32× the saving.

---

## 8. Filters and blurs are rented too

SVG filters and CSS `blur()` are among the most expensive things you can put on
an element. The rules:

**Off at rest, always.**

```js
// Only worth its cost while two words are in play.
filtered.style.filter = t >= 1 ? "none" : `url(#goo) blur(${soften}px)`;
```

There is a quality reason too — the threshold chews antialiasing off static
glyphs — but the cost reason stands alone.

**Clear a spent blur, don't just hide it.**

```js
// Cleared as well as hidden, so a spent word is not left holding a 100px
// blur the compositor has to keep around.
else if (f <= 0) { el.style.filter = "none"; el.style.opacity = "0"; }
```

`opacity: 0` does not free the filter. The compositor may still allocate for it.

**Clamp blur radii.** `Math.min(blur / f - blur, 100)` — the curve is
hyperbolic and goes to infinity as the word vanishes. An unclamped 4000px blur
on a large element will stall a frame outright.

**Size filter regions deliberately.** Too small clips the effect; too large
allocates a buffer you never use. The goo filter is
`x=-20% y=-100% width=140% height=300%` — sized to what the blur actually needs
and no more.

---

## 9. Load in the order the eye needs

**Prioritise the first thing visible.** The atlas asks for cell 0 ahead of the
rest, because it is the only card on screen during the entry:

```js
const first = fetchInto(0, "high").then(() => { texture.needsUpdate = true });
const ready = Promise.all([first, ...files.slice(1).map((_, k) => fetchInto(k + 1, "low"))])
```

`img.fetchPriority` must be set **before** `src`, or the request is already
away.

**Never let a font block the show.** Fonts are awaited, but with a hard timeout:

```js
const fontFallback = setTimeout(startEntry, 3000);   // cleared if fonts win the race
```

`font-display: swap` on every `@font-face` does the same job for CSS-rendered
text.

**One failure must not strand the sequence.** Every atlas fetch has
`.catch()` + `.finally(() => settled++)`, so a missing file leaves its cell
blank and still counts as settled. A load sequence that can hang on one 404 is a
performance bug that presents as a blank page.

**Decode cost scales with source pixels, not display pixels.** The atlas
cover-fits every image into a 512×341 cell, so a 4000px source is decoded in
full and thrown away. Downscaling the artwork to the size actually painted took
the standalone build's inlined images from **3.81 MB → 0.63 MB** and removed
most of a ten-second cold start (`tools/bundle-work-section.mjs`). Serve images
at the size you draw them.

---

## 10. Tear down properly or pay later

Leaks present as "it gets slower the longer you use it", which is the hardest
kind of slow to diagnose.

**Keep the rAF handle and cancel it.**

```js
// src/assets/js/smooth-scroll.js
// The original never cancels its rAF, so on unmount the next tick calls
// .raf() on null and throws.
if (frame) { cancelAnimationFrame(frame); frame = 0 }
```

**WebGL contexts are a hard, low limit.** Browsers cap live contexts at ~16.
Exceeding it means the renderer simply cannot be constructed:

```js
// work-section.html teardown
// dispose() frees GL resources but leaves the context itself alive until
// the canvas is collected, which is not deterministic.
renderer.dispose();
renderer.forceContextLoss();
renderer.domElement.remove();
```

Anything that mounts more than once — a client-side route change, a hot
reload — must release explicitly. And construct inside a `try/catch`: the
failure mode otherwise is a blank page with no canvas and nothing in the
console, which is a miserable thing to debug.

**Dispose every GPU object you made**: geometry, material, and each texture
(`uniforms.uAtlas.value?.dispose()`), plus kill in-flight tweens and clear
timers. The carousel's `destroy()` is a good checklist to copy.

**Remove every listener and disconnect every observer.** Each module here
returns a `destroy()` and `boot.js` calls it on breakpoint change — subscriptions
are handed back as unsubscribe closures so nothing can be forgotten:

```js
function subscribe(list, fn) {
  list.push(fn)
  return function () { var i = list.indexOf(fn); if (i !== -1) list.splice(i, 1) }
}
```

---

## 11. Measure it, don't configure it

A config value that drifts from reality is a bug that only shows up after a font
or image swap. Where the truth is cheap to read at runtime, read it — and keep
the build-time number as the fallback:

```js
// src/assets/js/chrome.js — marquee wrap distance
// Measured rather than taken from the config so a font or image swap cannot
// silently desynchronise it — `track.expectedWrap` is the build-time value
// and only the fallback.
var wrap = total > 0 ? total + items.length * track.gap : track.expectedWrap || 0
```

Note the guard: a track behind the other breakpoint's `display:none` measures 0,
and `0 + n*gap` is "a plausible-looking wrong answer rather than an obvious
one". Falling back is what stops a measurement from being worse than a constant.

The same discipline at the project level: `shots/mirror/` holds 90 baseline PNGs
(9 routes × 2 breakpoints × 5 scroll stops) compared with pixelmatch, so any
claim that a rewrite still looks right is a diff, not an opinion. Captures are
viewport shots at fixed scroll offsets rather than full-page stitches, because
stitching fights smooth scroll and re-triggers reveals mid-capture.

---

## 12. Reduced motion is a performance lever

`prefers-reduced-motion` is an accessibility requirement, but the
implementation is also the cheapest possible path through the page — take it
early and take it completely.

```js
// src/assets/js/boot.js — resolved once, shared by every module
reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches

// src/assets/js/smooth-scroll.js
if (ctx.reduced) return { destroy: function () {} }   // no Lenis, no rAF at all

// src/assets/js/parallax.js
if (ctx.reduced) return null                          // no rigs, no scroll sub
```

Resolve it **once** at boot and hand it down, rather than every module querying
`matchMedia` for itself. Bail at construction, not per frame — a module that
returns `null` never even subscribes to the scroll loop.

Note the precision in `parallax.js`: reduced motion zeroes *the effect*, but a
gated rig's variant class still flips, because that is the reveal system's
business. Reduced motion means less movement, not less functionality.

---

## Quick checklist

| Symptom | First thing to check |
|---|---|
| Janks while scrolling | Multiple scroll listeners; non-passive listener; layout read in the handler |
| Janks on a trackpad specifically | Missing `if (!frame)` rAF coalescing guard |
| Fine at 60Hz, wrong speed at 120Hz | Per-frame rates not corrected by `dt` |
| Explodes after tab was backgrounded | `dt` not clamped |
| Slower the longer it runs | rAF never cancelled; listeners/observers never removed; GPU objects never disposed |
| Blank page, nothing in console | WebGL context limit hit — construct in `try/catch`, release on teardown |
| Memory climbs with no leak in JS | `will-change` left on permanently; filters left applied at rest |
| Fine on desktop, dies on phone | Unclamped `devicePixelRatio`; full-size images decoded into small cells |
| Reveals fire at the wrong place on cold load | Offsets measured before fonts loaded — re-measure on `document.fonts.ready` |
| Effect breaks when a breakpoint flips | Cached offsets not invalidated; hidden subtree measuring `offsetTop` as 0 |
