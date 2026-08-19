while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* What the ripple costs at the landed pricing state, idle and under a sweep.
   Headless SwiftShader at dpr 1 — the ratio is the signal, not the absolute. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 1) break; }
for (let i = 0; i < 40; i++) await raf();
async function census(ms, sweep) {
  const left = document.querySelector('.price__left');
  const cv = left.querySelector('.price__cv');
  const r = cv.getBoundingClientRect();
  const t = []; let last = performance.now(); const t0 = last; let k = 0;
  while (performance.now() - t0 < ms) {
    if (sweep) {
      k += 0.03;
      left.dispatchEvent(new PointerEvent('pointermove', {
        clientX: r.left + r.width * (0.5 + 0.42 * Math.sin(k)),
        clientY: r.top + r.height * (0.5 + 0.34 * Math.cos(k * 1.3)), bubbles: true }));
    }
    await raf();
    const n = performance.now(); t.push(n - last); last = n;
  }
  t.sort((a,b)=>a-b);
  return { median: +t[t.length>>1].toFixed(1), p90: +t[Math.floor(t.length*.9)].toFixed(1) };
}
const idle = await census(1500, false);
const swept = await census(1500, true);
return { landedIdle: idle, underSweep: swept, instancesPerCard: window.PW.N,
         drawsPerCardPerFrame: 2 };
