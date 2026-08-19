# CTA button — glass + shader

The hero's background plate and one glass CTA, top right. Everything else from
the hero is deliberately absent so the button can be judged against the exact
colours it was sampled from.

```
index.html          the page. #lab shows the material at 3.5x. T opens the tuner.
assets/js/cta-shader.js   the shader. All the reasoning lives in its header.
assets/js/cta-tuner.js    live sliders, press T, "copy P" writes the block back.
assets/css/cta.css        plate framing (verbatim from hero.css) + the button.
sweep.html          a grid of parameter variants, for the harness.

glslcheck.py        static preflight — run this FIRST when anything looks blank.
tune.py             fit the field against the reference recording.
ratio.py            do the four colours appear in the plate's proportions?
verify.py           motion + legibility, the two things the eye can't check.
realshot.py         render the SHIPPING button, idle and hover.
variants.py         the same button under several palettes, side by side.
edgesweep.py        the same button at several edge-band widths.
palette.py          precompute a CTA's palette from its fixed position.
setp.py             set defaults in P safely (python setp.py speed=0.15).
```

Run it: `python -m http.server 8777` then <http://127.0.0.1:8777/index.html>.

---

## The colours are the plate's, and so are the proportions

k-means with **k=4** over the visible 1920x1080 of `bg-frame.jpg`:

| | share | what it is |
|---|---|---|
| `#0b4871` | **27.5%** | the sky |
| `#080a0d` | **50.5%** | the hills and the water |
| `#744210` | **15.3%** | the lit grass, and the TV's spill |
| `#c2996e` | **6.7%** | the pampas catching the light |

Both the hues and the shares ship. Two decisions inside that:

**The ramp is ordered as the photograph stacks — sky, hills, grass, pampas —
not by luminance.** Luminance order is the obvious choice and it puts the sky in
the *middle* of the ramp, where a stop can only ever be a transition band
between its neighbours, never a broad area. Ordered that way the blue showed up
as a sliver outlining the black and the button read as copper-on-black. At an
end of the ramp the sky gets a whole tail of the distribution and reads as sky.
It also puts the black *between* the blue and the brown, which is the one
transition that needs handling: those two are near-complementary and lerping
them directly goes through olive. In the photograph they never touch either —
the hills are what separate them.

**The exposure is lifted; the hue and the ratio are not.** Half the frame is
unlit hillside, so a material built from the photograph's histogram inherits all
of the photograph's shadow, and at button size that read as muddy tortoiseshell.
Each stop ships as its sampled hue with the shadow taken off it: `#0b4871 ->
#0d5286`, `#080a0d -> #07182b`, `#744210 -> #b06a1e`, `#c2996e -> #d8ab7a`. For
the literal photograph values, append
`?c0Hex=0b4871&c1Hex=080a0d&c2Hex=744210&c3Hex=c2996e` — the ratios are
identical either way. `variants.py` renders both side by side.

`python ratio.py` measures what the render actually shows. Currently
**~32 / 42 / 21 / 4.5%** against a target of 27.5 / 50.5 / 15.3 / 6.7.

### What the ratio constraint costs — read this before tuning

Four discrete colours in controlled proportions **are bands**. This version
reads as agate or marble, not as silk: the earlier build (one blue ramp plus a
gold specular mixed over it) was smoother and glossier, and it could not hold
the plate's proportions because it only had two colour families in it.

`P.blend` is the dial between them. Wider is smoother and washes the ratios out;
narrower holds the ratios and posterises into camo bands. 0.055 is visibly camo,
0.34 loses the ratios, 0.20 ships. If you want the silkier look back, raise
`blend` past ~0.28 and accept that `ratio.py` will drift.

## What the reference recording gave

`Screen Recording 2026-08-15 154141.mp4` — a voice picker whose selected card is
a 167x70 rounded rect with an animated fill and white text on top.

| | measured | went to |
|---|---|---|
| Spectrum | 90% of horizontal power in **k=1**, one lobe across the button | `scale = 1.25` |
| Motion | autocorrelation +0.80 / +0.68 / +0.56 at 0.25 / 0.5 / 1.0s | `speed = 0.15` |
| Rim | 1px hairline **top and bottom only**, uniform, 1.70x / 1.75x interior | `--glass-rim` |

