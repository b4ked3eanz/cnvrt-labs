/* What the studio construction actually renders: class, dash, bbox, masks. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('stCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; } }
for (let s = hit; s >= 0; s -= 20) { scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top >= 0) { hit = s; break; } }
scrollTo(0, hit);
for (let i = 0; i < 40; i++) await raf();
await new Promise(r => setTimeout(r, 3000));

const svg = document.getElementById('stCons');
const out = [];
svg.querySelectorAll('path').forEach(p => {
  const cs = getComputedStyle(p);
  const b = p.getBBox();
  let masks = [], n = p;
  while (n && n !== svg) { if (n.getAttribute && n.getAttribute('mask')) masks.push(n.getAttribute('mask')); n = n.parentNode; }
  out.push({ cls: p.getAttribute('class'),
             d: (p.getAttribute('d') || '').slice(0, 46),
             dash: cs.strokeDasharray, off: cs.strokeDashoffset,
             w: cs.strokeWidth, op: cs.strokeOpacity, stroke: cs.stroke,
             bbox: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)],
             masks });
});
return { svgBox: svg.getAttribute('viewBox'),
         svgSize: [svg.clientWidth, svg.clientHeight],
         colH: col.getBoundingClientRect().height,
         geoMask: svg.querySelector('.stcons__geo') ? svg.querySelector('.stcons__geo').getAttribute('mask') : null,
         paths: out };
