# Section 4 — "studio" — design spec

Figma `903:15880` (page `dev`), which is **not a section frame**: it is a spec
sheet holding two copies of the same row — focus on line 1 (`903:15746`) and
focus on line 2 (`903:15811`) — plus `image 11164`, a screenshot of the easing
panel. The brief is `903:15879`, verbatim the same text sent in chat.

Approved 2026-08-17. Two decisions were taken by the user during brainstorming
and both moved off the first answer, so they are recorded here as the binding
ones:

- **No pin.** The focus run rides the stage's own travel. (First answer was a
  pinned 3-beat panel; changed mid-turn to no pin.)
- **Full re-pop on every line.** The HUD retracts off the old line and plays its
  whole entrance on the new one, rather than travelling between them.

---

## 1. Placement

The stage grows **2160 → 3240**. Studio is panel three, stage y 2160..3240,
inside the same `position:fixed` `.offerings__frame` that already carries
sections 2 and 3 — same clock, same transform, and the stage's own top/bottom
remain the only clip. That is what lets studio's two arcs and its dashed
vertical cross both seams, exactly as section 3's four verticals already cross
the 1080 one.

`.studio__col { top: 2160px }` is the entire offset, mirroring `.work__col`'s
`top: 1080px`.

**The splice point.** The user has said studio is *not* the section after work —
something work transforms into goes between them. That future panel moves one
constant, `STAGE_3`, and nothing else. Do not spread 2160 through the file.

### The band sits at studio-local y 252

Figma's `stufio` frame is 1920×**576** with `clipsContent: true`, and it is a
crop, not the section height: the dashed rectangle inside it is 636 tall and the
dashed vertical is 797, both authored against something taller than 576.

Solving each for symmetry inside a 1080 panel:

| element | band span | T for symmetry |
|---|---|---|
| dashed vertical `Line 283` | −111 .. +686 | 252.5 |
| dashed rect `Rectangle 869555626` | −24 .. +612 | 246 |
| the two horizontals' midpoint | +93, +450 | 268.5 |

**T = 252** — the band centred — falls inside all three. Derived, not dialled.

---

## 2. Geometry (band-local, 1920 wide, T = 252 from the panel top)

Column **1400, centred** — x 260..1660. The same column sections 2 and 3 use.

### Construction
| element | geometry |
|---|---|
| `Rectangle 869555626` | (260, −24) 1400×636, 1px INSIDE dashed `4 4`, white @ **0.2** |
| `Line 260` | y 93, x 260..1660, 1px white @ 0.2 |
| `Line 254` | y 450, x 260..1660, 1px white @ 0.2 |
| `Ellipse 29` | r **3304**, cx 960, tangent **below** at y 93 |
| `Ellipse 28` | r **3304**, cx 960, tangent **above** at y 450 |
| `Line 283` | x 720, y −111..686, dashed `4 6`, white @ 0.2 |
| 6 × plus-cross | 6×6, #D9D9D9, at x ∈ {717, 957, 1657} × y ∈ {89, 447} |

The arcs are the **same circles section 3 uses** (r 3304, cx 960) against
different tangent lines — 93/450 here, 208/626 in work. Same vocabulary, not a
copied crop.

### Content
| element | geometry |
|---|---|
| heading `Are we for ⬚ you?` | (260, 116) 424×67 — Neue Montreal 500, 56/67.2, ls −0.56 |
| `faceid` icon | 44×44 at (513, 131.5), inside a 44×52 wrapper at (513, 123.5) |
| alert icon stack | 36×36 at (965, 135) |
| `Not everyone` | (965, 191) 109×16 — OT Marmo 450, 16/16, ls 0.32, opacity 0.7 |
| list block | (965, 221) 505×163 |

### The alert icon is three stacked copies
`903:15771` is a 36×36 frame, 2px stroke `#FF2C19`, containing the
`user-exclamative` glyph — drawn **three times**:

1. base, no effect
2. `LAYER_BLUR 4`, Figma `SCREEN` → `mix-blend-mode: screen`, opacity 0.6
3. `LAYER_BLUR 25`, Figma `LINEAR_DODGE` → **`mix-blend-mode: plus-lighter`**,
   opacity 0.6

`linear-dodge` is **not** a CSS value — the browser drops it as invalid and
composites `normal`, so the outer glow ships silently missing. `plus-lighter`
is the CSS additive mode, and it is already used in this codebase for the
hero's logo strip. See `ref/studio-preflight.md` correction A, including the
stacking-context rule that comes with it.

**Each of the three copies carries its own `2px #FF2C19` inside stroke** — the
glow is the whole box, not just the glyph.

This is the file's own precedent for the HUD blur and should be reproduced
literally, not approximated with a `box-shadow`.

---

## 3. The list — three rows on a 60px pitch

Rows at band y **221 / 281 / 341**, each 43.2 tall (the resting line-height).
That reproduces the list frame's 163 height exactly at both ends — 221 top,
341 + 43.2 = 384.2 bottom.

