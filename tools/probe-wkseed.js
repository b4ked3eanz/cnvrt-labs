/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE FRAME. It must be born as the hairline the picture shut to — same
   rectangle, same centre — and land on Figma's 1733x977 at viewport (94,32). */
const raf = () => new Promise(r => requestAnimationFrame(r));
const seed = document.getElementById('wkSeed');
const pic  = document.getElementById('wkPic');
const max = document.documentElement.scrollHeight - innerHeight;
function box(el) { const r = el.getBoundingClientRect();
  return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }
const rows = []; let s = 0;
for (const target of [0.49, 0.4995, 0.505, 0.55, 0.62, 0.75, 0.9, 1]) {
  for (; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
    if (window.WK.state().exitP >= target) break; }
  for (let i = 0; i < 6; i++) await raf();
  const st = window.WK.state();
  const g = Math.max(2*st.a - 1, 0);
  const cs = getComputedStyle(seed);
  rows.push({ target, e: st.e || st.exitP, a: st.a, g: +g.toFixed(4), rot: st.rot,
              vis: cs.visibility, bg: cs.backgroundColor,
              seedBox: box(seed), picBox: box(pic) });
}
return { rows, seedCssBox: [seed.offsetLeft, seed.offsetTop, seed.offsetWidth, seed.offsetHeight] };
