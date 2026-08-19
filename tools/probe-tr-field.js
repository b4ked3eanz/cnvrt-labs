/* Look at the ORDER FIELD itself, not at text seen through it.

   Draws, for the lede's texture: the raw order map, then the mask that map
   actually produces at three points on the sentence's own progress (threshold
   + soak table applied in JS, identical arithmetic to the filter). Text in the
   way makes it impossible to tell a weak field from a strong one that the soak
   curve is crushing — this separates them.

   #u= the sentence's own progress for the middle row. */
const raf = () => new Promise(r => requestAnimationFrame(r));
if (!window.TR) return { error: 'TR missing' };

/* any numeric key in the hash is pushed into TR.P and the field re-baked */
const q = {};
location.hash.slice(1).split('&').forEach(kv => {
  const [k, v] = kv.split('=');
  if (k && v !== undefined && isFinite(+v)) q[k] = +v;
});
delete q.f;
if (Object.keys(q).length) TR.tune(q);

const img = document.querySelector('#tr-m0 image');
const href = img.getAttribute('href');
const src = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = href; });

const P = TR.P;
const US = [0.25, 0.45, 0.65];

/* scale the strip to fit the shot */
const SW = 1500, SH = Math.round(src.height * SW / src.width);
const rows = 1 + US.length;
const cv = document.createElement('canvas');
cv.width = SW; cv.height = rows * (SH + 26) + 10;
Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999 });
document.body.appendChild(cv);
const g = cv.getContext('2d');
g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);

/* read the texture at native size */
const t = document.createElement('canvas');
t.width = src.width; t.height = src.height;
const tg = t.getContext('2d', { willReadFrequently: true });
tg.drawImage(src, 0, 0);
const D = tg.getImageData(0, 0, t.width, t.height).data;

function soak (v) {                    // the feFuncX type="table" mapping
  const T = P.soak, n = T.length - 1;
  if (v <= 0) return T[0];
  if (v >= 1) return T[n];
  const k = Math.min(n - 1, Math.floor(v * n));
  return T[k] + (v * n - k) * (T[k + 1] - T[k]);
}

let y = 0;
function strip (label, fn) {
  g.fillStyle = '#6f6'; g.font = '14px monospace';
  g.fillText(label, 6, y + 16); y += 26;
  const out = document.createElement('canvas');
  out.width = t.width; out.height = t.height;
  const og = out.getContext('2d');
  const im = og.createImageData(t.width, t.height);
  for (let k = 0; k < t.width * t.height; k++) {
    const o = fn(D[k * 4] / 255);
    im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = Math.round(o * 255);
    im.data[k * 4 + 3] = 255;
  }
  og.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(out, 0, y, SW, SH);
  y += SH;
}

strip('ORDER FIELD  cell ' + P.chunkX + 'x' + P.chunkY + ' ' + P.fiberX + 'x' + P.fiberY + ' ' + P.grainX + 'x' + P.grainY +
      '  amp ' + P.chunk + '/' + P.fiber + '/' + P.grain + '  warp ' + P.warp,
      v => v);
US.forEach(u => {
  const p = 1 - Math.pow(1 - u, 1.6);
  const slope = -1 / P.edge, inter = p * (1 + P.edge) / P.edge;
  strip('MASK at u=' + u.toFixed(2) + '  (edge ' + P.edge + ', soak [' + P.soak + '])',
        v => soak(Math.max(0, Math.min(1, slope * v + inter))));
});

for (let i = 0; i < 3; i++) await raf();
return { texture: [src.width, src.height], rows, shown: US };
