/* Land the pricing state and crop on one card. #c=1|2|3 picks it, #all crops
   the whole stack. Reports what the badge and the card's stroke actually
   computed to, because "missing" and "wrong" look the same in a screenshot. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 1) break; }
for (let i = 0; i < 40; i++) await raf();
const m = /c=(\d)/.exec(location.hash);
const n = m ? +m[1] : 1;
const card = document.querySelector('.price__card--' + n);
const box = /all/.test(location.hash)
  ? document.getElementById('pxCards') : card;
const r = box.getBoundingClientRect();
window.__clip = { x: Math.max(0, r.left - 8), y: scrollY + Math.max(0, r.top - 8),
                  w: Math.min(1920, r.width + 16), h: r.height + 16 };
/* #corner / #badge / #div — magnified crops, because a 1px stroke and a 24px
   glyph are not judgeable in a 931px-wide shot */
if (/corner/.test(location.hash))
  window.__clip = { x: r.left - 6, y: scrollY + r.top - 6, w: 90, h: 60, scale: 8 };
if (/badge/.test(location.hash)) {
  const b = card.querySelector('.price__badge').getBoundingClientRect();
  window.__clip = { x: b.left - 14, y: scrollY + b.top - 14, w: 64, h: 64, scale: 8 };
}
if (/div/.test(location.hash)) {
  const l = card.querySelector('.price__left').getBoundingClientRect();
  window.__clip = { x: l.right - 14, y: scrollY + l.top + 40, w: 28, h: 120, scale: 12 };
}
const cs = n2 => getComputedStyle(n2);
const badge = card.querySelector('.price__badge');
const i0 = badge.querySelector('i');
const before = getComputedStyle(i0, '::before');
const left = card.querySelector('.price__left');
return {
  cardRect: [+r.x.toFixed(1), +r.y.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)],
  badgeRect: (function(b){ return [+b.x.toFixed(1), +b.y.toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)]; })(badge.getBoundingClientRect()),
  badgeIs: badge.children.length,
  iBorder: cs(i0).borderTopWidth + ' ' + cs(i0).borderTopColor,
  iconVar: cs(badge).getPropertyValue('--px-icon').trim(),
  beforeMask: before.maskImage || before.webkitMaskImage,
  beforeSize: before.width + ' x ' + before.height,
  beforeBg: before.backgroundColor,
  cardBorder: cs(card).borderTopWidth + ' / ' + cs(card).borderImageSource.slice(0, 90),
  cardRadius: cs(card).borderRadius,
  leftBefore: (function(x){ return x.width + ' ' + x.backgroundColor + ' right=' + x.right + ' h=' + x.height; })(getComputedStyle(left, '::before')),
  leftAfter:  (function(x){ return x.width + ' ' + x.backgroundColor + ' right=' + x.right + ' h=' + x.height + ' op=' + x.opacity; })(getComputedStyle(left, '::after')),
  leftOverflow: cs(left).overflow
};
