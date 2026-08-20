/* ============================================================================
   THE FOOTER — Figma `954:3008`, driven as ONE panel through THREE keyframes.

   The wrapper holds three 1080-tall `footer` frames at y 0, 1316 and 2632, and
   they are keyframes rather than sections: the same sky, the same plus field,
   the same HUD, in three states. `ref/faq-footer-plan.md` names the beats and
   this file is the mechanism.

     step 1   the plus field runs up fast and slows as the headline lands
     step 2   the headline goes tiny and blurs out; the HUD and the CTA come in
              from enlarged + blurred + invisible, unblur, shrink and SNAP
     step 3   the world rises and closes in, and the bar reveals under it

   NOTHING HERE IS TRACED. The plus field is a lattice from four numbers and the
   HUD is emitted from `ref/footer-hud.json`, which was extracted out of the node
   rather than typed — nineteen 1px rules, four 2x2 dot clusters, four labels.

   The trigger is the panel's own top edge read off `--sec2-y`, for the reason
   sections 4 and 5 both record: this panel is inside a `position: fixed` stage,
   so an IntersectionObserver reports the STAGE's intersection and not the
   panel's.
   ==========================================================================*/
(function () {
var root = document.getElementById('footCol');
if (!root) return;

var NS = 'http://www.w3.org/2000/svg';
function mk(t, a) {
  var e = document.createElementNS(NS, t);
  for (var k in a) e.setAttribute(k, a[k]);
  return e;
}

var W = 1920, H = 1080;

/* ---- the plus field -------------------------------------------------------
   1806x1196 at (-43, -58), a 6x6 union on a 200 x 170 pitch at #D9D9D9 and the
   frame at 0.40. Four numbers and a nested loop; the file's own 11 x 8 falls
   out of them, which is the check that the pitch is right. */
var PLUS = { x0: -43, y0: -58, px: 200, py: 170, cols: 11, rows: 8 };
var CROSS_D = 'M3.42871 2.57227H6V3.42871H3.42871V6H2.57129V3.42871H0V2.57227H2.57129V0H3.42871V2.57227Z';

var plus = mk('svg', { 'class': 'footer__plus', viewBox: '0 0 ' + W + ' ' + H,
                       preserveAspectRatio: 'none', 'aria-hidden': 'true' });
for (var r = 0; r < PLUS.rows; r++) {
  for (var c = 0; c < PLUS.cols; c++) {
    var g = mk('g', { transform: 'translate(' + (PLUS.x0 + c * PLUS.px) + ' ' +
                                 (PLUS.y0 + r * PLUS.py) + ')' });
    g.appendChild(mk('path', { d: CROSS_D }));
    plus.appendChild(g);
  }
}
root.insertBefore(plus, root.firstChild);

/* ---- the HUD --------------------------------------------------------------
   Extracted, not transcribed. Each entry is [x, y, w, h, opacity, strokeWidth];
   a zero w is a vertical and a zero h a horizontal. The half pixel is the same
   rule every construction on this page follows — a 1px stroke centred on an
   integer straddles two device columns and renders soft in both. */
var HUD_LINES = [[659.7,522.2,58.0,0.0,1,1.0],[742.7,522.2,27.0,0.0,1,1.0],[1152.7,522.2,27.0,0.0,1,1.0],[658.7,430.2,0.0,182.0,1,1.0],[669.7,430.2,0.0,24.0,1,1.0],[742.7,503.2,0.0,37.0,1,1.0],[1179.7,503.2,0.0,37.0,1,1.0],[717.7,510.2,0.0,24.0,1,1.0],[669.7,590.2,0.0,22.0,1,1.0],[1205.7,522.2,56.0,0.0,1,1.0],[1264.7,430.2,0.0,182.0,1,1.0],[1252.7,430.2,0.0,24.0,1,1.0],[1205.7,510.2,0.0,24.0,1,1.0],[1252.7,590.2,0.0,22.0,1,1.0],[962.7,702.7,0.0,43.0,1,1.0],[624.0,713.5,18.2,10.9,1,1.0],[1275.6,713.5,18.2,10.9,1,1.0],[624.0,340.9,18.2,10.9,1,1.0],[1275.6,340.9,18.2,10.9,1,1.0]];
var HUD_DOTS  = [[747.3,426.5,9.1],[747.3,608.7,9.1],[1166.4,426.5,9.2],[1166.4,608.7,9.2]];
var HUD_LABELS = [[823.7,337.0,"00./",0.7],[1067.7,337.0,"00./",0.7],[823.7,716.0,"00./",0.7],[1078.7,722.0,"00./",0.7]];

var hud = mk('svg', { 'class': 'footer__hud', id: 'footHud',
                      viewBox: '0 0 ' + W + ' ' + H,
                      preserveAspectRatio: 'none', 'aria-hidden': 'true' });
var hudGeo = mk('g', {});
/* FOUR OF THE NINETEEN ARE DIAGONAL. `Line 69/74/96/97` are 18.2 x 10.9 —
   both dimensions non-zero — and they are the reticle's corner ticks. Treated
   as horizontals (anything with w != 0) they came out as four stubby rules in
   the wrong places. The direction is symmetric about the HUD's own centre:
   sampled off Figma's render the slopes are +0.59 / -0.60 / -0.60 / +0.59, so
   a tick leans BACKSLASH when it is top-left or bottom-right and SLASH when it
   is top-right or bottom-left. */
var HUD_CX = 960, HUD_CY = 527;
HUD_LINES.forEach(function (L) {
  var x = L[0], y = L[1], w = L[2], h = L[3], op = L[4], sw = L[5];
  var d;
  if (w > 0.5 && h > 0.5) {
    var back = (x < HUD_CX) === (y < HUD_CY);
    d = back ? 'M' + x + ' ' + y + 'L' + (x + w) + ' ' + (y + h)
             : 'M' + x + ' ' + (y + h) + 'L' + (x + w) + ' ' + y;
  } else d = (w === 0)
    ? 'M' + (Math.round(x) + 0.5) + ' ' + y + 'V' + (y + h)
    : 'M' + x + ' ' + (Math.round(y) + 0.5) + 'H' + (x + w);
  hudGeo.appendChild(mk('path', { d: d, fill: 'none',
                                  'stroke-opacity': op, 'stroke-width': sw }));
});
HUD_DOTS.forEach(function (D) {
  /* the file builds each dot out of four 4.6px ellipses in a 2x2 — it is a
     PIXEL, so it is emitted as one square rather than four circles */
  hudGeo.appendChild(mk('rect', { 'class': 'dot', x: D[0], y: D[1],
                                  width: D[2], height: D[2] }));
});
HUD_LABELS.forEach(function (T) {
  var t = mk('text', { x: T[0], y: T[1] + 9, 'fill-opacity': T[3] });
  t.textContent = T[2];
  hudGeo.appendChild(t);
});
hud.appendChild(hudGeo);
root.appendChild(hud);

/* The sky's two rects live in footer.css — the base transform has to come from
   the stylesheet, not from `sky.style`, or the `is-planet` rule could never
   override it: an inline transform beats any selector. */

/* ---- the run --------------------------------------------------------------
   THERE ARE NO BEATS ANY MORE. The storyboard `962:5051` laid this out as
   three timed steps — the headline reveals halfway in; 200px of scroll after
   landing fires a 600ms swap that takes the headline out and brings the HUD and
   the CTA in; the planet rises 300ms later over 1200ms; the bar's copy reveals
   750ms into that. It was built, it worked, and it is gone by request: the
   panel now arrives in its FINAL state, straight out of the faq.

   What is left is two scroll-driven things, and u is the measure for both. u is
   the panel's OWN travel — 0 when its top is at the bottom of the screen, 1
   when it has come all the way in — and the span is its own 1080 rather than a
   viewport height, so it means the same thing on every window:

       u = (vh - top) / 1080

   which also makes u = 1 exactly the landed position, since at rest `top` is
   `vh - 1080`. That is what arms the hover.

   The two survivors:

     the field    scrubbed, and the brief is explicit about its shape
     the reveal   the bar's copy, which is a reveal and not a step — it wants to
                  play as you come to it rather than having finished off screen

   The three state classes are simply stamped on at init. See settle(). */
var K = window.FOOT_TUNE = window.FOOT_TUNE || {};
/* RETIRED: `reveal` 0.30. The bar's copy used to reveal 30% into the panel's
   own travel, on the way in. It is chained off the planet now — see land(). */
if (K.reveal   == null) K.reveal   = 0.30;
/* ms after the planet is released before the bar comes with it. 750 is the
   storyboard's own figure — 962:5051 puts the bar 750ms into a 1200ms rise,
   and that number is already recorded against `.footer__col.is-bar` in
   footer.css. Kept as a knob because it is the one beat here anybody will
   want to feel out rather than derive. */
if (K.barAfter == null) K.barAfter = 750;
/* the plus field's share of the panel's travel. 0.90 = it runs at nine tenths
   of everything around it and falls 10% of 1080 behind by the time the panel
   lands, which is the whole of the parallax: one lattice at a different depth
   to the plate it sits on. */
if (K.plusRate == null) K.plusRate = 0.90;
/* ms of scroll stillness before the HUD will answer a pointer — see bindZone() */
if (K.hudQuiet == null) K.hudQuiet = 120;
if (K.fieldTo == null) K.fieldTo = 0.50;   /* how far in the field comes to rest */
if (K.plusY   == null) K.plusY   = 300;    /* px the field starts below its rest */

var STAGE_Y = 4287;                  /* 3274 + the faq's own 1013 */
var PANEL_H = 1080;
var LANDED  = 0.60;                  /* the stage's speed, offerings.js:59 */
var offRoot = document.querySelector('.offerings');
var spacer  = document.querySelector('.footer');
function stageY() {
  /* offerings.js publishes this every frame alongside the CSS write. Reading
     it back with getComputedStyle forces a full style recalc, per reader, per
     frame — see the note at the top of offerings.js. */
  return (window.SEC2 && window.SEC2.y) || 0;
}

/* ---- THE HOLD -------------------------------------------------------------
   The frame comes all the way in, LANDS, and stays there; then 200px of scroll
   triggers the next step. The staying is the part that needs machinery: the
   stage is one moving element, so without a clamp those 200px would simply
   carry the panel on up and off the top of the screen.

   So the footer takes the same clamp section 3 takes. `offerings.js` applies
   exactly one hook — `window.WORK_PIN` — and work.js already owns it, so this
   COMPOSES with it rather than replacing it: whatever work.js returns for its
   own pin is passed through and only then floored at the footer's landing.
   Overwriting it would silently un-pin section 3's entire scrub.

   The floor is where the panel is landed — its bottom edge on the screen's
   bottom edge, `top = vh - 1080` — so `v = (vh - PANEL_H) - STAGE_Y`, read at
   call time because it moves with the window. */
/* THE FLOOR STAYS, THE HOLD DOES NOT.

   This used to exist to buy the 200px of scroll that fired the swap: the stage
   is one moving element, so without a clamp those 200px carried the panel
   straight on up and off the top of the screen. There is no swap any more, so
   there is nothing to hold for — but the clamp is kept as the guarantee that
   the panel can never ride PAST its landed position if the tail spacer is ever
   mis-sized. It costs one comparison a frame.

   It still COMPOSES with work.js rather than replacing it. `offerings.js`
   applies exactly one hook, `window.WORK_PIN`, and work.js already owns it, so
   whatever work.js returns for its own pin is passed through and only then
   floored. Overwriting it would silently un-pin section 3's entire scrub, and
   it would look like an unrelated bug three sections earlier. */
var prevPin = window.WORK_PIN;
window.WORK_PIN = function (v) {
  if (prevPin) v = prevPin(v);
  var floor = ((window.innerHeight || 1080) - PANEL_H) - STAGE_Y;
  return v < floor ? floor : v;
};

var revealed = false;

/* ---- where the page has to END --------------------------------------------
   This is the last section, so the document must stop when the panel has
   landed — its bottom edge on the screen's bottom edge — and it did not: the
   tail spacers were sized by hand for a layout two changes ago and left about
   4400px of scroll past the final state.

   THIS ONLY MEASURES. Two attempts at fixing it at runtime are why:

     1. Solving from a sample taken at scroll 0, which is where a load handler
        runs, uses the wrong branch of `--sec2-y` — above the section it tracks
        scroll 1:1 and only below it moves at LANDED — and lengthened the page
        by 7400px instead of trimming it.
     2. Gating that on a measured slope of -LANDED fixed the branch but not the
        PIN: work.js clamps the stage while section 3 scrubs, so there are two
        regions with slope -0.6 and extrapolating from the one BEFORE the pin
        undershoots by exactly the pin's length. It cut 3000px too many and the
        footer could no longer arrive at all.

   Both are the same mistake — deriving a global from a local sample. The
   spacer heights are static in CSS now, from the number this reports, and this
   stays as the check that they are still right. `FOOT.fit()` in the console. */
function fitSpacer() {
  var vh = innerHeight || 1080;
  var top = stageY() + STAGE_Y;
  var land = scrollY + (top - (vh - PANEL_H)) / LANDED;
  return { landingScroll: Math.round(land),
           documentShouldBe: Math.round(land + vh),
           documentIs: document.documentElement.scrollHeight,
           overshoot: Math.round(document.documentElement.scrollHeight - (land + vh)) };
}

/* ---- the field ------------------------------------------------------------
   The one scrubbed thing, and the brief is explicit about its shape: "as i'm
   going into it halfway, the pixel maps just come up fast and slow down
   exponentially", and "come to a stop by the time the text gets revealed". So
   it travels over the first half of the panel's own arrival, on a genuine
   exponential ease-out — 1 - 2^(-10p), which is nearly all of its distance in
   the first third and asymptotic after.

   K.fieldTo was K.arm, which was where beat 1 fired. The beat is gone; the
   distance the field runs over is not, so it keeps the number under its own
   name rather than borrowing a knob that no longer means anything. */
function field(u) {
  var p = Math.max(0, Math.min(1, u / K.fieldTo));
  var e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
  /* THE PARALLAX, AND IT COMPOSES WITH THE SETTLE ABOVE RATHER THAN REPLACING
     IT. The settle is step 1's authored beat — the field arrives fast and
     slows as the panel lands. This is a depth cue and a different thing: the
     lattice travels at `plusRate` of the panel's own travel for the whole
     arrival, so it is always that fraction behind and reads as sitting further
     back than the plate.

     `u` is the panel's travel over its own 1080, so `(1 - rate) * u * PANEL_H`
     IS the lag in px: 108 at 0.90 by the time it lands. Positive because
     `--f-plusy` goes into a translateY and behind means lower.

     It stops growing at u = 1 because u does. That is deliberate: the landed
     state is the one the HUD hover measures against and it has to be still. */
  var lag = (1 - K.plusRate) * Math.max(0, Math.min(1, u)) * PANEL_H;
  /* A CUSTOM PROPERTY, NOT `plus.style.transform`. The field also has to leave
     when the HUD arms, and an inline transform beats any selector — so the
     scrub publishes its offset and footer.css composes the two. */
  plus.style.setProperty('--f-plusy', ((1 - e) * K.plusY + lag).toFixed(1) + 'px');
}

/* ---- THE BEATS, RE-SEQUENCED ----------------------------------------------
   The storyboard `962:5051` laid this out as three timed steps. They were built
   and then removed by request, and the panel arrived in its final state. This
   is the middle position, asked for since: the panel arrives WEARING the HUD,
   and the world and the copy wait for it to land.

     on arrival   `is-swap` only — the HUD piece and the CTA, headline gone
     on landing   `is-planet` — the world rises, 1200ms, on the file's curve
     750ms later  `is-bar` + the text reveal, together

   THE LANDING IS `u = 1` AND THAT IS NOT A CHOSEN NUMBER. u is the panel's own
   travel over its own 1080, so u = 1 is exactly where its BOTTOM EDGE meets the
   bottom of the screen — at rest `top` is `vh - 1080`. It is the same instant
   the hover arms, and reusing it is why the two can never disagree about
   whether this panel has landed.

   `is-instant` kills every transition for the first two frames. Without it the
   sky's own 1200ms rise and the swap's 600ms cross both run once at load, 20000
   px away from anything anyone can see. Nothing to look at either way, but a
   1200ms animation on a 2050px plate during first paint is not free. */
function settle() {
  root.classList.add('is-instant', 'is-swap');
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { root.classList.remove('is-instant'); });
  });
}

