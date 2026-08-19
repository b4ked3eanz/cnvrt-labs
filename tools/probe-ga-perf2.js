/* Which of the three layers costs what. Same moving-scroll census, one layer
   hidden at a time. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
const L = {
  base: document.querySelector('.glasset__l--base'),
  mid:  document.querySelector('.glasset__l--mid'),
  top:  document.querySelector('.glasset__l--top')
};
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
  return { at: label, median: +t[t.length >> 1].toFixed(2), p90: +t[Math.floor(t.length * .9)].toFixed(2) };
}
const show = k => Object.keys(L).forEach(n => L[n].style.display = k.includes(n) ? '' : 'none');
const out = [];
show(['base','mid','top']); out.push(await census('all three', 80));
show([]);                   out.push(await census('none', 80));
show(['base']);             out.push(await census('base only (backdrop-filter lens)', 80));
show(['mid']);              out.push(await census('mid only (blur 13 + plus-lighter)', 80));
show(['top']);              out.push(await census('top only (blur 94 + plus-lighter)', 80));
show(['mid','top']);        out.push(await census('mid+top (no lens)', 80));
show(['base','mid','top']);
return out;
