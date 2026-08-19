# studio — ffsbruh property pre-flight

Run against `903:15746` before any code, per Task 0 of `ref/studio-plan.md`.
Ground truth: `figma_probe.py`, not the render.

## Checklist verdicts

| # | property | verdict |
|---|---|---|
| 1 | Sizing | matches the spec's table. No rotated/effected layer whose bbox lies about its own size. |
| 2 | Position | matches. Negative offsets are intentional and load-bearing: the rect at y −24, the vertical at y −111. |
| 3 | Border radius | **none anywhere.** |
| 4 | `cornerSmoothing` | **none anywhere.** No squircles in this section — unlike the hero. `squircle.js` is not needed. |
| 5 | Opacity | both kinds in play, see below. |
| 6 | Rotation | π on the right-hand dot clusters and `Vector 81`; π/2 on the plus-cross inner rects; −π on `Line 281/282` (a no-op on a horizontal line); −π/2 on `Line 283` (a LINE authored horizontal and stood up). All are baked into the exported unions or are visually inert. |
| 7 | Drop shadows | **none.** |
| 8 | Inner shadows | **none.** |
| 9 | Layer blur | **two** — 4.0 and 25.0, on the alert's glow copies. |
| 10 | Background blur | **none.** No `backdrop-filter` anywhere in this section, so none of the cost that parked section 2's asset. |
| 11 | Blend mode | **two** — SCREEN and LINEAR_DODGE, on the alert's glow copies. See correction A. |
| 12 | Fills | all SOLID. Frame `#141414`. Marks and dots are **`#D9D9D9`, not white**. No near-invisible tint fills. |
| 13 | Vectors / icons | four to export: `Vector 80` (bracket), `faceid`, `user-exclamative`, dot cluster. Done. |
| 14 | Boolean unions | **ten** — 6 plus-crosses and 4 dot clusters. See correction B. |
| 15 | Clipping | `stufio`'s own `clipsContent` is the mock's crop, not a section property. Both icon INSTANCEs clip but nothing inside them overflows. **No `isMask` anywhere.** |

### Opacity — which layer carries it

Layer opacity: rect `.2`, both horizontals `.2`, `Line 283` `.2`, `Vector 80/81`
`.5`, `Line 281/282` `.4`, `Not everyone` `.7`, unfocused list lines `.8`, both
glow copies `.6`.

**The two arcs are the exception.** `Ellipse 28/29` carry **no layer opacity** —
their `.2` is on the **stroke paint** (`@op0.2`). Same net pixels, different
element, and it matters if anything ever animates the layer's opacity.

---

## Correction A — `linear-dodge` is not a CSS value

`ref/studio-plan.md` Task 1 step 5 and the spec both say
`mix-blend-mode: linear-dodge`. **That is not a CSS blend mode.** The browser
drops the declaration as invalid and composites `normal`, so the outer glow
would have shipped silently missing — the exact failure ffsbruh exists to catch.

Figma `LINEAR_DODGE` is additive. The CSS additive mode is **`plus-lighter`**,
which this codebase already uses for the hero's logo strip.

And the hero's note applies here verbatim: **`plus-lighter` needs an unbroken
path to what it is blending against.** PLAN.md records that stamping a
`z-index` on the hero's content box opened a stacking context and cut the logo
strip off from the photo. The alert glow must not sit under a `transform`,
`filter`, `opacity < 1` or `z-index` ancestor between it and the panel, or it
composites against transparent and disappears.

Both Figma glow frames are `opacity 0.6` **plus** a blend mode, which isolates
the group in Figma. Reproduce that with `isolation: isolate` on the glow layer
itself, not by wrapping the whole alert.

**The glow is the whole box, not just the glyph.** All three copies
(`903:15772/15774/15776`) carry their own `2px #FF2C19` stroke at
`strokeAlign: INSIDE` — so each blurred copy contains the red square *and* the
glyph. Built as `box-sizing: border-box; border: 2px solid #FF2C19`.

Corrected:

