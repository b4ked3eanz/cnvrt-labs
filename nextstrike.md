# nextstrike — all six executed 2026-08-21, plus three raised in the session

Every item in the previous list is done and measured. What follows is the
evidence for each, so the next session can see what changed and what the numbers
were — and the one thing that turned out NOT to be what the diagnosis said.

State: `index.html` (`data-fin data-tr`) is the shipping page. Run
`node tools/csscheck.js assets/css/*.css` after any stylesheet edit.

---

## 1. `WK.state()` threw — DONE

Fixed the way the note preferred: `shown` never becomes `PINE_I`. The seventh
slide is tracked in `onPine` beside it and reported by `state()`.

Probed across the release, before / after:

    relP 0.71   shown 5              shown 5
    relP 0.74   stateTHREW           shown 5   (slide 6 visible, onPine true)

`sidepanel.js`'s `readActive()` is hardened too — it keeps the last index and
warns once rather than taking the frame down with it. Root cause in work.js,
guard in the consumer.

## 2. The glow boost — DONE, and the old diagnosis was WRONG

The old note said the jump was the content changing in one frame at `tw >= 1`.
Measured, it is not: mean RGB of the screen box and of the halo across relP
0.700 / 0.719 / 0.721 / 0.760 is identical to a tenth of a level. There is no
step at the hand-over at all.

The spike is in BEAT 2. Sampling the zoom in slow motion (40s clock), mean of
the top-left 300x190 of the viewport:

    k     s        HEAD    1/s^2 pass   with beat 1b
    0.02  1.00      21        21           21
    0.30  1.13      27        29           30
    0.48  1.67     152        91           41
    0.58  3.83     100        83           82
    0.98  4.37      81        82           82

The settled state is 81-82. HEAD overshot it by 71 — 1.9x — and fell back, which
is the "sudden glow boost and then it comes here".

Two changes, and the second is the one that actually fixes it:

- `--wkt-bloom` was linear in `s` while the plates' light grows as `s^2`.
  Rewritten as `(1 - u) / s^2`. Better, still 11% over.
- **BEAT 1B: the glow dies as its own step before anything scales.** Asked for
  directly. `K.glowMs` 420, its own clock and its own rAF in wktrans.js;
  `zoomTo()` no longer touches the bloom at all. At the first frame of the zoom
  there is no bloom left to grow, so there is no curve to fight. Reversed, the
  light comes back only after the piece is home.

Beat 1 also cross-fades the halo to the photograph's own colour now —
`PINE_LOOK` in work.js, derived by the same `sample()` / `look()` every ITEM
uses. `--wk-glow` runs #F6F6FF -> #FFE8FF across the wipe instead of sitting on
Higgsfield's for the whole of the last third of the section.

## 3. The transition reverses — DONE

Phases 6 UNPOP and 7 UNZOOM in wktrans.js, and `scrubbed` / `.is-wkt-back` for
the transitions. Traced:

    forward  zoom 1 -> 4.37  ->  pop  ->  done
    back     done -> unpop (priced, pop off) -> unzoom (priced off at 4.37) -> idle

Both things the note warned about are handled. The pop's 400ms delay is on the
ENTRY only; `.is-wkt-back` carries a symmetric 460ms exit and stays on through
an interruption, so a re-fire cannot pick the delayed one back up. And reversing
is a PHASE, so turning round mid-flight resumes from the scale the piece is at —
traced: interrupted at z=2.91, resumed forward from 2.91 to done, with no second
sequence running.

`done()` is now `phase === 5` exactly. 6 and 7 are not done.

## 4. Pricing behaves like the hero — DONE

The three mechanisms were landing on `#wkLens`, hidden since the switch. Probed
before: `lensVis hidden, seedImgVis hidden, seedVeilVis hidden, frameVis visible,
frameTransform none`. Redirected to `.wkt__frame` (`trTargets()` in work.js,
rules in wktrans.css). After:

    e      --px-zoom   --px-dark   frame creep
    0.15   1.0648      0.1178      184.7px
    0.60   1.0192      0.4713      739.2px
    1.00   1.0000      0.6200      1232.9px

