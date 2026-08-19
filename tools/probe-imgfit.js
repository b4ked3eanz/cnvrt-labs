/* NATURAL PIXELS vs PAINTED PIXELS, for every image on the page.
   Decode cost and GPU memory scale with the SOURCE, not with the box it is
   drawn into — optimizer.md §9. An image whose ratio is far above 1 is paying
   for pixels nobody can see. Background images are included: they are the ones
   that never show up in an <img> audit. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 2000));
const dpr = devicePixelRatio;
const out = [];
function push(src, nw, nh, el, how) {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const bw = Math.round(r.width), bh = Math.round(r.height);
  if (!nw || !nh) return;
  out.push({ src: String(src).replace(/^.*\/assets\//, 'assets/').replace(/[?#].*$/, ''),
             nat: nw + 'x' + nh, box: bw + 'x' + bh, how,
             /* the largest linear scale-down, i.e. how many source px per painted px */
             over: bw && bh ? +(Math.max(nw / (bw * dpr), nh / (bh * dpr))).toFixed(2) : null,
             fit: cs.objectFit || cs.backgroundSize, el: el.tagName.toLowerCase() +
               (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [].join.call(el.classList, '.') : '') });
}
document.querySelectorAll('img').forEach(function (im) { push(im.currentSrc || im.src, im.naturalWidth, im.naturalHeight, im, 'img'); });
/* background-image: the natural size has to be fetched, so do it once per url */
const bgs = new Map();
document.querySelectorAll('*').forEach(function (el) {
  const b = getComputedStyle(el).backgroundImage;
  if (!b || b === 'none') return;
  const m = b.match(/url\("?([^")]+)"?\)/);
  if (!m || /^data:/.test(m[1])) return;
  if (!bgs.has(m[1])) bgs.set(m[1], []);
  bgs.get(m[1]).push(el);
});
for (const [url, els] of bgs) {
  const nat = await new Promise(function (res) {
    const i = new Image(); i.onload = function () { res([i.naturalWidth, i.naturalHeight]); };
    i.onerror = function () { res([0, 0]); }; i.src = url;
  });
  els.forEach(function (el) { push(url, nat[0], nat[1], el, 'bg'); });
}
out.sort(function (a, b) { return (b.over || 0) - (a.over || 0); });
return { dpr, vw: innerWidth, count: out.length, images: out };