```css
.studio__alert-l      { position:absolute; inset:0; box-sizing:border-box;
                        border:2px solid #FF2C19; }
.studio__alert-l.is-g1{ opacity:.6; filter:blur(4px);  mix-blend-mode:screen;
                        isolation:isolate; }
.studio__alert-l.is-g2{ opacity:.6; filter:blur(25px); mix-blend-mode:plus-lighter;
                        isolation:isolate; }
```

## Correction B — the unions

**Plus-crosses: already in the codebase.** The exported union path is
byte-identical to `CROSS_D` at `offerings.js:238`. Studio reuses that constant.
No new asset, and it keeps the mark identical across all three sections.

**Dot clusters: export, do not hand-draw.** The plan's Task 4 step 4 builds them
from four `radial-gradient` discs. Wrong: the union is **one merged path** whose
four dots meet at cusps in the centre, which four separate discs do not
reproduce at 4.7px. Use the exported path as a constant:

```js
var DOTS_D = 'M1.25 0C1.94028 4.18479e-05 2.5 0.559713 2.5 1.25C2.49991 1.9371 1.94524 2.49392 1.25931 2.49897C1.94522 2.50401 2.49986 3.0619 2.5 3.74897C2.5 4.43925 1.94028 4.99892 1.25 4.99897C0.559687 4.99897 0 4.43928 0 3.74897C0.000138346 3.0622 0.554152 2.50448 1.23965 2.49897C0.554127 2.49344 9.19632e-05 1.93681 0 1.25C0 0.559687 0.559687 0 1.25 0ZM3.75 0C4.44031 0 5 0.559687 5 1.25C4.99991 1.93726 4.44546 2.49416 3.75931 2.49897C4.44543 2.50376 4.99986 3.06175 5 3.74897C5 4.43928 4.44031 4.99897 3.75 4.99897C3.05987 4.99876 2.5 4.43915 2.5 3.74897C2.50014 3.06235 3.05437 2.50473 3.73965 2.49897C3.05434 2.4932 2.50009 1.93665 2.5 1.25C2.5 0.559816 3.05987 0.000209612 3.75 0Z';
```

The right-hand pair is that path at `rotate(180deg)`, which is what the file
does.

**Carry `offerings.js:336-345`'s trap forward:** a CSS `transform` on an SVG
element **overrides** the `transform` attribute outright rather than composing
with it. Every mark that needs both a position and an animated transform gets
two elements — a positioned wrapper `<g>` and the animated path inside it.
Studio's HUD animates the dots, so this applies directly.

---

## Nothing else to reconcile

No other checklist item contradicts `ref/studio-spec.md`. Recording the clean
bills deliberately, the way section 3's "no `cornerSmoothing` anywhere" is
recorded, so nobody re-derives them: **no radii, no smoothing, no drop shadows,
no inner shadows, no background blur, no masks, no image fills** — and therefore
none of the `filters: {exposure, contrast, saturation}` trap that cost the most
in section 3, because there is not a single image fill in this section.

---

## Task 1 — boxes (recorded 2026-08-17)

`node tools/shot.js "file:///…/index.html" shots/st-01.png tools/probe-st.js 4000 1920 1080`

```
panel  1920x1080, topOnStage 2160,  stageH 3240
head   (260,116) 424x67       alert (965,135) 36x36
note   (965,191) 109x16       list  (965,221) 505x163.19
line0  (965,221) h43.19   line1 (965,281) h43.19   line2 (965,341) h43.19
miss   {}     ok true
```

Every box on its Figma coordinate. Two measured findings:

- **`Not everyone` is 109.17 natural against Figma's 109 box** — it wrapped on
  the 0.17px. `white-space: nowrap`.
- **OT Scholar has ONE face in `fonts.css`.** Figma sets line 2 to weight 400
  and the other two to 350; both resolve to the same face here, so the
  distinction cannot be reproduced. It costs **1.7%** on line 2's width (297.8
  against Figma's 303); lines 1 and 3 match to 0.4%. The declaration is kept so
  it comes right for free if the other faces are ever added. This is the same
  class of note as PLAN.md's ABC Monument Grotesk substitution.
