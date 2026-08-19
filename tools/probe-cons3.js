/* Does the construction draw where it can be seen? Walk the approach and report
   the first frame it fires, plus the geometry of the new verticals and lattice. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
let fired = null;
for (let dy = -300; dy <= 2000; dy += 60) {
  window.scrollTo(0, Math.round(secTop + dy));
  for (let i = 0; i < 12; i++) await raf();
  const st = window.WK.state();
  if (st.drawn && !fired) fired = { dy, colTop: Math.round(col.getBoundingClientRect().top) };
}
window.scrollTo(0, Math.round(secTop + 1800));
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 3000));
const cons = document.getElementById('wkCons');
return {
  firedAt: fired, vh: innerHeight,
  verticals: [...cons.querySelectorAll('.wcons__line--dash')]
    .map(p => p.getAttribute('d')).filter(d => d.indexOf('V') > 0),
  horizontals: [...cons.querySelectorAll('.wcons__line')]
    .map(p => p.getAttribute('d')).filter(d => d && d.indexOf('H') > 0),
  crosses: cons.querySelectorAll('.wcons__cross').length,
  crossPts: [...cons.querySelectorAll('.wcons__cross')].map(c =>
    c.parentNode.getAttribute('transform'))
};
