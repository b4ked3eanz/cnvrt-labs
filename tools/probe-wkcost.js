/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* WHICH LAYER IS PAYING? Same scrub, four configurations. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
async function scrub(fromE, toE, ms) {
  let s0 = 0, s1 = 0;
  for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
    if (window.WK.state().exitP >= fromE) { s0 = s; break; } }
  for (let s = s0; s <= max; s += 60) { scrollTo(0, s); await raf();
    if (window.WK.state().exitP >= toE) { s1 = s; break; } }
  scrollTo(0, s0); for (let i = 0; i < 20; i++) await raf();
  const t = []; let last = performance.now(); const t0 = last;
  while (performance.now() - t0 < ms) {
    scrollTo(0, Math.round(s0 + (s1 - s0) * ((performance.now() - t0) / ms)));
    await raf(); const n = performance.now(); t.push(n - last); last = n;
  }
  t.sort((a, b) => a - b);
  return { median: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length*.9)].toFixed(1) };
}
const K = window.WORK_TUNE;
const out = {};
for (const [name, lens, glow] of [['both on (shipped)',1,1], ['lens OFF',0,1],
                                  ['glow OFF',1,0], ['both OFF',0,0]]) {
  K.lensAmt = lens; K.glowAmt = glow;
  out[name] = await scrub(0.30, 0.52, 1500);
}
K.lensAmt = 1; K.glowAmt = 1;
return out;
