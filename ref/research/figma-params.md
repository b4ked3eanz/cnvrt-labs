## Figma GLASS material — verified findings

### 0. Provenance / what I actually did
- Downloaded `@figma/plugin-typings` **v1.134.0** (latest on npm) `plugin-api.d.ts` from `figma/plugin-typings@master`.
- Downloaded `figma/rest-api-spec` `openapi/openapi.yaml`, **v0.42.0, last commit 2026-08-11** (current).
- **Ran live probes against the real Figma Plugin API** via the Figma MCP server in a scratch file I created (`Glass Effect API Probe`, fileKey `T7M540LuirCXgOFcfTeAUl`, in the "CNVRT Labs" team — delete if unwanted). Everything labelled "PROBED" below is empirical, not doc-derived.
- Could NOT probe REST directly: `FIGMA_API_KEY` in env belongs to `r.niranjan@iitg.ac.in`, the Figma MCP is authenticated as `chandan.kolaparthi@gmail.com`; the REST token 404s on the MCP-created file and 403s on those teams. Chrome extension is not connected, so no UI inspection.

---

### 1. UI parameters (Figma "Effects" panel → Glass)

Glass lives in the **Effects** section, not Fills. Official labels + descriptions, verbatim from Figma Learn:

| UI label | Figma's verbatim description | API field | Range (PROBED) | Unit |
|---|---|---|---|---|
| **Light angle** | "The direction from which light is projected onto the object." | `lightAngle` | **unbounded** — accepted `-90` and `720` verbatim, no clamp, no wrap | degrees |
| **Light intensity** | "The brightness of the projected light." | `lightIntensity` | **0–1**, hard error outside | unitless (UI shows %) |
| **Splay** | "The degree to which the projected light spreads on the glass" | `splay` | **0–1**, hard error outside | unitless (UI shows %) |
| **Refraction** | "The degree of optical distortion along the curved edge." | `refraction` | **0–1**, hard error outside | unitless (UI shows %) |
| **Depth** | "How far the curved edge extends inward from the object's border. Higher values create a more domed appearance." | `depth` | **clamped to 1–100** (silently: `0.5`→`1`, `99999`→`100`, `101`→`100`) | px |
| **Dispersion** | "The intensity of chromatic splitting along the curved edge. Higher values create a stronger rainbow effect." | `dispersion` | **0–1**, hard error outside | unitless (UI shows %) |
| **Frost** | "The amount of background blur present on the glass." | `radius` | **≥0, clamped to max 100** (`-5`→error, `9999`→`100`) | px |

Exact error strings, e.g.: `in set_effects: Property "effects" failed validation: Number must be less than or equal to 1 at [0].refraction`

**There is NO IOR, Contrast, Brightness, Saturation, Tint, or Noise parameter on Figma's glass.** Those seven above are the complete set. Tint is done with the layer's own fill; Noise/Texture are separate effect types (`NOISE`, `TEXTURE`). "Refraction" is a 0–1 distortion strength, **not** an index of refraction.

Also documented: *"Glass will not be visible on objects with a fill set to 100% opacity."*

**COULD NOT CONFIRM: the default values.** No Figma doc, release note, or third-party source states them, and I had no UI access. Third-party *recommendations* (not defaults) from dev.to: Light 70–80%, Refraction 70–90%, Depth 10–30%, Dispersion 30–50%, Frost 0–20%. Treat as opinion, not spec.

---

### 2. Plugin API shape — `effects[]`, `type: "GLASS"`

From `plugin-api.d.ts` (v1.134.0, lines 4405–4443). `GlassEffect` is a member of the `Effect` union: `DropShadowEffect | InnerShadowEffect | BlurEffect | NoiseEffect | TextureEffect | GlassEffect | ShaderEffect`.

```ts
interface GlassEffect {
  readonly type: 'GLASS'
  readonly visible: boolean
  readonly lightIntensity: number  // "Must be between 0 and 1"
  readonly lightAngle: number      // "in degrees"
  readonly refraction: number      // "Must be between 0 and 1"
  readonly depth: number           // "Must be >= 1"
  readonly dispersion: number      // "0 and 1" chromatic aberration
  readonly radius: number          // "The radius of frost"
  readonly boundVariables?: {}     // "Glass effects currently do not support binding variables."
}
```