- The heading is **2.44px narrower** than Figma across three flex children
  (421.56 against 424) — Neue Montreal rasterising ~0.6% narrow, the signature
  already recorded for the hero. The box is fixed at 424, so it shows as `you?`
  ending 2.44px left.

**The alert glow composites correctly.** Sampled across the mark against
Figma's own render: background (20,20,20) in both, tails matching within 1-5
counts at ±22..38px, near-field slightly weaker (56-61 against 61-90). Both
blur copies are additive and present — which is the check that `plus-lighter`
actually took, where `linear-dodge` would have shown a flat (20,20,20).

## Task 2 — construction (recorded 2026-08-17)

```
rect  (260.5,-23.5) 1399x635      vert  x720.5  y-111  h797
horiz y 93.5, y 450.5  (x 260..1660)
arcs  A: y=92 at x960,  -50.54 at x0 and x1920   (bulges down)
      B: y=450 at x960, 592.54 at x0 and x1920   (bulges up)
crosses 6 — (717,957,1657) x (341,699) panel-local
clipped minY -111  maxY 686  insidePanel TRUE
draw-on: arcOff 1990 -> 798 -> 110 -> 0, glow on, marks in at 1500ms,
         settled by 2400ms
```

**The arc tangents are the real check.** A wrong sweep flag gives the circle's
other side — an arc that is wildly wrong but still passes a bounding-box test.
Sampling y at x=960 and getting exactly 92 and 450 is what proves the flag,
and the flag is derived from which side of the circle we are on rather than
typed.

### The spec's seam claim was wrong, and the arithmetic says so

`ref/studio-spec.md` §1 and the plan's Task 2 both claimed studio's arcs and
dashed vertical cross the 2160 seam up into section 3, with an expected
`crossUp ≈ 141`. **They do not.** The vertical runs band-local −111..686, and
with the band at 252 that is panel-local **141..938** — comfortably inside
studio's own 1080. The overflow visible in Figma is the 576 crop being tight,
not a crossing.

The seam is still open and still correct — nothing added a clip — but there is
no crossing to prove, so the probe checks containment instead
(`insidePanel: true`). Corrected in the spec.

### The trigger was gated on the wrong thing

First pass observed the `.studio` spacer with an `IntersectionObserver`, copying
section 2. **It fires 1080px too late.** The panel is `position:fixed` inside
the stage, so its own rect never leaves the viewport and observing it is
meaningless; but the spacer is an in-flow box 1080px further down the document
than the travel that places the panel. At a 1080 viewport the panel is dead
centre on screen at scroll 12434 while the spacer's top edge is still at 13514.
The construction stayed invisible for the whole section and drew only after you
had scrolled past it.

**The stage position is the clock** — `--sec2-y`, which offerings.js writes
every frame and which has already had `WORK_PIN` applied. That is the one value
that knows where this panel is. Same clock the focus ladder uses, so studio has
one driver and not two.

### Two departures from section 2, both deliberate

- **The plus marks are transcribed, not computed.** Section 2 computes its
  lattice, and the fact that the computed set reproduced all five hand-placed
  marks is what validated the rule. No such rule exists here: the file marks
  x = 720 (the dashed vertical), 960 (where both arcs are tangent — not an edge
  of anything) and 1660 (the column's right edge), and pointedly **not** 260,
  which is an edge. Computing would add marks the design lacks and still miss
  960.
- **No cursor spotlight field.** Section 2 masks its geometry with a radial
  gradient that rests at 0.05 and boosts to 0.24 under the pointer — a
  departure from its own file value. Studio rests at the file's own **0.2**,
  and the brief's enumeration of the section 2 treatment ("growing, glowing,
  staggered, settle") is the draw-on, not the spotlight. Adding it is ~20 lines
  and a mask; noted as open rather than assumed.
