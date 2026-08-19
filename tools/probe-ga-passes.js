const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
const el = document.querySelector('.glasset__l');
async function census(label, frames) {
  const from = secTop - 400, to = secTop + 400;
  scrollTo(0, from);
  for (let i = 0; i < 22; i++) await raf();
  const t = []; let prev = performance.now();
  for (let i = 0; i < frames; i++) {
    scrollTo(0, from + (to - from) * (i / frames));
    await raf();
    const n = performance.now(); t.push(n - prev); prev = n;
  }
  t.sort((a, b) => a - b);
  return label + ': ' + t[t.length >> 1].toFixed(1) + 'ms';
}
function set(v) { el.setAttribute('data-glass-passes', v); el.__glassKey = null; CNVRT_GLASS.build(el); }
const out = [];
set(3); out.push(await census('3 colour passes', 55));
set(2); out.push(await census('2 colour passes', 55));
el.style.display='none'; out.push(await census('page alone', 55)); el.style.display='';
set(3);
return out;
