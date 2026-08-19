/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const P = window.__e == null ? 0.5 : +window.__e;
const max = document.documentElement.scrollHeight - innerHeight;
let s = 0;
for (; s <= max; s += 100) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= P) break; }
for (let t = Math.max(0, s - 120); t <= max; t += 6) {
  scrollTo(0, t); await raf();
  if (window.WK.state().exitP >= P) { s = t; break; } }
scrollTo(0, s); for (let i = 0; i < 25; i++) await raf();
const st = window.WK.state();
return { e: st.exitP, a: st.a, rot: st.rot };