**PROBED — exact runtime read-back JSON:**
```json
{"type":"GLASS","visible":true,"radius":10,"boundVariables":{},
 "refraction":0.5,"depth":20,"lightAngle":135,"lightIntensity":0.5,
 "dispersion":0.30000001192092896,"splay":0.5}
```
(`dispersion` round-trips as float32 — `0.3` reads back `0.30000001192092896`.)

**PROBED — required vs optional.** Writing a partial object produces: `Required value missing at [0].visible / .refraction / .depth / .lightIntensity / .lightAngle / .dispersion / .radius`. So all seven + `type` are **required on write**. `splay` and `boundVariables` are optional.

**`splay` is undocumented but real.** It does **not** appear anywhere in plugin-typings v1.134.0 or in developers.figma.com's `Effect` page, yet the runtime accepts, validates (0–1) and persists it, and `Object.keys(effect)` lists `splay` even when unset. The typings lag the Jan 2026 release.

**PROBED — it is NOT a fill.** `node.fills = [{type:'GLASS'}]` throws:
`Invalid discriminator value. Expected 'SOLID' | 'SHADER' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'GRADIENT_DIAMOND' | 'IMAGE' | 'VIDEO' at [0].type`
(`SHADER` in fills is Figma's separate custom-shader system, unrelated to glass.)

**PROBED — variable binding is still broken for glass.** `VariableBindableEffectField = 'color' | 'radius' | 'spread' | 'offsetX' | 'offsetY'`. `figma.variables.setBoundVariableForEffect(glassEffect, 'refraction', v)` → `Invalid enum value. Expected 'radius', received 'refraction'`. Only `radius` (Frost) binds. This **contradicts** the Jan 2026 release note "Apply variables to Glass properties" — the UI has it, the Plugin API does not (as of v1.134.0).

**PROBED — glass applies to TEXT nodes** (matches the out-of-beta "add Glass to anything" note).

**Motion/keyframes** expose the same params under different names — `EffectKeyframeFieldName` includes: `'REFRACTION_RADIUS' | 'SPECULAR_ANGLE' | 'SPECULAR_INTENSITY' | 'CHROMATIC_ABERRATION' | 'SPLAY' | 'REFRACTION_INTENSITY'`. Note `SPLAY` is present here even though `splay` is absent from `GlassEffect` in the typings.

---

### 3. What the shader does geometrically

**No Figma engineering post exists on this** — I searched specifically and found none. The following combines Figma's own verbatim descriptions with the API constraints. The mechanism is inference, flagged as such.

Documented, therefore reliable:
- Glass is a **backdrop effect**: it "dynamically alters the appearance of objects beneath them," and is invisible if the layer's own fill is 100% opaque — so the shader samples the composited backdrop behind the node and re-composites it through the node's mask.
- The model is a **bevel/dome band inset from the shape outline**, not a whole-surface lens. Both `Depth` ("how far the curved edge extends inward from the object's border") and `Refraction`/`Dispersion` ("along the curved edge") are explicitly edge-local. `Depth` is a px inset width, clamped 1–100 — the width of the band over which the surface normal ramps from edge-facing to flat. Higher = "more domed".
- **Refraction** (0–1) is a **scalar on the backdrop UV displacement** driven by that band's normal. It is a distortion *strength*, not a physical IOR — the API has no IOR field and no thickness-in-world-units.
- **Dispersion** (0–1) offsets R/G/B by different displacement magnitudes (per-channel refraction scale), producing the rainbow fringe. Confined to the same edge band.
- **Frost** = a Gaussian blur of radius `radius` px applied to the backdrop, i.e. an integrated background blur (its own field, separate from `BACKGROUND_BLUR`).
- **Light angle / intensity / splay** = an analytic **specular highlight** on the bevel band. `lightAngle` is the 2D incidence direction in degrees (unbounded/unwrapped), `lightIntensity` the highlight brightness, `splay` how far that highlight spreads along the band (effectively a specular-lobe width term).

Corroborating that it is genuinely a shader and not a blur stack: it "Can't export as SVG. PNG only" (dev.to), and Figma ships `ShaderEffect`/`SHADER` paints in the same release family.

**COULD NOT CONFIRM:** the actual normal-field construction (SDF-derived vs. analytic rounded-rect), the falloff curve of `depth`, whether displacement is screen-space or object-space, and the specular BRDF used. Figma publishes none of this.

---

### 4. Does REST expose glass? — **No, it is deliberately stubbed.**

Three independent confirmations:

1. **OpenAPI spec v0.42.0 (current, 2026-08-11):** zero occurrences of "glass". The `Effect` schema is `oneOf: [DropShadowEffect, InnerShadowEffect, BlurEffect, TextureEffect, NoiseEffect]` with discriminator mapping `DROP_SHADOW / INNER_SHADOW / LAYER_BLUR / BACKGROUND_BLUR / TEXTURE / NOISE`. No `GLASS`, and no `SHADER` either. GitHub commit search across `figma/rest-api-spec` for "glass" → **0 results, ever**.
2. **Live REST docs** `file-property-types`: effect type enum is exactly `INNER_SHADOW, DROP_SHADOW, LAYER_BLUR, BACKGROUND_BLUR, TEXTURE, NOISE`. No GLASS/SHADER.
3. **REST changelog:** `TEXTURE` and `NOISE` were added 2025-05-07; glass is never mentioned.

**Critically — it is not omitted from `effects[]`, it is emitted with the parameters stripped.** Figma forum thread "glass effect properties missing in rest api" (Felix Winkelmann) reports `GET /v1/files/:key` returns literally:
```json
{ "type": "GLASS", "visible": true }
```
Figma support ("ksn", 2025-08-19): *"REST API is still having some work done. I don't have a solid date I can provide you, unfortunately"* — updates "later down the road." Thread closed, no timeline. As of the 2026-08-11 spec, still unfixed.

**Practical consequence:** you can detect *that* a node has glass via REST, but you cannot recover `refraction`, `depth`, `dispersion`, `lightAngle`, `lightIntensity`, `splay`, or `radius`. To read those you must use the **Plugin API** (or Dev Mode MCP). **COULD NOT CONFIRM independently** — I could not run a REST call against a glass node myself due to the token/account mismatch; this rests on the forum report + spec absence, which agree.

Related fixed bug: glass was silently dropped when saved into an **effect style** (reported 2025-07-21, fix deployed 2025-07-22 per Figmate "Junko3").

---

### Timeline
- **2025-07-17** — Glass ships in beta (built alongside Apple's iOS 26 Liquid Glass UI kit).
- **2026-01-27** — "Glass is officially out of beta": glass on any object/shape/text (not just frames), non-uniform corner radii, **Splay** added, and variables bindable to glass properties in the UI.

### Sources
- https://help.figma.com/hc/en-us/articles/360041488473-Apply-effects-to-layers
- https://developers.figma.com/docs/plugins/api/Effect/
- https://github.com/figma/plugin-typings/blob/master/plugin-api.d.ts (v1.134.0, lines 4405–4443, 5934–5947, 6748)
- https://github.com/figma/rest-api-spec/blob/main/openapi/openapi.yaml (v0.42.0, `Effect` at line 5521)
- https://developers.figma.com/docs/rest-api/file-property-types/
- https://developers.figma.com/docs/rest-api/changelog/
- https://forum.figma.com/report-a-problem-6/glass-effect-properties-missing-in-rest-api-43867
- https://forum.figma.com/report-a-problem-6/bug-the-glass-in-the-effect-style-is-missing-43006
- https://forum.figma.com/report-a-problem-6/glass-effect-api-missing-light-reflection-border-when-applied-via-plugin-42969
- https://forum.figma.com/product-updates-3/glass-is-officially-out-of-beta-50185
- https://dev.to/shayy/figma-just-shipped-liquid-glass-effects-and-theyre-actually-good-1o04 (third-party, recommendations only)

Local artifacts: `C:\Users\niran\AppData\Local\Temp\claude\D--ultron-jits-cnvrt-run-4\68b5c647-1540-4ea4-b7ba-8992e7255d36\scratchpad\plugin-api.d.ts` and `...\rest.yaml`.