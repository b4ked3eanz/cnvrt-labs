/* Land the STUDIO panel's top at screen 0 and clip the whole 1837 wrapper —
   studio's 824 and the faq's 1013 together — for a diff against
   `ref/952-2990-figma.png`. This is the shot that shows the seam. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const st = document.getElementById('stCol');
const fq = document.getElementById('faqCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) {
  scrollTo(0, s); await raf();
  if (st.getBoundingClientRect().top <= 0) { hit = s; break; }
}
for (let s = hit; s >= 0; s -= 20) {
  scrollTo(0, s); await raf();
  if (st.getBoundingClientRect().top >= 0) { hit = s; break; }
}
scrollTo(0, hit);
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 3500));      // both draw-ons
for (let i = 0; i < 30; i++) await raf();

const a = st.getBoundingClientRect(), b = fq.getBoundingClientRect();
window.__clip = { x: 0, y: Math.round(scrollY + Math.max(0, a.top)), w: 1920, h: 1837 };
return {
  scroll: hit,
  studio: { top: +a.top.toFixed(2), h: +a.height.toFixed(2), bottom: +a.bottom.toFixed(2) },
  faq:    { top: +b.top.toFixed(2), h: +b.height.toFixed(2) },
  seamGap: +(b.top - a.bottom).toFixed(2),          // must be 0
  stSettled: st.classList.contains('is-settled'),
  faqSettled: fq.classList.contains('is-settled'),
  stageY: getComputedStyle(document.querySelector('.offerings'))
            .getPropertyValue('--sec2-y').trim()
};
