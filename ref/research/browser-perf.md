## VERDICT: `backdrop-filter: url(#svg)` — **NO-GO as a baseline. Chromium-only progressive enhancement.**

As of Aug 2026: **Chromium ships it. Safari does not. Firefox does not.** True refraction of the live backdrop is impossible in ~30-35% of traffic. Build the fallback first, layer displacement on top for Chromium.

---

## 1. `backdrop-filter` per engine

| Engine | Basic support | Notes |
|---|---|---|
| Chrome/Edge | 76+ (unprefixed) | Most complete. Only engine with `url()` reference filters. |
| Safari | 9+ via `-webkit-`, unprefixed from **18** | Still ship `-webkit-backdrop-filter` for iOS 17 and older — real installed base. |
| Firefox | 103+ | Blur/saturate/etc. only. `url()` silently dropped. |

Baseline "newly available" Sept 2024; caniuse global ~95.7% ([caniuse](https://caniuse.com/css-backdrop-filter)).

**Recent changes worth knowing:**
- **Chrome 129** switched backdrop-filter edge sampling from *duplicate* to **mirror** edgeMode — fixed severe flicker when content scrolled past blur edges, and changed the look of edges slightly (colors now average in instead of the border pixel dominating). No action needed, but old screenshots/tuned radii may differ. ([blink-dev PSA, 2024-07-24](https://groups.google.com/a/chromium.org/g/blink-dev/c/ZtMnFCHZhMQ/m/ewdpvCq_AQAJ))
- **Safari TP 190** fixed backdrop-filter applying to the border area with `border-radius`.
- **Safari TP 234** (Dec 2025) added scroll-driven animation of `backdrop-filter`.
- MDN BCD flags Safari 18 as still needing `-webkit-` in practice and **not accepting CSS custom properties** in the value ([BCD #25914](https://github.com/mdn/browser-compat-data/issues/25914)) — do not build your glass tokens as `backdrop-filter: var(--glass)`.

---

## 2. CRITICAL: SVG filter inside `backdrop-filter`

**Chromium — YES.** `backdrop-filter: url(#f)` with `feImage` + `feDisplacementMap` works. This is the only engine where real refraction of the live backdrop happens.

**Safari — NO (shipping).** [WebKit bug 245510](https://bugs.webkit.org/show_bug.cgi?id=245510), filed 2022-09-21, **Status: NEW, Resolution: blank** as of the latest check. `RenderLayerBacking::updateBackdropFilters()` short-circuits on reference filters and drops them. Duplicate: WebKit #297770.
- **Movement, but not landed:** Iskandar Roslen posted [WebKit PR #68614](https://github.com/WebKit/WebKit/pull/68614) ("backdrop-filter: url() SVG reference filters are not rendered") on 2026-07-16, plus prerequisite PR #68613. Latest commit 2026-07-21. **Still open, labeled `merging-blocked`** on Windows test-queue failures. Even if it merges this month, it's a software (non-accelerated) path, and shipping Safari is a full OS-release cycle away. Its own stated limitations: subframe content not flattened into the capture, rotated/scaled elements sample an axis-aligned region, accelerated backdrop animations only update on element repaint.
- **Do not plan around it for 2026.**

**Firefox — NO.** [Bug 1961378](https://bugzilla.mozilla.org/show_bug.cgi?id=1961378) "backdrop-filter gets ignored if it would fall back to a blob image (such like with some SVG url filters)" — **NEW, S3, unassigned**, Core::Graphics::WebRender, blocks meta [bug 1888025](https://bugzilla.mozilla.org/show_bug.cgi?id=1888025). Dupes: 1972363, [1995195](https://bugzilla.mozilla.org/show_bug.cgi?id=1995195), and [1787623](https://bugzilla.mozilla.org/show_bug.cgi?id=1787623). Separately [bug 1887451](https://bugzilla.mozilla.org/show_bug.cgi?id=1887451) shows Gecko fails the WPT `backdrop-filter-reference-filter.html` because frame construction stops at `display:none` on the `<svg>` host, so the reference resolves as invalid. No fix plan, 2 votes.

**MDN's own compat data issue** ([mdn/browser-compat-data#24110](https://github.com/mdn/browser-compat-data/issues/24110), opened 2024-08-10) confirms "SVG filters not supported in Firefox or Safari" for `backdrop-filter` — and was **closed as not planned**, meaning MDN's compat table still shows plain green for `backdrop-filter` and *will lie to you* about `url()`.

**Standards status:** [w3c/svgwg#1142](https://github.com/w3c/svgwg/issues/1142) (opened 2026-06-25) explicitly asks the WG to define interoperable backdrop displacement/refraction, stating `backdrop-filter: url(#svg-filter)` is "the conceptual fit" but "not interoperable." Open, untriaged, no implementer commitments. Nothing lands from this soon.

### The trap: feature detection is broken
`@supports (backdrop-filter: url(#f))` **returns true in Firefox and Safari** — the value parses fine, it's the compositor that drops it. Reported in [bug 1995195](https://bugzilla.mozilla.org/show_bug.cgi?id=1995195): "the `@supports` css tag is convinced the filter works, yet it doesn't." `@supports` is useless here.

**Use a runtime pixel test instead** (or, pragmatically, a Chromium UA/`window.chrome` check — what shipping libraries do; [rizroze/liquid-glass](https://github.com/rizroze/liquid-glass) exports an `isChromium` boolean, and [nikdelvin/liquid-glass](https://github.com/nikdelvin/liquid-glass) auto-detects and falls back). A real capability probe: render a small element over a known solid color with a `feDisplacementMap`-based `backdrop-filter` and read back a pixel via `html2canvas`-free `drawImage` — impractical due to the backdrop-readback security boundary, which is exactly why svgwg#1142 asks for a defined boundary. In practice: **UA/engine sniff, gated behind a CSS custom property so it's one switch.**

---

## 3. Best fallback that still reads as refractive glass

The universal truth: on Safari/Firefox the `url()` token is dropped from the filter chain but the rest survives. So `backdrop-filter: url(#glass) blur(6px) saturate(180%)` degrades to `blur(6px) saturate(180%)` automatically — **put the CSS functions in the same declaration as the `url()`** and you get a free graceful fallback with zero JS.

Refraction reads as *refraction* mostly because of edge behavior, not the center. Fake the edge:

1. **Backdrop chain:** `backdrop-filter: blur(8px) saturate(180%) brightness(1.08)`. Saturate + slight brightness is what separates "glass" from "fog."
2. **Edge band via inset shadows** — the highest-value trick. Two `inset` box-shadows at opposing angles simulate the specular rim of a curved bevel:
   `inset 1px 1px 1px rgba(255,255,255,.55), inset -1px -1px 1px rgba(255,255,255,.25), inset 0 0 20px 6px rgba(255,255,255,.08)`
3. **Rim highlight gradient:** a `::before` with a `conic-gradient` or double `linear-gradient` masked to the border via `mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)` — a 1px gradient border that's bright at top-left, dim at bottom-right.
4. **Faux chromatic edge:** stack two 1px absolutely-positioned pseudo-borders offset by ±0.5px with `mix-blend-mode: screen`, colored `rgba(120,180,255,.35)` and `rgba(255,160,120,.35)`. Reads as prismatic fringing without any displacement.
5. **Compression band:** an inset `radial-gradient` / `linear-gradient` ring at ~6-10% of the element's smaller dimension, slightly darkened and *more* blurred than the center — real glass compresses and darkens at the edge. You can approximate the "stronger blur at the rim" with a second, inset-masked element carrying a larger `blur()`.
6. **Interior sheen:** one very soft `linear-gradient(135deg, rgba(255,255,255,.12), transparent 40%)` overlay.

The multi-pass Chromium version (for reference on what you're approximating): the map is a **red left→right ramp for X, blue/green top→bottom ramp for Y, with a blurred inset 50%-gray rounded rect neutralizing the interior** so displacement is confined to an edge band. Chromatic aberration = **three `feDisplacementMap` passes at slightly different `scale` values, `feColorMatrix` each to a single R/G/B channel, screen-blend back together** ([electrikmilk/liquid-css](https://github.com/electrikmilk/liquid-css), [rizroze/liquid-glass](https://github.com/rizroze/liquid-glass)).

Note: [kube.io](https://kube.io/blog/liquid-glass-css-svg/) does it properly via Snell's law — surface function → derivatives → normals → incident angles → displacement magnitudes sampled along one radius (127 samples, exploiting circular symmetry) → normalized to [0,1] → baked to an 8-bit RGBA data URL loaded by `feImage`.

---

## 4. Performance

**`backdrop-filter: blur()`** cost scales with **blurred pixel area × blur radius**. The compositor must read back the pixels behind the element, run the kernel, and recomposite.
- A 12px blur on a 300×200 card: negligible. `blur(32px)` on a large surface: watch your frame budget on low-end hardware.
- Stacked layers at 1/2/4/8/16/32/64/128px over 1920×1080 measured **~200ms/frame on mid-tier GPUs**. Keep stacks to 2-3; the largest radius dominates total cost.
- Real-world: disabling backdrop-filter in the inspector recovered **~30% framerate** on mobile in reported cases; [vitepress#1049](https://github.com/vuejs/vitepress/issues/1049) is a navbar-blur scroll-perf regression.
- Practical rule: keep `blur()` under ~20px for elements larger than ~400×400, don't stack >3-4 in one viewport.

**SVG displacement filters are much worse.** Chromium only takes the GPU filter path for sources **already in a composited layer** (canvas/WebGL/video/3D-CSS); otherwise it's the CPU/Skia path ([Chromium image-filters design doc](https://www.chromium.org/developers/design-documents/image-filters/)). Displacement-mapped backdrop-filter is widely reported as **not GPU-accelerated**. [rizroze](https://github.com/rizroze/liquid-glass) states plainly: **"Large elements (>800px wide) may cause GPU jank — reduce `scale` for large surfaces."** A full-bleed hero over a photo is the exact worst case.

**What triggers repaints:**
- Any change to the filter value → repaint of affected pixels.
- Anything moving *behind* the element → the backdrop must be re-read and re-filtered. Scrolling a photo under a fixed glass hero repaints every frame.
- **Animating the blur radius re-triggers compositing every frame** → 30fps or worse on mobile. Never animate `blur()`.
- Resizing the element rebuilds the displacement map: "nearly every tweak (besides animating `<filter>` props like `scale`) forces a full displacement map rebuild" (kube.io).

**How to make it cheap / static:**
- **Bake it.** If the backdrop is a fixed hero photo that doesn't move, pre-render the blurred+displaced result **once into a PNG/WebP** and place it as a plain `<img>`/background. Zero per-frame cost. This is the single biggest win for a large hero.
- Animate **opacity**, not blur. Fade the glass in with a static blur value.
- Animate the SVG `scale` attribute only — it's the one displacement param that doesn't force a map rebuild.
- `will-change: backdrop-filter` before an animation, **remove it after** (it pins GPU memory).
- Restrict the effect to small floating chrome — toolbars, modals, nav, CTAs — not full-page surfaces.
- Give the glass element `will-change: transform` / its own compositor layer if a `position: fixed` ancestor is causing full-page repaints on scroll.
- Verify with DevTools → Rendering → **Paint flashing** + **Layer borders**.

---

## 5. Known rendering bugs

**Backdrop root (the #1 "it just doesn't work" cause).** An ancestor establishes a backdrop root — and thereby clips what your element can see — if it has any of: `filter` ≠ none, `opacity` < 1, `mask`/`mask-image`/`mask-border`/`clip-path` ≠ none, its own `backdrop-filter`, `mix-blend-mode` ≠ normal, or `will-change` on any of those. MDN: *"if a parent element has `opacity: 0.9`, it becomes a backdrop root and any child's `backdrop-filter` will only blur the content between that parent and the child — not the content behind the parent. This is a common source of confusion when `backdrop-filter` appears to have no visible effect despite being correctly applied."* ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter)) — A single `opacity: .99` on a wrapper (a very common animation hack) silently kills your glass.

**`clip-path` is not respected.** Filter Effects 2 clips the filtered backdrop only to the **border box + border-radius**, not to `clip-path`. [w3c/fxtf-drafts#368](https://github.com/w3c/fxtf-drafts/issues/368) (open since 2019-09-03) requests changing this; unresolved. Firefox tracks it as [bug 1579957](https://bugzilla.mozilla.org/show_bug.cgi?id=1579957). So text-shaped / polygon glass masks don't clip the backdrop — and worse, applying `clip-path` to an *ancestor* makes it a backdrop root (above).

**`border-radius` corner bleed.** Historically the filtered backdrop leaked past rounded corners; Safari TP 190 fixed backdrop-filter applying to the border area with border-radius. Residual anti-aliasing bleed where a nested rounded child sits on a rounded parent is a general CSS artifact — mitigate with `isolation: isolate` on the glass element, matching the child's radius to `parent-radius − parent-padding`, or insetting the child by a fraction of a pixel. Chromium's mirror-edgeMode change (129) altered edge color behavior too.

**Transforms.** Rotated/scaled elements are a known weak spot — WebKit's own in-progress implementation notes "rotated/scaled elements sample axis-aligned regions." In Chromium, transformed ancestors change what the backdrop capture region is, producing offset or clipped filtered content.

**Other open Chromium issues:** [41471914](https://issues.chromium.org/issues/41471914) backdrop-filter paint flicker; [41460225](https://issues.chromium.org/issues/41460225) blur radius appears incorrect; [40683387](https://issues.chromium.org/issues/40683387) fails at window edges; [40040614](https://issues.chromium.org/issues/40040614) blur discontinuity; [40778541](https://issues.chromium.org/issues/40778541) `mask-image` on an element with backdrop-filter breaks.

**Chromium-specific `url()` caveat:** the filter region does **not** auto-size to the element. kube.io: *"The backdrop-filter dimensions do not adjust automatically to the element size, so you need to ensure that your filter images fit the size of your elements."* Every distinct glass size needs its own generated map (or a `ResizeObserver` regenerating it — which is the expensive rebuild path). Related spec gap: [w3c/fxtf-drafts#249](https://github.com/w3c/fxtf-drafts/issues/249) on `objectBoundingBox`/`userSpaceOnUse` for non-SVG elements.

---

## Recommendation

Ship the CSS-only fallback (§3) as the **primary** design — it must look intentional and finished on its own, because Safari + Firefox users will only ever see it. Then add `url(#glass)` as the first token of the same `backdrop-filter` declaration so Chromium picks it up and everyone else drops it silently. **Do not put the displacement on a full-bleed hero over a photo** — restrict it to bounded chrome, or pre-bake a static image for the hero.

**Sources:**
- [MDN: backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter)
- [caniuse: css-backdrop-filter](https://caniuse.com/css-backdrop-filter)
- [WebKit Bug 245510 — backdrop-filter: url() doesn't work (NEW)](https://bugs.webkit.org/show_bug.cgi?id=245510)
- [WebKit PR #68614 — implementation, open/merging-blocked](https://github.com/WebKit/WebKit/pull/68614)
- [Mozilla Bug 1961378 — backdrop-filter ignored for SVG url filters (NEW)](https://bugzilla.mozilla.org/show_bug.cgi?id=1961378)
- [Mozilla Bug 1995195 — dup, @supports false positive](https://bugzilla.mozilla.org/show_bug.cgi?id=1995195)
- [Mozilla Bug 1887451 — failing WPT backdrop-filter-reference-filter](https://bugzilla.mozilla.org/show_bug.cgi?id=1887451)
- [Mozilla Bug 1787623 — element fails to render](https://bugzilla.mozilla.org/show_bug.cgi?id=1787623)
- [Mozilla Bug 1579957 — backdrop-filter does not respect clip-path](https://bugzilla.mozilla.org/show_bug.cgi?id=1579957)
- [mdn/browser-compat-data#24110 — SVG filters not supported in FF/Safari (closed not planned)](https://github.com/mdn/browser-compat-data/issues/24110)
- [mdn/browser-compat-data#25914 — Safari 18 still needs -webkit-, no CSS vars](https://github.com/mdn/browser-compat-data/issues/25914)
- [w3c/svgwg#1142 — interoperable backdrop refraction proposal](https://github.com/w3c/svgwg/issues/1142)
- [w3c/fxtf-drafts#368 — should backdrop-filter respect clip-path](https://github.com/w3c/fxtf-drafts/issues/368)
- [w3c/fxtf-drafts#249 — objectBoundingBox on non-SVG elements](https://github.com/w3c/fxtf-drafts/issues/249)
- [blink-dev PSA — backdrop-filter mirror edgeMode (Chrome 129)](https://groups.google.com/a/chromium.org/g/blink-dev/c/ZtMnFCHZhMQ/m/ewdpvCq_AQAJ)
- [Chromium: Filter Effects design doc (GPU vs CPU paths)](https://www.chromium.org/developers/design-documents/image-filters/)
- [kube.io — Liquid Glass in the Browser: Refraction with CSS and SVG](https://kube.io/blog/liquid-glass-css-svg/)
- [LogRocket — How to create Liquid Glass effects with CSS and SVG](https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/)
- [rizroze/liquid-glass](https://github.com/rizroze/liquid-glass) · [nikdelvin/liquid-glass](https://github.com/nikdelvin/liquid-glass) · [electrikmilk/liquid-css](https://github.com/electrikmilk/liquid-css)
- [Smashing — Deep Dive Into SVG Displacement Filtering](https://www.smashingmagazine.com/2021/09/deep-dive-wonderful-world-svg-displacement-filtering/)
- [vitepress#1049 — blur backdrop filter impacts scroll performance](https://github.com/vuejs/vitepress/issues/1049)
- [Safari TP 190 release notes](https://webkit.org/blog/15127/release-notes-for-safari-technology-preview-190/) · [Safari TP 234](https://webkit.org/blog/17674/release-notes-for-safari-technology-preview-234/)