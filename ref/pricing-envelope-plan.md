# The pricing envelope — beat 6

The formed pricing frame gets the hero's treatment: it creeps, its photograph
recedes and dims, and the transition shader's front rises off its own bottom edge
and eats it, handing off to studio.

Approved: approach **A** — one engine, a second driver. Built and measured.

```
assets/js/pxenv.js         the second driver: front, alpha, retire
assets/js/shader.js        + window.ENVKIT, a read-only export. Nothing else touched
assets/js/work.js          the beat's clock, the creep, the recede, the veil
assets/css/work.css        --px-zoom on the photo, the veil, #pxenv
assets/css/pricing.css     .is-cold — the cards' pointer gate, closed again
assets/css/offerings.css   the stage box, 3240 -> 3530
assets/css/studio.css      the splice, 2160 -> 2450
assets/js/studio.js        STAGE_3 with it
assets/js/prwave.js        the ripple parks on .is-cold
tools/probe-pxenv.js       walks the beat, checks the weld on every step
tools/probe-envhand.js     the hero against PLAN.md's table + the retire
```

## The one number that moved, and everything that fell out of it

At the end of `hold1` the stage is at `--sec2-y = -1080` exactly: the work panel's
top is on the screen top, so studio's panel — stage y `STAGE_3` — sat at viewport
`STAGE_3 - 1080`. At the old 2160 that is **1080**, the fold precisely.

The front leads the section it hands off to by `HERO_GAP` (`partDown × 2.5` = 290
design px), so a front welded to a studio top sitting *on* the fold would be born
290px above it — already onscreen, eating a strip before the beat starts. Moving
the splice to `2160 + 290 = 2450` puts studio's top 290 below the fold, and the
front is then born exactly on the pricing frame's own bottom edge, drawing
nothing. The hero buys the identical condition with `--bg-overscan`, whose front
starts 120 design px below its fold.

Three numbers move together and the CSS already said so: `.studio__col`'s top,
`STAGE_3` in studio.js, and the stage's own height in offerings.css (2450 + 1080
= 3530, and the stage clips).

Everything else is derived from it:

| | | |
|---|---|---|
| `envOpen` | `studioCol.offsetTop − STAGE_2` | **1370** — measured off the panel |
| `envGap` | `HERO_GAP × envLead` | **290** — the lead, section 2's own |
| `ENV_START` | `envOpen − envGap` | **1080** — the front's own starting row |
| `envLen` | `envOpen / envRate` | **1370** — the beat. Replaces `K.runway`'s 1800 |
| `raw` | `1 − frontY / ENV_START` | 1 when the front reaches the screen top |
| fade | over the remaining `gap` | alpha 0 on the frame studio's top lands |

`K.runway`'s 1800 was the same calculation back when studio started on the fold
and rose at LANDED — `vh / LANDED`. It is retired rather than deleted, and
recorded next to the knob.

### The section being handed to rises at the SCROLL's rate, not the stage's

This shipped at `LANDED` — 0.60 — on the reasoning that studio rides the stage
and the stage's landed speed is 0.60. **That is not what the first pairing does**,
and it is the difference that made studio read as overtaking the effect even once
it was properly covered.

Section 2 rises at **1.0 the whole time it is ARRIVING** and slows to 0.60 only
once its top reaches the screen top — "Section 2's travel: one clock, one scroll,
one boundary". At 0.60 the front rose at 0.60 while the frame crept at 0.10, so
the boundary closed on the frame at **0.50** and studio slid up behind the front
at a rate of its own. At `K.envRate = 1.0` it closes at **0.90**: the boundary
eats the frame very nearly at the scroll's own rate and studio arrives WITH it.

`WORK_PIN` therefore carries two rates and the hand-over is the landing — the same
boundary everything else in this beat lands on. `v` is continuous across it; only
its slope changes.

**The stage ends the beat in exactly the same place either way**, which is why
nothing downstream had to move: `envLen × envRate = envOpen = 1370` whichever rate
is used, so `--sec2-y` is −2450 at the end of the beat as before. Only the SCROLL
it takes to get there changed, 2283 → 1370, and the document with it.


