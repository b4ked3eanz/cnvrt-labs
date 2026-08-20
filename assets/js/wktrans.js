/* ============================================ WORK -> PRICING, REBUILT ======
   Figma 990:4328. The storyboard, the five beats and the arithmetic of the zoom
   are all in assets/css/wktrans.css — read that first. This file owns the state
   machine and the two things that cannot be CSS: the trigger, and the zoom's
   counter-scale.

   ======================================================= A TRIGGER, NOT A SCRUB

   The brief asks for the shader transition to "behave exactly how hero and
   work+offerings section behave" — derived from SY every frame, geometry cached,
   parked outside its own band, no clock of its own. Beats 2 to 4 are then
   stated in milliseconds: 1400, a 400 wait, 999.

   Those are not in conflict, and the resolution is already in work.js. Its
   device entrance carries the note "A TRIGGER, not a scrub: the piece arrives
   zoomed and turned, and once the section is genuinely on screen it rights
   itself on its own clock". This is the same shape: WHEN it starts is pure
   scroll geometry, and it is latched so a jittery wheel cannot re-fire it; what
   happens after that is a sequence with its own timers, and scrolling during it
   changes nothing.

   The distinction matters because of a bug PICKUP-FIN.md records. `.wcons`'s
   draw-on glow came off on a ~3s clock, so it faded at whatever scroll the
   reader had reached and landed somewhere different at every scrolling speed —
   the long-standing "random blur changing intensity". That is what a clock does
   when it is left driving something scroll-derived. Here the clock drives only
   the sequence, the sequence is latched, and nothing scroll-derived reads it
   except the one gate at the end.

   THE PIN HOLDS WHILE IT PLAYS. 1400 + 400 + 999 is 2799ms, and work.js's
   `K.exit` is 3.60 viewport heights — 3888px at 1080, which is about 3.1s at a
   normal ~1250 px/s. That budget was already sized for a timed sequence of
   almost exactly this length; the note beside the knob says so. So the beat
   fits inside the band it is triggered in, and the envelope after it cannot
   open early.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  if (!root.hasAttribute('data-tr')) return;

  var col    = document.getElementById('wkCol');
  var screenEl = document.getElementById('wkScreen');
  var devEl  = document.getElementById('wkDev');
  var seedEl = document.getElementById('wkSeed');
  if (!col || !screenEl || !devEl) return;

  var K = window.WKT_TUNE = window.WKT_TUNE || {};
  function knob(k, v) { if (K[k] == null) K[k] = v; }

  /* 9381/2147, 5527.2/1265 and 4076.6/933 — the monitor, the glow and the
     screen mask across 990:3230 -> 990:3167. Three independent measurements of
     one number. */
  knob('zoom', 4.36934);
  /* The fixed point, solved from all three: (964.5, 464.5) in the 1927 x 1080
     frame. 964.5 is the frame's own middle; 464.5 is the monitor's centre,
     -98 + 1125/2. `.work__dev` already carries transform-origin 50% 241.42px
     for the entrance settle (work.css:468), and that origin is not this one, so
     rather than fight it the difference is paid as a translate — see zoomTo(). */
  knob('originY', 464.5);
  knob('devOriginY', 241.42);     /* work.css:468, the entrance's own */
  knob('zoomMs', 1400);           /* 990:4331 */
  knob('popWait', 400);           /* 990:4335 */
  /* THE EXIT IS NOT THE ENTRY'S 999 REVERSED. cubic-bezier(0,1,0,1) is at 0.5
     by 6% of its duration and settles for the rest — played backwards that is a
     long, near-motionless tail with the cards almost home, which reads as the
     page hanging rather than as a retraction. The way out is its own short
     symmetric move, and the same number is what a re-fire mid-reverse uses so
     both directions of an interrupted scrub run at one speed. */
  knob('popBackMs', 460);
  /* BEAT 1B — THE GLOW DIES FIRST, AND IT IS ITS OWN STEP.

     Asked for in exactly those terms: "can we just have another step of the
     animation where the glow fully fades out, and dies and then the mask and
     monitor device size increase happens".

     It is the right shape and not just a workaround. The bloom plates are
     SCREEN and plus-lighter and they are sized to sit around a television; the
     zoom takes them to 4.37x, where they stop being a halo and become a veil
     over the whole viewport. Every attempt to cancel that DURING the zoom is a
     curve fight — the plates' light grows with their area while any ramp tied
     to the scale comes off in one dimension, and measured, even a 1/s^2 falloff
     left the top-left corner 11% over its settled value in the middle of the
     move. Taking the light out BEFORE anything scales removes the fight
     entirely: at the first frame of the zoom there is no bloom left to grow.

     Its own step also gives the beat a reading. The screen has just changed to
     the photograph (beat 1); the light in the room dies; then the whole piece
     opens up. That is a sequence rather than three things happening at once. */
  knob('glowMs', 900);
  knob('pineAt', 0.55);           /* relP at which beat 1 hands the CRT over */

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------- the curve ----
     cubic-bezier(1,0,0,1), from 990:4331. Solved here because this is no longer
     a CSS transition — see the counter-scale note in wktrans.css. Newton on x
     with a bisection fallback, the same shape work.js uses for devBez and the
     same one Chrome's own solver uses.

     This curve is worth looking at before touching it: x1 = 1 and x2 = 0 put
     both control points at the far ends, so it is almost flat for the first
     third, crosses very fast, and settles almost flat again. Most of the zoom
     happens in the middle ~400ms of the 1400. */
  function bez(p1x, p1y, p2x, p2y) {
    function A(a, b) { return 1 - 3 * b + 3 * a; }
    function B(a, b) { return 3 * b - 6 * a; }
    function C(a) { return 3 * a; }
    function calc(t, a, b) { return ((A(a, b) * t + B(a, b)) * t + C(a)) * t; }
    function slope(t, a, b) { return 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a); }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x, i, d;
      for (i = 0; i < 8; i++) {
        d = slope(t, p1x, p2x);
        if (Math.abs(d) < 1e-6) break;
        var e = calc(t, p1x, p2x) - x;
        if (Math.abs(e) < 1e-7) return calc(t, p1y, p2y);
        t -= e / d;
      }
      var lo = 0, hi = 1; t = x;
      for (i = 0; i < 24; i++) {
        var v = calc(t, p1x, p2x);
        if (Math.abs(v - x) < 1e-7) break;
        if (v > x) hi = t; else lo = t;
        t = (lo + hi) / 2;
      }
      return calc(t, p1y, p2y);
    };
  }
  var EASE_ZOOM = bez(1, 0, 0, 1);

  /* ------------------------------------------------------------ the pine ---
     990:3187, the same photograph the pricing frame uses. Two copies of one
     asset in one place — see the `.wkt-pine` note in wktrans.css for why that
     is what makes beat 3 invisible.

     Inside the CRT it is a child of `.work__screen`, so the clip-path already
     on that element is the crop. Nothing here masks anything. */
  var pine = document.createElement('img');
  pine.className = 'wkt-pine';
  pine.src = 'assets/img/pricing-bg.webp';
  pine.alt = '';
  pine.setAttribute('aria-hidden', 'true');
  /* ABOVE `#wkPic` AND `#wkWipe`, not beneath them.

     Beat 1 leaves the picture on work.js's seventh SLIDE, inside #wkPic, which
     is a child of the screen — so it scales with the zoom, and this copy is the
     one that must not. Underneath, it would spend the whole beat hidden behind
     a slide growing 4.37x. Over them it simply covers them, and because the two
     show the identical crop at scale 1 the frame it appears on cannot be seen.

     After the wipe rather than before it for the same reason: the strips are
     the other thing in that box carrying the photograph. */
  var wipeAnchor = document.getElementById('wkWipe');
  if (wipeAnchor && wipeAnchor.nextSibling) screenEl.insertBefore(pine, wipeAnchor.nextSibling);
  else screenEl.appendChild(pine);

  /* ------------------------------------------------------- the pricing frame
     990:3194 / 990:3224. Built rather than authored, because every piece of it
     already exists: the photograph is the same element as above, the card stack
     is #pxStack where wkexit.js left it, and the plus lattice is the section's
     own. */
  var frame = document.createElement('div');
  frame.className = 'wkt__frame';
  frame.setAttribute('aria-hidden', 'true');

  var bg = document.createElement('img');
  bg.className = 'wkt-pine';
  bg.src = 'assets/img/pricing-bg.webp';
  bg.alt = '';
  frame.appendChild(bg);

  var plus = document.createElement('i');
  plus.className = 'wkt__plus';
  frame.appendChild(plus);

  var stack = document.getElementById('pxStack');
  if (stack) frame.appendChild(stack);
  col.appendChild(frame);

  /* ------------------------------------------------------------- fitPine ---
     ONE FUNCTION FOR BOTH COPIES, and that is the whole point of it.

     The two started as a percentage rule for the frame's copy and a set of
     literals off the file for the CRT's, and they disagreed by nine pixels in x
     — the file's frame is 1927 wide and this column is 1920, so 2391.6px and
     124.11% are not the same number. Nine pixels is nothing anywhere else on
     this page and is a visible slip on the one frame the two swap, which is the
     frame the whole beat is built to make invisible.

     Ratios rather than pixels, so it also survives a stage of any width:

         x  -232 / 1927      w  2391.6 / 1927
         y   -61 / 1080      h  1338.2 / 1080

     The CRT's copy is the same rectangle expressed in `.work__screen`'s own
     coordinates — that element is `left: 50%` with a translate of
     -933/2 + .5, so its left edge sits at (W - 933) / 2 + .5 and its top at
     163. Subtracting that origin is all the difference between them. */
  var FW = 1927, FH = 1080;             /* 990:4328's own frame */
  /* (-232, -61) AND NOT (-231, -76), AND THE FILE SAYS BOTH.

     990:3187 — the photograph revealed at the END of the zoom — is at
     (-231, -76). 990:3222 and 990:3225 — the same photograph as the pricing
     frame's background, in the two frames that follow — are both at
     (-232, -61). Fifteen pixels apart, in a beat whose entire purpose is that
     the two are indistinguishable on the frame they swap.

     Two frames agree against one, and the pricing placement is the one that
     PERSISTS: it is on screen for the rest of the section while the zoom's end
     state exists for a single frame. So -61 wins, and the zoom simply reveals
     the photograph where pricing already keeps it. */
  var PX = -232, PY = -61, PW = 2391.6, PH = 1338.2;
  function fitPine() {
    var W = col.clientWidth || 1920, H = col.clientHeight || 1080;
    var x = PX / FW * W, y = PY / FH * H;
    var w = PW / FW * W, h = PH / FH * H;

    bg.style.left = x.toFixed(2) + 'px';
    bg.style.top = y.toFixed(2) + 'px';
    bg.style.width = w.toFixed(2) + 'px';
    bg.style.height = h.toFixed(2) + 'px';

    var sx = (W - 933) / 2 + 0.5, sy = 163;

    /* AND THE SEVENTH SLIDE, from the same four numbers. work.js builds it
       (see PINE_I there) and the strip wipe reveals it during beat 1; this
       gives it the photograph as a BACKGROUND framed exactly as the <img>
       above is framed, so the crop the bands uncover and the crop the zoom
       starts from are the same picture. Two elements because they need
       different things — the slide is what `rollPair` can read, the img is what
       can be counter-scaled — but one set of numbers, so they cannot drift. */
    var slide = document.querySelector('.wkt__slide');
    if (slide) {
      slide.style.backgroundImage = 'url(assets/img/pricing-bg.webp)';
      slide.style.backgroundRepeat = 'no-repeat';
      slide.style.backgroundSize = w.toFixed(2) + 'px ' + h.toFixed(2) + 'px';
      slide.style.backgroundPosition =
        (x - sx).toFixed(2) + 'px ' + (y - sy).toFixed(2) + 'px';
    }

    pine.style.left = (x - sx).toFixed(2) + 'px';
    pine.style.top = (y - sy).toFixed(2) + 'px';
    pine.style.width = w.toFixed(2) + 'px';
    pine.style.height = h.toFixed(2) + 'px';
    /* the zoom's fixed point (964.5, 464.5), inside this image's box */
    pine.style.transformOrigin =
      (964.5 / FW * W - x).toFixed(2) + 'px ' + (K.originY / FH * H - y).toFixed(2) + 'px';
  }
  fitPine();
  addEventListener('resize', fitPine, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPine);

  /* ------------------------------------------------------- the state machine
     One forward path and one way back. `phase` is the only state, and every
     class on the column is derived from it so the DOM cannot disagree with it.

       0 IDLE    before the trigger
       1 PINE    beat 1 — the CRT is showing the photograph, cropped
       2 ZOOM    beat 2 — 1400ms, script-driven
       3 PRICED  beat 3 — the switch. Instant, on the frame the ease ends
       4 POP     beat 4 — the class is on; CSS owns the 400 + 999
       5 DONE    beat 5 — the envelope is allowed to open

     AND TWO MORE FOR THE WAY BACK, because "reversing" is a STATE and not a
     flag. The beat used to hard-reset on the way up — `rewind()` cancelled the
     rAF, unzoomed and set phase 0 — so scrolling back up snapped.

       6 UNPOP   the cards and the plus retract. Still priced: the frame is up.
       7 UNZOOM  the switch has gone back to the device and the zoom runs 4.37 -> 1

     Making them phases rather than a `reversing` boolean is what lets the
     reverse be interrupted. Scroll back down during 6 and the machine goes to 4
     with the cards where they are; during 7 and it goes to 2 with the zoom
     picked up from the scale it had reached. A flag would have needed the
     forward path to ask "am I already running?" in three places, which is
     exactly the shape that ends with two sequences in flight at once. */
  var phase = 0, raf = 0;
  /* the scroll position at which the pop landed. work.js rebases the envelope
     on it so the shader always starts from the bottom — see the note there. */
  var doneY = 0;
  /* every timer this machine owns, so either direction can cancel the other's */
  var popTimer = 0, backTimer = 0;
  /* WHERE THE BEAT SETTLED, AND IT IS THE UNDO BOUNDARY.

     Not the same thing as `doneY`, which work.js reads as the envelope's origin
     and which has to clear the moment the machine leaves phase 5. This one has
     to OUTLIVE the reverse, because it is the threshold the reverse is measured
     against — clearing it mid-flight would move the boundary out from under the
     reader and the beat would re-fire on the next frame.

     It exists because the trigger and the landing are not the same place. The
     beat fires at relEnd and then plays on a clock while the reader keeps
     scrolling, so it settles hundreds or thousands of pixels further down. With
     one threshold at relEnd, scrolling up out of a settled pricing frame did
     nothing at all until the reader had wound all the way back to the release
     band — which is the "if im in a settled pricing section, it should quickly
     switch back ... and then trigger the reverse" this fixes. */
  var landY = 0;
  /* THE BEAT HAS BEEN SCRUBBED and has not settled at either end since. It is
     what selects the delay-free transitions in the CSS — see `.is-wkt-back`
     there. Not simply `phase 6 or 7`: re-firing forward out of 6 has to keep
     them, or the cards pick the ENTRY transition back up and hang for its 400ms
     delay before moving. Cleared only on arriving at 0 or 5. */
  var scrubbed = false;

  function setPhase(p) {
    if (p === phase) return;
    phase = p;
    /* EXACTLY 5, not `>= 5`. 6 and 7 are the way back, and `done()` is what
       holds work.js's envelope shut — reading them as done would leave the
       shader eating while the beat was retracting underneath it. */
    if (p === 5) {
      if (!doneY) doneY = window.SY ? window.SY.y : window.scrollY;
      if (!landY) landY = doneY;
    } else doneY = 0;
    if (p === 0 || p === 5) scrubbed = false;
    col.classList.toggle('is-wkt-pine',   p >= 1);
    col.classList.toggle('is-wkt-zoom',   p === 2 || p === 7);
    col.classList.toggle('is-wkt-priced', p >= 3 && p <= 6);
    col.classList.toggle('is-wkt-pop',    p === 4 || p === 5);
    col.classList.toggle('is-wkt-back',   scrubbed);
  }

  /* THE ZOOM, WRITTEN AS ONE PAIR ON ONE FRAME.

     `.work__dev`'s own transform-origin is 241.42px down its box and the beat's
     fixed point is 464.5, so scaling about the element's origin puts the piece
     in the wrong place by (O - P)(1 - s). Paid as a translate rather than by
     rewriting transform-origin, because that property is the entrance settle's
     and this beat has no business owning it.

     The photograph takes the exact reciprocal, about a point inside its own box
     that coincides with the same fixed point (transform-origin in the CSS). Two
     scales about one point, s and 1/s, are an exact identity — which a pair of
     CSS transitions on the same easing is NOT. */
  var OFF = 0;
  function zoomTo(s) {
    var W = col.clientWidth || 1920, H = col.clientHeight || 1080;
    /* X TOO, AND IT IS NOT ZERO. `.work__dev`'s origin is `50%` — the column's
       middle, 960 — while the beat's fixed point is 964.5 in a 1927-wide frame,
       which is 960.99 here. Half a pixel of design space, multiplied by (1 - s)
       with s at 4.37, is 3.4px of error: measured, the CRT's photograph landed
       at x -226.8 against the pricing frame's -230.2 on the frame they swap. */
    var tx = (964.5 / FW * W - W / 2) * (1 - s);
    var ty = (K.originY / FH * H - K.devOriginY) * (1 - s);
    devEl.style.transform =
      'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + s.toFixed(5) + ')';
    screenEl.style.setProperty('--wkt-unzoom', (1 / s).toFixed(6));
    /* THE BLOOM GOES OUT WITH THE ZOOM, AND WITHOUT THIS THE SWITCH IS A JUMP.

       `.work__glow` and `.work__sglow` are SCREEN and plus-lighter plates sized
       to sit around a television. Scaled 4.37x they stop being a bloom and
       become a veil over the whole viewport: measured against Figma's own
       990:3166 at the end of the zoom, every sample was lifted +21 to +57 on
       all three channels, strongest in the darks — the signature of an additive
       blend. The sky read (102,110,164) where the file has (56,68,133).

       That is not just wrong on its own, it breaks beat 3. The pricing frame
       has no bloom, and `.work__lens` is hidden on the frame of the switch —
       so a picture carrying +50 of lift is replaced by the same picture without
       it, and "no visual cuts" becomes a visible pop of about fifty levels.

       Tied to the ZOOM'S OWN eased progress rather than to a clock, so it is
       exactly 0 on the frame the ease lands, which is the frame that swaps.

       AND IT IS NOT LINEAR IN s, BECAUSE THE LIGHT IS NOT. This was
       `1 - (s-1)/(S-1)` — the zoom's own progress, straight — and it produced
       the reported "sudden glow boost and then it comes here". Measured, mean
       RGB of the top-left 300x190 of the viewport across the beat:

           k     s        old bloom   corner
           0.02  1.00     1.000        21
           0.30  1.13     0.961        27
           0.42  1.37     0.890        69
           0.48  1.66     0.806       152     <- peak, and 1.9x the end state
           0.52  2.34     0.604       115
           0.58  3.83     0.160       100
           0.98  4.37     0.001        81     <- the pricing frame, settled

       A plate's contribution to a fixed patch of screen is its opacity times
       the fraction of that patch it covers, and coverage grows as s SQUARED
       while the old ramp came off as s. At s = 1.66 the plates already spanned
       2.75x their area at 80% strength, which is the spike: the halo stopped
       being a bloom around a television and became a veil over the viewport, on
       the way to being taken off.

       So hold the plate's INTEGRATED light where it started — opacity 1/s^2 —
       and take that to zero on the zoom's own progress so it still lands
       exactly on 0 at s = S. At s = 1 it is exactly 1, so the beat opens
       continuous with the frame before it. */
    OFF = s;
  }
  function unzoom() {
    devEl.style.transform = '';
    screenEl.style.removeProperty('--wkt-unzoom');
    bloomV = 1;
    col.style.removeProperty('--wkt-bloom');
    OFF = 0;
  }

  /* ------------------------------------------------------- THE ZOOM CLOCK ---
     ONE DRIVER, TWO DIRECTIONS, AND IT ALWAYS STARTS FROM WHERE THE PIECE IS.

     It used to run 1 -> K.zoom off a fixed t0, which is all a one-way beat
     needs. Reversing it means the same clock has to be able to start at 2.8 and
     end at 1, and — because the reader can turn round again mid-flight — to
     start at 2.8 and end at 4.37.

     THE DURATION IS SCALED BY THE DISTANCE LEFT. A full run is K.zoomMs, the
     file's 1400; an interruption at 2.8 travelling back to 1 gets the fraction
     of it that distance is worth. Without that, a reversal one frame after the
     trigger takes the same 1400ms as the whole move and reads as a stall.

     The EASE is still 990:4331's cubic-bezier(1,0,0,1), applied to the REMAINING
     span. A run that is never interrupted is therefore the file's curve exactly;
     an interrupted one is a new ease over what is left, which is what
     interruptible means. */
  /* ---------------------------------------------------------- THE GLOW -----
     Its own clock, its own rAF, and it never overlaps the zoom's — beat 1b runs
     to completion and only then hands over. `bloomV` is the single owner of
     --wkt-bloom; zoomTo() used to write it on the scale's progress and no
     longer touches it, which is the whole point of the step.

     Removed rather than parked at 1 when the beat is idle, so `.work__glow`'s
     own opacity rule is the resting state and there is no second copy of it
     here to drift. */
  var bloomV = 1, gFrom = 1, gTo = 1, gMs = 0, gT0 = 0, gEnd = null, gRaf = 0;

  function setBloom(v) {
    bloomV = v;
    if (v >= 1) col.style.removeProperty('--wkt-bloom');
    else col.style.setProperty('--wkt-bloom', v.toFixed(4));
  }
  function gTick(now) {
    gRaf = 0;
    var k = gMs > 0 ? (now - gT0) / gMs : 1;
    if (k >= 1) {
      setBloom(gTo);
      var f = gEnd; gEnd = null;
      if (f) f();
      return;
    }
    /* SMOOTHERSTEP, both ends, and it replaced an ease-out cubic that read as
       abrupt. Ease-out leaves at full speed from the first frame, so however
       long the step is the light appears to be SWITCHED and then to trail —
       the departure is the part you notice and it had no ramp at all. This one
       has zero first and second derivative at both ends, so the bloom starts
       dying imperceptibly, spends its speed in the middle and settles into
       nothing rather than arriving at it. */
    var e = k * k * k * (k * (k * 6 - 15) + 10);
    setBloom(gFrom + (gTo - gFrom) * e);
    gRaf = requestAnimationFrame(gTick);
  }
  function glowTo(to, then) {
    if (gRaf) { cancelAnimationFrame(gRaf); gRaf = 0; }
    /* the construction and the copy fade on the same clock — see the
       `#wkCons` rule in wktrans.css, which reads this */
    col.style.setProperty('--wkt-glow-ms', K.glowMs + 'ms');
    gFrom = bloomV; gTo = to;
    /* scaled by the distance left, so an interrupted step does not take the
       full 420ms to travel the little that is left of it */
    gMs = K.glowMs * Math.abs(to - gFrom);
    gT0 = performance.now();
    gEnd = then;
    if (gMs <= 8) { setBloom(to); if (then) then(); return; }
    gRaf = requestAnimationFrame(gTick);
  }

  var zFrom = 1, zTo = 1, zMs = 0, zT0 = 0, zEnd = null;

  function runZoom(to, then) {
    zFrom = OFF || 1;
    zTo = to;
    zMs = K.zoomMs * Math.abs(to - zFrom) / (K.zoom - 1);
    zT0 = performance.now();
    zEnd = then;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    raf = 0;
    if (phase !== 2 && phase !== 7) return;
    var k = zMs > 0 ? (now - zT0) / zMs : 1;
    if (k >= 1) {
      zoomTo(zTo);
      var f = zEnd; zEnd = null;
      if (f) f();
      return;
    }
    zoomTo(zFrom + (zTo - zFrom) * EASE_ZOOM(k));
    raf = requestAnimationFrame(tick);
  }

  /* THE LANDING OF THE FORWARD ZOOM. Called from the clock rather than written
     into it, so the reverse can share the driver. */
  function landForward() {
    /* "right after this ease is done, instantly it switches to pricing
       section, with no visual cuts" — 990:4331. On the SAME frame, so there is
       never one with the device gone and the frame not yet up, or both. */
    setPhase(3);
    /* and the pop's own clock starts from the switch, not from the trigger.
       The 400 is a delay on the CSS transition, so all that is needed here is
       the class; putting the wait in a setTimeout as well would double it. */
    setPhase(4);
    armPop(scrubbed ? K.popBackMs : K.popWait + 999);
  }

  /* DONE is the end of the pop, and it is what releases the shader. A timer
     rather than a transitionend, because two properties on two elements fire it
     twice and a cancelled transition never fires it. */
  function armPop(ms) {
    clearTimeout(popTimer);
    popTimer = setTimeout(function () { if (phase === 4) setPhase(5); }, ms);
  }

  function fire() {
    if (phase >= 2 && phase <= 5) return;      /* forward, or already there */
    clearTimeout(backTimer);
    if (reduced) {                 /* arrive, do not play */
      setBloom(0); zoomTo(K.zoom); setPhase(3); setPhase(4); setPhase(5); return;
    }
    /* TURNING ROUND MID-REVERSE, and the two states resume differently because
       they are at different points in the beat. */
    if (phase === 6) {             /* still priced; the cards are on their way out */
      setPhase(4);                 /* they turn round from wherever they are */
      armPop(K.popBackMs);
      return;
    }
    setPhase(2);                   /* from idle, from pine, or out of an unzoom */
    /* BEAT 1B FIRST. Nothing scales until the bloom is at zero — see glowMs. */
    glowTo(0, function () {
      if (phase !== 2) return;     /* turned round while the light was going out */
      runZoom(K.zoom, landForward);
    });
  }

  /* ------------------------------------------------------------ THE WAY BACK
     PLAYED BACKWARDS, NOT RESET. This was a hard reset — cancel the rAF,
     unzoom(), setPhase(0) — and scrolling up out of the band snapped: the
     pricing frame vanished and a full-size television was suddenly there.

     TWO THINGS THE EXIT CANNOT BORROW FROM THE ENTRY.

     The pop is a CSS transition with a 400ms DELAY (990:4335). Reversed, that
     delay sits on the wrong end and the cards hang for 400ms before they drop,
     which reads as a freeze rather than a retraction. `.is-wkt-back` gives the
     exit its own transition, and it stays on through an interruption so a
     re-fire out of phase 6 cannot pick the delayed one back up.

     And THE SWITCH GOES BACK AT FULL ZOOM. Beat 3 is invisible going forward
     because both sides are the same photograph in the same place at s = 4.37;
     coming back it is invisible for exactly the same reason, so the un-switch
     happens BEFORE the unzoom starts and not after it. */
  function rewind() {
    if (phase === 0 || phase >= 6) return;     /* idle, or already going back */
    if (phase === 1) { setPhase(0); return; }  /* beat 1 is scroll-derived */
    clearTimeout(popTimer);
    if (reduced) { hardReset(); return; }
    scrubbed = true;
    if (phase === 2) { unpop(); return; }      /* nothing popped yet — straight back */
    setPhase(6);
    backTimer = setTimeout(unpop, K.popBackMs);
  }

  function unpop() {
    if (!(phase === 2 || phase === 6)) return;
    if (gRaf) { cancelAnimationFrame(gRaf); gRaf = 0; gEnd = null; }
    setPhase(7);                               /* device back, frame gone, at 4.37 */
    /* THE LIGHT COMES BACK LAST, which is beat 1b in reverse: the piece shrinks
       to its own size with no bloom on it, and only when it is home does the
       room light up again. Doing it the other way round grows the halo through
       the scale, which is the fight the step exists to avoid. */
    runZoom(1, function () {
      glowTo(1, function () { unzoom(); setPhase(0); });
    });
  }

  /* THE ARRIVAL STATE, with no picture. prefers-reduced-motion takes this way
     out, and so does anything that needs the machine simply put back. */
  function hardReset() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (gRaf) { cancelAnimationFrame(gRaf); gRaf = 0; }
    clearTimeout(popTimer); clearTimeout(backTimer);
    zEnd = null; gEnd = null; scrubbed = false; landY = 0;
    unzoom();
    setPhase(0);
  }

  /* --------------------------------------------------------------- the gate
     Pure scroll geometry, read off work.js's own published budget so there is
     one definition of where the bands are. `over` past the release is the exit
     band, which is where 990:4331's "then on scroll" points.

     Cached: WK_BEAT() returns layout figures refreshed by work.js's budget(),
     so this reads them rather than measuring anything itself. Nothing in here
     touches the DOM on a frame that does not change phase. */
  var WK = null, BEAT = null;
  function geom() {
    WK = window.WK; BEAT = window.WK_BEAT && window.WK_BEAT();
    return !!(WK && WK.K && BEAT);
  }

  function onScroll(y) {
    if (!geom()) return;
    var vh = window.innerHeight || 1080;
    var relEnd = BEAT.pinStart +
                 (WK.K.hold0 + (WK.ITEMS.length - 1) * WK.K.seg + WK.K.release) * vh;

    /* beat 1: the CRT hands over to the photograph part-way through the
       release, so the change has landed by the time the copy has gone and the
       trigger is armed. Scroll-derived and reversible — it is a state, not a
       sequence. */
    var relStart = relEnd - WK.K.release * vh;
    var relP = (y - relStart) / (WK.K.release * vh);
    if (phase < 2) setPhase(relP >= K.pineAt ? 1 : 0);

    /* ONE BOUNDARY, AND IT IS WHERE THE BEAT ACTUALLY IS. Before it has landed
       that is the trigger; after, it is the scroll the pop settled at. Two
       thresholds would overlap in the band between them and the machine would
       fire and rewind on alternate frames.

       Stable in every direction, traced:
         below it, forward-latched   -> rewind, and the reverse plays
         below it, idle              -> rewind early-returns; the release's own
                                        pineAt rule holds the CRT on the photograph
         above it, reversing         -> fire, which resumes forward from the
                                        scale the piece is at
         above it, settled           -> fire early-returns */
    var edge = landY || relEnd;
    if (y >= edge) fire();
    else if (y < edge - 8) {            /* 8px of slack so a jitter cannot chatter */
      if (phase >= 2) rewind();
    }
    /* AND THE BOUNDARY ONLY GOES BACK TO THE TRIGGER once the machine is idle
       AND the reader is genuinely back in the release band. Releasing it on
       phase 0 alone would drop the threshold to relEnd while the reader was
       still above relEnd, and the beat would re-fire on the same frame the
       reverse finished. */
    if (phase === 0 && y < relEnd - 8) landY = 0;
  }

  if (window.SY && window.SY.sub) window.SY.sub(onScroll);
  else addEventListener('scroll', function () { onScroll(window.scrollY); },
                        { passive: true });

  window.WKT = {
    K: K,
    /* work.js reads this to hold the envelope shut. 990:4335: "from this point
       on the shader can start eating from the bottom", and not before. */
    done: function () { return phase === 5; },
    /* WHERE the pop landed, not just that it did. The beat runs on a clock
       while the reader keeps scrolling, so "done" and "the end of the exit
       band" are not the same scroll position — see work.js's rebase. */
    doneAt: function () { return doneY; },
    state: function () {
      return { phase: phase, doneY: Math.round(doneY), zoom: +OFF.toFixed(4),
               unzoom: OFF ? +(1 / OFF).toFixed(4) : 1, back: scrubbed,
               bloom: +bloomV.toFixed(4), landY: Math.round(landY),
               names: ['idle', 'pine', 'zoom', 'priced', 'pop', 'done',
                       'unpop', 'unzoom'][phase] };
    },
    fire: fire, rewind: rewind, reset: hardReset
  };
})();
