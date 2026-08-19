/* Park at the anchor, then FORCE a rotation from the hash. Isolates the one
   thing being tested: with the light in screen space the lit arc must stay in
   the same place on screen while the shape turns under it. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 40; i++) await raf();
await wait(2200);
const deg = location.hash.slice(1) || '0';
sec.style.setProperty('--ga-rot', deg + 'deg');
for (let i = 0; i < 10; i++) await raf();
await wait(400);
const el = document.querySelector('.glasset__l');
const m = new DOMMatrix(getComputedStyle(el).transform);
return { forced: deg, actual: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(1) };
