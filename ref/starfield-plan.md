# The starfield warp — footer hover state

Figma `963:5052` (page `dev`), the footer at its landed state with one extra
child: `963:5497` **`hover state 1 star trigger area`**, a frame filled red at
10% with no children and no interactions. It is an annotation, not an element —
the designer marking a hit box.

Behaviour is `demon.md` §4.1–4.9, which is the original site's footer read out of
its source verbatim. **One difference, and it is the whole brief:** there the
starfield is always running and the type sits on top of it. Here the starfield
*arrives* — it lights up together with the HUD when the pointer enters the
trigger area, the planet leaves, and every piece of type evacuates. Hovering the
CTA inside that zone kicks it to hyperwarp.

---

## The geometry, measured off the node

Frame-local to the 1920×1080 `footer` frame at absolute (7622, 11833).

| thing | node | frame-local box |
|---|---|---|
| trigger zone | `963:5497` | **726 × 351 at (597, 352)** |
| CTA | `963:5493` | 105 × 29 at (908, 511) → **(311, 159)** inside the zone |
| HUD artwork | `963:5054` | 1839 × 976 at (46, 68) |
| sky / planet | `963:5053` | 2049.6 × 1155.7 at (−50.8, 146) |

Three things fall out of those numbers and none of them needed dialling:

- **The zone's centre is (960, 527.5).** `footer.js` already carries
  `HUD_CX = 960, HUD_CY = 527` as the reticle's own centre. The designer drew the
  hit box concentric with the instrument.
- **The CTA is inside the zone** (908..1013 × 511..540 sits within
  597..1323 × 352..703), so it can be a *child* of it. demon.md §4.7 is explicit
  about why that matters: as a **sibling** the zone takes `pointerleave` the
  moment the cursor crosses onto the button, and the HUD collapses exactly as you
  go to click it.
- **The HUD artwork box is 1839 × 976 at (46, 68)** — byte-identical to
  demon.md's REST plate box `[46,68,1839,976]`. Same design lineage, so the
  lens's plate maths transfers with no adaptation.

### The one thing Figma does not have

demon.md's lens crossfades **two** plates, REST (`455:4267`) into FULL
(`455:4528`). This design has a single `hud piece 1` — verified by walking every
node on the `dev` page for a name containing `hud`; the only other one is
`962:4875` at 2503 × 1328, which is the *enlarged* copy the swap beat already
flies in from, not a second state.

So: **one plate, one draw pass.** `open` drives the wipe, the ring flare, the
settle-scale and the yaw on that single plate instead of a crossfade. Everything
else in §4.2's uniform table is unchanged.

---

## Where the two canvases live

Both must cover the **viewport**, and neither can live inside `.footer__col` —
that box is `overflow: hidden` and a fixed 1920 wide.

`position: fixed` is also out. The stage carries a transform, and a fixed
descendant of a transformed element resolves against that element rather than the
viewport. `index.html` records this trap already for `#pxenv` / `#pxmask`.

So both canvases are **siblings of `.footer__col` inside `.offerings__frame`**,
on the house pattern lifted verbatim from `work.css:409`:

```css
position: absolute;
left: 0;
top: calc(-1 * var(--sec2-y, 0px));
width: 100%;
height: 100vh;
```

The stage is `position: fixed; top: 0; left: 0; width: 100%`, translated by
`--sec2-y`. Negating that translate lands the box at viewport y = 0.

**And it is never clipped, on any window height** — which is not luck. The stage
is `height: 5367px` = the last panel's top plus its height (4287 + 1080), and at
the landed state `--sec2-y = (vh − 1080) − 4287`. So

```
top + height = -( (vh - 1080) - 4287 ) + vh = 5367
```

exactly, at 900, 1080 and 1200 alike. The viewport box ends flush on the stage's
bottom edge whatever the window does.

**Paint order is DOM order** — this page has no `z-index` anywhere and that is
deliberate. So:

