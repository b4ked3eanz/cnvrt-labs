# Work → pricing: the turn-out

Spec sources, all three agreeing:

| source | what it gives |
|---|---|
| `demon.md` §3, lines **6685–8648** | the whole mechanism — full CSS (6750–6994) and full JS (6995–7880) verbatim, plus the integration contract (8445–8632) |
| Figma `533:5596` "actual keyframes" | the three poses; renders saved at `ref/pricing-kf{1,2,3}-*.png` |
| Figma `937:174` "pricing" | what the turn LANDS on; raw JSON at `ref/pricing-node.json`, render at `ref/pricing-node.png` |

Figma `937:51` is a text note holding the brief for this verbatim — the same words
that commissioned it. It is the spec, not a paraphrase of one.

**There is no `.price` section.** The white frame the screen collapses into **is**
the pricing section, and the pricing content lives inside it as DOM children, so
the frame's growing clip masks them for free.

---

## The shape

One eased scalar drives everything. No CSS transitions, no `@keyframes`, no state
— `setExit(e)` writes every channel per frame off scroll, and scrubbing backwards
retraces exactly.

```
a = EXIT_E(e)          EXIT_E = cubic-bezier(0.79, 0.01, 0.25, 1)
rotation = 180 * a     so 90deg falls at a = 0.5
z = min(2a, 1)         zoom + the shutting screen — finished at 90deg
g = max(2a - 1, 0)     the white frame and the cards — from 90deg on
```

`EXIT_E` is solved x→t by **24 bisection steps**, not Newton (demon.md:7855–7864).
A rejected earlier curve is on the record: `cubic-bezier(0.97,0,0.02,0.99)` run
once per 90° as two beats, peak slope **39.7x** — read as two triggered snaps with
a dead hold between them. The shipped curve peaks at **4.3x**.

### The three poses (Figma `533:5596`)

| | rotation | zoom | the new frame |
|---|---|---|---|
| pricing start | 0° | 1.000 | absent |
| keyframe 2 | 90° | 1.398148 | a **2 x 725** px hairline |
| keyframe 3 | 180° | 1.398148 | **1733 x 977**, upright |

`1.398148` is solved out of the keyframes to seven figures from two independent
bounding boxes (`1510/1080` and `2712.4063/1940` agree).

### The pivot is the screen, and it is solved

```
transform-origin: calc(960 * var(--u)) calc(378.638615 * var(--u));
378.638615 = 87.3029 (TV top) + 32.05266 (screen top in TV) + 259.283055 (half screen)
```

The TV's own centre is 454.191 — the screen sits **75.552px above it**, 39.70%
down the TV rather than 50%. Pivoting on the TV throws the screen
`75.552 x 1.398 = 105px` sideways and the hairline stops coinciding with where the
frame is born. This is the single number that makes the hand-off seamless.

---

## What differs from demon.md here, and why

**1. The copy unpins first.** Chosen deliberately. demon.md keeps the panel sticky
the whole way and lets the copy row travel 750 design px at 90° *in the turn's own
local space* (a = 0.52 → 0.85) — which, because the frame is already past 93°,
reads on screen as the text going up. This build instead ends the pin's **1%
creep** (`K.parallax = 0.01`, literally the "1% scroll speed" in the brief) and
gives the copy and the construction a beat of their own at 1:1 before the turn
starts. Two distinct beats, and the device turns against an empty panel.

Cost: a new segment in the budget, and demon.md's `txOut0/txOut1/txDist/txAng`
channel plus its `#wkTextFx` directional glass are **not** ported — the copy is
gone before the turn begins, so there is nothing for them to act on.

**2. Three cards, not two.** demon.md's reference frame holds two. Figma
`937:174` holds **three** — Web & Branding, Product Design, GTM, all `$499`,
stacked 931 wide with 6px gaps, outer corners 16 and inner seams 4, all at
`cornerSmoothing 1.0`. The seam the cards open from is therefore not a single
centre line; see "open question" below.

**3. The frame is not the end state.** demon.md's frame lands white with a photo
in it. Figma's pricing section is a **pine photo plate** (`937:176`, the same
image as `pine-4-low-angle-big-canopy.png`) on `#141414`, with the card stack over
it. So: the frame opens white, and the pricing content sits inside it.

**4. The device is baked.** Per the brief. See below.

---

## The bake

The brief asks for the device flattened to one high-res PNG with the last item's
glow baked in, "because this transition is going to move around a lot". Sound —
the glow is currently **two masked surfaces at 2.85x the TV's area**, recomputed
from the average colour of whatever the screen shows, and rotating that live is
the expensive part.

**But it cannot be one PNG.** Three things inside the device move independently
during the turn:

| layer | during the exit | so |
|---|---|---|
| the picture + the LED grid | clip to a hairline by 90° | must stay live |
| the glow plates | fade out, cut at `open <= 0.02` | own opacity channel |
| the TV body | holds, then fades at `g >= 0.88` | own opacity channel |

So the bake is **two plates, not one**: `work-exit-glow.png` (the last item's room
light, flattened — this is the win, it kills the live blur) and the existing
`monitor.png` for the body. The picture and the LED sheet stay live because the
whole effect depends on them shutting.

---

## The channels

**Screen collapse** — the *picture*, not the device. The TV body never squashes.
```js
open = 1 - z;  side = (1 - open) * 50;
pic.style.clipPath = grid.style.clipPath = 'inset(0 ' + side + '% 0 ' + side + '%)';
```