Figma's own middle row reads 283.5 rather than 281. The 2.5px is auto-layout
slop from a 55-tall padded wrapper on the unfocused row; an even pitch is the
honest reconstruction and the diff will show whether it is visible.

| | resting | focused |
|---|---|---|
| font-size | 32 | 35.2 |
| line-height | 43.2 | 47.52 |
| letter-spacing | −0.64 | −0.704 |
| opacity | 0.8 | 1.0 |

**Every one of those is exactly 1.1×.** That is one layer scaled, not three
values chosen — so it is built as `transform: scale(1.1)` with
`transform-origin: left center`, never an animated `font-size`. Identical
result, no relayout, and the overshoot curve does not thrash layout at 60Hz.
Rows keep fixed slots, so lines 1 and 3 do not move when line 2 grows — which is
what Figma shows (their tops are 221 and 341 in **both** states).

Copy: `Understands you and your audience.` / `Thinks like a partner.` /
`Executes with ownership.` — OT Scholar, weights 350 / 400 / 350.

---

## 4. The focus ladder — driven by the stage, not a pin

`offerings.js` already computes `v` (`--sec2-y`), the stage's distance from the
screen top. Studio's focus reads it:

```
u     = clamp((-v - 2160) / W + 0.5, 0, 1)
index = 3-step ladder on u, with ±0.04 hysteresis at each threshold
```

`W` is the stage-px length of the whole three-beat run, centred on the moment
the band is centred on screen. **W = 700** to start — ~1167 scroll px at
LANDED 0.60, roughly 390 scroll px a beat. It is the one number here chosen by
feel, not measured, and it is a knob.

The hysteresis is load-bearing without a pin: a jittery trackpad sitting on a
threshold would otherwise retrigger the whole re-pop every frame.

---

## 5. The HUD

One instrument, positioned by `top` = the focused row's centre.

| part | geometry | rest opacity |
|---|---|---|
| brackets `Vector 80/81` | 10×62 at x 854 and 1621.72 — a **single cubic curve bowing outward**, not a straight `(` | 0.5 |
| ticks `Line 281/282` | 44 wide at x 889 and 1553 | 0.4 |
| 4 × dot cluster | 4.72×4.72 (four 2.4 dots), x 906 and 1575, at row centre **±57.5** | 1.0, #D9D9D9 |

### Position is derived, not transcribed
Figma's two hand-placed HUD positions are **55px** apart; the rows are **60**
apart. Transcribing them would leave the HUD 10px off the row by line three. So
every part is placed from the focused row's centre — one rule, three rows.
Against Figma that is within 3px on line 1 and 0.5px on line 2.

### The animation
Ease **`cubic-bezier(0, 0.93, 0.15, 1.14)`**, read off `image 11164`. The
vertical departure tangent (x₁ = 0) is the snap; **y₂ = 1.14 is the overshoot** —
it is already in the curve and must not be added again on top.

On an index change:

1. **retract** ~140ms — blur 0→4px, pull inward ~14px, fade out
2. **reposition** to the new row, instantaneous, while invisible
3. **emerge** ~420ms on the bezier — blur 6→0, travel outward to rest, fade in

If `|Δindex| > 1` (a fast flick), skip the retract: there is nothing meaningful
to retract from. If the index changes mid-flight, the new pop takes over from
the current visual state rather than queueing.

The same bezier drives the text's scale and opacity.

---

## 6. Reused wholesale

- **Construction** — `offerings.js`'s generator with studio's coordinates.
  Staggered `strokeDashoffset` draw-on, `is-drawing` glow, `is-settled`. The
  brief is explicit: "exactly the section 2 treatment". The ease pic does **not**
  apply here; it is the focus bit only.
- **Text reveal** — a third `makeReveal()` instance, `pfx: 'st'`, over the
  heading, `Not everyone`, and the three list lines. **`once: false`** — it
  drains on scroll-back like section 2's, because unlike work the copy is static
  and is never replaced by a scramble.
- **Fonts** — OT Scholar, OT Marmo and Neue Montreal are already base64'd in
  `fonts.css`. Nothing new to embed.

## 7. New assets

`ref/st-bracket.svg`, `ref/st-faceid.svg`, `ref/st-alert.svg` — exported.

## 8. Verification

- `tools/probe-st.js` — every box against its Figma coordinate, and the focus
  ladder parked at any `u`.
- `tools/pixel-diff.py` against Figma renders of **both** focus states, not one.
- `tools/probe-seam.js` extended to the 2160 boundary, to prove the arcs and the
  dashed vertical actually cross it rather than being clipped.
- The `ffsbruh` property pre-flight run against `903:15746` before any code.

## 9. Open

- **W = 700** is feel, not measurement.
- The **2.5px** on the middle row (even pitch vs Figma's padded wrapper).
- The band centred at **252** is derived from three measurements that agree to
  within 22px, not stated anywhere in the file.
- Studio is currently appended directly after work. It is **not** the final
  order — the panel work transforms into goes between them.
