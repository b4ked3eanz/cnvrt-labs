const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const de = document.documentElement;
for (let i = 0; i < 300 && !window.FOOT; i++) await wait(100);
if (!window.FOOT) return { error: 'FOOT never appeared' };
while (de.classList.contains('is-loading')) await wait(100);
await wait(1200);
let ok = false;
for (let i = 0; i < 60 && !ok; i++) {
  scrollTo(0, de.scrollHeight); await raf(); await wait(500);
  ok = window.FOOT.state().bar === true;
}
await wait(6500);                    /* TRFB.total() is 4280ms — let the copy finish */
const cs = s => getComputedStyle(document.querySelector(s));
const s = window.FOOT.state();
return {
  landed: ok, top: s.top, bar: s.bar, html: de.className,
  /* FIX 1 — the scrub must carry NO transition while nothing is hovered */
  plusTransition: cs('.footer__plus').transitionDuration,
  plusTransform:  cs('.footer__plus').transform,
  /* FIX 2 — neither canvas may be a live composited layer at rest */
  starsVis: cs('#ftrStars').visibility,
  lensVis:  cs('#ftrLens').visibility,
  starsRunning: s.stars.running, lensRunning: s.lens.running
};
