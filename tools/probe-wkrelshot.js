/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* Park the release at a given relP by READING it, not by computing a scroll
   from the section's top — pinT is measured from section 2's docTop + 1800,
   not from `.work`, and assuming otherwise lands a whole beat away. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const P = window.__p == null ? 1 : +window.__p;
const max = document.documentElement.scrollHeight - innerHeight;
let s = Math.max(0, scrollY);
/* coarse: walk forward until relP is at or past the target */
for (; s <= max; s += 120) {
  scrollTo(0, s); for (let i = 0; i < 2; i++) await raf();
  if (window.WK.state().relP >= P) break;
}
/* fine: back off and creep in */
for (let t = Math.max(0, s - 140); t <= max; t += 8) {
  scrollTo(0, t); await raf();
  if (window.WK.state().relP >= P) { s = t; break; }
}
scrollTo(0, s);
for (let i = 0; i < 30; i++) await raf();
const st = window.WK.state();
return { target: P, relP: st.relP, par: st.par, item: st.shown, scroll: scrollY };
