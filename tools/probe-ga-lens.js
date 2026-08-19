const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 20; i++) await raf();
await wait(2000);
const all = [...document.querySelectorAll('.glasset__l')];
return all.map(e => ({
  cls: e.className,
  hasDataGlass: e.hasAttribute('data-glass'),
  backdrop: getComputedStyle(e).backdropFilter,
  clip: getComputedStyle(e).clipPath,
  blend: getComputedStyle(e).mixBlendMode,
  filter: getComputedStyle(e).filter,
  bg: getComputedStyle(e).backgroundColor
}));
