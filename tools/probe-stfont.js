/* Does the focused line rasterise better as a REAL 35.2px than as a 32px
   scaled 1.1 by the compositor? Renders it both ways for a diff. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const sp = document.getElementById('studio');
window.scrollTo(0, Math.round(sp.getBoundingClientRect().top + window.scrollY - 1080));
for (let i = 0; i < 90; i++) await raf();
await new Promise(r => setTimeout(r, 3500));
window.ST.park(0);
await new Promise(r => setTimeout(r, 1200));
const span = document.querySelector('.studio__line[data-i="0"] > span');
if (H.get('mode') === 'native') {
  span.style.transition = 'none';
  span.style.transform  = 'none';
  span.style.fontSize   = '35.2px';
  span.style.lineHeight = '47.52px';
  span.style.letterSpacing = '-0.704px';
  span.style.margin = '0';                 /* 47.52 in a 48 slot */
}
for (let i = 0; i < 20; i++) await raf();
const r = span.getBoundingClientRect(), p = document.getElementById('stCol').getBoundingClientRect();
return { mode: H.get('mode') || 'transform',
         box: { x: +(r.x - p.x).toFixed(2), y: +(r.y - p.y - 252).toFixed(2),
                w: +r.width.toFixed(2), h: +r.height.toFixed(2) } };
