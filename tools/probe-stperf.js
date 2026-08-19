/* Frame-time census across studio's phases. Headless SwiftShader at dpr 1 —
   the absolute numbers are far worse than a real GPU; the RATIO is the signal. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sp = document.getElementById('studio');
const top = sp.getBoundingClientRect().top + window.scrollY;
async function census(ms) {
  const t = []; let last = performance.now();
  const t0 = last;
  while (performance.now() - t0 < ms) { await raf(); const n = performance.now(); t.push(n - last); last = n; }
  t.sort((a, b) => a - b);
  return { median: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * .9)].toFixed(1), n: t.length };
}
window.scrollTo(0, Math.round(top - 1080));
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 4000));
const settled = await census(1400);
window.ST.park(0); await new Promise(r => setTimeout(r, 900));
window.ST.park(0.5);                        /* mid re-pop + text focus */
const repop = await census(700);
window.ST.redraw();                          /* construction drawing */
const drawing = await census(1400);
window.ST.free();
return { settled, repop, drawing };
