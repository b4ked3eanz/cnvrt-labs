/* ============================================================================
   THE LOADER. A floor of LOAD_MS, and a warm pass inside it.

   Two jobs, and the second is the real one:
     1. hold the page still, with scroll locked, for a beat
     2. spend that beat doing the expensive first-time work, so none of it
        happens later under a moving scroll

   What it warms is listed in WK.warm(). The rest here is images: a 1.4MB
   photograph and five project shots decoded on the main thread the moment
   something first paints them is a stall you can see.

   `decode()` rather than `onload`: onload fires when the bytes are in, decode
   resolves when the bitmap is ready to paint, which is the half that costs.
   ==========================================================================*/
(function () {
  var LOAD_MS = 5000;
  var el = document.getElementById('loader');
  if (!el) return;
  var bar = el.querySelector('.loader__bar i');
  var pct = el.querySelector('.loader__pct');

  document.documentElement.classList.add('is-loading');
  /* start at the top, and stay there: a reload restores the old scroll and the
     warm pass would then be warming a section nobody is about to look at */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  var steps = 0, done = 0;
  function tick() {
    done++;
    var p = steps ? Math.min(1, done / steps) : 1;
    if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
    if (pct) pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
  }

  function images() {
    var srcs = ['assets/img/monitor-graded.webp', 'assets/img/pricing-bg.webp',
                'assets/img/crt-grid.webp'];
    /* THE SHOTS ARE WARMED THROUGH AN srcset, NOT A src, and it has to be the
       same rule work.js's image-set() applies or the warm pass fetches and
       decodes the file the page will not use — which is the whole 6 MB per
       shot this was meant to save. An <img> with x-descriptors and a
       background image-set() both pick on devicePixelRatio, so they agree, and
       the second candidate is never touched. */
    var shots = [];
    for (var i = 1; i <= 5; i++) {
      var two = 'assets/img/work/0' + i + '.jpg';
      var one = 'assets/img/work/0' + i + '-1x.jpg';
      shots.push({ src: one, srcset: one + ' 1x, ' + two + ' 2x' });
    }
    return srcs.concat(shots).map(function (s) {
      return function () {
        return new Promise(function (res) {
          var im = new Image();
          im.onload = function () {
            (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(res);
          };
          im.onerror = function () { res(); };
          if (s.srcset) im.srcset = s.srcset;
          im.src = s.srcset ? s.src : s;
        });
      };
    });
  }

  var jobs = [
    function () { return document.fonts && document.fonts.ready || Promise.resolve(); },
    function () {
      return new Promise(function (res) {
        if (document.readyState === 'complete') return res();
        addEventListener('load', res, { once: true });
      });
    }
  ].concat(images()).concat([
    function () {
      /* last, because it wants the images already decoded */
      return new Promise(function (res) {
        requestAnimationFrame(function () {
          try { if (window.WK && window.WK.warm) window.WK.warm(); } catch (e) {}
          /* THE CARD RIPPLES' PROGRAMS. three does not build a program when a
             material is made, it builds it on the first render that uses one,
             and prwave.js only renders while the pricing state is up. Hooking
             every GL entry point from the first byte measured the result: no GL
             work at all until 8.5s, then six linkProgram and twelve
             compileShader in a single burst, four seconds after this loader had
             closed and with the page mid-scroll. `renderer.compile()` builds
             them without drawing — see the note in prwave.js's build(). */
          try { if (window.PW && window.PW.warm) window.PW.warm(); } catch (e) {}
          requestAnimationFrame(res);
        });
      });
    }
  ]);
  steps = jobs.length;

  var floor = new Promise(function (res) { setTimeout(res, LOAD_MS); });
  var work = jobs.reduce(function (chain, j) {
    return chain.then(j).then(tick, tick);
  }, Promise.resolve());

  Promise.all([floor, work]).then(function () {
    el.classList.add('is-done');
    document.documentElement.classList.remove('is-loading');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 600);
  });
})();
