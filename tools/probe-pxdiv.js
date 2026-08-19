while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 1) break; }
for (let i = 0; i < 40; i++) await raf();
const card = document.querySelector('.price__card--1');
const left = card.querySelector('.price__left');
const right = card.querySelector('.price__right');
const cv = card.querySelector('.price__cv');
const row = card.querySelector('.price__row');
const R = n => { const r = n.getBoundingClientRect();
  return [+r.left.toFixed(2), +r.top.toFixed(2), +r.width.toFixed(2), +r.right.toFixed(2)]; };
const out = { card: R(card), row: R(row), left: R(left), right: R(right), cv: R(cv),
  cvOpacity: getComputedStyle(cv).opacity, cvLive: cv.classList.contains('is-live'),
  cvZ: getComputedStyle(cv).zIndex };
if (/nocv/.test(location.hash)) {
  card.querySelectorAll('.price__cv').forEach(n => n.style.display = 'none');
  for (let i = 0; i < 4; i++) await raf();
}
return out;
