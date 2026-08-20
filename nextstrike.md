# nextstrike — queued 2026-08-21, nothing here is executed

Six items, raised after the transition went live. **None of them is done.** The
diagnosis for each was taken before stopping, so the next session should not
have to re-find any of it — where something is CONFIRMED it says so and gives
the evidence, and where it is a direction rather than a fix it says that too.

State when this was written: `index.html` (`data-fin data-tr`) is live at
<https://b4ked3eanz.github.io/cnvrt-labs/>, repo `b4ked3eanz/cnvrt-labs`,
`master` clean at `8045001`.

---

## 1. `WK.state()` THROWS after the transition — CONFIRMED, and it is the one to do first

`work.js:2673` ends the state object with

```js
landLog: LANDLOG, glow: ITEMS[shown].glow };
```

Beat 1 sets `shown` to `PINE_I` (6), and `ITEMS[6]` does not exist — the seventh
slide is deliberately not an ITEM. Probed at five points across the release:

```
relP 0.50   shownIdx 5
relP 0.68   shownIdx 5
relP 0.71   shownIdx 5
relP 0.74   stateTHREW  TypeError: Cannot read properties of undefined (reading 'glow')
relP 0.80   stateTHREW  TypeError: Cannot read properties of undefined (reading 'glow')
```

**Why it matters beyond a console error:** `sidepanel.js`'s `readActive()` calls
`WK.state()` on every frame the panel is open. So opening the panel anywhere
past the work section throws once a frame — no active row, no pill, no marker.
It is silent unless you look, because the throw is inside a rAF.

Two ways out, and they are not equivalent:

- guard the getter (`glow: ITEMS[shown] ? ITEMS[shown].glow : null`) — one line,
  but leaves `shown` pointing at a non-item, which every other reader of
  `shown` then has to know about; or
- **do not let `shown` become `PINE_I` at all** — keep it on the last real item
  and track the pseudo-slide separately. Cleaner, because `shown` means "which
  case study is on screen" everywhere else, including the side panel.

Prefer the second.

---

## 2. The sudden glow boost in beat 1

Reported as "a sudden glow boost and then it comes here". It is real and it is
NOT the custom properties — those were measured across the whole release and do
not move:

```
relP        --wk-glow   --wk-sg-a   --wk-sg-o   .work__glow opacity
0.50        #F6F6FF     #838392     0.38        1
0.68        #F6F6FF     #838392     0.38        1
0.71        #F6F6FF     #838392     0.38        1
0.74        #F6F6FF     #838392     0.38        1
0.80        #F6F6FF     #838392     0.38        1
```

So the halo's own colour and opacity are constant and the jump is in what is
UNDER it. `.work__sglow` is SCREEN-blended over the screen's contents, and at
`tw >= 1` the content changes in one frame — `clearWipe()` drops the 26 strips
and `setBase(PINE_I)` swaps a dark work shot for a bright lavender photograph.
Screen-blend a brighter picture and the halo jumps with it.

The deeper cause is that **the photograph never gets a glow of its own.**
`--wk-glow` is `bloom(it.avg)` and is written by `paintGlow`, which is only
called from `paintFurniture`, which beat 1 deliberately skips for the pseudo
item. So the halo is still Higgsfield's (`#6B6B7D` bloomed to `#F6F6FF`) while
the screen shows the pine.

Direction: `sample()` at `work.js:452` already derives `avg / glow / glow2 /
sgA / sgB / sgO` from a slide's own pixels — run it on the seventh slide too and
give the pair a real cross-fade across the wipe instead of a step at the end.
That removes the jump and makes the halo correct rather than merely smooth.

---

## 3. The transition must REVERSE on the way back up

Currently it does not. `wktrans.js`'s `rewind()` is a hard reset and says so:
cancel the rAF, `unzoom()`, `setPhase(0)`. Scrolling back up snaps.

What is wanted is the beat played backwards — the pop retracting, the switch
going back to the device, the zoom running 4.37 → 1.

Two things to watch when building it:

- The pop is a CSS transition with a **400ms delay**. Reversed, that delay is on
  the wrong end and the cards will hang for 400ms before dropping. The exit
  needs its own transition, not the entry's.
- The latch exists so a jittery wheel cannot re-fire the beat. A reverse that
  can itself be interrupted mid-flight by scrolling down again needs the state
  machine to handle "reversing" as a phase rather than as a flag, or two
  sequences end up running at once.

---

## 4. Pricing must behave like the hero — ROOT CAUSE FOUND, not fixed

