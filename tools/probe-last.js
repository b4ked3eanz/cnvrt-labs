/* Does `is-drawing` — the glow and the .30 — actually last the whole run? */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
window.scrollTo(0, Math.round(off.getBoundingClientRect().top + window.scrollY + 1800));
for (let i = 0; i < 90; i++) await raf();
await new Promise(r => setTimeout(r, 4500));
const cons = document.getElementById('wkCons');
window.WK.redraw();
const t0 = performance.now(), samples = [];
for (const at of [100, 1000, 2000, 2800, 3200, 3600]) {
  while (performance.now() - t0 < at) await raf();
  samples.push({ at,
    drawing: col.classList.contains('is-drawing'),
    settled: col.classList.contains('is-settled'),
    glow: getComputedStyle(cons).filter.slice(0, 40),
    op: getComputedStyle(cons.querySelector('.wcons__line')).strokeOpacity });
}
return samples;
