/* Land section 3, then replay the construction draw and capture it. #ms=delay */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const off = document.getElementById('offerings');
window.scrollTo(0, Math.round(off.getBoundingClientRect().top + window.scrollY + 1800));
for (let i = 0; i < 90; i++) await raf();
await new Promise(r => setTimeout(r, 4000));
window.WK.redraw();
const t0 = performance.now(), want = H.has('ms') ? +H.get('ms') : 600;
while (performance.now() - t0 < want) await raf();
const cons = document.getElementById('wkCons');
return { ms: want,
  solid: [...cons.querySelectorAll('.wcons__line')]
    .filter(e => e.getAttribute('class').indexOf('--dash') < 0)
    .map(e => Math.round(parseFloat(getComputedStyle(e).strokeDashoffset) || 0)),
  masks: [...cons.querySelectorAll('mask path')]
    .map(e => Math.round(parseFloat(getComputedStyle(e).strokeDashoffset) || 0)),
  cross0: getComputedStyle(cons.querySelector('.wcons__cross')).transform };
