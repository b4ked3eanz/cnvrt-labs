while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE CARDS. One value animates — the container height. Check it lands on the
   file's own numbers and that the three cards are (H-12)/3 at every step. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const cards = document.getElementById('pxCards');
const max = document.documentElement.scrollHeight - innerHeight;
const rows = []; let s = 0;
for (const target of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
  for (; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
    if (window.WK.state().exitP >= target) break; }
  for (let i = 0; i < 6; i++) await raf();
  const st = window.WK.state();
  const cs = getComputedStyle(cards);
  /* offsetHeight, not getBoundingClientRect: the stack is inside a rotating,
   scaled parent and the rect is the AABB of a turned box, which is not the
   card's height at any angle but 0 and 180. */
  const kids = [...cards.children].map(c => +c.offsetHeight.toFixed(2));
  const r = cards.getBoundingClientRect();
  rows.push({ target, e: st.exitP, g: +Math.max(2*st.a-1,0).toFixed(4),
              H: +parseFloat(cs.height).toFixed(2),
              cardH: kids,
              centreY: +(( parseFloat(cs.top) + parseFloat(cs.height)/2 )).toFixed(2),
              onScreenH: +r.height.toFixed(1) });
}
return rows;
