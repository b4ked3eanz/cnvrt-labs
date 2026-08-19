/* WHERE DOES --wk-par ACTUALLY LAND. The property-scoping patch moved this
   value off `#wkCol` and onto the two elements whose rules name it, and the
   mirror diff says the copy moved. This reports, at four scroll stops, the
   computed value on every candidate host and the box each consumer ends up
   with, so the answer is a number rather than a reading of the CSS. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

const col = document.getElementById('wkCol');
const content = document.getElementById('wkContent');
const cons = document.getElementById('wkCons');
const root = document.documentElement;

const cv = (el, p) => el ? getComputedStyle(el).getPropertyValue(p).trim() : null;
const box = el => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10,
          Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10];
};

const out = [];
for (const y of [3600, 5200, 8400, 9600]) {
  scrollTo(0, y);
  for (let i = 0; i < 120; i++) await raf();
  const h1 = content && content.querySelector('h2, h1, .work__head, *');
  out.push({
    y,
    par: { root: cv(root, '--wk-par'), col: cv(col, '--wk-par'),
           content: cv(content, '--wk-par'), cons: cv(cons, '--wk-par') },
    tf: { content: content && getComputedStyle(content).transform,
          cons: cons && getComputedStyle(cons).transform },
    box: { content: box(content), cons: box(cons), first: box(h1) },
    state: window.WK && window.WK.state ? {
      par: window.WK.state().par, pinT: window.WK.state().pinT,
      relP: window.WK.state().relP } : null
  });
}
return out;