/* Released on the frame the panel lands and latched, so a wheel that jitters
   across the boundary cannot re-fire a 1200ms transition. rewind() is the only
   thing that puts it back, and only once the panel is fully gone. */
var planeted = false, barT = 0;
function land() {
  if (planeted) return;
  planeted = true;
  root.classList.add('is-planet');
  /* THE BAR FOLLOWS THE PLANET, NOT THE SCROLL. It is 750ms into a rise, which
     is a relationship between two beats and not a position on the page — so it
     is a timer, and it is the one timer in this file. Scrubbing it would make
     the copy arrive at whatever moment the wheel happened to reach, which is
     the thing that made the old blur read as random. */
  barT = setTimeout(function () {
    barT = 0;
    root.classList.add('is-bar');
    reveal();
    /* AND ONLY NOW IS THE INSTRUMENT ANSWERABLE. See bindZone(). */
    READY = true;
  }, K.barAfter);
}

function reveal() {
  if (revealed) return;
  revealed = true;
  if (window.TRFB && window.TRFB.run) window.TRFB.run(true);
}

/* Fully gone puts the reveal back, so coming down a second time plays it again
   — the same rule sections 4 and 5 follow. The three state classes do NOT come
   off with it: the final state is now the only state. */
function rewind() {
  if (!revealed && !planeted) return;
  revealed = false;
  if (window.TRFB && window.TRFB.run) window.TRFB.run(false);
  /* AND THE TWO STAGED BEATS, so coming down a second time plays the whole
     sequence again rather than finding the world already up. The timer has to
     be cleared as well as the classes: leaving it armed lets a bar fire onto a
     panel that has already left. */
  if (barT) { clearTimeout(barT); barT = 0; }
  planeted = false; READY = false;
  root.classList.remove('is-planet', 'is-bar');
  HUD.live = false;
  setZone(false);
}