and the photograph measurably dims: top-strip mean 60.0 -> 51.4 -> 20.2.

## 5. The dead scroll — DONE, and it needed a second change to be real

Measured on HEAD: the pop landed 8752 past pinStart against a `held` of 12676 —
**3924px** of dead scroll for a reader who stops to watch, 1811 at 1250 px/s.

Rebasing the envelope onto `doneAt` on EITHER side of `held` removes it. But on
its own it only MOVES it: with nothing else changed the footer landed at 16542 of
a 20497 scroll and 3955px of document followed it with the panel already home —
the exact symptom footer.css's height solve exists to kill.

So `sizeSection()` measures the SECTION to the beat: `baseH + (envAt - held)`.
The work section is a pure spacer and every visible thing is in the fixed stage,
so its height is scroll length and nothing else. That makes `ov` at the section's
last pixel equal `envLen` at every reading speed, which is the invariant the
fixed band only ever held at one. Measured dead tail:

    speed        HEAD            now
    stopped      55px            31px
    700 px/s     55px            74px
    1250 px/s    55px            74px
    2200 px/s    NEVER LANDS     64px

The fast case is better than HEAD, which could not land the footer at all.

**AND pxenv.js HAD TO LEARN THE NEW ORIGIN.** It derived the front from
`y - pinStart - held` and cached it. The moment work.js opened at `doneAt` the
two were on different clocks: work.js's own black plate ate from the bottom on a
hard straight edge while the shader drew nothing over it. `window.WK_ENVAT()` is
the one origin now, read per frame. If either side of that pair is changed again,
change both.

## 6. Constructions once per reload — DONE

offerings was already latched. work is latched by `drawn`, and its three rebuild
sites `snapCons()` rather than replaying. The two that replayed were studio's
`onScroll` rewind and the faq's; both are gone, and the faq's now-dead `marked`
flag with them. Traced: draw once, then `settled` through leaving to the bottom,
coming back, going above and coming back again.

---

## Raised during the session

## 7. The side panel

- **A real scroll.** The wheel was swallowed whole; it now scrolls 1:1 with
  deltaMode handled, plus a captured pointer drag with a 6px click slop. The
  cursor velocity is KEPT — asked for explicitly.
- **The orange is a hover state**, not the active one. `.is-hover` is written to
  both lanes by slot, because only the sharp lane is hit-testable. The active row
  still says so through the name at full strength, its `001`, and the ruler
  marker.
- **The blur.** Two changes, and the second was the real one: soft lane 14px ->
  7px and the sharp band widened 18/82 -> 12/88; and **the soft lane never had
  the complementary mask**, so it sat at full opacity UNDER the sharp copy
  everywhere and every legible row wore a halo. It now carries `1 -` the band's
  mask, so the pair sums to opaque and the middle is genuinely sharp.
- **No clip.** `.sp__list` fades at 6% and 94% of its own height, so rows
  dissolve at both ends instead of being cut mid-glyph.

## 8. The hero logos — every image in imgopt's RESIZE list was resized TWICE

`tools/imgopt.py`'s own header describes this failure ("Run twice with --write it
re-resized the already-resized logos - 122x52 down to 15x6") and it had happened.
All nine shipped at the twice size — HITACHI 15x6 painted at 74.77 x 25.882,
clanX 17x4 at 67x17, loop 12x6 at 44x22 — which is what "fix the logos" was.

`tools/logofix.py` rebuilds each from its `.orig` at exactly 2x the painted CSS
box on BOTH axes, which is the right rule for `object-fit: fill` (imgopt scaled
on the binding axis, which is the `contain` rule). Idempotent by construction: it
reads `.orig` every time and never the shipped file.

**Do not re-run `imgopt.py --write --force` over the logos.** Run
`python tools/logofix.py` instead.

---

## Not chased, and why

