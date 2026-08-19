/* Layer-by-layer diagnostic for section 3: where each layer actually lands,
   and what each one contributes to a handful of probe pixels. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const K = window.WORK_TUNE;
window.scrollTo(0, Math.round(off.getBoundingClientRect().top + window.scrollY + 1800 + K.hold0 * innerHeight * 0.5));
for (let i = 0; i < 90; i++) await raf();
await new Promise(r => setTimeout(r, 2600));
for (let i = 0; i < 20; i++) await raf();

const base = col.getBoundingClientRect();
const R = s => { const e = document.querySelector(s); if (!e) return 'MISSING';
  const b = e.getBoundingClientRect();
  return [+b.x.toFixed(1), +(b.y - base.top).toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)]; };
const C = (s, ...props) => { const e = document.querySelector(s); if (!e) return 'MISSING';
  const cs = getComputedStyle(e); const o = {}; props.forEach(p => o[p] = cs[p]); return o; };

return {
  rects: {
    dev:      R('.work__dev'),
    devclip:  R('.work__devclip'),
    monitor:  R('.work__monitor'),
    veil:     R('.work__monitor--veil'),
    glowWrap: R('.work__glow'),
    gFar:     R('.work__glow i.g-far'),
    gNear:    R('.work__glow i.g-near'),
    gSoft:    R('.work__glow i.g-soft'),
    screen:   R('.work__screen'),
    pic:      R('.work__pic'),
    slide0:   R('.work__slide'),
    sglowFar: R('.work__sglow--far'),
    grid:     R('.work__grid')
  },
  styles: {
    gFar:  C('.work__glow i.g-far',  'mixBlendMode', 'filter', 'backgroundColor', 'opacity', 'clipPath', 'position'),
    gSoft: C('.work__glow i.g-soft', 'mixBlendMode', 'filter', 'backgroundColor', 'opacity', 'clipPath'),
    screen:C('.work__screen', 'clipPath', 'backgroundColor', 'overflow'),
    grid:  C('.work__grid',  'mixBlendMode', 'opacity', 'objectFit', 'width', 'height'),
    sglow: C('.work__sglow--near', 'mixBlendMode', 'filter', 'opacity'),
    veil:  C('.work__monitor--veil', 'backgroundColor', 'opacity', 'position', 'width', 'height', 'display'),
    dev:   C('.work__dev', 'transform', 'transformOrigin'),
    col:   C('#wkCol', 'isolation', 'zIndex', 'transform', 'filter', 'mixBlendMode'),
    frame: C('.offerings__frame', 'overflow', 'height', 'transform', 'isolation')
  },
  imgs: {
    gridNatural: (() => { const g = document.querySelector('.work__grid');
      return g ? [g.naturalWidth, g.naturalHeight, g.complete] : null; })(),
    monNatural: (() => { const g = document.querySelector('.work__monitor');
      return g ? [g.naturalWidth, g.naturalHeight, g.complete] : null; })()
  },
  consChildIndex: [...col.children].map(e => e.className || e.id)
};