/* ---- THE HOVER STATE — demon.md §4.1, BOUND ONCE --------------------------
   `963:5497` is a red 10% frame named `hover state 1 star trigger area`:
   726 x 351 at (597, 352), whose centre (960, 527.5) is the HUD's own centre
   (960, 527) to the half pixel. Entering it arms the instrument — the starfield
   arrives, the plate curves through the lens, and everything else leaves.
   Hovering the CTA inside it kicks the field to warp and over-drives the glass.

   THE CTA IS A CHILD OF THE ZONE and that is not a layout preference. As a
   sibling it fires `pointerleave` on the zone the moment the cursor crosses
   onto the button, collapsing the HUD exactly as you go to click it.

   BOUND ONCE, HERE. demon.md binds the CTA twice — once in the lens, once in
   the starfield — and the two modules then ease private copies of the same
   boolean off the same DOM events. It works, and it is still a shared signal
   crossing a module boundary through the DOM. This owns the booleans; both
   renderers read them and ease their own scalars, because they want different
   taus. */
var HUD = { zone: false, cta: false, live: false, aimX: 0, aimY: 0 };
/* set at the end of the arrival chain, cleared by rewind() — see bindZone() */
var READY = false;
/* stamped by a listener rather than read off SY, because what matters is when
   the last scroll EVENT arrived, not where the eased value has got to. */
