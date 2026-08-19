/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* Frame-time census across the turn — the number that decides whether the
   device has to be baked to a plate. Headless SwiftShader at dpr 1, so the
   absolute figures are far worse than a real GPU; the RATIO is the signal.
   Sampled while SCRUBBING, not parked: a parked frame re-rasterises nothing. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
async function scrubCensus(fromE, toE, ms) {
  // find the scroll for fromE
  let s0 = 0;
  for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
    if (window.WK.state().exitP >= fromE) { s0 = s; break; } }
  let s1 = s0;
  for (let s = s0; s <= max; s += 60) { scrollTo(0, s); await raf();
    if (window.WK.state().exitP >= toE) { s1 = s; break; } }
  scrollTo(0, s0); for (let i = 0; i < 20; i++) await raf();
  const t = []; let last = performance.now(); const t0 = last; let k = 0;
  while (performance.now() - t0 < ms) {
    k = (performance.now() - t0) / ms;
    scrollTo(0, Math.round(s0 + (s1 - s0) * k));
    await raf();
    const n = performance.now(); t.push(n - last); last = n;
  }
  t.sort((a, b) => a - b);
  return { median: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * .9)].toFixed(1), n: t.length };
}
async function parkCensus(e, ms) {
  for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
    if (window.WK.state().exitP >= e) break; }
  for (let i = 0; i < 30; i++) await raf();
  const t = []; let last = performance.now(); const t0 = last;
  while (performance.now() - t0 < ms) { await raf(); const n = performance.now(); t.push(n - last); last = n; }
  t.sort((a, b) => a - b);
  return { median: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * .9)].toFixed(1), n: t.length };
}
const out = {};
out.settledBeforeTurn = await parkCensus(0, 1200);
out.turn_0_to_45deg   = await scrubCensus(0.05, 0.45, 1600);   // lens ramping, glow live
out.turn_45_to_90deg  = await scrubCensus(0.45, 0.515, 1600);  // lens at peak
out.turn_90_to_180deg = await scrubCensus(0.515, 1.0, 1600);   // frame opening, glow gone
out.landed            = await parkCensus(1.0, 1200);
return out;
