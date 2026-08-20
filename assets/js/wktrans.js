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
       5 DONE    beat 5 — the envelope is allowed to open */
  var phase = 0, t0 = 0, raf = 0;
  /* the scroll position at which the pop landed. work.js rebases the envelope
     on it so the shader always starts from the bottom — see the note there. */
  var doneY = 0;

  function setPhase(p) {
    if (p === phase) return;
    phase = p;
    if (p >= 5 && !doneY) doneY = window.SY ? window.SY.y : window.scrollY;
    if (p < 5) doneY = 0;
    col.classList.toggle('is-wkt-pine',   p >= 1);
    col.classList.toggle('is-wkt-zoom',   p === 2);
    col.classList.toggle('is-wkt-priced', p >= 3);
    col.classList.toggle('is-wkt-pop',    p >= 4);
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
       exactly 0 on the frame the ease lands, which is the frame that swaps. */
    col.style.setProperty('--wkt-bloom', (1 - (s - 1) / (K.zoom - 1)).toFixed(4));
    OFF = s;
  }
  function unzoom() {
    devEl.style.transform = '';
    screenEl.style.removeProperty('--wkt-unzoom');
    col.style.removeProperty('--wkt-bloom');
    OFF = 0;
  }

  function tick(now) {
    raf = 0;
    if (phase !== 2) return;
    var k = (now - t0) / K.zoomMs;
    if (k >= 1) {
      zoomTo(K.zoom);
      /* "right after this ease is done, instantly it switches to pricing
         section, with no visual cuts" — 990:4331. On the SAME frame, so there is
         never one with the device gone and the frame not yet up, or both. */
      setPhase(3);
      /* and the pop's own clock starts from the switch, not from the trigger.
         The 400 is a delay on the CSS transition, so all that is needed here is
         the class; putting the wait in a setTimeout as well would double it. */
      setPhase(4);
      /* DONE is the end of the 400 + 999, and it is what releases the shader.
         A timer rather than a transitionend, because two properties on two
         elements fire it twice and a cancelled transition never fires it. */
      setTimeout(function () { if (phase >= 4) setPhase(5); },
                 K.popWait + 999);
      return;
    }
    zoomTo(1 + (K.zoom - 1) * EASE_ZOOM(k));
    raf = requestAnimationFrame(tick);
  }

  function fire() {
    if (phase >= 2) return;
    if (reduced) {                 /* arrive, do not play */
      zoomTo(K.zoom); setPhase(3); setPhase(4); setPhase(5); return;
    }
    setPhase(2);
    t0 = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  /* THE WAY BACK. Scrolling up out of the band rewinds the whole thing, and it
     has to be a hard reset rather than the sequence run backwards: a latched
     trigger that half-unwinds is how you get two of them running at once. */
  function rewind() {
    if (phase === 0) return;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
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

    if (y >= relEnd) fire();
    else if (y < relEnd - 8) {          /* 8px of slack so a jitter cannot chatter */
      if (phase >= 2) rewind();
    }
  }

  if (window.SY && window.SY.sub) window.SY.sub(onScroll);
  else addEventListener('scroll', function () { onScroll(window.scrollY); },
                        { passive: true });

  window.WKT = {
    K: K,
    /* work.js reads this to hold the envelope shut. 990:4335: "from this point
       on the shader can start eating from the bottom", and not before. */
    done: function () { return phase >= 5; },
    /* WHERE the pop landed, not just that it did. The beat runs on a clock
       while the reader keeps scrolling, so "done" and "the end of the exit
       band" are not the same scroll position — see work.js's rebase. */
    doneAt: function () { return doneY; },
    state: function () {
      return { phase: phase, doneY: Math.round(doneY), zoom: +OFF.toFixed(4),
               unzoom: OFF ? +(1 / OFF).toFixed(4) : 1,
               names: ['idle', 'pine', 'zoom', 'priced', 'pop', 'done'][phase] };
    },
    fire: fire, rewind: rewind
  };
})();