- The "interaction canvas loader" item was withdrawn.
- servicebell's source is 1:1 inside a 2.793:1 box, and hitachi's content is
  991x171 inside a 1024x435 export, so `object-fit: fill` stretches both a
  little. That is the file's own placement and it predates the damage; left
  alone rather than changed silently. If the strip ever reads wide, this is the
  line.

---

## Addendum — a FOURTH thing the envelope was doing to a hidden element

Reported after the first pass: studio arrived over the pine instead of over its
own ground.

`setEnv()` hides the pricing surface at `raw >= 1` — the front covers the
viewport there, so the hide cannot be seen happening, and the note beside it
already spells out the failure: "waiting for alpha would let a dimmed pricing
frame surface back through the fade instead of studio behind it".

It hid `#wkSeed` and `#pxCards`. Under `data-tr` the surface on screen is
`.wkt__frame`, which is not either of them — so nothing was hidden, the plate
faded out on schedule at the end of the envelope, and the photograph came back
through it with studio's copy and construction painted on top.

Same class as section 4 and it should have been found with it: **every write in
`setEnv()` has to be checked against which element is actually visible under
`data-tr`.** There are now four — the recede, the veil, the creep and the hide.
If a fifth is ever added, that is the question to ask about it.

Measured after: frame `hidden` from raw >= 1 while the plate is still at alpha
0.24, and the viewport past the envelope reads [23.4, 23.3, 23.3] — neutral
#141414, studio's own fill — against the pine's blue-heavy [70.9, 63.5, 83.5].

---

## Addendum 2 — three more, after watching it run

### The work scene was still painting over pricing

Probed with the beat settled, walking the column for anything with a non-zero
box and a paintable style: 31 elements, and exactly one of them was not pricing.
`svg#wkCons` at [0, -1024, 1920, 1080], its own group reaching viewport y 497 —
work's construction lines drawn straight across the top half of the frame.

`.is-wkt-priced .work__lens` hides the device and the seed and everyone had
stopped looking there. The construction is a direct child of the COLUMN. So is
`#wkContent`, which is only invisible because the release faded it to zero.

Both now leave on `.is-wkt-zoom` — with the light, not with the switch. The
construction does not live inside `.work__dev`, so it does not scale: left up it
sits perfectly still while the television grows four times its size around it.

### The reverse now triggers from the settled frame

The trigger and the landing are not the same place. The beat fires at relEnd and
plays on a clock while the reader keeps scrolling, so it settles a long way
further down — measured, 3094px past relEnd at 900 px/s. With one threshold at
relEnd, scrolling up out of a settled pricing frame did nothing until the reader
had wound all the way back to the release band.

`landY` is the scroll the pop settled at and it is the undo boundary. It is NOT
`doneY` — that one is work.js's envelope origin and has to clear the moment the
machine leaves phase 5, where this one has to outlive the reverse or the
threshold moves out from under the reader mid-flight.

One boundary for both directions, because two would overlap in the band between
them and the machine would fire and rewind on alternate frames. It returns to
relEnd only when the machine is idle AND the reader is genuinely below relEnd.

Traced: settled at y 15132 with landY 15109; scrolled up 250px — nowhere near
relEnd at 12038 — and it went unpop -> unzoom (device back at 4.3693, full zoom)
-> 4.37 to 1 -> idle, and stayed idle. No re-fire.

### The glow fade

420ms ease-out cubic -> 900ms smootherstep. Ease-out leaves at full speed from
the first frame, so however long you make it the light reads as SWITCHED and
then trailing — the departure is the part you notice and it had no ramp at all.
Smootherstep has zero first and second derivative at both ends.

`--wkt-glow-ms` is published to CSS so the construction and the copy fade on the
same clock rather than on a literal that would drift from the knob.

The beat is 900 + 1400 + 400 + 999 = 3699ms now. Nothing needed re-budgeting:
the pin holds through it whatever its length (`envAt` is Infinity until the pop)
and `sizeSection()` absorbs the difference. Checked at both ends — dead tail
73px stopped, 26px at 2200 px/s, where the beat outruns the exit band by 4250px.

