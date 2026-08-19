## Bottom line

**No one has published a Figma-glass → CSS mapping.** Not Figma, not a plugin, not a writeup. I verified this three ways below. The closest published artifact is Aave's shipped glass engine, whose parameter set is nearly a one-to-one match for Figma's — I decompiled its production bundle and extracted the actual formulas, which is the strongest sourced anchor available. Everything beyond that is derived and labelled.

---

## 0. What Figma actually gives you (sourced, authoritative)

Plugin API `GlassEffect`, exact quotes from https://developers.figma.com/docs/plugins/api/Effect/ :

| Field | Doc text | Range |
|---|---|---|
| `refraction` | "The intensity of the refraction distortion." | **0–1** |
| `depth` | "The depth of the refraction effect. Higher values create deeper glass appearance." | **>= 1** |
| `dispersion` | "The amount of chromatic aberration (color separation)." | **0–1** |
| `radius` | "The radius of frost on the glass effect." | (unbounded) |
| `lightIntensity` | "The intensity of specular highlights." | 0–1 |
| `lightAngle` | "The angle of the specular light in degrees." | deg |

Two things follow immediately:

1. **`refraction` is not an IOR.** It is a normalized 0–1 intensity. Any IOR interpretation is yours to invent. (For reference: displacement is proportional to `(1 − 1/n)`, so if Figma's slider *were* `(1 − 1/n)`, then r=0.33 → n=1.5 real glass, and the community-recommended r=0.7–0.9 → n=3.3–10, i.e. diamond-to-impossible. It isn't an IOR.)
2. **`depth` and `radius` are lengths in px, not percentages.** This is inference, not documentation, but it's strong: all three genuinely normalized params are documented "between 0 and 1", while `depth` is documented ">= 1" with no ceiling, and `radius` is worded identically to `BlurEffect.radius` (px). Blog posts quoting "Depth: 10–30%" (e.g. https://dev.to/shayy/figma-just-shipped-liquid-glass-effects-and-theyre-actually-good-1o04) are describing the UI slider's feel, not the API unit.

Figma's Help Center defines them but publishes **no units, ranges, or defaults**: https://help.figma.com/hc/en-us/articles/360041488473-Apply-effects-to-layers

---

## 1. Refraction → `feDisplacementMap` scale

### The critical caveat nobody states

**A published `scale` number is meaningless without the displacement map's normalization.** Real-world values range over an order of magnitude for visually similar results:

| Source | scale | URL |
|---|---|---|
| LogRocket | `55` | https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/ |
| deepika-builds/liquid-glass | `-112` (−60 subtle … −180 dramatic) | https://github.com/deepika-builds/liquid-glass |
| rizroze/liquid-glass | `-180` | https://github.com/rizroze/liquid-glass |
| dpawlikowski/liquid-glass | `18`, clamped [0,25] | https://github.com/dpawlikowski/liquid-glass |
| Aave Glass | `0.07` (objectBoundingBox fraction) | https://aave.com/design/building-glass-for-the-web |

They differ because each map has a different magnitude distribution. The only portable convention is kube.io's: normalize the vector field so max magnitude = 1, then **`scale` = maximum displacement in px, literally**:

> "0 ↦ −scale, 128 ↦ 0, 255 ↦ scale … Because our vectors are normalized using the maximum possible displacement (in pixels) as the unit, we can reuse that maximum directly as the filter's `scale`."
> — https://kube.io/blog/liquid-glass-css-svg/

Adopt that convention and the question becomes well-posed.

### Sourced physics (kube.io)

Snell: `n₁sin θ₁ = n₂sin θ₂`, ambient n=1, glass n=1.5, rays orthogonal to the background plane, single refraction event, no air gap. Surface height `y = f(x)` over the bezel, x ∈ [0,1] from outer edge to flat interior. Normal = derivative rotated −90°. Displacement is ray-traced per sample (127 samples along one radius, rotated around the shape) — **no closed-form IOR→scale formula is given**; the scale falls out of the simulation.

### Sourced closed form (Aave, decompiled from `chunks/36e75939a1c38671.js`)

Aave *does* have one. Spherical-cap bezel via the sagitta relation:

