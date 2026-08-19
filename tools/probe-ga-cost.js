const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
const el = document.querySelector('.glasset__l');
const glow = document.querySelector('.glasset__glow');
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
  return label + ': ' + t[t.length >> 1].toFixed(1) + 'ms  (box ' + el.offsetWidth + ')';
}
function set(a) { for (var k in a) el.setAttribute(k, a[k]); el.__glassKey = null; CNVRT_GLASS.build(el); }
const shipped = el.getAttribute('data-glass-bloom');
const out = [];
out.push(await census('everything on', 55));
glow.style.display = 'none';
out.push(await census('  - baked glow', 55));
set({ 'data-glass-bloom': '' });
out.push(await census('  - in-filter bloom too (lens only)', 55));
el.style.display = 'none';
out.push(await census('  - lens too (page alone)', 55));
el.style.display = ''; glow.style.display = ''; set({ 'data-glass-bloom': shipped });
out.push(await census('back to everything', 55));
return out;
