/* The lens: does it attach only while the turn runs, peak at 90deg, and detach
   at both ends? And do the three channels actually land ca apart? */
const raf = () => new Promise(r => requestAnimationFrame(r));
const lens = document.getElementById('wkLens');
const max = document.documentElement.scrollHeight - innerHeight;
const rd = id => { const e = document.getElementById(id); return e ? +e.getAttribute('scale') : null; };
const rows = [];
let s = 0;
for (const target of [0, 0.2, 0.35, 0.5, 0.52, 0.7, 0.85, 1]) {
  for (; s <= max; s += 80) {
    scrollTo(0, s); for (let i = 0; i < 2; i++) await raf();
    if (window.WK.state().exitP >= target) break;
  }
  for (let i = 0; i < 6; i++) await raf();
  const st = window.WK.state();
  const bl = document.getElementById('wkLensBlur');
  rows.push({ target, e: st.exitP, a: st.a, rot: st.rot,
              filter: lens.style.filter || '(detached)',
              R: rd('wkDispR'), G: rd('wkDispG'), B: rd('wkDispB'),
              blur: bl ? +bl.getAttribute('stdDeviation') : null });
}
scrollTo(0, 0); for (let i = 0; i < 40; i++) await raf();
const mapEl = document.getElementById('wkLensMap');
return { rows, afterHandBack: lens.style.filter || '(detached)',
         mapBaked: !!(mapEl && (mapEl.getAttribute('href') || '').indexOf('data:image') === 0) };
