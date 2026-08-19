# PICK UP FROM HERE — the optimisation pass, paused 2026-08-18 ~22:40

Everything below is measured, not assumed. `PERF-PLAN.md` is the *previous*
session's plan and **its central diagnosis is wrong** — read the next section
before doing anything it says.

---

## 1. The one thing to know

`PERF-PLAN.md` says this is a style-recalculation problem. It is not. On a quiet
box, at 1440×900, on the real GPU (ANGLE / Intel UHD 0x00009BC4 / D3D11):

| | frame | main thread | **not main thread** | fps |
|---|---|---|---|---|
| idle | 8.4 ms | 1.3 | 7.1 | 119 |
| **full-page scroll** | **33.0 ms** | 12.9 | **20.1** | **30** |
| offerings-sec2 | 55.3 | 13.3 | **42.0** | 18 |
| pricing-turn | 57.3 | 19.5 | **37.7** | 17 |
| work-pin | 48.2 | 15.4 | **32.7** | 21 |

**61% of the frame is off the main thread.** Every fix in `PERF-PLAN.md` targets
the other 39%. I applied them anyway (they are correct work — see §3) and the
frame time did not move: 33.0 → 33.7 ms while forced layout reads fell 78%.

Then `tools/raster.mjs` (new, see §5) traced the band and priced every thread:

```
band 1217->5000   158 ticks   p50 frame 57.7 ms

   total ms   per tick      n   thread :: event
    12153.9      76.92   2116   CrGpuMain :: RunTask       <- ~100% of wall time
    11242.3      71.15    933   CrGpuMain :: GPUTask       <- the GPU process is pegged
     1810.5      11.46   2687   Compositor :: RunTask
     1541.9       9.76   2773   CrRendererMain :: RunTask  <- main thread, 9.8 ms
      927.3       5.87   2912   VizCompositorThread :: RunTask
      241.5       1.53   3901   ThreadPoolForegroundWorker :: RasterTask
      126.7       0.80    355   CrRendererMain :: Paint
       79.2       0.50    414   CrRendererMain :: Layout
```

**It is not raster (1.5 ms). It is not CSS paint (0.8 ms). It is not layout
(0.5 ms). The GPU process is saturated at 71 ms a frame.** Which means it is
either the WebGL contexts or the compositor drawing 55–87 layers with
`mix-blend-mode` / `filter` / `backdrop-filter` on integrated graphics.

**That question is now answered — see §2. It is CSS `filter`.**

---

## 2. ANSWERED: CSS `filter` is a third of the GPU budget

```bash
node tools/ablate-gpu.mjs --from=1217 --to=5000 --kill=none,nogl,blend,bdf,blur --out=ref/ablate-gpu.json
```

finished on a quiet box (canaries 13-28, mostly 15ish). GPU ms per tick:

| kill | frame | **GPU** | delta GPU | Viz | Compositor | Main | Raster | canary |
|---|---|---|---|---|---|---|---|---|
| none | 55.2 | 68.75 | — | 6.06 | 11.89 | 8.80 | 1.53 | 16/15 |
| **blur** (`filter:none`) | 42.3 | **45.18** | **−23.6** | 5.58 | 11.37 | 9.19 | 1.32 | 15/14 |
| nogl (WebGL draws off) | 50.2 | 66.36 | −2.4 | 5.55 | 10.90 | 9.02 | 1.39 | 25/19 |
| bdf | 65.8 | 82.48 | +13.7 | 1.25 | 2.24 | 10.34 | 2.43 | 28/13 |
| blend | 93.8 | 122.46 | +53.7 | 9.31 | 16.92 | 17.06 | 3.71 | 13/15 |

Three conclusions, and the second and third are as useful as the first:

1. **`filter` costs 23.6 ms of GPU per frame — 34% of the GPU budget.** This is
   the thing to cut. Note the earlier frame-time sweep in `tools/ablate.mjs` said
   blur cost *nothing* (+1.3 ms); that run's canary was 21/42. The GPU-process
   instrument on a quiet box says otherwise, and it is the one to believe.
