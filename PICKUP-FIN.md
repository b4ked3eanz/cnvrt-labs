# finhopefully — pick up here

Written 2026-08-19. Everything below is on `finhopefully.html`. **`index.html` is
untouched and is the reference** — diff against it when something looks wrong.

---

## The one rule

All of it is gated on `<html data-fin>`, read as
`document.documentElement.hasAttribute('data-fin')` so it is true before the
first script byte runs. index.html does not carry the attribute and therefore
runs demon.md's original 180° turn, the device settle, the per-section
constructions — all of it, unchanged.

Shared files carry both paths. Nothing is forked. When a FIN behaviour wins,
flip the default and delete the branch.

Two files are FIN-only and can be deleted outright to revert everything in the
work→pricing beat: `assets/js/wkexit.js`, `assets/css/wkexit.css`.

---

## What runs now, in scroll order

| band | knob | what happens |
|---|---|---|
| offerings | — | **both** constructions draw here, on section 2's 40% mark |
| work pin | `hold0`, `seg` | the six item switches, unchanged |
| release | `release` 1.30 | device **and** copy scroll up at different rates |
| exit | `exit` 3.60 | the pricing rig rises, scrubbed |
| hold | `hold1px` **40** | 40px, then the shader opens |
| envelope | derived | the frame holds, bg shortens, shader eats from the bottom |

### 1. Offerings + work are one section (Figma 969:423)

`offerings.js` `play()` dispatches `cnvrt:cons`. `work.js` latches on it and
calls `drawCons()`. Both line systems draw as one event.

The device's `1.41815 → 1` settle is **gone** — posed at 1 once, never written
again. `raw` is still computed (it is pure scroll geometry), so the text reveal
and the item switching keep their exact positions.

Rebuilds (resize, fonts landing) **snap** via `snapCons()` rather than replaying
the 2.65s draw. The resize handler is not debounced, so replaying would rebuild
24 transitions per drag frame.

### 2. Studio + faq are one section (Figma 969:1075)

`studio.js` `play()` dispatches `cnvrt:cons2`; `faq.js` takes it.

The three verticals (260, 720, 1660) are one node each spanning the full 1778 in
the file, so **studio owns all three at full length** (`VBOT = 1606` band-local)
and faq's `VLINES` is empty under FIN. Reveal masks widened 1160 → 1900 and the
opacity field 1400 → 2100, or the wipe is cut at 1120. Vertical duration
1100 → 2540ms to hold the same 0.70 units/ms the horizontals run at.

**faq's rewind rule is split** and must stay split: `bottom <= 0` (gone past)
always rewinds; `top >= vh` (not arrived) only rewinds before the mark. Undivided,
faq's own `onScroll` called `reset()` on the very frame the broadcast fired and
silently undid it.

### 3. Work → pricing (Figma 978:2390)

Three frames stacked in 2800: work (1080), **bridge** (640), pricing (1080).

`wkexit.js` builds a **1720px rig** — the bridge stacked on the pricing frame —
and scrubs its `translateY` 1:1 off scroll, `+1080 → −640`. No timers anywhere
in that file. Cards are static and open (931 × 928 at top 76); the file draws
them open, so there is nothing to animate.

Probed values, not guessed (`ffsbruh` skill, `figma_probe.py`):

- **978:2142 bridge** — `GRADIENT_LINEAR`, handles (0.5,0)→(0.5,1), so vertical,
  `#141414 → #2D3D84`.
- **978:2540 join** — 2105×235 at (−140,−109), horizontal `#2A387B → #354285`,
  and a **`LAYER_BLUR` of 134**. `pricing` has `clipsContent: false`, so it
  bleeds up out of the frame into the bridge. It sits **over** the photograph
  (file child order: hills, pine, Union, Union, **rect**, cards). Under it, a
  134px blur behind an opaque photo does nothing.

