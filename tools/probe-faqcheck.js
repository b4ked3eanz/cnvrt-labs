/* Verify the FAQ after the fidelity pass: geometry, states, interaction. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('faqCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; } }
for (let s = hit; s >= 0; s -= 20) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top >= 0) { hit = s; break; } }
scrollTo(0, hit); for (let i = 0; i < 60; i++) await raf();

const cb = col.getBoundingClientRect();
const L = (sel, p) => { const r = document.querySelector(sel).getBoundingClientRect();
  return { x: +(r.left - cb.left).toFixed(1), y: +(r.top - cb.top).toFixed(1),
           w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
const rows = [...col.querySelectorAll('.faq__row')];
const paths = [...col.querySelectorAll('.faqcons__line')].map(p => {
  const b = p.getBBox();
  return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
});
/* the marks must NOT be inside the masked group */
const marksG = col.querySelector('.faqcons__marks');
const inMask = !!(marksG && marksG.closest('g[mask]'));

/* interaction: shut the open row, open row 2, measure */
const before = rows.map(r => Math.round(r.getBoundingClientRect().height));
rows[2].click();
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 700));
const after = rows.map(r => Math.round(r.getBoundingClientRect().height));
const chev = getComputedStyle(rows[2].querySelector('.faq__chev')).transform;

return {
  consoleErrors: errs,
  cloud: L('.faq__cloud'),                 // want x260 y304 44x44
  head:  L('.faq__head'),                  // want x260 y222
  list:  L('.faq__list'),                  // want x730 y222
  chevOpacity: getComputedStyle(document.querySelector('.faq__chev')).opacity,
  rowBorder: getComputedStyle(rows[0]).borderBottomWidth + ' bottom / ' +
             getComputedStyle(rows[0]).borderTopWidth + ' top',
  lastRowBorder: getComputedStyle(rows[6]).borderBottomWidth,
  qFont: getComputedStyle(rows[0].querySelector('.faq__q')).fontWeight + ' / ls ' +
         getComputedStyle(rows[0].querySelector('.faq__q')).letterSpacing,
  paths, marksInsideMask: inMask,
  marked: col.classList.contains('is-marked'), settled: col.classList.contains('is-settled'),
  heightsBefore: before, heightsAfter: after, row2ChevRotated: chev
};