2. **WebGL is not the problem.** 2.4 ms for all five contexts. Do **not** spend
   time merging `prwave.js`'s three renderers — it was my leading hypothesis and
   it is wrong.
3. **`mix-blend-mode` and `backdrop-filter` are load-bearing.** Forcing them off
   made the GPU *54 ms and 14 ms worse*. Removing a blend mode de-isolates the
   stacking context it was creating and the compositor ends up drawing more, not
   less. Do not "simplify" them away.

`noraf` errored (`raster.mjs failed`) — the rAF stub starves the harness's own
scroll driver despite the one-per-frame allowance. Either fix the stub to pass
through the driver's rAF or drop the mode; it is not needed now.

### So: the filter targets, worst first

From the layer census (`filters` in `perf.mjs`'s `layers` block) plus
`grep -rn 'blur(' assets/css`:

| where | filter | box | note |
|---|---|---|---|
| `.work__monitor` (`index.html:330`) | `brightness(.365) contrast(1.545) saturate(1.19)` | 2147×1125 | **Start here.** A per-pixel GPU pass over 2.4 MP for a colour grade that is constant. **Bake it into `monitor.webp`** — `tools/imgopt.py` already has the Pillow plumbing, and the fidelity check with it. Zero visual change, one whole pass gone. |
| `.work__sglow--far` (`work.css:741`) | `blur(139.61px)` | 1771×1327 | static radius; a baked radial-gradient PNG or a CSS `radial-gradient` is visually indistinguishable from a 139-sigma Gaussian and costs nothing |
| `.work__glow i.g-far` (`work.css:627`) | `blur(calc(135.5px * var(--wk-shut,1)))` | 933×488 | **radius is animated**, so Chrome cannot cache the blurred texture — it re-runs the whole Gaussian every frame of the exit. If the bloom must narrow with the screen, drive a baked gradient's `scale`/`opacity` instead of the blur radius |
| `.work__glow i.g-soft` (`work.css:636`) | `blur(calc(17px * --wk-shut))` | 1265×697 | same, smaller sigma |
| `.work__glow i.g-near` (`work.css:625`) | `blur(calc(10.5px * --wk-shut))` | 933×488 | same |
| `.work__sglow--near` (`work.css:743`) | `blur(10.74px)` | 999×555 | static |
| `studio.css:124` | `blur(25px)` | alert glyph | small |
| `offerings.css:324` | `blur(24px)` | pin | small |
| `pricing.css:270`, `footer.css:482/517/545`, `work.css:997`, `studio.css:390`, `offerings.css:323`, `pricing.css:269` | 3–6px | small | leave |

`work.css:610` records the rule that Figma's LAYER_BLUR radius is ~2 sigma so
every radius is written as `figma / 2`. Any baked replacement has to match the
same falloff — capture a `?kill=` before/after through `tools/mirror.mjs` and diff
it against the noise floor (§5 trap 2).

**Ceiling if all of it lands:** GPU 68.8 → ~45, frame ~55 → ~42 on the measured
band. Combined with §4.2's main-thread work that is roughly 30 ms → 22 ms on the
full-page scroll, i.e. **30 fps → ~45 fps** on this GPU. See §6.

**Caveat still open:** every number here is `--headless=new`. Confirm the GPU
saturation reproduces in headed Chrome before committing to the baked-gradient
work.

---

## 3. What was already changed (all applied, all verified)

### A. Main-thread layout thrash — done
| file | change |
|---|---|
| `offerings.js` | publishes `window.SEC2 = {y}` in the same statement as the `--sec2-y` CSS write |
| `faq.js:272`, `footer.js:146`, `studio.js:369` | `stageY()` reads `window.SEC2.y`; was `getComputedStyle(--sec2-y)` — three forced style recalcs per frame |
| `work.js` | the scramble's glyph advance table is now measured once per font and cached (`advances()`, `_adv`, invalidated on `document.fonts.ready`). Same hidden-span measurement, same numbers, so the advance groupings are identical to the byte. Was rebuilt on every call: ~62 write→forced-reflow pairs, 2632 of the work-pin band's 3735 layout reads |
| `work.js` | `headY` is read inside the landing branch, not every frame. It is a diagnostic for `LANDLOG`; the edge test that used it is gone |
| `work.js`, `offerings.js` | the two cursor-spotlight rects now *invalidate* on scroll and are read inside `pointermove`, matching the pattern `faq.js` and `studio.js` already used |
| `faq.js`, `footer.js` | the native `scroll` listener is now the **fallback** (`else`) rather than a second driver beside `SY.sub` — the handler was running 2–3× per frame at trackpad rates |

### B. Custom-property scoping — done for `offerings.js`, **pending for `work.js`**
A custom property is inherited, so `setProperty` on `#offerings` invalidates the
computed style of the whole stage (sections 2–5), and on `documentElement` it
invalidates the entire document. Both were happening every frame.

`offerings.js` now:
- writes `.offerings__frame`'s translate as an **inline transform** (a
  transform-only change on a composited element is a direct compositor update,
  no recalc beneath it). The CSS `translateY(var(--sec2-y, 100vh))` rule stays as
  the pre-script state.
