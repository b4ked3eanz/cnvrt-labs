const n = document.querySelector('.studio__note');
const cs = getComputedStyle(n);
/* natural width with no box constraint */
const probe = n.cloneNode(true);
probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:auto;white-space:nowrap;'
  + 'font:' + cs.font + ';letter-spacing:' + cs.letterSpacing;
document.body.appendChild(probe);
const nat = probe.getBoundingClientRect();
probe.remove();
const heads = [...document.querySelectorAll('.studio__head span')].map(s => {
  const r = s.getBoundingClientRect(); return { t: s.textContent.trim() || 'icon', w: +r.width.toFixed(2) };
});
const lines = [...document.querySelectorAll('.studio__line')].map(l => {
  const p = l.cloneNode(true); p.style.cssText = 'position:absolute;left:-9999px;width:auto;white-space:nowrap';
  document.body.appendChild(p); const w = p.getBoundingClientRect().width; p.remove();
  return { t: l.textContent.slice(0, 18), w: +w.toFixed(2) };
});
return { note: { natural: +nat.width.toFixed(2), figma: 109, font: cs.font, ls: cs.letterSpacing },
         heads, headTotal: +document.querySelector('.studio__head').getBoundingClientRect().width.toFixed(2),
         lines };
