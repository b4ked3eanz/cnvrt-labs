/* WHAT MAKES THE DOCUMENT WIDER THAN THE VIEWPORT.
   The compositor's root layer is scrollWidth x scrollHeight, so 240px of
   horizontal overflow inflates a 20000px-tall document layer by 17% — memory
   the GPU pays for on every raster whether or not anyone can scroll to it. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 1500));
const de = document.documentElement;
const vw = de.clientWidth;
const out = [];
document.querySelectorAll('*').forEach(function (el) {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return;
  const right = r.right + scrollX, left = r.left + scrollX;
  if (right > vw + 1 || left < -1) {
    const cs = getComputedStyle(el);
    out.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal === undefined ? '.' + String(el.className).trim().split(/\s+/).join('.') : ''),
               left: Math.round(left), right: Math.round(right), w: Math.round(r.width),
               pos: cs.position, ov: cs.overflow, parent: el.parentElement ? el.parentElement.tagName.toLowerCase() + (el.parentElement.id ? '#' + el.parentElement.id : '') : null });
  }
});
/* only the outermost ones matter — a child inside an overflowing parent is not
   a separate cause */
out.sort((a, b) => b.right - a.right);
return { vw, scrollWidth: de.scrollWidth, bodyScrollWidth: document.body.scrollWidth,
         htmlOverflowX: getComputedStyle(de).overflowX, bodyOverflowX: getComputedStyle(document.body).overflowX,
         count: out.length, worst: out.slice(0, 25) };