- writes `--sec2-y` directly on the four childless layers that negate that
  translate: `#pxmask`, `#pxenv`, and the two `.ftr-layer` canvases. Their
  `top: calc(...)` rules in `work.css` and `footer.css` are untouched.
- writes `--ga-y/--ga-rot/--ga-lx/--ga-ly` on `.glasset__l` (subtree: two spans).

Result across a full-page scroll:

| | base | after §A | after §B |
|---|---|---|---|
| RecalcStyleDuration | 2.985 s | 3.424 s | **1.782 s** |
| recalcStyle / frame | 7.04 ms | 7.85 | **3.82** |
| rafCallbacks / frame | 7.64 | 7.06 | **3.00** |
| mainThreadTask / frame | 12.87 | 14.06 | **11.31** |
| frame | 32.99 | 33.70 | **30.72** |
| notMainThread | 20.12 | 19.64 | **19.41** ← unmoved |
| forced layout reads | 7165 | 1593 | 1991 |

Note §A *raised* `RecalcStyleDuration` while cutting recalc **count** 65%: the
`getComputedStyle` calls had been splitting one big invalidation into several
cheap incremental recalcs. The invalidation was the cost, not the readers — which
is what §B fixes.

### C. Images — done
`tools/imgopt.py` (report-only by default, `--write` to apply). Every original is
kept beside the new file as `*.orig` / `*.unused` — **this repo is not under
version control, so nothing here deletes**.

- 9 logos stored at 4×–17× their painted box, rescaled to exactly 2× the painted
  CSS box (so still correct at 2dppx). Same filename, same format, no markup
  change. Targets came from `tools/probe-imgfit.js`.
- `crt-grid.png` 2368→583 KB, `monitor.png` 1345→142, `pricing-bg.png` 1399→175,
  `footer/sky.png` 543→22, all WebP q95 with the fidelity measured against the
  original (mean per-pixel error 0.38–1.26 of 255).
- `bg-frame.jpg` is the **2× export** of a 2291×1526 Figma frame (hero.css says
  so) and was 53 MB of decoded RGBA for a ~2000-px box. Added
  `bg-frame-2291.jpg` and `srcset="… 1x, … 2x"`, so 1dppx decodes 13 MB.
- `bg.jpg` (770 KB) is referenced only in a `hero.css` comment → `bg.jpg.unused`.

**5.7 MB off the wire; ~109 MB → ~67 MB of live decoded bitmaps.**

References updated: `index.html` (3 `src`, plus the hero `srcset`),
`assets/css/work.css:764`, `assets/js/loader.js` preload list.

### D. Dev affordances added to `index.html`
A query-gated ablation hook in `<head>`, inert on a normal load (one
`location.search` read):

```
?kill=blur          filter: none everywhere
     bdf            backdrop-filter: none
     blend          mix-blend-mode: normal
     wc             will-change: auto
     shadow         box/text-shadow: none
     clip           clip-path / mask: none
     gl             canvas { visibility: hidden }   (composites only — see nogl)
     img, svg
     allfx          all of the CSS ones at once
     s-hero  s-off  s-frame  s-col2  s-work  s-glow  s-studio  s-price
     s-faq   s-foot        subtree bisect by visibility:hidden — keeps layout,
                           geometry and every scroll trigger, removes painting
     nogl           every WebGL draw call becomes a no-op (contexts still exist,
                    textures still upload, canvases still composite)
     noraf          every rAF the page asks for is dropped; the floor
```

