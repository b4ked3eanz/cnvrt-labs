/* The ladder from REAL SCROLL, no parking. A ladder wired to the wrong
   variable passes the parked probe and fails here. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sp = document.getElementById('studio');
const top = sp.getBoundingClientRect().top + window.scrollY;
const out = [];
for (const d of [-2400, -1800, -1500, -1200, -900, -600, -300, 0, 400]) {
  window.scrollTo(0, Math.max(0, Math.round(top + d)));
  for (let i = 0; i < 40; i++) await raf();
  const s = window.ST.state();
  const L = [...document.querySelectorAll('.studio__line')].map(l =>
    +(new DOMMatrixReadOnly(getComputedStyle(l).transform)).a.toFixed(2));
  out.push({ d, scroll: window.scrollY, v: s.v, u: s.u, index: s.index,
             scales: L, drawn: document.getElementById('stCol').classList.contains('is-settled') });
}
return { listMid: window.ST.state().listMid, W: window.ST.state().W, sweep: out };
