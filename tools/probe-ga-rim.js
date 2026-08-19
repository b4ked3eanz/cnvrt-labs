/* Read the baked rim texture straight back out and profile it, so the rim is
   measured at the source instead of inferred from the composited page. */
const raf = () => new Promise(r => requestAnimationFrame(r));
for (let i = 0; i < 8; i++) await raf();
const url = getComputedStyle(document.documentElement).getPropertyValue('--ga-rim').trim();
const m = url.match(/url\("(.+)"\)/);
if (!m) return { error: 'no --ga-rim', raw: url.slice(0, 80) };
const img = new Image();
await new Promise(r => { img.onload = r; img.src = m[1]; });
const c = document.createElement('canvas');
c.width = img.width; c.height = img.height;
const cx = c.getContext('2d');
cx.drawImage(img, 0, 0);
const d = cx.getImageData(0, 0, c.width, c.height).data;
const A = (x, y) => d[(y * c.width + x) * 4 + 3];
// column through the ring's bottom band: local x=295, inner edge local y=523.2
const col = [];
for (let y = 518; y <= 600; y += 2) col.push([y, A(295, y)]);
// row through the left band: local y=295, inner edge local x=67.8..? outer x=0
const row = [];
for (let x = 0; x <= 80; x += 2) row.push([x, A(x, 295)]);
return { tex: [c.width, c.height], bottomBandCol: col, leftBandRow: row };