var lastScroll = 0;
addEventListener('scroll', function () { lastScroll = performance.now(); },
                 { passive: true });
var zoneEl = document.getElementById('footZone');
var ctaEl  = document.getElementById('footCta');

function bindHot(el, set) {
  if (!el) return;
  el.addEventListener('pointerenter', function () { set(true); });
  el.addEventListener('pointerleave', function () { set(false); });
  /* focus and blur do NOT bubble, hence capture — which is what makes tabbing
     onto the CTA arm the HUD from the zone's own listener, and is why
     `.ftr-hud .footer__bar { pointer-events: none }` has to exist. */
  el.addEventListener('focus', function () { set(true); }, true);
  el.addEventListener('blur',  function () { set(false); }, true);
}

/* The yaw target, normalised about the panel's centre and clamped at the
   source. Nothing is welded to the raw pointer: the renderers chase this with
   a damped follow so the instrument leads the cursor and settles, the way a
   heavy gimbal does. */
function aim(e) {
  var r = root.getBoundingClientRect();
  if (!r.width || !r.height) return;
  HUD.aimX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width  - 0.5) * 2));
  HUD.aimY = Math.max(-1, Math.min(1, ((e.clientY - r.top)  / r.height - 0.5) * 2));
}

function setZone(v) {
  if (!HUD.live || !READY) v = false;
  if (HUD.zone === v) return;
  HUD.zone = v;
  /* on <html>, not on the panel: the two canvases are SIBLINGS of the panel
     (they have to be, to escape its 1920 clip), and a sibling combinator only
     reaches forward — the starfield sits before it. */
  document.documentElement.classList.toggle('ftr-hud', v);
  if (v) {
    /* the pointermove handler only exists while the HUD is open. A move
       listener over a 1920x1080 box is not something to leave armed for the
       other 21000px of this document. */
    root.addEventListener('pointermove', aim, { passive: true });
    if (window.FTR_STARS) window.FTR_STARS.wake();
    if (window.FTR_LENS)  window.FTR_LENS.wake();
  } else {
    root.removeEventListener('pointermove', aim);
    setCta(false);
  }
}

