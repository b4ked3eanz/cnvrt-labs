/* ============================================================================
   SY — the page's single scroll value.  Verbatim from run 3 (demon.md §2.4).

   SMOOTH THE INPUT, NOT THE PAGE. That distinction is the whole design.

   The obvious smoother translates a wrapper to hold the content back. It
   cannot work: content moved by BOTH native scroll (compositor, instant) and a
   transform (script, a frame late) resolves at two different latencies, and a
   frame-stale transform lands the page at

       visual = -y(N-1) - deltaScrollY(N)

   That last term is the raw per-frame scroll delta — the very thing smoothing
   removes — added back in and changing every frame. Not a tuning problem.

   What makes the alternative work is that .hero__panel is position:fixed. While
   pinned it does not move with the document AT ALL — every pixel of its visible
   motion is a transform written by script. So there is nothing to race. Ease
   the NUMBER the drivers read and the whole page eases, with no second mover.
   ==========================================================================*/

/* Document-absolute top of an element. Deliberately not offsetTop, which stops
   being document-absolute the moment anything above it gains a transform. */
function docTop(el){
  return el.getBoundingClientRect().top + window.scrollY;
}

window.SY = (function () {
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = REDUCED ? 1 : 0.14;   // catch-up per 60Hz frame; 1 = no smoothing
  var STOP = 0.05;                 // px at which we call it caught up

  var y = window.scrollY, subs = [], running = false, last = 0;

  function emit() { for (var i = 0; i < subs.length; i++) subs[i](y); }

  function frame(now) {
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    last = now;
    var t = window.scrollY;
    /* Frame-rate independent: a flat per-frame lerp settles twice as fast at
       120Hz as it does at 60. */
    y += (t - y) * (1 - Math.pow(1 - EASE, dt * 60));
    if (Math.abs(t - y) < STOP) y = t;
    emit();
    if (y === t) { running = false; return; }   // caught up: stop burning frames
    requestAnimationFrame(frame);
  }

  /* No document.hidden guard: rAF already does not fire in a hidden tab, and a
     guard here means a scroll arriving while hidden never restarts the loop. */
  function kick() {
    if (running) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { y = window.scrollY; emit(); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    /* Returning to a tab that was scrolled while hidden, land on the new
       position rather than easing across the whole gap. */
    if (!document.hidden) { y = window.scrollY; emit(); }
  });

  return {
    get y() { return y; },
    /* Subscribers are called every frame while easing AND once immediately, so
       a driver never has to seed itself from window.scrollY separately. */
    sub: function (f) { subs.push(f); f(y); },
    kick: kick
  };
})();
