/* Park the page ON the section 2 / section 3 boundary and report what actually
   crosses it. #f=<0..1> picks how far through the handover to stop:
   0 = section 2 landed, 1 = section 3 landed. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const f = H.has('f') ? +H.get('f') : 0.5;

const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
window.scrollTo(0, Math.round(secTop + 1800 * f));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, 1200));
for (let i = 0; i < 30; i++) await raf();

const R = s => { const e = document.querySelector(s); if (!e) return null;
  const b = e.getBoundingClientRect();
  return [+b.x.toFixed(1), +b.y.toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)]; };

/* The three things the seam has to let through. Each is reported as its box in
   VIEWPORT space, so "does it cross y = section 3's top" is readable directly. */
const s3top = col.getBoundingClientRect().top;
const consEl = document.querySelector('.cons');         // section 2's construction
const cons2 = consEl ? consEl.getBoundingClientRect() : null;

return {
  f,
  scrollY: window.scrollY,
  sec2y: getComputedStyle(off).getPropertyValue('--sec2-y').trim(),
  stageTransform: getComputedStyle(document.querySelector('.offerings__frame')).transform,
  stageHeight: getComputedStyle(document.querySelector('.offerings__frame')).height,
  stageOverflow: getComputedStyle(document.querySelector('.offerings__frame')).overflow,
  sec3Top: +s3top.toFixed(1),
  crossings: {
    'sec2 construction bottom vs sec3 top':
      cons2 ? [+cons2.bottom.toFixed(1), +s3top.toFixed(1),
               cons2.bottom > s3top ? 'CROSSES DOWN by ' + (cons2.bottom - s3top).toFixed(0) + 'px'
                                    : 'stops short'] : null,
    'sec3 verticals top vs sec3 top':
      (() => { const p = document.querySelector('.wcons__line--dash');
        if (!p) return null;
        const b = p.getBoundingClientRect();
        return [+b.top.toFixed(1), +s3top.toFixed(1),
                b.top < s3top ? 'CROSSES UP by ' + (s3top - b.top).toFixed(0) + 'px' : 'stops short']; })(),
    'sec3 glow top vs sec3 top':
      (() => { const g = document.querySelector('.work__glow i.g-far');
        if (!g) return null;
        const b = g.getBoundingClientRect();
        /* the box is the plate; the blur reaches 3 sigma past it */
        const sig = parseFloat((getComputedStyle(g).filter.match(/blur\(([\d.]+)px\)/) || [0, 0])[1]) || 0;
        const reach = b.top - 3 * sig;
        return [+reach.toFixed(1), +s3top.toFixed(1), 'sigma ' + sig,
                reach < s3top ? 'CROSSES UP by ' + (s3top - reach).toFixed(0) + 'px' : 'stops short']; })()
  },
  boxes: { stage: R('.offerings__frame'), sec2col: R('.offerings__col'),
           sec3col: R('#wkCol'), cons2: cons2 ? [+cons2.x.toFixed(1), +cons2.y.toFixed(1),
                                                 +cons2.width.toFixed(1), +cons2.height.toFixed(1)] : null }
};