```
#ftrStars   sibling BEFORE .footer__col   → the ground
.footer__col                              → plus field, sky, HUD, CTA, bar
#ftrLens    sibling AFTER  .footer__col   → the instrument, over everything
```

The lens sitting over the CTA is fine and is what demon.md does: `tap()` returns
`vec4(0.0)` outside the plate and the fragment discards at `m <= 0.003`, so the
transparent middle of the reticle — which is exactly where the button is — emits
nothing. The glow tap at LOD 4.2 does bleed a little light around it, which is
the instrument lighting the button and is wanted.

---

## The state machine

demon.md §4.1, unchanged. Two booleans, one 2-vector, all eased per frame with
`x += (target − x) * (1 − exp(−dt/τ))` so it settles identically at 30fps and
144fps, `dt` clamped to 0.05.

| signal | source |
|---|---|
| `zoneHot` | `pointerenter`/`pointerleave` on `#footZone`, plus capture-phase `focus`/`blur` |
| `ctaHot` | the same four on `#footCta` |
| `aimX`,`aimY` | `pointermove` on the panel, normalised about its centre, clamped ±1 |

| scalar | τ rising | τ falling | ε that re-dirties |
|---|---|---|---|
| `open` | 0.24 s | 0.40 s | 0.0004 |
| `warp` | 0.30 s | 0.62 s | 0.0004 |
| `yawX/Y` | 0.17 s | 0.17 s | 0.0006 |

Asymmetric on purpose: a HUD snaps to alert and relaxes out of it.

### One deliberate departure from demon.md

demon.md binds the CTA **twice** — once in the lens (§4.5, capture phase) and
again in the starfield (§4.6, bubble phase) — because they are two modules that
happen to read the same DOM events. Here it is bound **once, in `footer.js`**,
which publishes them on `window.FOOT.hud`. Both renderers are already inside
their own rAF, so they read that object each frame rather than subscribing —
two boolean property reads, and no notification machinery to keep in sync.

Same reason the perf pass is chasing `studio.js`'s `getComputedStyle('--sec2-y')`:
a module boundary should be crossed in JS, not through the event system twice or
the style system once.

### Arming

The zone is inert until the footer has fully landed, and it is gated twice
because the two gates fail differently.

```css
.footer__zone                     { pointer-events: none; }
.footer__col.is-bar .footer__zone { pointer-events: auto; }
```

stops the pointer ever reaching it, and costs nothing. But `focus` still can —
a keyboard tab lands on the CTA whatever `pointer-events` says — so `footer.js`
also holds `HUD.live`, set when `is-bar` goes on and cleared by `rewind()`, and
`setZone()` refuses while it is false. Scrolling away mid-hover therefore cannot
leave the HUD armed by either route.

---

## The starfield — `assets/js/ftrstars.js`

demon.md §4.6 ported. `DEPTH 60, NEAR 1.0, FOCAL 900, SPREAD 2.6, CALM 4.5,
WARP 75, SHUTTER 0.045`, the derived depth (`zc = uDepth − mod(aPos.z + uDist,
uDepth)`) so one scalar uniform advances every star and recycles it for free, the
capsule SDF that is dot and streak with no mode switch, the `420·uScl`
screen-space length cap, and the dim-as-it-lengthens exposure trade.

Four changes, each with a reason:

1. **`window.THREE`, not `esm.sh`.** `vendor/three-bundle.js` is already loaded at
   `index.html:817` — three 0.185.1 as an IIFE, 448 exports, and I verified it
   carries `InstancedBufferGeometry`, `RawShaderMaterial`,
   `Float32BufferAttribute`, `InstancedBufferAttribute` and `AdditiveBlending`.
   demon.md's own note — that a failed CDN import leaves the footer on a flat
   plate — stops being a risk at all.

2. **`alpha: true`, clear transparent.** demon.md's field *is* the ground and
   clears to `#141414`. Here it arrives over a panel that already paints that
   colour, so the stars add light over the sky as the sky sinks and land on
   exactly demon.md's end state. This also sidesteps the bug demon.md documents at
   length: `setSize()` reallocates the drawing buffer cleared, which with
   `alpha:false` composites as flat black.

