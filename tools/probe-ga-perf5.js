/* Snapshot or graph? Same 591x591 element, three different backdrop-filters:
   the shipped SVG graph, a bare 2px blur, and nothing. If the bare blur costs
   what the graph costs, the money is in snapshotting a 591x591 backdrop and no
   amount of simplifying the filter will help. Also checks will-change. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
const base = document.querySelector('.glasset__l--base');
document.querySelector('.glasset__l--mid').style.display = 'none';
document.querySelector('.glasset__l--top').style.display = 'none';
const shipped = getComputedStyle(base).backdropFilter;
async function census(label, frames) {
  const from = secTop - 500, to = secTop + 500;
  scrollTo(0, from);
  for (let i = 0; i < 25; i++) await raf();
  const t = []; let prev = performance.now();
  for (let i = 0; i < frames; i++) {
    scrollTo(0, from + (to - from) * (i / frames));
    await raf();
    const now = performance.now(); t.push(now - prev); prev = now;
  }
  t.sort((a, b) => a - b);
  return { at: label, median: +t[t.length >> 1].toFixed(2) };
}
const set = v => { base.style.backdropFilter = v; base.style.webkitBackdropFilter = v; };
const out = [];
set('none');                 out.push(await census('backdrop-filter: none', 70));
set('blur(2px)');            out.push(await census('bare blur(2px)', 70));
set('opacity(1)');           out.push(await census('bare opacity(1) — snapshot only', 70));
set(shipped);                out.push(await census('shipped SVG graph', 70));
base.style.willChange = 'auto';
                             out.push(await census('shipped, will-change:auto', 70));
base.style.willChange = '';
return out;
