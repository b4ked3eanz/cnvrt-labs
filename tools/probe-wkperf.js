/* Frame-time census across section 3's phases, on the same SwiftShader floor
   the earlier numbers were taken on. */
const raf = () => new Promise(r => requestAnimationFrame(r));
async function census(label, y, frames) {
  window.scrollTo(0, Math.round(y));
  for (let i = 0; i < 40; i++) await raf();
  const t = []; let prev = performance.now();
  for (let i = 0; i < frames; i++) { await raf(); const n = performance.now(); t.push(n - prev); prev = n; }
  t.sort((a, b) => a - b);
  return { at: label, median: +t[t.length >> 1].toFixed(2),
           p90: +t[Math.floor(t.length * 0.9)].toFixed(2) };
}
const off = document.getElementById('offerings');
const K = window.WORK_TUNE, vh = innerHeight;
const secTop = off.getBoundingClientRect().top + window.scrollY;
const PIN = secTop + 1800;
const out = [];
out.push(await census('sec2 landed (before sec3 is on screen)', secTop + 60, 90));
out.push(await census('handover, sec3 arriving zoomed', secTop + 1800 * 0.55, 90));
out.push(await census('sec3 pinned, item 0 holding', PIN + 200, 90));
out.push(await census('sec3 mid item handover (wipe + scroller)',
  PIN + K.hold0 * vh + 0.75 * K.seg * vh, 90));
out.push(await census('sec3 pinned, item 3 holding',
  PIN + K.hold0 * vh + 2.2 * K.seg * vh, 90));
return out;