---

## 4. The queue, in order

1. **The filter work in §2**, monitor colour-grade first — it is the largest
   single item left and the cheapest of the three.
2. **Apply the prepared `work.js` property scoping** — written, reviewed, *not*
   applied:
   ```bash
   python tools/patch-work-props.py     # uses tools/ed.py, CRLF-safe, asserts each match
   node --check assets/js/work.js
   ```
   It moves seven per-frame writes off `#wkCol` and `documentElement` onto the one
   element whose rule names each: `--px-zoom`→`.work__seed__img`,
   `--px-dark`→`.work__seed__veil`, `--px-floor`/`--px-alpha`→`#pxmask`,
   `--wk-shut`→`.work__glow`, `--wk-dev-s`→`.work__dev`,
   `--wk-par`→`#wkContent`+`#wkCons`. And it **deletes `--wk-rel`**, which is
   written every frame and which no stylesheet reads at all.
   Expect recalc 3.82 → ~1–2 ms/frame. Verify with §5's mirror + `perf.mjs`.
3. **The five work slides** — `assets/img/work/0[1-5].jpg`, 1732×906 each, painted
   at 933×489, all five decoded eagerly by `loader.js` = **30 MB of the remaining
   67**. They are `background-image` set from JS (`ITEMS[].shot` in `work.js`), so
   the fix is `image-set(url(x-1x.jpg) 1x, url(x.jpg) 2x)` plus five 1× files from
   `tools/imgopt.py`. ~21 MB back at 1dppx.
4. **`will-change` proximity gating.** At scroll 6000 the footer holds
   `img.footer__sky` 9 MB + `svg.footer__plus` 7.9 + `div.footer__bar` 7.9 +
   `svg.footer__hud` 7.9 = **33 MB of composited layers, 13 000 px before you
   reach it**, and `div.faq__col` another 13.4. `optimizer.md` §5 is explicit:
   promote only while the thing is moving. `footer.js`'s `frame()` already knows
   `top`; flip an `is-near` class on ~1.5 viewports of lead and put the five
   `will-change` rules (`footer.css:125,141,161,192,226`) behind it. **Promote
   before motion starts, not on the frame it starts** — de-promoting something
   that is moving is much worse than holding the layer.
5. **Load cost** (does not move frame time, still worth it):
   - `assets/fonts/fonts.css` — 166 KB of base64 woff2 in **render-blocking**
     CSS, with the standalone `.woff2` files sitting unused beside it. The
     footer's HUD plate legitimately needs one inlined copy
     (`assets/js/ftr-hudfont.js`); that one is load-bearing.
   - `vendor/three-bundle.js` — 766 KB.
   - Two of the six faces are `…UnlicensedTrial`, which is a licensing question
     as well as a payload one.
6. **Re-run `tools/ablate-gpu.mjs` after each filter change** — it is now the
   primary instrument for this page, not `perf.mjs`.

### Do NOT "fix" these — they are deliberate
- **The document is 1680 CSS px wide at a 1440 viewport** and scrolls sideways.
  That is `body { min-width: calc(var(--content-w) + 80px) }` in `hero.css`, whose
  comment says *"The content box is a fixed 1600 by instruction. Rather than
  cropping it on a narrow window, the page scrolls sideways — nothing is ever
  lost."* `overflow-x: clip` would cut 14% off every full-width layer and break
  that instruction. Ask before touching it.
- **`loader.js LOAD_MS = 5000`** is a deliberate 5-second floor with a warm pass
  inside it. Cutting the payload makes the warm pass finish sooner but the floor
  is a design choice.
- **`will-change` on things that are moving.** Removing it globally measured
  *29 ms worse*.
- **`shader.js`'s `Math.min(devicePixelRatio, 2)` plus its explicit pixel
  budget.** Correct as-is.

