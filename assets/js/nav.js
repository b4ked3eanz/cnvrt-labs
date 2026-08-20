/* ============================================================== THE NAV ===
   Figma 979:2542. The bar is static markup and CSS; what needs script is that
   it MOVES.

   979:2542 draws the row twice, at y 20 and at y 244, with the counter reading
   `000` and `023`. Those are not two designs and not two counter states — they
   are one bar in two positions. It starts inset 20 from the top of the screen
   and rides down the viewport as the page scrolls, arriving at the bottom-most
   inset exactly as the footer ends. The three digits are the same fact in
   figures: how far down the bar has got IS how far down the page you are.

   So there is one number here, `p`, and it drives both.
   ========================================================================= */
(function () {
  var bar = document.getElementById('topnav');
  var el  = document.getElementById('navPct');
  if (!bar || !el) return;

  var BAR    = 29;   /* the row's own height, 979:2687 */
  var INSET  = 20;   /* the frame inset the file puts it at, top and bottom */

  /* THE TRAVEL AND THE DOCUMENT ARE BOTH CACHED, AND THAT IS NOT AN
     OPTIMISATION — IT IS THE RULE.

     `scrollHeight` and `innerHeight` are layout reads. Called from the scroll
     driver they would run once a frame forever, on a page whose frame budget is
     the thing being fought over: the shader on this site had three such reads
     per frame cached out of it for exactly this reason (PICKUP-FIN). So both
     are measured only when they can actually change.

     The document has to be RE-measured rather than read once, because this page
     builds its own height — the sections are pure spacers supplying scroll
     length, and at first paint the document is a fraction of its final size. */
  var max = 0, trav = 0;
  function remeasure() {
    var vh = window.innerHeight || 0;
    var m  = document.documentElement.scrollHeight - vh;
    max  = m > 0 ? m : 0;
    /* top rest is INSET; bottom rest puts the bar's own bottom edge INSET off
       the floor, so the top lands at vh - INSET - BAR. */
    var t = vh - INSET - BAR - INSET;
    trav = t > 0 ? t : 0;
  }
  remeasure();

  /* -1 rather than 0 so the first call always writes. At 0 a page opening at
     the top would skip the write and leave whatever the markup says — which is
     `000` and would look right, and would therefore hide the bug the day the
     markup changes. */
  var last = -1, lastY = -1;

  function place(y) {
    var p = max ? y / max : 0;
    p = p < 0 ? 0 : p > 1 ? 1 : p;

    /* ---- the position ----------------------------------------------------
       A TRANSFORM, not `top`. Writing `top` would put this on the layout path
       once a frame; a transform on a promoted layer is a direct compositor
       update with no style recalculation under it.

       AND ROUNDED TO A WHOLE PIXEL, which is the site's own hard lesson rather
       than tidiness. offerings.js:168 quantises the stage for the same reason
       and records what happens without it: a composited layer placed on a half
       pixel is resampled, and a 1px rule measured 29/49/29 across three rows
       where the file has one row at 67. This bar is 29px of small type riding
       1011px over ~20000px of scroll — about a pixel per 20px of wheel — so the
       rounding is invisible in motion and the difference between crisp glyphs
       and glyphs that shimmer the whole way down. */
    var ty = Math.round(p * trav);
    if (ty !== lastY) {
      lastY = ty;
      bar.style.transform = ty ? 'translate3d(0,' + ty + 'px,0)' : '';
    }

    /* ---- the digits ------------------------------------------------------
       ONLY WHEN THE INTEGER MOVES. There are 101 states and 60 frames a second;
       writing textContent on every one of them is 60 style invalidations a
       second to render the same three glyphs. */
    var n = Math.round(p * 100);
    if (n === last) return;
    last = n;
    el.textContent = n < 10 ? '00' + n : n < 100 ? '0' + n : '' + n;
  }

  /* SY, NOT window.scrollY. scroll.js publishes an EASED scroll and every
     section on this page is placed from it. Reading the raw value would make
     the bar run ahead of the page it is measuring — most visibly at the end of
     a flick, where it would arrive before the footer does. SY.sub calls back
     immediately with the current value, so there is no first-frame gap. */
  if (window.SY && window.SY.sub) window.SY.sub(place);
  else addEventListener('scroll', function () { place(window.scrollY); },
                        { passive: true });

  function refresh() {
    remeasure();
    last = -1; lastY = -1;                       /* force both writes through */
    place(window.SY ? window.SY.y : window.scrollY);
  }
  addEventListener('resize', refresh, { passive: true });
  addEventListener('load',   refresh, { passive: true });

  /* AND WHEN THE DOCUMENT GROWS UNDER US. Neither resize nor load covers it:
     the loader holds the page up, sections mount, fonts land, and the height
     moves several times before anything is scrollable. Without this the bar
     divides by an early, far-too-small travel and sits parked at the bottom
     reading 100 for the whole first screen. */
  if (window.ResizeObserver) {
    new ResizeObserver(refresh).observe(document.documentElement);
  }
})();
