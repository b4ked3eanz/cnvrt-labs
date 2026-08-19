/* Park where the seam is visible and report the exact row it sits on, plus what
   each layer contributes either side of it. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
window.scrollTo(0, Math.round(off.getBoundingClientRect().top + window.scrollY + 1800 * 0.62));
for (let i = 0; i < 140; i++) await raf();
const t = col.getBoundingClientRect();
const R = s => { const e = document.querySelector(s); if (!e) return null;
  const b = e.getBoundingClientRect(); return [+b.top.toFixed(1), +b.bottom.toFixed(1)]; };
return {
  colTop: +t.top.toFixed(1),
  bands: {
    'work__col': R('#wkCol'),
    'work__dev': R('.work__dev'),
    'work__devclip': R('.work__devclip'),
    'monitor': R('.work__monitor'),
    'veil': R('.work__monitor--veil'),
    'glow g-far': R('.work__glow i.g-far'),
    'glow g-soft': R('.work__glow i.g-soft'),
    'offerings frame': R('.offerings__frame'),
    'offerings col': R('.offerings__col')
  },
  clip: getComputedStyle(document.querySelector('.work__devclip')).clipPath,
  colBg: getComputedStyle(col).backgroundColor,
  frameBg: getComputedStyle(document.querySelector('.offerings__frame')).backgroundColor,
  bodyBg: getComputedStyle(document.body).backgroundColor,
  devS: getComputedStyle(col).getPropertyValue('--wk-dev-s')
};
