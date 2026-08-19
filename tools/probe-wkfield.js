/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* Section 3's construction now carries section 2's opacity field. Check:
   the field exists, the strokes are inside it, the marks are OUTSIDE it,
   the stops split on settle, and the cursor moves the spot. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('wkCol');
const svg = document.getElementById('wkCons');
const read = () => {
  const i = document.querySelector('.wcons__stop--in');
  const o = document.querySelector('.wcons__stop--out');
  return i && o ? [+getComputedStyle(i).stopOpacity, +getComputedStyle(o).stopOpacity] : null;
};
/* scroll in until it draws */
let drewAt = null;
for (let s = 1500; s <= 3400; s += 40) {
  scrollTo(0, s);
  for (let i = 0; i < 3; i++) await raf();
  if (!drewAt && col.classList.contains('is-drawing')) drewAt = s;
  if (drewAt) break;
}
const mid = { cls: col.className.replace('work__col','').trim(), stops: read() };
const t0 = performance.now();
while (!col.classList.contains('is-settled') && performance.now() - t0 < 9000) await raf();
for (let i = 0; i < 10; i++) await raf();
const end = { cls: col.className.replace('work__col','').trim(), stops: read() };

const grad = document.getElementById('wkConsSpot');
const before = [grad.getAttribute('cx'), grad.getAttribute('cy')];
const b = svg.getBoundingClientRect();
col.dispatchEvent(new PointerEvent('pointermove', {
  clientX: b.left + b.width * 0.25, clientY: b.top + b.height * 0.40, bubbles: true }));
await raf();
const after = [grad.getAttribute('cx'), grad.getAttribute('cy')];

const geo = svg.querySelector('g[mask]');
return {
  drewAt, mid, end,
  fieldMaskExists: !!document.getElementById('wkConsField'),
  linesInsideField: geo ? geo.querySelectorAll('.wcons__line').length : 0,
  linesOutsideField: svg.querySelectorAll(':scope > .wcons__line').length,
  marksOutsideField: geo ? svg.querySelectorAll('.wcons__cross').length -
                           geo.querySelectorAll('.wcons__cross').length : null,
  spotBefore: before, spotAfter: after,
  viewBox: svg.getAttribute('viewBox')
};