```js
erf(x) = Math.tanh(1.7724538509 * x)            // 1.7724538509 = √π

meanGrad(R, half) =                              // 200-sample trapezoid
  mean over a∈[0,half] of  a / √(R² − a²)

computeDomeConstants(domeDepth, halfW, halfH) {
  a  = clamp(domeDepth, 0.01, min(halfW,halfH) − 1)
  Rx = (halfW² + a²) / (2a)                      // sagitta → sphere radius
  Ry = (halfH² + a²) / (2a)
  scaleX = 0.5 / meanGrad(Rx, halfW)             // normalize mean slope to 0.5
  scaleY = 0.5 / meanGrad(Ry, halfH)
}

domeGradient(x, R, scale) = min(x, 0.999R) / √(R² − min(x,0.999R)²) * scale
                          // = tan θ(x), normalized
```

Channel encoding: `R = round((0.5 − 0.5·u·gate)·255)`, `G` likewise with the Y component, neutral = 127.5.

Playground schema (from `chunks/b7d76adec832d628.js`), which is where the size relationship lives:

```js
shape:      { lensW:[80,10,230,1], lensH:[80,10,230,1], borderRadius:[80,0,100,1],
              depth:[40,5,60,1], curvature:[1,0,1,0.01] }
refraction: { scaleX:[0.07,0,0.25,0.001], scaleY:[0.07,0,0.25,0.001],
              chromaAmount:[0.4,0,1,0.01], splayAmount:[1,0,1,0.01],
              blurAmount:[0.5,0,10,0.5], brightness:[0.12,-1,1,0.01] }
// and:
domeDepth = curvature * Math.min(lensW, lensH)
```