function setCta(v) {
  if (!HUD.zone) v = false;
  if (HUD.cta === v) return;
  HUD.cta = v;
  document.documentElement.classList.toggle('ftr-warp', v);
}

/* ---- ARMING THE ZONE TAKES INTENT ----------------------------------------
   `pointerenter` is not intent. It fires whenever the pointer and the element
   stop overlapping or start, and the element moving is enough — so scrolling
   the footer up under a parked cursor entered the zone and threw the whole
   instrument open with nobody having done anything. Landing the panel with the
   mouse anywhere near the middle of the screen did it every time.

   Three conditions, and all of them have to hold:

     READY   the arrival has RUN, not merely landed. `HUD.live` goes true the
             frame the panel's bottom meets the screen's bottom, which is a
             third of a second before the world has risen and the copy is in.
             This is set at the end of land()'s chain instead.
     quiet   no scroll for K.hudQuiet ms. The page is not moving, so nothing can
             arrive under the pointer.
     intent  a pointermove with real displacement while inside. A parked cursor
             never produces one, however much scrolls past underneath it.

   `pointerenter` now only records that the pointer is inside; it cannot arm.
   The first genuine move after the page settles is what opens the HUD, which
   is what a person does anyway and what a scroll can never fake.

   FOCUS STILL ARMS DIRECTLY, once READY. Tabbing onto the CTA IS intent by
   definition and there is no pointer to move. Capture phase, as before — focus
   and blur do not bubble. */