Asked for as: *"the pricing section will behave like hero, that slow scroll, bg
becoming smaller and shader enveloping and the bottom section will adapt to
that"*. This is also what the "wtf is this" screenshot shows — studio arriving
at 84% over a pine that is still full strength and full bleed, not receding and
not being eaten.

**The envelope is writing to elements nobody can see.** `work.js:1385-1386`:

```js
var pxImgEl  = document.querySelector('.work__seed__img');
var pxVeilEl = document.querySelector('.work__seed__veil');
```

Both are inside `#wkSeed`, which lives in `#wkLens` — and under `data-tr`
`wktrans.css` hides the whole lens on the frame of the switch
(`.is-wkt-priced .work__lens { visibility: hidden }`). The visible pricing frame
from that moment on is `.wkt__frame`, whose background is `.wkt-pine`.

So all three of the hero's mechanisms are landing on hidden nodes:

| mechanism | written to | should be |
|---|---|---|
| `--px-zoom` 1.08 → 1, the recede | `.work__seed__img` | `.wkt__frame .wkt-pine` |
| `--px-dark`, the veil | `.work__seed__veil` | a veil inside `.wkt__frame` |
| the creep, `(envRate − envPar)` | `#wkLens` transform | `.wkt__frame` |

`--px-floor` / `--px-alpha` on `#pxmask` are fine — those drive the plate under
the canvas and are not seed-relative.

Note the creep especially: PICKUP-FIN.md §4 records a whole session lost to the
rig not receiving the give-back and ending 3847px off. The same trap is open
again in the other direction — the frame that IS visible is not getting it.

---

## 5. The long dead scroll after the cards land

Reported as: *"why is there such a long scroll after i reach pricing, the second
the cards come up, a scroll would trigger the shader transition"*.

`exitLen = K.exit * vh` is 3.60 viewport heights — 3888px at 1080 — and the knob
comment says it was sized so a timed sequence would finish inside it. The beat
is 1400 + 400 + 999 = 2799ms. Below about 1390 px/s the pop therefore lands
well before the band ends, and **everything after it is dead scroll**.

The rebase added in `2ac51df` does not help here, because it only engages when
the beat OVERRUNS the band:

```js
var dOver = window.WKT.doneAt() - pinStart;
if (dOver > held) ov = over - dOver;      // fast scroll only
```

What is wanted is to rebase **always** — the envelope starts on the next pixel
after the pop, whichever side of `held` that falls. `WKT.doneAt()` already
records the scroll position, so it is close to a one-line change.

Extra scroll at the far end is not a new problem: past `envLen` `WORK_PIN`
already returns `-STAGE_2 − … − LANDED * (ov − envLen)`, so the leftover is just
studio travelling at its normal rate.

---

## 6. Construction animations should run once per reload

Asked for as: *"make sure the construction animations load only once per
reload"*. They currently replay.

Where the replays come from, both recorded already:

- `studio.js:582` rewinds on `bottom <= 0 || top >= vh` and its `reset()`
  re-arms the wipes — that is the path `PICKUP-2026-08-20.md` §1 had to fix
  once already (`armWipes()`), so it is live and intentional today.
- `work.js` redraws through `drawCons()` on the `cnvrt:cons` broadcast.

A latch per construction is the obvious shape. Two things it must not break:
`snapCons()` still has to run on resize and on `document.fonts.ready`, because
those rebuild the geometry rather than replay the draw — PICKUP-FIN.md §1 notes
the resize handler is not debounced and replaying there rebuilds 24 transitions
per drag frame.

---

## Not bugs — verified, so nobody re-chases them

- **The red box and the face glyph** in the "Are we for ▣ you?" screenshot are
  both design. The box is `903:15771`, three stacked 36x36 copies (base, 4px
  blur over SCREEN, 25px blur over plus-lighter); the glyph is
  `assets/img/icons/st-faceid.svg`. The markup comment in `index.html` above
  `.studio__note` describes both.
- **`pxenv.js` does not have "a clock of its own"** in the sense
  `PICKUP-2026-08-20.md` §4a claims. `pxenv.js:334` and `shader.js:1416` are the
  same line — `t = ((now - start)/1000) % 1200`, the shimmer time uniform. Both
  behave identically.

---

## Order I would take them in

1 → 4 → 5 → 2 → 6 → 3.

1 first because it is a live crash and one line of investigation from done.
4 next because it is the largest visible defect and the cause is already found.
5 is nearly free once 4 is open in front of you. 2 wants `sample()` extended.
6 is contained. 3 is the biggest build and the least broken thing today.

Run `node tools/csscheck.js assets/css/*.css` after any stylesheet edit — two
edits in the last session left a stray `*/`, which CSS reports nowhere and which
both times looked like a geometry bug thousands of pixels out.
