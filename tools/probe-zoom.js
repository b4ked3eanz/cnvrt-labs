/* Does the bigger zoom-out pull bare frame into shot?

   Walks the scroll, reads --hero-zoom, and measures where the bg image's right
   edge actually lands against the hero frame's right edge — from the live
   layout, not from the arithmetic. gapPx > 0 means a sliver of empty frame. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const hero = document.querySelector('.hero');
const box  = document.querySelector('.hero__bg');
const img  = document.querySelector('.hero__bg img');
const out = [];
for (const y of [0, 400, 800, 1100, 1300, 1400, 1450, 1489, 1520]) {
  scrollTo(0, y); for (let i = 0; i < 6; i++) await raf(); await wait(120);
  const z = parseFloat(getComputedStyle(hero).getPropertyValue('--hero-zoom')) || 1;
  const b = box.getBoundingClientRect(), i2 = img.getBoundingClientRect();
  out.push({ y, zoom: +z.toFixed(4),
             gapPx: +(b.right - i2.right).toFixed(2),      // >0 = bare frame at right
             leftOverhangPx: +(b.left - i2.left).toFixed(1) });
}
scrollTo(0, 0);
return out;