Note `scaleX` default **0.07**, max **0.25** — a *fraction*, because the filter is emitted with `primitiveUnits="objectBoundingBox"`. Per SVG 1.1 §7.11 / §7.10, a length that is neither x- nor y-specific resolves against the normalized diagonal `√((w²+h²)/2)` (https://www.w3.org/TR/SVG11/coords.html). **Recommendation: use `primitiveUnits="userSpaceOnUse"` so `scale` is plainly px** — the oBB path is a portability trap.

### DERIVED mapping (not published anywhere)

Model the bezel as a spherical cap of half-chord `b` = Depth and sagitta `a`. Small-angle Snell gives deviation `δ ≈ θ(1 − 1/n)`, and lateral shift at the background plane is `d = t·tan δ` with `t` ≈ glass thickness ≈ Depth. So:

```
d_max  =  Depth · (1 − 1/n) · tan θ_max
tan θ_max = b / √(R² − b²),   R = (b² + a²) / (2a)
```

With `a = Depth/2`, `b = Depth`: `R = 1.25·Depth`, `tan θ_max = 1.333`. With n = 1.5 (`1 − 1/n = 0.333`): `d_max = 0.444 · Depth`.

Figma's `refraction` then acts as a linear artistic multiplier on top. Anchoring so that **r ≈ 0.44 reproduces real crown glass**, the clean mapping is:

```
scale_px  =  Depth_px  ×  refraction          [DERIVED]
```

Properties that make this the right shape of answer:
- `scale ≤ Depth` at r=1, so refracted samples never come from outside the band — the failure mode every implementation warns about ("if content behind the glass smears, lower scale" — deepika-builds).
- r = 0.44 → physical n=1.5. r = 0.8 (Figma's recommended zone) → 1.8× exaggerated. r = 1.0 → the "quickly becomes illegible" edge that the dev.to guide describes. The mapping reproduces the community's own qualitative ranges from physics.
- It is **independent of element W/H** and depends only on the band width, which is correct: refraction happens at the bezel, not across the face. Any mapping of the form `scale = k·refraction·min(W,H)` is wrong for a 1200×60 nav bar.

If you want an explicit effective IOR for tooling: `n_eff = 1 / (1 − 0.75·refraction)` (r=0→1.0, r=0.44→1.5, r=0.8→2.5, r=1→4.0).

---

## 2. Depth → gradient band width

Figma's definition: *"How far the curved edge extends inward from the object's border. Higher values create a more domed appearance."* Note it controls **two** things — inset **and** dome curvature. Aave splits these into `depth` and `curvature`; Figma conflates them into one slider.

### Sourced: the exact band function (Aave, `chunks/504982d42d3368e6.js`)

```js
S = min(borderRadius, min(halfW, halfH))         // outer corner radius
w = max(0, halfW − depth)                        // inner rect, inset by depth
A = max(0, halfH − depth)
v = max(0, min(borderRadius, min(w, A)))         // inner corner radius
E = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6   // falloff steepness

// per pixel:
outer = sdRoundRect(p, halfW, halfH, S)          // < 0 = inside the lens
inner = sdRoundRect(p, w, A, v)                  // signed distance to inner rect
gate  = 0.5 * (1 + erf(inner * E))               // band mask ∈ [0,1]
// outside the lens (outer >= 0): write 128,128,128 = neutral
```

Because `0.5·(1 + erf(r/(σ√2))) = Φ(r/σ)`, this is exactly a **Gaussian CDF with σ = Depth, whose 50% point sits Depth px inside the border**. That is the precise, sourced answer to "how wide is the gradient band":

| distance from outer edge | gate |
|---|---|
| 0 (the edge) | Φ(+1) = **0.841** |
| Depth | Φ(0) = **0.500** |
| 2·Depth | Φ(−1) = **0.159** |
| 2.28·Depth | **0.10** |

**Effective visible band ≈ 2.3 × Depth px**, ramping from ~84% at the rim to ~10% at 2.3·Depth inward. It is *not* a hard band of width `Depth`.

Cross-check from an independent OSS implementation — deepika-builds/liquid-glass uses `border: 0.07` (neutral inset as a fraction of the smaller side) plus `mapBlur: 12` px of Gaussian softening on that inset, which is structurally the same construction: hard inset + Gaussian ramp.

### DERIVED — building the map from Figma's Depth

```
inner rect      = element rect inset by Depth on all sides
inner radius    = max(0, borderRadius − Depth)
gate(p)         = Φ( sdRoundRect(p, inner) / Depth )
magnitude(p)    = domeGradient(dist_from_center, R, norm)   with a = Depth/2, b = Depth
R_channel       = round((0.5 − 0.5 · ux · gate) · 255)
G_channel       = round((0.5 − 0.5 · uy · gate) · 255)
B, A            = 128, 255
```

Cheap canvas approximation if you don't want the SDF: draw the neutral-gray rounded rect inset by `Depth`, then `ctx.filter = "blur(" + Depth + "px)"`. `blur(σ)` on a step edge *is* the Gaussian CDF ramp — same curve, one line of code.

Also implied by Figma's "more domed" wording: Depth should feed the sagitta too. Use `a = Depth/2, b = Depth` as above so a bigger Depth widens the band *and* steepens `tan θ_max`, which is what "domed" means visually.

---

## 3. Dispersion → per-channel scale spread

### Sourced formula #1 — Aave (verbatim from the shipped bundle)

```jsx
tL = Math.max(scaleX, scaleY)   // base displacement scale

<feDisplacementMap in={src} in2={map} scale={tL * (1 + 0.2 * chromaAmount)} xChannelSelector="R" yChannelSelector="G"/>
<feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="dispR"/>
<feDisplacementMap in={src} in2={map} scale={tL * (1 + 0.1 * chromaAmount)} xChannelSelector="R" yChannelSelector="G"/>
<feColorMatrix type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="dispG"/>
<feDisplacementMap in={src} in2={map} scale={tL} xChannelSelector="R" yChannelSelector="G"/>
<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="dispB"/>
<feComposite in="dispR" in2="dispG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>
<feComposite            in2="dispB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="lensResult"/>
```

So: **R = S(1 + 0.2c), G = S(1 + 0.1c), B = S**, with `c ∈ [0,1]`, default **0.4**. Max total R→B spread = **20%**. Recombination is additive (`k2=k3=1`), not screen.

### Sourced formula #2 — deepika-builds / rizroze

```js
scales = [o.scale, o.scale + o.chroma, o.scale + 2 * o.chroma];   // R, G, B
// defaults: scale = -112, chroma = 6   →  ≈5.4% per step, ≈10.7% R→B
```

Both put the **largest magnitude on red**, smallest on blue. Note this is inverted from a real prism (n_blue > n_red). It's an artistic convention, and both shipped libraries use it — flip the sign if you want physical correctness.

### The physics, so you know how far off the artistic values are (DERIVED)

Displacement ∝ `(n_λ − 1)`. With the Abbe number `V_d = (n_d − 1)/(n_F − n_C)`, the fractional R→B spread of displacement is exactly **`1/V_d`**:

| glass | V_d | spread |
|---|---|---|
| BK7 crown | 64.2 | **1.6%** |
| SF11 dense flint | 25.8 | **3.9%** |
| extreme flint | ~15 | **6.7%** |

So Aave's ceiling of 20% is ~12× more dispersive than crown glass. **Physically accurate dispersion is invisible on screen** — which is why every implementation exaggerates. Don't chase realism here.

Green is also not at the midpoint. Cauchy `n(λ) = A + B/λ²` with sRGB primary wavelengths (λ_R=611, λ_G=549, λ_B=464 nm) gives normalized weights `u_R = 0, u_G = 0.325, u_B = 1.0`.

### DERIVED formula

```
κ = 0.20                                  // R→B spread at dispersion = 1 (Aave's ceiling)
scale_R = scale · (1 + 0.325 · κ · dispersion)
scale_G = scale                            // green pinned = overall refraction unchanged
scale_B = scale · (1 − 0.675 · κ · dispersion)
```

Two deliberate improvements over Aave's version: (a) **green is pinned**, so raising dispersion no longer silently raises mean refraction — Aave's `[1.2, 1.1, 1.0]` has mean 1.1×, so their chroma slider is cross-coupled to refraction strength; (b) the **0.325 / 0.675 split** is the Cauchy weighting rather than a linear one.

At Figma's recommended dispersion 0.3–0.5: R→B spread 6–10%, i.e. an effective Abbe number of 10–17 — a very heavy flint. Sane. At dispersion 1.0: 20% spread, V_eff ≈ 5, purely decorative.

Filter graph: three `feDisplacementMap` passes against the *same* map, each isolated with `feColorMatrix` and recombined additively as in the Aave snippet. And **`color-interpolation-filters="sRGB"` is mandatory** — the default linearRGB remaps neutral gray 128 to ~0.216 and injects a constant phantom displacement over the whole element (deepika-builds README; Aave sets it too).

---

## 4. Frost/Blur → `backdrop-filter: blur()` — **not 1:1**

Two sources, and they disagree by ~15%:

**Figma staff (rule of thumb, ÷2):**
> "a value of 30px in Figma is equivalent to 15px in CSS. The reason annotations say 30px is because they're not CSS-specific."
> — Figma Community Support, https://forum.figma.com/t/background-blur-is-different-in-dev-mode/81631

**Measured (Bjango, https://bjango.com/articles/blurradiuscomparison/):** scale factors relative to CSS `box-shadow` (`value_in_tool = factor × box_shadow_radius`):

| | factor |
|---|---|
| Figma background blur / drop shadow / layer blur (all identical) | **1.136364** |
| CSS `filter: blur()` Chrome & Firefox | 0.495050 |
| CSS `filter: blur()` Safari | 0.510204 |
| SVG `feGaussianBlur` Chrome | 0.406504 |

Bjango's own conversion formula is `(destFactor / srcFactor) × srcRadius`, so:

```
CSS blur px  =  Figma radius × (0.495050 / 1.136364)  =  Figma radius × 0.436   [Chrome/Firefox]
             ≈  Figma radius / 2.30
```

Equivalently, **Figma radius R ⇒ Gaussian σ ≈ 0.44 R**, and CSS `blur(x)` is σ = x.

So: **not 1:1, and not exactly ÷2 either — ÷2.3 is the measured value.** The ÷2 rule of thumb runs ~15% too blurry. Use `blur(0.436 × radius)`; Safari needs ~3% more (`0.449`). If you route through SVG `feGaussianBlur` instead, `stdDeviation ≈ 0.358 × radius` in Chrome.

Bjango also flags that Figma's blurs carry added noise biased one 8-bit value dark, repeating every 256×256px — you cannot match Figma exactly with a clean Gaussian.

**Two glass-specific caveats:**
1. **Blur before displacement, not after.** Aave feeds `feGaussianBlur` into the displacement passes (`in = "blurred"`), never the reverse. Blurring the refracted result smears the fringe into mud.
2. Figma's glass `radius` is a *distinct field* from `BlurEffect.radius`. There is no published evidence it uses the same kernel. The 0.436 factor is measured on Figma's background blur; treat it as a strong prior for Frost, not a proof.

---

## 5. Has anyone published a converter? — **No.** Evidence:

1. **Figma's REST API doesn't expose glass at all.** I pulled `figma/rest-api-spec` v0.42.0 (https://raw.githubusercontent.com/figma/rest-api-spec/main/openapi/openapi.yaml). The `Effect` schema is `oneOf: [DropShadowEffect, InnerShadowEffect, BlurEffect, TextureEffect, NoiseEffect]`. Grepping the entire 400KB spec for `glass`, `refraction`, `dispersion` returns **zero hits**. Any REST-based converter is structurally impossible today; only the Plugin API / Dev Mode can read these values.
2. **Figma's own code export drops it.** "On export in either CSS or flutter, the effects just disappear." — https://forum.figma.com/report-a-problem-6/glass-effect-does-not-export-to-flutter-51026 . Also unsupported in SVG export and Figma Sites.
3. **The Plugin API is beta and lossy.** Glass can't bind variables, and plugin-applied glass renders differently from UI-applied glass (missing light reflection border) even with identical parameters — https://forum.figma.com/report-a-problem-6/glass-effect-api-missing-light-reflection-border-when-applied-via-plugin-42969
4. Community "Glassmorphism Generator" plugins that emit CSS predate and ignore the native Glass effect — they output `backdrop-filter` + tint, no refraction.
5. No GitHub repo, article, or plugin matched a Figma-glass→CSS parameter mapping across a dozen query formulations.

**Closest published prior art, ranked by usefulness:**

| Source | What you get | URL |
|---|---|---|
| **Aave, "Building Glass for the Web"** | Production glass engine whose params (Depth, Curvature, Splay, Chroma, Blur, Edge Highlight, Specular Angle) map almost 1:1 onto Figma's. Article withholds the math; **the shipped bundle contains it** and I extracted it above. Cross-browser (works in Safari/Firefox, unlike everything else). | https://aave.com/design/building-glass-for-the-web |
| **kube.io** | The real optics: Snell, surface height functions (convex circle / squircle `y=⁴√(1−(1−x)⁴)` / concave / lip), normal from derivative, `scale` = max displacement in px. No dispersion. Chrome-only. | https://kube.io/blog/liquid-glass-css-svg/ |
| deepika-builds/liquid-glass | Readable ~8KB source; `border: 0.07`, `mapBlur: 12`, `chroma: 6`, the sRGB gotcha. | https://github.com/deepika-builds/liquid-glass |
| rizroze/liquid-glass | `scales = [s, s+chroma, s+2·chroma]`. | https://github.com/rizroze/liquid-glass |
| LogRocket | Beginner walkthrough; single `scale=55`, no dispersion. | https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/ |

There is also an active CSS WG thread proposing an `offset()` function for `backdrop-filter` to make this native: https://lists.w3.org/Archives/Public/public-css-archive/2025Jun/0348.html

---

## Worked example — proposed converter output

Input: 320×200 card, `border-radius: 24`, Figma glass `{refraction: 0.8, depth: 20, dispersion: 0.4, radius: 24, lightAngle: 135, lightIntensity: 0.7}`

```
Map:        inner rect 280×160, inner radius max(0, 24−20) = 4
            gate = Φ(sdRoundRect(p, inner) / 20)        // band ≈ 46px, 84%→10%
            dome: a = 10, b = 20 → R = 25, tan θmax = 1.333
Scale:      20 × 0.8 = 16 px            (physical n=1.5 would be 8.9 px → r=0.44)
Dispersion: κ·d = 0.08
            scale_R = 16 × (1 + 0.325×0.08) = 16.42
            scale_G = 16.00
            scale_B = 16 × (1 − 0.675×0.08) = 15.14
Frost:      24 × 0.436 = 10.5 → backdrop-filter: blur(10px)
            (the ÷2 rule of thumb would say 12px — ~15% too soft)
Filter:     primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"
            feGaussianBlur → 3× feDisplacementMap → 3× feColorMatrix → additive feComposite
```

## Confidence

| Claim | Status |
|---|---|
| Figma param names, ranges, 0–1 vs >=1 | **Sourced**, authoritative |
| `depth`/`radius` are px | **Inferred** from API range wording; not documented |
| Aave's dome/band/chroma formulas | **Sourced** — extracted from shipped production code |
| Gaussian-CDF band, σ = Depth, band ≈ 2.3× Depth | **Sourced** (Aave), applied to Figma by me |
| `scale = Depth × refraction` | **DERIVED**, physics-anchored, unverified against Figma's renderer |
| Cauchy 0.325/0.675 dispersion split | **DERIVED**; Aave's 0.2/0.1/0 is the sourced alternative |
| Blur factor 0.436 | **Sourced** (Bjango measurement) for Figma *background blur*; assumed to extend to Frost |
| No published converter exists | **Sourced** — REST spec grep + Figma forum reports |

The one experiment that would close every remaining gap: build a Figma frame, sweep `refraction` and `depth` over a high-contrast checkerboard, export PNGs, and measure the actual pixel displacement at the rim. That converts every DERIVED row above into a measured constant. It's ~30 minutes of work and I'd recommend it before shipping the converter.