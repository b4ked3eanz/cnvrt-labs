/* FORCE THE RACE RATHER THAN WAIT FOR IT.

   The suspected mechanism, read out of assets/js/textreveal.js:

     makeDefs(i)  initialises the threshold at slope 0 / intercept 0, which is
                  "mask everything".
     build()      calls makeDefs(i) for any i where thr[i] is null, re-applies
                  the mask, resets lastP - and does NOT paint.
     paint()      for a `once` instance, at p >= 1, REMOVES the mask and sets
                  thr[i] = null. That null is indistinguishable from "not built
                  yet".

   So a build() that lands after the reveal has finished re-installs a fully
   opaque mask over finished copy and nothing ever repaints it, because paint()
   is only ever driven by tick() and tick() stopped when rate hit 0.

   build() is bound to `resize` and to document.fonts.ready. The second is the
   one that races: whether the fonts settle before or after section 3's copy has
   finished revealing is a coin toss, and it is the 1-in-8 blank pin.

   This does not wait for the coin. It runs the reveal to completion, then fires
   the exact event that calls build(), and reports the ink before and after.
*/
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

scrollTo(0, 3600);
for (let i = 0; i < 200; i++) await raf();

const h2 = document.querySelector('#wkContent h2');
const shot = () => {
  const cs = getComputedStyle(h2);
  return {
    tr3: window.TR3.state(),
    p: +window.TR3.get().toFixed(4),
    mask: (h2.style.mask || h2.style.webkitMask || '(none)'),
    slope: (function () {
      const f = document.querySelector('#tr3-f0 feComponentTransfer feFuncR');
      return f ? f.getAttribute('slope') + '/' + f.getAttribute('intercept') : '(no defs)';
    })(),
    opacity: cs.opacity
  };
};

const before = shot();

/* the same call document.fonts.ready.then(build) makes, reached through the
   listener the module itself registered */
dispatchEvent(new Event('resize'));
for (let i = 0; i < 30; i++) await raf();

const after = shot();

return {
  note: 'a resize after the reveal has finished is the same code path as the ' +
        'fonts.ready rebuild; if `after` shows a mask back on with slope 0 the ' +
        'mechanism is confirmed',
  before, after
};