All of these are viewport-**independent**, because the stage is: the panels are
1080 design px whatever the window does. On a viewport shorter than 1080 the front
is born below the fold and the beat's first stretch draws nothing — which is the
hero's own arrangement, not a defect.

## The creep — 0.10 net, and where it is allowed to go

The stage runs at `K.envRate` through the beat, carrying studio up. The frame
takes `+(envRate − envPar) × envT` back, so its net travel is **0.10** — the
figure that was asked for, and the only one in this beat that was not derived.
137px of drift across the beat, 108 of it by the time the front lands.

**It is not a correction against native scroll.** The stage is `position: fixed`
and `--sec2-y` is an absolute position, so a second term is arithmetic on a
number. The 204px-of-judder failure recorded under THE SEAM does not apply.

**It goes on `.work__lens`, not `.work__col`.** `.work__col` carries an explicit
instruction not to become a stacking context — "NO overflow, NO z-index, NO
isolation" — and a transform is exactly that. `.work__lens` is inside it and
outside `.work__exit`, so a translate there is in plain viewport px rather than
through the turn's `rotate(180deg) scale(1.398)`, and everything below it is
already isolated by `.work__dev`'s own transform, so no blend mode can be cut by
it. Written and **removed** rather than parked at zero, so before the beat the
element carries no transform and the turn renders as it did.

## The recede — the cheap version of the hero's trick

`--px-zoom` on `.work__seed__img`, **1.08 → 1.00**, riding `raw`.

The direction is the whole point. `object-fit: cover` already crops to fill, so at
any scale ≥ 1 there is no value of this variable that can pull an edge into shot.
The hero buys the same guarantee expensively: a source exported at its own oversize
with 302 design px of overhang on the left to pay for the 69 on the right, and a
`transform-origin` shifted to design x 1010 to spend one against the other. Here
the crop *is* the overhang, so no new asset and no floor calculation.

1.08 is therefore free to be a feel value. It is live from the moment the frame is
born — through the turn the photo is 8% cropped, which on a landscape photograph
is not a readable change of framing, and it is the state the recede starts from.

## The veil

`--px-dark` 0 → **0.620**, the hero's own figure, read from `ENVKIT.DARK` rather
than copied so the two panels dim by the same amount.

One black plate inside `.work__seed`, above the photograph and **below** the
cards — where the hero puts its scrim in `bg → grid → plus → SCRIM → content`.
The hero dims its picture and not its copy, so the type stays legible until the
front takes it rather than fading out from under the reader.

## The canvas is ABOVE the stage, and that is forced

`#env` sits *under* section 2 and works because the section carries no fill: the
shader's black shows straight through, so section 2's type rides on the effect and
is readable the whole way up. That cannot work here — the thing being eaten is
*inside* the stage. The pricing frame is an opaque panel; under the canvas it would
paint over the front it is supposed to be devoured by.

So `#pxenv` goes above the stage, and studio — same stage box, not separable from
it — is revealed by the fade instead of riding up through the black.

**Source order does not put it there.** It shipped placed after the stage's
section with no z-index, on that subtree's own rule that DOM order is the only
z-order, and studio's whole frame was readable through the black a quarter of the
way into the beat: 246 bright pixels below the front, every row down to 1072.
`.offerings` carries `z-index: 2` ("over the fixed hero panel"), and a positioned
element at `z-index: auto` sorts as 0 — so the stage always outranked it and tree
order never entered into it. `#pxenv` is `z-index: 3`. After it, 51 bright pixels
in rows 400..488, which is the shimmer's own glow and nothing else. 3 rather than
more because the loader's curtain is 9999 and must stay over everything.

Worth recording alongside it: **the hero pair does NOT do this**, and its own
comment is the accurate one where PLAN.md's §2 is stale. `#env` sits at
`z-index: auto` under `.offerings`'s 2, so section 2's type genuinely does ride
up ON the devoured black — measured at scroll 1210, its lede, its button and its
manifesto card are all readable across a fully devoured hero. That reads fine
there because section 2's content sits ~500px down inside its panel, so it only
arrives once the front is at the top. Studio's content starts at panel-local 252
with arcs authored 111px ABOVE its top edge, so it arrives behind a front only a
quarter of the way up. Same arrangement, different content offset, opposite
result — which is why this canvas is ordered and that one is not.

