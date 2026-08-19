/* Same landing as probe-stpanel, but ROUND THE STAGE'S OWN TRANSLATE first.
   `.offerings__frame` carries transform: translateY(-2743.55px) with
   will-change: transform — a composited layer placed on a half pixel, which
   rasterises everything inside it soft. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('stCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; } }
for (let s = hit; s >= 0; s -= 20) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top >= 0) { hit = s; break; } }
scrollTo(0, hit);
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 3200));
const frame = document.querySelector('.offerings__frame');
const m = new DOMMatrix(getComputedStyle(frame).transform);
const before = m.f;
frame.style.transform = 'translateY(' + Math.round(m.f) + 'px)';
for (let i = 0; i < 6; i++) await raf();
const r = col.getBoundingClientRect();
window.__clip = { x: 0, y: Math.round(scrollY + Math.max(0, r.top)), w: 1920, h: 824 };
return { scroll: hit, stageBefore: before, stageAfter: Math.round(before),
         colTop: r.top, settled: col.classList.contains('is-settled') };