The structural read that mattered most: **the accent is off-hue.** The
reference's red card carries a pale *cyan* blob, its blue card violet. A
differently-coloured highlight is what makes it read as a material rather than a
coloured rectangle. Here that falls out of the plate itself.

`python tune.py ref` re-derives all of it from the mp4.

## How it works

1. **The field** — domain-warped fBm (`fbm(p + fbm(p + fbm(p)))`), plus an
   anisotropic sheen taken from its own gradient. These are **summed into one
   driver**.
2. **The ramp** — that driver, mapped to a uniform variable by `tanh`, then cut
   at the plate's proportions.

Folding the light into the driver rather than mixing it over the top is what
lets four colours coexist: there is never a lerp between complementary colours,
only a position along one ordered ramp, and being lit just moves a pixel further
up it. That is also what the plate does — its warm colours *are* its lit ones.

A rounded-rect SDF flattens and darkens the field toward the rim and drops its
alpha there, so `glass.js`'s refracting bezel shows through. `edgeW` is 5px and
is additionally clamped in-shader to 30% of the element's short side — an
absolute band is meaningless on a short button, where 13px ate 26 of 48px.

### Things that were wrong first, and are load-bearing

- **Not a Ward lobe.** A sharp anisotropic specular over a smooth height field
  fires along a *level set* of the normal — caustic filaments, not satin.
- **Never lerp blue to amber.** A 50/50 of teal and amber is olive.
- **The driver must be made uniform.** Cutting a roughly-Gaussian field at
  0.275/0.780/0.933 gives nothing like 27.5/50.5/15.3/6.7; `tanh` flattens it
  and `spread` is fitted, never guessed.
- **`blend` is clamped per boundary.** The last segment is only 0.067 wide, so a
  global 0.2 blend meant `#d8ab7a` could never reach full strength and measured
  at exactly 0% — a stop in the palette that was never once drawn.
- **`scale = 2.5` looked right and was not.** An early 2-D reading said "2-3
  lobes"; the clean 1-D one says k1 = 0.90. At 2.5 it rendered as crumpled foil.

### Legibility is enforced, not hoped for

WCAG 4.5:1 against white is `L <= 0.183`. The shader clamps luminance in linear
light, harder over the glyphs (`lumCap`, set to 0.178 for 8-bit headroom) than
away from them (`lumCapFree`). Uniform RGB scaling preserves hue, so both
ceilings are the same colour at different exposures. The two are close on
purpose: a big step shows as a rectangle where the bright colour stops.

`python verify.py` measures the worst case across the cycle and both energies.
Currently **4.58:1 under the glyphs**, idle and hovered.

## When it renders blank

A GLSL compile error draws *nothing*, and nothing scores as a perfect result in
every metric here — zero correlation, infinite contrast, clean ratios. It
happened three times. So:

- `python glslcheck.py` catches redeclaration in `main()`, uniforms used but not
  declared, and calls to functions **WebGL1 does not have** (`tanh` is ES 3.00
  only — that one cost an hour).
- `verify.py` and `ratio.py` run it as a preflight.
- The shader itself paints the GL log into a red panel at the bottom of the page
  and into `document.title`, so a headless `--dump-dom` can read it.

## Performance

Raw WebGL1, no Three.js — the button is ~26k fragments at 2x DPR, against a 4K
screen's 8.3M. 36 snoise calls per fragment ≈ 950k/frame. DPR capped at 2, 30fps
idle / 60fps hovered, `IntersectionObserver` + `visibilitychange` stop the loop,
and `RENDER_SCALE` can drop the internal target. `prefers-reduced-motion` renders
one frame and stops rather than hiding the material.

## Tuning

Press **T**, adjust, "copy P", paste over the defaults. The energy slider pins
the hover state so the chaos can be held still.

Every key of `P` is settable from the query string (`?warp=0.4&blend=0.28`) and
per-element (`data-p="warp:0.4"`, `data-pal="c2:b06a1e"`), which is how
`sweep.html` puts a whole sweep on one page — through swiftshader a Chrome launch
per candidate costs minutes. `?phase=` pins the field; `P.phaseOff` offsets it
per element so two CTAs don't animate in lockstep.