---

## 5. The tools, and how to not fool yourself

| tool | what it answers |
|---|---|
| `tools/perf.mjs --mode=all --w=1440 --h=900 --warm --out=ref/x.json` | frame time and engine counters per band. Pre-existing; trustworthy on a quiet box. **Check `canary`.** |
| `tools/raster.mjs --from= --to=` | **NEW.** Chrome trace, every event summed by name *and thread*. The only thing that can see off-main-thread cost. Uses `Tracing` `ReportEvents` — `ReturnAsStream` + `IO.read` hung indefinitely, twice; do not switch it back. Keep the category list narrow or the trace is too big to `JSON.parse`. |
| `tools/ablate-gpu.mjs` | **NEW.** `raster.mjs` once per `?kill=` class, tabled by `GPUTask`/frame. |
| `tools/ablate.mjs` | **NEW.** frame-time version of the same. Noise-prone; see §2. |
| `tools/mirror.mjs --out=shots/mirror/<name>` | **NEW.** 16 named viewport screenshots at fixed scroll stops. Waits on `window.SEC2.y` going still, never on the clock. |
| `python tools/mirror-diff.py shots/mirror/a shots/mirror/b [--write-diffs]` | **NEW.** per-stop changed-pixel share. |
| `tools/probe-imgfit.js` | natural vs painted pixels for every image, `<img>` and `background-image` alike. |
| `tools/probe-overflow.js` | what makes the document wider than the viewport. |
| `tools/probe-smoke.js` | every module's debug hook + console + broken images, at rest and after a full pass. |
| `tools/imgopt.py` | the image pass. Report-only unless `--write`. |
| `tools/patch-work-props.py`, `tools/ed.py` | the pending §4.2 patch and its CRLF-safe exact-match edit helper. |

### Traps, all three of which produced confident wrong answers today
1. **A busy box.** Every `perf.mjs` and `ablate.mjs` number is only as good as
   its canary (~17–21 ms idle on this machine). During the afternoon the canary
   ran 33–64 and the ablation sweep ranked purely by it. Cursor, Figma, Spotify
   and Telegram were all running. `raster.mjs`'s GPU rows are far more robust.
2. **A visual diff with no noise floor.** The page has time-based shaders, a
   `Math.random` scramble, a starfield and a wave grid, so **two runs of
   identical code differ by up to 11.7% of pixels** at some stops. Always
   capture two runs of the *same* code and diff those first. That is why
   `shots/mirror/after` and `shots/mirror/after2` both exist — `base`→`after`
   came back inside the `after`→`after2` floor at every single stop, which is
   what "no regression" means here.
3. **Bash heredocs in this harness collapse `\\` into `\`.** It silently turned
   `join('\\n')` into a literal newline (breaking the ablation hook's inline
   script) and `'C:\\Program Files\\…'` into `C:Program Files…`. Single
   backslashes survive. For anything with escaping, use the Write tool or a
   Python heredoc — and if a heredoc has to write JS, keep backticks out of
   template literals.

### Snapshots on disk
- `ref/perf-base-A.json` — clean baseline, canary 21/19
- `ref/perf-p1.json` — after §A, canary 20/19
- `ref/perf-p2.json` — after §B, canary 13/22
- `ref/raster-A.json` — the trace above
- `shots/mirror/{base,after,after2}` — visual baselines (`after`/`after2` are
  current code; re-baseline from `after2` after the next change)

---

## 6. Honest expectation

Main-thread work is now 11.3 ms of a 30.7 ms frame and §4.2 should take it to
~9. That leaves ~19 ms of GPU-process time, of which **§2 shows 23.6 ms/tick on the
measured band is CSS `filter`** — bakeable, without touching the design. Landing
it should put the full-page scroll around 22 ms (~45 fps) on this Intel UHD.

A locked 60 fps at 1440×900 on integrated graphics, for a page with 55–87
composited layers and blend modes over 1680-px plates, is probably not reachable
by tuning — and the blend modes turn out to be *cheaper* than removing them, so
that avenue is closed. Everything already applied helps every machine and helps
most on the slow ones.
