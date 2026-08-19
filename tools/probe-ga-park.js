/* Park at the scroll position in location.hash and hold, for filmstrip shots. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
scrollTo(0, +(location.hash.slice(1) || 0));
for (let i = 0; i < 60; i++) await raf();
await wait(2200);
const base = document.querySelector('.glasset__l');
const m = new DOMMatrix(getComputedStyle(base).transform);
return { scrollY, rot: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(2) };