3. **`uCentre` is pinned to the CTA, not the canvas centre.** demon.md could use
   the canvas centre because its CTA *was* centred on the viewport. Here the panel
   is a fixed 1920 box at x = 0 — measured live at 1440×900, `.footer__col` is
   `x:0, w:1920, transform:none`, so the button sits at screen x ≈ 960 while the
   screen centre is 720. Converging on the canvas centre would pull the vanishing
   point 240px off the button.

   The shader is `gl_Position = vec4((p + uCentre)/(uRes*0.5), 0, 1)`, so
   `uCentre` is an offset in CSS px from the canvas centre in NDC orientation:

   ```
   uCentre.x =  (ctaCx - canvasLeft) - r.width  * 0.5
   uCentre.y = -((ctaCy - canvasTop) - r.height * 0.5)     // NDC y is up
   ```

   demon.md kept it a uniform for precisely this case and says so.

4. **The loop stops.** demon.md renders every in-view frame because `uDist` is
   always advancing. Here nothing is advancing until the zone is entered, so the
   rAF is started on wake and **returns without rescheduling** once the field has
   fully faded out. Cost while parked and not hovering: zero.

The fade-in is a `uFade` uniform multiplied into `vA`, not a CSS opacity — so
the loop knows exactly when it is finished and can stop itself, and there is no
transition duration to keep in sync with an easing constant. It takes the same
asymmetric taus the lens's `open` takes, **0.24 s in and 0.40 s out**, so the
stars and the instrument come up together rather than on two clocks.

`uScl = max(r.width/1920, r.height/1080)` is kept as-is: **max**, so the field
reaches the corners of an ultrawide instead of leaving them starless. That, plus
the viewport-sized canvas, is what "the star effect scales with the screen" means.

---

## The lens — `assets/js/ftrlens.js`