Covering studio is what the derived fade is then for: it is spent over exactly the
front's remaining lead, so studio is uncovered as alpha reaches 0 rather than
arriving through the middle of the effect. Measured at alpha 0.40, studio's type
is visibly muted and rises to full as the black lifts. The hand-off is seamless
regardless of the fade: the shader floors its black at `#141414`, which is
studio's own fill to the byte.

### The hold was dead scroll, and it is the shader's now

`K.hold1` was **1.00** — a full viewport in which the finished pricing state sat
and nothing moved. Reported as exactly that: *once the pricing section has fully
come into the picture I can still scroll for a while and nothing happens.*

It existed because the pricing state used to land on the last scroll frame of
the pin and the panel released on the same one, so the frame landed 27px short.
That is no longer the shape of the beat: the envelope follows the turn,
`exitT()` still clamps, and at `over == held` the turn is complete with `envPx`
at 0. The frame lands and **the next pixel of scroll starts eating it**.

Measured from the landing, every 200px of scroll now moves studio 200px and the
front with it — 0, 200, 199.4, 199.5, 199.9, 199.2, 198.8 — with no dead stretch
anywhere. Document 20824, down the whole 1080.

### The canvas sits BETWEEN the columns, so studio comes up ON the effect

Above the pricing frame so it can eat it, below studio so studio rides up with
the front welded under its top edge — the hero pair's arrangement. Last child was
tried and covers studio until the fade instead, which is correct by one reading
and wrong by the one that matters: studio should COME UP, not be hidden and then
appear.

**It cannot overtake the front, by construction.** The front IS studio's top edge
less the lead — `frontY = studioTop - gap` — measured **290.00 apart on every
frame** of the beat, through the eat and through the fade. Welded, not raced.

`position: absolute` with `top: calc(-1 * var(--sec2-y))`, because a fixed
descendant of a transformed element resolves against that element rather than
the viewport, so `fixed` would ride the stage.

`.pxmask` is the black FLOOR, not a cover: studio paints over it, which is the
point. It is what makes the devoured region genuinely black without a GL context
— the floor studio rides up on. Its top sits 120px under the front, below the
ragged line's deepest crest and well above studio's top at +290, so the shader
owns the band with the line and the crumbs in it and the plate owns everything
below.

### The frame edge: the turn's clip was cutting on the front's own row

The last thing standing, and the one that survived every change to the layering,
because no z-order can hide an edge the shader is not drawing over.

`.work__col.is-exiting { overflow: hidden }` switches the column's clip on for
the turn, and its comment gives the reason: *the only time anything reaches
outside the panel*. That was true until beat 6 was added after it. `is-exiting`
never comes off — `exitP` is pinned at 1 for the whole envelope — so the column
went on clipping right through the beat.

**And this column's bottom edge IS the front's own row.** Both are
`2160 + --sec2-y`: the column is 1080 tall at stage y 1080, and the front is
studio's top (`2450 + --sec2-y`) less the 290 lead. They are the same number on
every frame, to the pixel.

So the frame was being cut on exactly the line the shimmer wanders around, and
the line's excursion is —60px — measured spread 64px — so every dip exposed the
straight cut: photograph above, hard horizontal edge, black below. Visible at
rest, because the boundary does not need to be moving for the line to be sitting
below the cut.

`.work__col.is-exiting.is-enveloping { overflow: visible }` releases it the frame
the beat opens. The seed's own box then carries on **583px below the front**
(measured at raw 0.6: seed bottom 1015.2, front 432.0), so the ragged line always
has frame under it and the shader's black is what ends the picture. Nothing else
needs the clip by then: the copy has left, the construction is parked, the lens
is detached and the television has faded.

Checked at raw 0.3 / 0.6 / 0.85 — the photograph runs full-bleed into the line at
every one, with no straight edge anywhere near the front.

## What the split between the two drivers is, exactly

`shader.js` exports **values only** — `VERT`, `FRAG`, `BIAS`, `BAKE`, the live
parameter table `P`, `DARK`, and `gap()`. Not one function, and that is not an
oversight: `drawBias`, `bakeFields`, `uploadCurve` and `compile` are every one of
them closed over the hero canvas's GL context.

