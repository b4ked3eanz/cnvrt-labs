/* Is the construction genuinely invisible before its trigger, and does it fire
   on the glass box's top edge? Walk in and report both. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const cons = document.getElementById('wkCons');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const out = [];
for (let dy = -600; dy <= 1900; dy += 150) {
  window.scrollTo(0, Math.round(secTop + dy));
  for (let i = 0; i < 25; i++) await raf();
  const st = window.WK.state();
  const hb = document.getElementById('wkHeadBox').getBoundingClientRect();
  /* "invisible" measured, not assumed: a stroke whose dash offset equals its
     own dash length is drawing nothing at all */
  const solid = [...cons.querySelectorAll('.wcons__line')]
    .filter(e => e.getAttribute('class').indexOf('--dash') < 0);
  const hidden = solid.filter(e => {
    const o = parseFloat(getComputedStyle(e).strokeDashoffset) || 0;
    const d = parseFloat((getComputedStyle(e).strokeDasharray || '0').split(/[ ,]/)[0]) || 1;
    return o > d * 0.98;
  }).length;
  const cross0 = getComputedStyle(cons.querySelector('.wcons__cross')).transform;
  out.push({ dy, colTop: Math.round(col.getBoundingClientRect().top),
             headTop: Math.round(hb.top), drawn: st.drawn,
             solidHidden: hidden + '/' + solid.length,
             cross: cross0 === 'matrix(0, 0, 0, 0, 0, 0)' ? 'scale(0)' : cross0.slice(0, 18) });
}
return { vh: innerHeight, log: window.WK.state().landLog, rows: out };