**Room light out** — `lit = open > 0.02 ? open : 0`, glow plates scaled by
`GLOW_A = [0.4, 1]`, then `visibility:hidden` (not opacity 0 — a zero-opacity
element stays in the render tree). Cut at 2% rather than at the hairline because
that stretch is where the curve is slowest.

**The lens** — barrel warp + per-channel chromatic split + edge blur, on
`.work__lens`, the **parent** of the turning element: a lens belongs to the
viewport, not to the thing being filmed. Sized `-12.5%/125%` because a barrel
samples from further out than it draws; at `inset:0` the outer ~60px comes back
transparent and the three channels' rims land at three radii, reading as a hard
red/cyan rectangle around the viewport.

`warp: 150` px · `ca: 26` px between the red and blue channels · `blur: 5.0` px
sigma · `r0: 0.30` where the edge blur starts. Strength `lens * z * (1-g)` — a
triangle peaking at **exactly 1.0 at 90°**, back to 0 at 180°, so it is most
distorted precisely when the screen is a hairline and lands crisp.

Implementation: one SVG filter, three `feDisplacementMap`s over one shared 256×256
displacement map at three `scale` values (`warp*amt`, `(warp±ca)*amt`), each
isolated by `feColorMatrix`, recombined by `feComposite arithmetic k2=1 k3=1`,
blurred, then masked to the rim and merged back over the sharp result. Maps baked
once on canvas, injected on **both** `href` and `xlink:href` (engines disagree),
`preserveAspectRatio="none"` so the falloff is elliptical — full strength at the
middle of every edge, which a circular falloff on 16:9 would miss.
`color-interpolation-filters="sRGB"` on both filters or every arithmetic result
changes. **Attach and detach the filter** — a zero-strength filter still forces
the subtree onto a filtered surface every frame.

**The frame opening** — two rects lerped by `g`, as `clip-path: inset()` in
percent of the element's own box, never a `scaleX`, so the corner never squashes
into an ellipse.

```
BORN = { x: 959.285, y: 119.3556, w:    1.43,  h: 518.5661 }   ->    2.00 x 725.03 screen px
SEED = { x: 340.078, y:  43.2100, w: 1239.228, h: 698.7600 }   -> 1732.62 x 976.97 screen px
```

BORN **is the screen's own box collapsed about its centre line**
(`119.3556 + 518.5661 = 637.9217`, whose centre is exactly the pivot). That is why
the hand-off has nothing to line up: it is literally the same rectangle.

Visible at `a >= 0.499279` (`SEAM_OPEN = 1.43 / 991.34169`), the same instant the
room light is cut, so no frame has neither on it. Whitens from the live item's own
mean colour: `toWhite(lightCol, 0.35 + 0.65 * min(g/0.40, 1))`, pure `#fff` by
`g = 0.40`. Corner arrives late — `rt = clamp((g - 0.62)/0.38)`,
`rad = (12.8/1.398148) * rt²(3-2rt)` → **9.155 design px**, smoothstepped.
(Figma's `533:5504` says radius 20 at `cornerSmoothing 1.0`; 12.8 screen px is a
deliberate tightening from the 21.4px a circle fit to the 1:1 render gave.)

**The TV goes last** — `opacity = 1 - clamp((g - 0.88)/0.12)`. It holds through
everything else because at 180° it still reaches ~110px past the top of the frame
and would otherwise stand there upside down around it.

---

## Build order

Scoped to the brief's "let's start with that" — beats 1 to 4. The cards growing
out is the step after.

| # | beat | what lands |
|---|---|---|
| **1** | **the release** — DONE | `K.parallax` creep ends after the last item; copy + construction travel up at 1:1 over a new `RELV` segment; spacer grows to match |
| **2** | **the bake** | `work-exit-glow.png` generated from the last item's glow; wired behind an opacity channel |
| **3** | **the turn** | `.work__lens` / `.work__exit` DOM, `EXIT_E`, `setExit(e)`, rotation + zoom on the solved pivot, the lens filter, `SY.sub` wiring |
| **4** | **the collapse + the frame** | picture and LED grid clip to the hairline; room light cut; `#wkSeed` born at BORN, grown to SEED, whitened, cornered |
| **5** | **the cards** — DONE | container height 12 -> 928 about a pinned centre, flex:1 behind a fixed 6px gap. Figma 943:2493. `.is-hot` / pointer-events gate still open |

Each beat gets a probe under `tools/` and a screenshot pair, same as every other
section here.

---

## Open questions, to settle before beat 5

1. **The card seam.** demon.md opens **two** cards from one centre line — top card
   pinned to its own bottom edge opening upward, bottom card pinned to its top
   opening downward, which is what makes it read as one line splitting. Three
   cards have no single seam. Either the middle card opens from its own centre
   while 1 and 3 open away from it, or the stack opens as one 931x928 slab and the
   6px gaps come in last. Needs a call.
2. **The runway.** demon.md records that its own version has **no hold after the
   turn** — the pricing state lands on the last scroll frame of the pin and the
   panel releases on the same scroll, and it names the one-line fix. This build
   should add that hold rather than reproduce the fault.
3. **Where studio goes.** PLAN.md open item 1 has always said the panel work
   transforms into goes between work and studio. This is that panel, so studio's
   `top: 2160px` and `STAGE_3` move by whatever this segment costs.
