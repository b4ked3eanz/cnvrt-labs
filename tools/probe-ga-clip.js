/* Where does the glow stop? Scans outward from the shape and reports the box. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 30; i++) await raf();
await wait(2500);
const el = document.querySelector('.glasset__l');
const r = el.getBoundingClientRect();
const pad = parseFloat(getComputedStyle(el).getPropertyValue('--ga-pad')) || 0;
return {
  pad,
  elementBox: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
  shapeBox: { x: +(r.left + pad).toFixed(1), y: +(r.top + pad).toFixed(1), w: 591, h: 591 },
  bloomAttr: el.getAttribute('data-glass-bloom'),
  /* 3 sigma is where a Gaussian is done; anything less and the box cuts it */
  needed: Math.ceil(3 * Math.max.apply(null,
      (el.getAttribute('data-glass-bloom')||'0').split(',').map(s => parseFloat(s))))
};
