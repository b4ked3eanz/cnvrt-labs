if (!window.ST || !window.ST.park) return { error: 'no ST.park' };
const raf = () => new Promise(r => requestAnimationFrame(r));
const lines = [...document.querySelectorAll('.studio__line')];
const out = [];
for (const u of [0, 0.12, 0.32, 0.34, 0.40, 0.5, 0.66, 0.68, 0.72, 1]) {
  window.ST.park(u);
  await raf(); await raf();
  await new Promise(r => setTimeout(r, 700));   // let the transition land
  out.push({ u, index: window.ST.state().index,
             scales: lines.map(l => {
               const m = new DOMMatrixReadOnly(getComputedStyle(l).transform);
               return +m.a.toFixed(3);
             }),
             ops: lines.map(l => +(+getComputedStyle(l).opacity).toFixed(2)) });
}
return out;
