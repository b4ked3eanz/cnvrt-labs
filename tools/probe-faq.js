/* Land the FAQ panel on screen and report its geometry + draw state. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
const col = document.getElementById('faqCol');
/* walk until the panel's top lands near the screen top */
/* the stage travels at 0.60, so a scroll step moves the panel 0.6 of it —
   coarse pass, then walk back until the top lands in [0, 30] */
let hit = 0;
for (let s = 0; s <= max; s += 300) {
  scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; }
}
for (let s = hit; s >= 0; s -= 20) {
  scrollTo(0, s); await raf();
  const t = col.getBoundingClientRect().top;
  if (t >= 0) { hit = s; break; }
}
/* LAND ON A WHOLE PIXEL — the stage travels at 0.60 of scroll, so most scroll
   positions put the panel on a fractional viewport y and every 1px stroke
   renders across two rows at half strength. */
let best = hit, bestErr = 9;
for (let s = Math.max(0, hit - 30); s <= hit + 30; s++) {
  scrollTo(0, s); await raf();
  const t = col.getBoundingClientRect().top;
  const err = Math.abs(t - Math.round(t));
  if (t >= -1 && err < bestErr) { bestErr = err; best = s; }
}
hit = best;
scrollTo(0, hit); for (let i = 0; i < 40; i++) await raf();
await new Promise(r => setTimeout(r, 600));
/* SNAP THE STAGE. `.offerings__frame` is a will-change layer on a fractional
   translate, which rasterises every 1px stroke inside it soft. Round it before
   shooting so the diff measures the build and not the sampling. */
{ const f = document.querySelector('.offerings__frame');
  const m = new DOMMatrix(getComputedStyle(f).transform);
  f.style.transform = 'translateY(' + Math.round(m.f) + 'px)';
  for (let i = 0; i < 6; i++) await raf(); }
const r = col.getBoundingClientRect();
const rows = [...col.querySelectorAll('.faq__row')];
window.__clip = { x: 0, y: Math.round(scrollY + Math.max(0, r.top)), w: 1920, h: Math.min(1013, innerHeight) };
return { scroll: hit, colTop: +r.top.toFixed(1), colH: +r.height.toFixed(1),
         faq: window.FAQ ? window.FAQ.state() : null,
         rowH: rows.map(x => +x.getBoundingClientRect().height.toFixed(1)),
         headTop: +col.querySelector('.faq__head').getBoundingClientRect().top.toFixed(1),
         listLeft: +col.querySelector('.faq__list').getBoundingClientRect().left.toFixed(1),
         consPaths: col.querySelectorAll('.faqcons__line').length,
         marks: col.querySelectorAll('.faqcons__mark').length };
