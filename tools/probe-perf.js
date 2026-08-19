/* Frame-time census. Scrolls through each phase and records how long frames
   take, so the optimisation targets the thing that is actually costing. */
const raf = () => new Promise(r => requestAnimationFrame(r));
async function census(label, y, frames) {
  window.scrollTo(0, y);
  for (let i = 0; i < 20; i++) await raf();          // settle
  const t = [];
  let prev = performance.now();
  for (let i = 0; i < frames; i++) {
    await raf();
    const now = performance.now();
    t.push(now - prev); prev = now;
  }
  t.sort((a, b) => a - b);
  return { at: label, y,
           median: +t[Math.floor(t.length / 2)].toFixed(2),
           p90: +t[Math.floor(t.length * 0.9)].toFixed(2),
           worst: +t[t.length - 1].toFixed(2) };
}
const out = [];
out.push(await census('hero only (shader mid)', 600, 60));
out.push(await census('shader + sec2 drawing', 760, 60));
out.push(await census('shader + veil sweeping', 1100, 60));
out.push(await census('shader + sec2 settled', 1200, 60));
out.push(await census('retired, sec2 only', 1900, 60));

/* what the shader is actually rendering */
const env = document.getElementById('env');
return { census: out,
         canvasBacking: [env.width, env.height],
         megapixels: +((env.width * env.height) / 1e6).toFixed(2),
         dpr: window.devicePixelRatio };