`work.js` hands the rig `rigP()` — one scrub across the release **and** the exit,
so it rises through the same scroll that carries the device away.

**The device leaves with the section.** `K.devLift` 1.55 · vh = 1674px against
the copy's measured 1488px. The device is foreground so it must lead; at 0.62 the
copy overtook it and the headline climbed over the screen.

### 4. The envelope — the old settled state

`setEnv` counter-translates `#wkLens` by `(envRate − envPar)` so the frame's net
travel is `envPar` (0.10) while the shader eats it. **The rig is a child of the
column, not the lens**, so it never saw that give-back — measured, it ended at
−3847 with the shader eating empty stage.

Fixed by handing the same number through as `WKEXIT.set(q, shift)`. Both terms go
on one transform; the rig cannot have two writers. Verified across the beat:
`seedTop` −9 → −105 (was −3207), `--px-floor` 1150 → 187, `--px-zoom` 1.074 → 1.

`--px-zoom`'s CSS fallback must be **1.08** (= `K.envZoom`), or the photo steps on
the first frame setEnv writes.

### 5. Shader

`pxBudget` **6 → 2**. At 6 it never binds: `dpr = min(devicePixelRatio, 2)`, so a
1440×900 window on a 2× screen asks for 5.18 Mpx and renders at native retina.
Priced by no-op'ing every draw call — **3.8 ms/frame at 1.30 Mpx vs 25.1 at
3.69**, superlinear. `?px=<n>` sweeps it; 6→3 is the cliff, below 3 it flattens.

Three more, **not** flag-gated (behaviour-preserving, so index gets them too):
3 forced layout reads per frame cached; 22 of 24 constant uniform uploads lifted
into `resize()`; the bias pass skipped during the dwell.

---

## Bugs fixed that will bite again if reintroduced

- **`.wkx__rig` must have NO `z-index`.** It was `8`, and that one declaration is
  the whole of the "shader is behind the pricing frame" report. `.work__col` is
  deliberately not a stacking context, so a z-index on a child of it resolves
  against the STAGE — where `i.pxmask` and `canvas#pxenv` are both `auto`, and
  any positive integer beats auto. The old seed was immune because it lived
  inside `#wkLens`, which is transformed and therefore seals its children; the
  rig took that seal off. Symptoms, all one cause: the envelope ran its whole
  1370px behind an opaque frame so the front was never seen; then
  `is-enveloping` released at `raw >= 1`, `.work__col.is-exiting`'s
  `overflow: hidden` came back, and a still-fully-visible frame was clipped away
  in ONE frame against a column already off the top — the "sudden jump". It also
  cost the compositor **88 layers against 59, and 9 stage repaints against 3**
  (`tools/layers.js`, 1440x900 @ sy 14350). Tree order alone already paints the
  rig over every sibling in the column; it needs nothing.

- **`.work__col.is-drawing .wcons`** was a full-viewport SVG `drop-shadow` whose
  class comes off on a ~3s **clock**, so it faded out at whatever scroll you had
  reached — different at every scrolling speed. This was the long-standing
  "random blur quickly changing intensity". Deleted in `wkexit.css`.
- **prwave's gate** reads the column now (the cards moved), so `is-cold` has to
  be set on the column as well as the seed. Without it the three wave grids run
  through the faq and footer: **+66% and +55%** on two bands with no cards in them.
- **`solveSeed()`** writes the panel's box **inline** (solved from the old
  1.398148 zoom), and inline beats every selector. It returns early under FIN.
- **Two orphaned 180° counter-rotations** — `.work__seed__cards` (pricing.css:13)
  and `.work__seed__img` (work.css:348) — cancel the old turn. With no turn they
  render the panel upside down. Both overridden.
- **`.studio__col` was `width: 1920px`** on a 1680 stage while every other panel
  is 100%. work/faq/studio put the same authored x at 140.5 / 227.9 / 260.5 and
  only agreed at exactly 1920. A 1920 box **centred** reproduces work's mapping
  at every width.

