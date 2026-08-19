/* Does the construction actually draw on, and settle? Sample the classes and
   one path's dashoffset across the run. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sp = document.getElementById('studio');
const col = document.getElementById('stCol');
window.scrollTo(0, Math.round(sp.getBoundingClientRect().top + window.scrollY - 1080));
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 3000));
window.ST.redraw();
const t0 = performance.now(), out = [];
const arc = document.querySelector('.stcons__arc');
const cross = document.querySelector('.stcons__cross');
for (const at of [30, 300, 900, 1600, 2400, 3200]) {
  while (performance.now() - t0 < at) await raf();
  out.push({ at,
    drawing: col.classList.contains('is-drawing'),
    marked:  col.classList.contains('is-marked'),
    settled: col.classList.contains('is-settled'),
    arcOff:  Math.round(parseFloat(getComputedStyle(arc).strokeDashoffset)),
    arcLen:  Math.round(arc.getTotalLength()),
    lineOp:  +getComputedStyle(arc).strokeOpacity,
    crossOp: +(+getComputedStyle(cross).opacity).toFixed(2),
    glow:    getComputedStyle(document.querySelector('.stcons')).filter.slice(0, 30) });
}
return out;
