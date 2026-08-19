/* Every element on the page that carries a backdrop-filter or a filter, with
   its rendered size, measured AT each section's scroll position (a filter on a
   0x0 or display:none element costs nothing and must not be counted). */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

function census() {
  const all = document.querySelectorAll('*');
  const bdf = [], flt = [];
  for (const e of all) {
    const cs = getComputedStyle(e);
    const b = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
    const f = cs.filter || 'none';
    const r = e.getBoundingClientRect();
    const on = r.width > 0 && r.height > 0 &&
               r.bottom > -200 && r.top < innerHeight + 200;
    const tag = e.tagName.toLowerCase() +
      (e.id ? '#' + e.id : '') +
      (e.className && typeof e.className === 'string'
        ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
    if (b !== 'none') bdf.push({ el: tag, bdf: b.slice(0, 90),
      w: Math.round(r.width), h: Math.round(r.height),
      px: Math.round(r.width * r.height), onScreen: on });
    if (f !== 'none') flt.push({ el: tag, filter: f.slice(0, 60),
      w: Math.round(r.width), h: Math.round(r.height),
      px: Math.round(r.width * r.height), onScreen: on });
  }
  return { bdf, filters: flt };
}

const out = { at: [] };
const max = document.documentElement.scrollHeight - innerHeight;
for (const [name, y] of [['top', 0], ['offerings', 2100], ['work-pin', 5000],
                         ['pricing', 12000], ['studio', 15000], ['footer', max]]) {
  scrollTo(0, Math.min(y, max));
  for (let i = 0; i < 25; i++) await raf();
  const c = census();
  out.at.push({ name, y: Math.round(scrollY),
    bdfOn: c.bdf.filter(x => x.onScreen),
    bdfOnCount: c.bdf.filter(x => x.onScreen).length,
    bdfOnPx: c.bdf.filter(x => x.onScreen).reduce((s, x) => s + x.px, 0),
    bdfTotal: c.bdf.length,
    filtersOnCount: c.filters.filter(x => x.onScreen).length,
    filtersOnPx: c.filters.filter(x => x.onScreen).reduce((s, x) => s + x.px, 0),
    heaviestFilters: c.filters.filter(x => x.onScreen)
      .sort((a, b) => b.px - a.px).slice(0, 6)
  });
}
out.viewportPx = innerWidth * innerHeight;
out.svgFilterPrimitives = [].slice.call(document.querySelectorAll('filter'))
  .map(f => ({ id: f.id, n: f.children.length,
    kinds: [].slice.call(f.children).map(c => c.tagName).join(','),
    blurs: [].slice.call(f.querySelectorAll('feGaussianBlur'))
      .map(b => b.getAttribute('stdDeviation')),
    region: f.getAttribute('x') + ',' + f.getAttribute('y') + ' ' +
            f.getAttribute('width') + 'x' + f.getAttribute('height') }));
return out;