var inZone = false, lastPt = null;

function armable() {
  return READY && (performance.now() - lastScroll) > K.hudQuiet;
}

function bindZone(el) {
  if (!el) return;
  el.addEventListener('pointerenter', function (e) {
    inZone = true; lastPt = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  el.addEventListener('pointerleave', function () {
    inZone = false; lastPt = null; setZone(false);
  }, { passive: true });
  el.addEventListener('pointermove', function (e) {
    inZone = true;
    var p = lastPt; lastPt = { x: e.clientX, y: e.clientY };
    if (!p) return;
    /* MANHATTAN, AND A FLOOR OF 2px. A trackpad resting under a finger emits
       sub-pixel moves; those are not somebody looking at the footer. */
    if (Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) < 2) return;
    if (!armable()) return;
    setZone(true);
  }, { passive: true });
  el.addEventListener('focus', function () { if (READY) setZone(true); }, true);
  el.addEventListener('blur',  function () { setZone(false); }, true);
}

bindZone(zoneEl);
/* The CTA keeps the plain binding: setCta() already refuses unless HUD.zone is
   open, so it cannot be reached without the zone having been armed on intent
   first. There is no second hole to close here. */
bindHot(ctaEl,  setCta);

/* NEAR, with the promotion's own hysteresis. See the block at the bottom of
   footer.css for what it gates and why the two thresholds differ: `top` is the
   panel's top edge in viewport coordinates, so `top <= 2.5 * vh` is 1.5
   viewports of lead before it starts moving at `top == vh`, and it is not given
   back until 3.5. Held in a variable rather than read off the class, because
   classList.contains in the scroll path is a style read. */
var near = false;

function frame() {
  var v = stageY(), vh = window.innerHeight || 1080;
  var top = v + STAGE_Y;
  var u = Math.max(0, Math.min(1, (vh - top) / PANEL_H));
  root.style.setProperty('--f-u', u.toFixed(4));

  /* one class write per crossing, not per frame */
  var want = near ? top <= vh * 3.5 : top <= vh * 2.5;
  if (want !== near) { near = want; root.classList.toggle('is-near', near); }

  field(u);
  if (top >= vh) rewind();

  /* THE HOVER ARMS WHEN THE PANEL IS IN, and u is the panel's own travel, so
     u = 1 IS landed on every window: at rest `top` is `vh - 1080`, which puts
     `(vh - top) / 1080` at exactly 1. It used to hang off the `is-bar` beat,
     and that beat no longer exists. */
  var live = u >= 0.999;
  /* ONE THRESHOLD FOR BOTH. The hover arming and the world's release are the
     same event described twice, so they read the same number. */
  if (live) land();
  if (HUD.live !== live) {
    HUD.live = live;
    if (!live) setZone(false);
  }
}

/* ONE DRIVER, NOT TWO. SY already runs this every frame while the page is
   moving — a scroll event kicks its loop — so a native scroll listener beside
   it ran the whole handler a second and third time per frame at trackpad
   rates. The listener stays as the fallback for a page without scroll.js. */
if (window.SY && window.SY.sub) window.SY.sub(frame);
else addEventListener('scroll', frame, { passive: true });
addEventListener('resize', frame, { passive: true });
settle();
field(0);
frame();

/* the usual debug hook, the shape every module here has */
window.FOOT = {
  /* the hover state, read by ftrstars.js and ftrlens.js every frame they run */
  hud: HUD,
  state: function () {
    var v = stageY();
    return { u: +(getComputedStyle(root).getPropertyValue('--f-u') || 0),
             top: +(v + STAGE_Y).toFixed(1),
             near: near,
             revealed: revealed,
             swap: root.classList.contains('is-swap'),
             planet: root.classList.contains('is-planet'),
             bar: root.classList.contains('is-bar'),
             hudLines: hud.querySelectorAll('path').length,
             hudDots: hud.querySelectorAll('rect.dot').length,
             plusMarks: plus.querySelectorAll('path').length,
             zone: HUD.zone, cta: HUD.cta, live: HUD.live,
             lens: window.FTR_LENS && window.FTR_LENS.state(),
             stars: window.FTR_STARS && window.FTR_STARS.state() };
  },
  /* replay the bar's reveal, which is all that is left to replay */
  redo: function () { rewind(); reveal(); },
  fit : fitSpacer,
  tune: function (o) { for (var k in o) K[k] = o[k]; frame(); }
};
})();
