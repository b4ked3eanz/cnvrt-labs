/* Studio's construction: geometry against Figma, and the arcs' tangent points,
   which are the one thing a wrong sweep-flag gets silently backwards. */
const col = document.getElementById('stCol');
const svg = document.getElementById('stCons');
if (!svg) return { error: 'no #stCons' };
const base = col.getBoundingClientRect(), T = 252;
const rel = el => { if (!el) return null; const r = el.getBoundingClientRect();
  return { x: +(r.x - base.x).toFixed(1), y: +(r.y - base.y - T).toFixed(1),
           w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };

/* sample a path's y at a given band x, by walking getPointAtLength */
const yAt = (el, xWant) => {
  const L = el.getTotalLength(); let lo = 0, hi = L;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2, p = el.getPointAtLength(m);
    if (p.x < xWant) lo = m; else hi = m;
  }
  return +(el.getPointAtLength((lo + hi) / 2).y - T).toFixed(2);
};
const arcs = [...svg.querySelectorAll('.stcons__arc')];
return {
  n: svg.querySelectorAll('path').length,
  rect: rel(svg.querySelector('.stcons__rect')),
  vert: rel(svg.querySelector('.stcons__vert')),
  horiz: [...svg.querySelectorAll('.stcons__h')].map(rel),
  /* both arcs are tangent at x=960 — arc A to y=92, arc B to y=450 */
  arcTangents: arcs.map(a => ({ at960: yAt(a, 960), at0: yAt(a, 0), at1920: yAt(a, 1920) })),
  crosses: svg.querySelectorAll('.stcons__cross').length,
  crossPts: [...svg.querySelectorAll('.stcons__crossg')].map(g => g.getAttribute('transform')),
  /* containment: the whole construction must sit inside studio's own panel */
  svgBox: rel(svg),
  clipped: (() => { const b = svg.getBBox();
    return { minY: +(b.y - T).toFixed(1), maxY: +(b.y + b.height - T).toFixed(1),
             insidePanel: b.y >= -1 && b.y + b.height <= 1081 }; })(),
  drawing: col.classList.contains('is-drawing'),
  settled: col.classList.contains('is-settled'),
  marked:  col.classList.contains('is-marked'),
};