demon.md §4.5 ported: raw WebGL (no three.js — the HUD is the footer's structure),
one full-viewport **triangle**, `SRC_ALPHA / ONE_MINUS_SRC_ALPHA`, and the inverse
barrel map

```
r' = r * edge / (1 + k1*r^2 + k2*r^4)
```

**Dividing** rather than multiplying is what makes the sheet concave. `edge`
anchors the frame's **corner** radius (`rc2 = 1 + (fh/fw)^2`) because a concave map
pushes content outward and anchoring the edge midpoints would fling the corners
off screen. `uR2Max` clamps `r^2` at the polynomial's turnover, past which the
mapping folds and the corners mirror themselves.

Frozen control values, §4.2: `{a:60, b:0, th:13, bl:65, ca:56, sp:36, gw:95,
op:65}`, and every warp multiplier in that table carried over unchanged —
`uK1 ×(1+0.55w)`, `uBlur ×(1+0.35w)`, `uCA` and `uSplit ×(1+0.8w)`,
`uGlow ×(1+0.45w)`.

### The plate

Built at runtime from **the same data `footer.js` already emits** — `HUD_LINES`,
`HUD_DOTS`, `HUD_LABELS`, out of `ref/footer-hud.json`. One source of truth; no
second asset that can drift from the SVG on screen.

`ftrlens.js` serialises the live `#footHud` — `cloneNode`, then `XMLSerializer`
— into a standalone SVG data URI:
`viewBox="46 68 1839 976"` — the artwork box, so the texture *is* the artwork —
with every stroke, fill and font written as presentation attributes plus an inner
`<style>`. It has to be self-contained: an SVG loaded through `<img>` is an
isolated document and `footer.css` does not reach into it.

`data:` and not a file, for demon.md's reason: on `file://` every local image is
cross-origin and `texImage2D` **hard-errors** with `SecurityError` on a canvas a
foreign image has touched. `data:` is the one local scheme that counts as
same-origin. The upload stays wrapped in `try/catch` regardless.

`VCR_OSD_MONO_1.001.woff2` is base64'd into that `<style>` so the four `00./`
labels render in the right face. It is **shipped**, not fetched:
`assets/js/ftr-hudfont.js` sets one global, `window.CNVRT_VCR_B64`, the way
demon.md's own `hud-frames.js` ships its two plates. Fetching it would fail on
`file://`, and reading it back out of the already-loaded `fonts.css` is worse —
Chrome throws SecurityError on `cssRules` of a `file://` stylesheet. This page is
verified byte-identical off disk, so neither is acceptable. 18KB of woff2, 24KB
base64, and no failure path to fall back from.

Supersampled and padded exactly as §4.5: `RW = 2560`, `PAD = round(2560*0.06) =
154`, so `DW = 2252`. The rails are 1px and the lens squeezes them as they travel
outward; without spare resolution they shimmer. Mipmaps only under WebGL2, since
`generateMipmap` on an NPOT texture needs it and `uBlur` is a LOD **bias**, not a
tap loop — without mips it has nothing to read.

### `uFrame` comes off the live rect, not off 1920

demon.md computes the plate's screen box as `(b[0]/1920) * r.width * dpr` because
there the canvas *is* the design frame. Here it is the viewport and the panel is a
separate 1920 box inside it, so the frame is derived from the HUD element's own
measured rect:

```js
var h  = hud.getBoundingClientRect();          // the .footer__hud box, 1920x1080
var s  = h.width / 1920;                       // 1 today; survives any future scale
var fx = (h.left - c.left + 46  * s) * dpr;
var fy = (h.top  - c.top  + 68  * s) * dpr;
var fw = 1839 * s * dpr;
var fh =  976 * s * dpr;
```

That is what registers the lens artwork **exactly** on top of the flat SVG it
replaces, which is what makes the handover invisible. The two pads stay per-axis
(`pdx = PAD*(fw/DW)`, `pdy = PAD*(fh/DH)`) — using one pad for both skews the
lookup on any non-16:9 frame and the reticle drifts off its own geometry.

`uCentre` is the CTA's centre in canvas pixels, **y down**, because the fragment
shader measures `px = vec2(vUv.x*uRes.x, (1.0−vUv.y)*uRes.y)`. Same point the
starfield converges on, so instrument, field and button all agree.

### Rest costs nothing

At `open = 0` the single pass has `fade = min(1, 0*1.25) = 0`, which trips
`if (!p.ready || fade <= 0.004) return;` — no draw, no clear, no GPU work. The
`dirty` gate returns before any of it, and the loop is additionally gated on
`is-bar` and an `IntersectionObserver`. The flat SVG HUD is what you see until
the zone is entered, so the landed frame stays pixel-matched to Figma.

---

## The clearing

`html.ftr-hud`, and on `<html>` rather than on the panel because the two
canvases are SIBLINGS of the panel — they have to be, to escape its 1920 clip —
and a sibling combinator only reaches forward, while the starfield sits before
it. demon.md §4.8's curves, with `u` = 1px because this panel is design-space
1:1. `--ease` and `--expo` do not exist in this project, so they
are declared on `.footer__col`:

```css
--ease: cubic-bezier(.22, .61, .36, 1);
--expo: cubic-bezier(.16, 1,   .3,  1);
```

**Leaving** — `opacity .26s --ease, transform .44s --expo, filter .26s --ease`,
all delays 0, `filter: blur(4px)`, `opacity: 0`, `pointer-events: none`.
**Returning** — `.34s / .62s / .34s` with a `.12s` delay on all three. Slower back
than out, deliberately.

| element | transform out | delay out |
|---|---|---|
| `.footer__jump`, `.footer__reach` | `translateY(34px)` | 0s |
| `.footer__social`, `.footer__legal` | `translateY(34px)` | .03s |
| `.footer__plus` | `translateY(58px)`, composed on the scrub | .03s |
| `.footer__addr` | `translateY(26px)` | .06s |
| `.footer__closer` | `translateY(46px)` | .06s |
| `.footer__rule` | `scaleX(0)` | 0s |
| `.footer__sky` | back to its own step-1 transform | 0s |

Everything sinks. There is no strap here to lift — the headline left at the swap,
two beats earlier — so the stagger peels the bottom furniture away with the
closer last, which is this footer's wordmark equivalent.

**THE WORLD LEAVES THE WAY IT CAME, and that is derived rather than dialled.**
The sky's entrance is already documented in `footer.css` as "it RISES AND CLOSES
IN, from big and low to smaller and higher", and its step-1 rect is already
written down there as `translate(-497.5px, 312px) scale(1.4854)`. So the exit is
simply that transform again — down 312 and back out to 3044 wide — which reuses a
number the file already owns, reads as the planet sinking away rather than as an
image being switched off, and needs no re-dialling if the plate is ever
re-cropped.

It runs at `.62s` on `--expo` rather than the type's `.44s`: it is a 2050px plate,
the beat that brought it in is 1200ms, and whipping it out at the type's speed
reads cheap.

### Two rules that need care

**The plus field was transformed inline by JS.** `footer.js`'s `field()` wrote
`plus.style.transform` on every frame, and an inline transform beats any selector
— so a CSS exit on `.footer__plus` could never win, and any scroll or resize
event during the hover would stamp it back.

Rather than add a wrapper element, `field()` now publishes its offset as a
**custom property** and the stylesheet composes the two:

```js
plus.style.setProperty('--f-plusy', ((1 - e) * K.plusY).toFixed(1) + 'px');
```
```css
.footer__plus            { transform: translateY(var(--f-plusy, 0px)); }
html.ftr-hud .footer__col.is-bar .footer__plus {
  transform: translateY(calc(var(--f-plusy, 0px) + 58px));
}
```

One element, one transform, and the scrub and the exit add rather than fight.
The evacuation transitions are scoped to `.is-bar` so that a 620ms transition on
`transform` cannot exist while the field is still being scrubbed in — it would
lag the entire approach.

**The sky and the HUD already have `is-planet` / `is-swap` rules at the same
specificity.** `.footer__col.is-planet .footer__sky` sets `transform: none` and
`.footer__col.is-swap .footer__hud` sets `opacity: 1`, both `(0,3,0)`. The
evacuation rules are written as `html.ftr-hud .footer__col.is-planet
.footer__sky` and `html.ftr-hud .footer__col.is-swap .footer__hud` — the extra
class on `<html>` taking them to `(0,4,1)` — so they win on specificity rather
than on source order, and stay correct if the file is ever reordered.

The HUD SVG fades over 260ms as the lens sweeps the same artwork in from the
vanishing point, so the two never read as a cut.

---

## Reduced motion

`prefers-reduced-motion: reduce` — the starfield renders one frame and returns
(no loop, and the resize handler re-renders because `setSize` clears the buffer),
the lens holds `open = zoneHot ? 1 : 0` with `warp = 0` and no yaw, and the
evacuation transitions collapse to 1ms alongside the rules already in
`footer.css`.

## Touch

As demon.md §4.7: `pointerenter`/`pointerleave` do fire for `pointerType:"touch"`,
but a touch pointer is created on touchdown and destroyed on lift — so a tap
inside the zone opens the HUD for the duration of the touch and closes it on
release. No separate coarse-pointer path, same as the original.

---

## Verification

- `tools/probe-warp.js` — drive to the bottom, synthesise `pointerenter` on the
  zone then on the CTA, and sample `FOOT.state()`, `FTR_STARS.state()` and
  `FTR_LENS.state()` across the ramp. Assert: `open` reaches 1, `warp` reaches 1,
  `speed` reaches 75, `uStreak` reaches 3.375, and both fall back to 0 on leave.
- Lit-pixel count on the starfield canvas before hover (0), during (>0) and after
  a resize (still >0 — that is demon.md's `setSize` bug, and the regression test
  for it).
- Screenshot the landed state before and after the change and diff: **it must be
  0.0%.** Nothing about the resting frame may move.
- Console clean, and section 2 still draws (`is-marked is-settled`, 7 lines,
  15 marks) — the check that nothing in the stage was disturbed.
