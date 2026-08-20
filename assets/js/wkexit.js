/* ============================================================================
   WORK -> PRICING. FINHOPEFULLY ONLY.  Figma 978:2390, 1920 x 2800.

     978:2289  work,   y 0,    1080 — the section exactly as it runs
     978:2142  bridge, y 1080,  640 — NOT an empty gap. A frame with a vertical
                                      linear fill, #141414 at the top to
                                      #2D3D84 at the bottom. It is the page's
                                      black turning into the pricing sky.
     978:2391  pricing,y 1720, 1080 — the photograph, the two corner marks, the
                                      cards ALREADY OPEN at 931 x 928.19, and
                                      978:2540.

     978:2540  Rectangle 869555631, 2105 x 235 at (-140, -109) inside pricing.
               Horizontal fill #2A387B -> #354285 and a LAYER_BLUR of 134.
               Probed, not guessed — a screenshot cannot show a layer blur.

               It is the join. `pricing` has clipsContent FALSE, so the rect
               sits mostly ABOVE the frame's own top edge and its 134px of blur
               bleeds both ways: up into the bridge's #2D3D84 and down over the
               top of the photograph. Without it the bridge meets the picture on
               a hard line. This is the "rectangle to help out the blur".

   SCRUBBED, NOT TRIGGERED. The whole rig is one element whose translateY is a
   pure function of scroll — an earlier pass fired it on a clock and it was
   wrong. There is no timer anywhere in this file now, and no card animation:
   978:2391 draws the stack open, so it is open.

   The rig is 1720 tall, which is 2800 less the work frame, and it travels from
   +1080 (its top on the fold, so nothing of it is in shot) to -640 (the bridge
   entirely above the fold and the pricing frame filling it). 1720 of travel for
   1720 of frame, so the scrub is 1:1 with the file.
   ========================================================================== */
(function () {
  var root = document.documentElement;
  if (!root.hasAttribute('data-fin')) return;
  /* AND STANDS DOWN UNDER data-tr. Figma 990:4328 replaces this whole beat —
     the rig, the bridge and the scrub — with a triggered zoom out of the CRT
     into the pricing frame. assets/js/wktrans.js is that; this file is the
     previous reading of the same hand-off and is kept runnable beside it, the
     way reference.html is kept beside the flagged pages.

     Returning here rather than not loading the file, so the two paths differ by
     one attribute and nothing else. work.js branches on `window.WKEXIT` being
     absent — see the note at its call site. */
  if (root.hasAttribute('data-tr')) return;

  var seedEl = document.getElementById('wkSeed');
  var col    = document.getElementById('wkCol');
  if (!seedEl || !col) return;

  var K = window.WKX = window.WKX || {};
  function knob(k, v) { if (K[k] == null) K[k] = v; }
  knob('bridge', 640);    /* 978:2142's own height */
  knob('frame',  1080);   /* the design frame */
  knob('priced', 0.985);  /* where the frame counts as landed, for the shader */

  /* ------------------------------------------------------------- THE RIG ----
     Bridge and pricing frame in one element, because the file stacks them and
     they have to travel as one thing — two elements on two transforms would be
     a seam to keep in step, and the whole point of 978:2540 is that there is no
     seam. */
  var rig = document.createElement('div');
  rig.className = 'wkx__rig';
  rig.setAttribute('aria-hidden', 'true');

  var bridge = document.createElement('div');
  bridge.className = 'wkx__bridge';
  rig.appendChild(bridge);

  /* THE CARDS STAY IN THE PANEL. An earlier pass re-parented .price__stack out
     to the column because everything inside #wkExit was being scaled 2.42367
     by a zoom that no longer exists. In the panel they simply travel with it. */
  var stack = document.getElementById('pxStack');
  if (stack) {
    var host = seedEl.querySelector('.work__seed__cards') || seedEl;
    if (stack.parentNode !== host) host.appendChild(stack);
  }

  /* 978:2540, and it goes OVER the photograph. Read off the file's own child
     order rather than guessed at:

       0 hills-4   1 pine-4   2 Union   3 Union   4 Rectangle 869555631   5 cards

     first is bottom, so the rectangle is above both background plates and below
     the card stack. An earlier pass put it underneath the picture, where a
     134px blur behind an opaque photograph does nothing at all — the point of
     it is to lie ACROSS the top of the picture and melt that edge into the
     bridge's gradient. */
  var join = document.createElement('i');
  join.className = 'wkx__join';
  var cardHost = seedEl.querySelector('.work__seed__cards');
  if (cardHost) seedEl.insertBefore(join, cardHost);
  else seedEl.appendChild(join);

  rig.appendChild(seedEl);
  col.appendChild(rig);

  /* ------------------------------------------------------------- the scrub --
     work.js hands over one number across the release AND the exit — see rigP()
     there — so the rig rises through the same scroll that carries the
     television away, as one continuous move rather than two beats. */
  var last = -1, lastShift = 0, priced = false;

  /* `shift` is work.js's envelope give-back — see the note at the call site.
     Both terms go on ONE transform: the rig cannot have two writers, and the
     arrival and the envelope overlap by a frame at the hand-over. */
  function set(q, shift) {
    if (q < 0) q = 0; else if (q > 1) q = 1;
    shift = shift || 0;
    if (Math.abs(q - last) < 0.0002 && Math.abs(shift - lastShift) < 0.05) return;
    last = q; lastShift = shift;

    var y = K.frame - (K.frame + K.bridge) * q + shift;
    rig.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';

    /* The one piece of state, and it exists for OTHER modules: pxenv.js reads
       the pricing frame being up to open the envelope, and prwave.js reads it
       to run the cards' ripple. Nothing in this file branches on it. */
    var p = q >= K.priced;
    if (p !== priced) { priced = p; col.classList.toggle('is-priced', p); }
  }
  set(0);

  window.WKEXIT = {
    set: set, K: K,
    state: function () {
      return { q: +last.toFixed(4), shift: +lastShift.toFixed(1), priced: priced };
    }
  };
})();