---

## The CTA material, shipped

`cta button/` was a complete build sitting beside the site and never wired into
it. It is now on all three CTAs — `.topnav__cta`, `.footer__cta`,
`.offerings__pill` — through `assets/js/cta-shader.js`, `assets/css/cta.css` and
`assets/js/cta-tuner.js`. Read `cta button/README.md` first: every number in the
field comes from a dissection of the reference recording and none of it changed.

### The palette is the most VIBRANT bits now, not the biggest

`cta button/palette.py` takes the dominant k-means clusters, which on a
photograph is mostly the dark half of the frame — the hero's four came out
`#0b4871 / #080a0d / #744210 / #c2996e` and two of those are near-black.
`tools/ctapal.py` ranks by `S * V * (0.30 + share)` instead, so a stop has to be
saturated AND lit to be chosen, and the share is a weight rather than the
decision. Five stops:

    hero plate    04345c  0b4871  9a6c37  c1986e  7c460e
    footer sky    be9d63  ca7417  913f12  401609  0d1f37

The nav and the pill take the hero's (the nav button is fixed and travels over
the whole page; the pill sits on flat #141414). The footer CTA sits on
`footer/sky.webp` and takes that.

**The ORDER is solved, not chosen.** The README's rule — never lerp two lit
near-complements, a 50/50 of teal and amber is olive — was satisfied by ordering
"as the photograph stacks", which a generic extractor cannot know. It is stated
as a cost and minimised over every permutation: `hueDist(a,b) * (1 - dark(a,b))`,
so a big hue jump is cheap when one side of it is dark.

**The bands are pulled 75% toward even.** Vibrant bits are the SMALL parts of a
photograph by definition — at raw shares two of the five were under 6%, and
`blends()` clamps each crossfade to half the narrower segment, so those two
rendered as hard-edged tan blobs on blue. That is the README's own "a stop in the
palette that was never once drawn", reached by construction rather than by
accident. `--mix` owns it.

### Three things the port had to fix

- **The canvas covered the padding box.** `inset: 0` resolves against the
  ancestor's padding box; the drawing buffer is sized from
  getBoundingClientRect(), which is the border box. `.footer__cta` is a <button>
  still carrying the UA's 2px, so buffer 105x29 against element 101x25 with the
  button's own background showing in the ring. Corrected in `resize()`.
- **`lumCap` was not firing at all.** `measureSafe()` looked for `.cta__label`,
  the lab page's class, which none of the site's CTAs has — so the safe box
  stayed collapsed and only `lumCapFree` applied. Measured, all three: worst
  luminance under the type 0.298, i.e. `lumCapFree` exactly, 3.02:1 against a
  4.5:1 requirement, and nothing said so. The box is now the union of every
  child that is not the canvas or the rim, which is also more correct for the
  pill (icon AND text).
- **0.178 is the canvas's ceiling, not the page's.** The rim's hairline and the
  glint composite over the clamped field. At 0.178 the three measured 4.30 /
  4.35 / 4.44:1; at 0.165 the pill was still 4.48:1, which is a fail by two
  hundredths. Verified at **0.157**: 4.82 / 4.61 / 4.70:1, labels hidden.

### The controls — Shift+W

`assets/js/cta-tuner.js`. Every float in `P` plus colour wells for all five
stops, an energy override that pins the hover state so the chaos can be held
still, and "copy P + PAL" which writes both blocks back.

Shift+W and not T: `t` is a letter people type and this page has an email field
and a side panel, where the lab had one button and no forms. `event.code`, not
`event.key` — with shift held, `key` is the shifted character. The panel is
`.ctuner` because tuner.js already owns `.tuner` for section 2's glass asset on
G, and two panels sharing a class means whichever stylesheet loads last decides
what both look like.

The palette needs a setter (`inst.setStop`) because it is uploaded ONCE at boot,
which is correct for a value that never changes per frame and is exactly why the
tuner cannot reach it by writing to an object the way it reaches `P`.
