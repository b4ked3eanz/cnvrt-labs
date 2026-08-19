# Figma Glass material — hero (read off the Figma panel, 2026-08-15)

Applies to exactly two nodes in hero 784:12627, both `effects: [{type: GLASS}]`,
both `cornerRadius: 10`, `cornerSmoothing: 1.0`, `clipsContent: true`:

| node | what | fill |
|---|---|---|
| `784:14026` | "Recently:" pill      | white @ **4%** |
| `784:14022` | "Enter Email..." field | white @ **9%** |

## Panel values

| Parameter  | Value | Notes |
|---|---|---|
| Light angle     | **-45°** | direction of the specular/edge highlight |
| Light intensity | **80%**  | |
| Refraction      | **80**   | how hard the backdrop bends at the edge |
| Depth           | **100**  | max — thickness of the refracting edge band |
| Dispersion      | **100**  | max — chromatic split, strong RGB fringing |
| Frost           | **4**    | ~none. This is NOT frosted glass |
| Splay           | **98**   | near-max spread of the refraction falloff |

## What this implies for the implementation

- **Frost 4 means blur is almost absent.** A plain `backdrop-filter: blur()` is the
  WRONG primary tool here — this is clear refractive glass, not frosted glass.
  Any implementation whose main move is a blur will look nothing like it.
- **Dispersion 100 + Refraction 80** means the edge chromatic fringing is the
  dominant visual signature and must be per-channel, not a single displacement.
- **Depth 100 + Splay 98** means a wide, soft refraction band rather than a
  tight rim — the bend eases far into the element.

REST API note: `/v1/files/.../nodes` returns GLASS as only
`{"type":"GLASS","visible":true}` — every parameter above is stripped by the API.
By contrast NOISE exposes all of its params. So these values can only come from
the Figma UI (or the plugin API), which is why they are written down here.


---

# Figma Glass material — section 3 (read off the Figma panel, 2026-08-16)

Applies to the two boxes in work 876:15298, both `effects: [{type: GLASS}]`,
both `cornerRadius: 0`:

| node | what | fill |
|---|---|---|
| `898:15662` | the headline box, 1400x180  | black @ **8%**   |
| `898:15717` | "View Project", 235x54      | black @ **0.4%** |

| Parameter  | Value | vs the hero |
|---|---|---|
| Light angle     | **-45deg** | same |
| Light intensity | **80%**    | same |
| Refraction      | **100**    | 80 -> 100, harder bend |
| Depth           | **70**     | 100 -> 70, a thinner band |
| Dispersion      | **100**    | same |
| Frost           | **0**      | 4 -> 0, no blur at all |
| Splay           | **25**     | 98 -> 25, a TIGHT falloff, not a wide one |

Same light, so `--glass-rim` is unchanged — it is the same material lit the same
way, and the rim gradient the hero fitted for -45/80% is that fit.

The two that matter here are **Splay 25 against the hero's 98** and **Frost 0**:
this is a harder, tighter, completely clear edge rather than the hero's wide
soft one. On a 1400x180 box that is the difference between a visible pane and a
grey panel.

## The mapping to `data-glass-*`

Established by the hero's own pair and confirmed by `glass.js`'s defaults:

| panel | attribute | conversion |
|---|---|---|
| Refraction | `data-glass-refraction` | **NOT panel / 100 — see below** |
| Dispersion | `data-glass-dispersion` | panel / 100 |
| Splay      | `data-glass-splay`      | panel / 100 (glass.js defaults to 0.98, the hero's) |
| Depth      | `data-glass-depth`      | **NOT panel — see below** |
| Frost      | `data-glass-frost`      | panel, as-is |

## Neither Refraction nor Depth transfers, and they do not transfer TOGETHER

`glass.js` builds a displacement field whose magnitude is roughly
`refraction x f(depth, splay)` — the two are not independent. Depth is the
**width of the refracting band in px** (`wid = depth * (0.06 + 0.94 * splay)`),
and narrowing the band shrinks the bend along with it. So the panel's pair
cannot be carried across to a box four times the height the hero's numbers were
authored on: taken whole (1.0 / 70) it came out **9.0% different and INVERTED**,
the top of the headline box going dark where Figma's is bright, because the band
was wide enough to drag the black below the box up over the screen showing
through it.

What Figma actually draws, at 3x on the box's own top edge, is a **narrow band
with a strong bend**: the bloom is compressed toward the edge with a green
chromatic fringe along its upper boundary, and the rest of the box is clean.
Narrow AND strong — which is a pair of numbers, not one.

Swept against the render, scored on the whole frame and on the glass box alone:

| refraction, depth, splay | whole frame | glass box | reads as |
|---|---|---|---|
| 1.0, 70, 0.25 (panel-literal) | 9.01% / 9.25 | — | over-bent, rainbow across the whole top |
| 0.25, 40, 0.50 | 5.11% / 6.87 | — | barely refracts at all |
| 0.8, 100, 0.98 (the hero's own) | — | — | a wide smear, not an edge |
| 1.0, 24, 0.50 | 4.94% / 6.68 | 12.91 | right width, too weak |
| **2.0, 24, 0.50** | **4.74% / 6.37** | **10.63** | narrow band, strong bend, striation at the rim |
| 3.0, 20, 0.50 | 4.80% / 6.49 | 11.63 | past it — turns back |

**`2 / 24 / 0.5` ships.** Depth 70 -> 24 narrows the band to what the file draws;
refraction 1 -> 2 puts back the bend that narrowing it removed. Dispersion,
Frost and the light stay literal at 100 / 0 / -45deg @ 80%.

What still differs, so it is not rediscovered: Figma's fringe is tighter and more
chromatic than ours at the same width. `glass.js` builds its map from a
rounded-rect distance field tuned on the hero's ~44px pills, and a 1400x180 box
with radius 0 is the far end of what that field describes well.

## (superseded — kept for the sweep history) Refraction transfers. DEPTH does not.

Taken wholly literally — refraction 1.0, **depth 70** — these two boxes came out
**9.0% different from Figma's own render** and, worse, INVERTED: the top of the
headline box went dark where Figma's is bright, because the bend was wide enough
to drag the black below the box up over the screen showing through it.

The culprit is Depth alone. `glass.js` reads it as the **width of the refracting
band in px** (`wid = depth * (0.06 + 0.94 * splay)`), and it scales its
displacement with that width — so 70 on a 180px box does four times the work it
does on the hero's ~44px pill, which is what these numbers were authored
against. Refraction, Dispersion, Frost and the light are strengths and they
transfer untouched.

Swept against the render rather than argued about:

| refraction, depth, splay | diff | mean delta | reads as |
|---|---|---|---|
| 1.00, 70, 0.25 (wholly literal) | 9.01% | 9.25 | over-bent, rainbow across the whole top edge |
| 0.25, 40, 0.50 | 5.11% | 6.87 | too flat — barely refracts at all |
| **1.00, 24, 0.50** | **4.96%** | **6.71** | the bloom bends at the edge, as Figma's does |

**`1 / 24 / 0.5` ships** — the file's Refraction 100 and Dispersion 100 kept
literally, and only the band's px width re-derived for a box four times the
height the hero's numbers were set on.
