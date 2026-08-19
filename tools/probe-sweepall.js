/* Scroll the whole page and assert nothing regressed: no console errors, every
   section reaches its settled state, and the stage stays on whole pixels. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const origErr = console.error;
console.error = function () { errs.push('console.error: ' + [].slice.call(arguments).join(' ')); origErr.apply(console, arguments); };
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.querySelector('.offerings');
const max = document.documentElement.scrollHeight - innerHeight;
const fracs = new Set();
for (let s = 0; s <= max; s += 250) {
  scrollTo(0, s); await raf(); await raf();
  const v = getComputedStyle(off).getPropertyValue('--sec2-y').trim();
  const n = parseFloat(v);
  if (n !== Math.round(n)) fracs.add(v);
}
scrollTo(0, 0); await raf();
/* re-visit each section and record whether it settled */
async function land(id) {
  const el = document.getElementById(id);
  for (let s = 0; s <= max; s += 250) {
    scrollTo(0, s); await raf();
    const r = el.getBoundingClientRect();
    if (r.top <= innerHeight * 0.3 && r.bottom > 0) break;
  }
  for (let i = 0; i < 40; i++) await raf();
  await new Promise(r => setTimeout(r, 2200));
  return el.className;
}
const states = {};
for (const id of ['offCol', 'wkCol', 'stCol', 'faqCol']) {
  const el = document.getElementById(id);
  states[id] = el ? await land(id) : 'NO SUCH ELEMENT';
}
return { consoleErrors: errs.slice(0, 8), fractionalStageValues: [...fracs].slice(0, 6),
         docHeight: document.documentElement.scrollHeight, states };