---

## Measured (1440×900, alternating runs, quiet canary)

| band | index | fin |
|---|---|---|
| **pricing-turn** | 76.9 ms | **8.5 ms · 118 fps** |
| studio-envelope | 33.0 | 24.3 (−26%) |
| work-release | 67.3 | 50.9 (−24%) |
| offerings-sec2 | 37.5 | 32.8 (−13%) |
| **work-pin** | 129.8 | **102.9 (−21%) · ~10 fps** |

Sequence: `priced @13800 → envelope @13800 → studio+faq @14640`.
No console errors on either page.

---

## THE NEXT THING

> **SUPERSEDED 2026-08-20 — read `PICKUP-2026-08-20.md` first.**
>
> The clip/mask hunt below was chased to the end and **does not pay**. Every
> family was priced separately and they sum to about −7.7 GPU, while killing all
> of them at once is −23: the layer holds a render surface open while a single
> masked element remains, so shedding one family at a time reads as ~0. The
> remainder includes the four construction field masks, which are real design.
> The full table is in the new file. The wipe shed already took the win that was
> actually there.
>
> Also superseded: the whole work→pricing transition is being **replaced**
> (Figma 990:4328), so `wkexit.js`, `wkexit.css` and the envelope's timing come
> out. Do not optimise them.


**work-pin is ~10 fps and is now by far the worst band on the page.** It is
GPU/raster bound, not script bound: 27.2 ms main against **62.8 ms raster**.

Ablated with `tools/ablate-gpu.mjs`, killing `clip-path` + `mask` took
**−64.5 ms of GPU per tick** — roughly 70% of that band — against a control floor
of 0.7–2.5 ms. The two giant blurs are nearly free (139px screen bloom −2.5 ms,
135px room bloom −0.7 ms), which is counter-intuitive and worth remembering: the
blur budget is not where the money goes. **The clipping is.**

Candidates in that band: `.work__screen`'s hand-drawn CRT `clip-path`, the
`#wkConsField` mask on the construction, `.work__devcut` / `.work__devclip`,
`#pxmask`, offerings' `ga-clip`.

Second: **`pricing-turn` used to be main-thread bound at 93 of 99 ms with 81 ms
reported as "script" while the instrumented rAF callbacks totalled ~1 ms.** That
was never explained — it may simply be gone with the turn, but if a band ever
shows that signature again, that is the thing to chase.

---

## Tooling

```bash
python -m http.server 8811 --bind 127.0.0.1          # serve
node tools/perf.mjs --mode=sections --w=1440 --h=900 --warm \
     --url=http://127.0.0.1:8811/finhopefully.html   # bands + console errors
node tools/ablate-gpu.mjs --kill=clip,blur,bdf --control=f-mon --from=3017 --to=9137
node tools/shot.js <url> <out.png> <probe.js> <waitMs> <w> <h>
```

**Read the canary in every perf run.** ~17 ms is idle on this box; anything past
~30 means another process was competing and the numbers are inflated. Several
apparent regressions in this session were canary drift and nothing else — always
re-run alternating (fin, idx, fin, idx) and take medians.

**`shot.js` screenshots 900 ms _after_ the eval returns.** A timed beat cannot be
captured live; use `document.getAnimations()` and set `currentTime` to freeze.

**The eased scroll (`scroll.js`) will not follow a far seek.** Step it — 20px at
16ms is ~1250 px/s, a realistic wheel. Two probes in this session reported
"nothing ever fires" purely because they outran `SY`.

Probes worth keeping: `tools/probe-fin*.js`, `probe-rig.js`, `probe-env2.js`,
`probe-flicker.js`, `probe-parkat.js`, `probe-end2end.js`.

`.gitignore` excludes `tools/cprofile*` (335 MB of Chrome user-data) and `shots/`
(518 MB of regenerable output). Do not commit either.
