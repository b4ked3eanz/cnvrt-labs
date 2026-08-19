while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('stCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; } }
scrollTo(0, hit); for (let i=0;i<40;i++) await raf();
await new Promise(r => setTimeout(r, 3500));
const svg = document.getElementById('stCons');
const h = svg.querySelector('.stcons__h');
const chain = [];
let n = svg;
while (n && n !== document.documentElement) {
  const cs = getComputedStyle(n);
  if (cs.filter !== 'none' || cs.transform !== 'none' || cs.opacity !== '1' || cs.willChange !== 'auto')
    chain.push({ el: n.tagName + '.' + (n.getAttribute('class')||'').split(' ')[0],
                 filter: cs.filter, transform: cs.transform, opacity: cs.opacity, willChange: cs.willChange });
  n = n.parentNode;
}
return {
  colClasses: col.className,
  svgRect: svg.getBoundingClientRect().toJSON(),
  svgViewBox: svg.getAttribute('viewBox'),
  hLine: { d: h.getAttribute('d'), cs: (({stroke,strokeWidth,strokeLinecap,strokeOpacity,vectorEffect,filter,shapeRendering}) =>
            ({stroke,strokeWidth,strokeLinecap,strokeOpacity,vectorEffect,filter,shapeRendering}))(getComputedStyle(h)),
            rect: h.getBoundingClientRect().toJSON() },
  chain
};