`pxenv.js` therefore carries a **transcription** of shader.js's `boot()` — 175
lines of context plumbing with no hero-specific decision in it. Duplicated
deliberately rather than lifted, because lifting it restructures the file that
carries run 3's verbatim uniforms and the hero's measured 0-diff behaviour, to
share code that has not changed since it was written. The uniform upload block is
transcribed **verbatim**. Both ends say so; if either changes the other must.

The two drivers are genuinely different code, not a missed abstraction:

| | hero | pricing |
|---|---|---|
| welded to | `.sec2`'s top | `.studio`'s top |
| creep | 0.20 of raw page scroll | 0.10 **net** against a stage at 0.60 |
| normalised against | `vh × 1200/1080` | the front's own starting row |
| zoom | 1 → 0.9298, into an overhang | 1.08 → 1.00, out of a crop |
| canvas | under the next section | above the stage |

**Neither driver reads the stage's transform back.** Both derive their front from
`SY.y` and cached layout figures — work.js publishes the beat's through
`WK_BEAT()`. scroll.js says why: a value read back off a moving element carries
the easing lag, and the front would separate from the edge it is welded to by
exactly that lag on every fast drag.

## Measured

`tools/probe-pxenv.js`, walking the beat at 1080:

| raw | envT | frontY | studio's top (measured) | weld | creep written | net drift |
|---|---|---|---|---|---|---|
| 0.25 | 270 | 810 | 1100 | **290.00** | 243 | −27 |
| 0.50 | 540 | 540 | 830 | **290.00** | 486 | −54 |
| 0.75 | 810 | 270 | 560 | **290.00** | 729 | −81 |
| 1.00 | 1080 | 0 | 290 | **290.00** | 972 | −108 |

The weld is exact on every step, and the derived studio top matches the measured
one to the hundredth. The frame is hidden at raw = 1, not at alpha 0 — the front
covers the viewport there, and waiting for alpha would let a dimmed frame surface
back through the fade instead of studio behind it.

The far end, `tools/probe-envhand.js`:

| envT | raw | alpha | studio's top | canvas |
|---|---|---|---|---|
| 1080 | 1.000 | 1.000 | 290 | block |
| 1188 | 1 | 0.628 | 182 | block |
| 1296 | 1 | 0.255 | 74 | block |
| 1361 | 1 | 0.031 | **9** | block |
| 1370 | 1 | **0** | 0 | **none** |

One boundary: alpha reaches 0, the canvas parks and studio's top lands on the
screen top at the same scroll. Nothing tuned to make them agree.

**Nothing upstream moved.** The hero against PLAN.md's own published table:
`--hero-dark` 0.620 and drift −240 at scroll 1200, −298 at 1490, `data-off` 1 —
exact. (The table's `--hero-zoom` column reads 0.940 and the file gives 0.9298;
that cell predates `HERO_ZOOM` going to 0.0702 and is stale in the plan, not in
the code.) The card opening still lands H = 928 with the centre pinned at 540 and
three 305s. Studio's focus ladder still sweeps its three beats — u 0.119 → 0.376
→ 0.633 → 0.890 → 1, index 0 → 1 → 1 → 2 — having moved with the splice rather
than needing to be re-dialled, which is what deriving `v0` from `STAGE_3` bought.

Document: 21904px at 1080 — up 483 from the splice move, then down 913 when the
beat's rate went from LANDED to 1.0.

Studio's ladder was re-checked after the rate change and still sweeps its three
beats. Its samples land on different values of u than before only because the
probe steps a fixed number of scroll px against a document 913 shorter; in STAGE
terms the ladder is untouched, which is what `envLen × envRate` coming out at
`envOpen` either way buys.

## Open

- **The census has not been re-run.** The turn already measures 125ms median
  scrubbing, and this adds a full-viewport shader pass to the beat *after* it.
  They do not overlap — the frame is formed and static before the front opens, and
  the ripple parks on `.is-cold` — but the number is not measured yet.
  `K.envAmt` is the live multiplier to measure against.
- **`K.envPar` is the one feel value.** 0.10 as asked; the hero's is 0.20.
- **`K.envZoom` 1.08** is the other. Free to move, unlike the hero's, because the
  crop guarantees no edge at any value ≥ 1.
