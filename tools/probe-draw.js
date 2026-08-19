/* Cross the draw's trigger and sample the actual stroke state at a delay, so
   the ANIMATION is measured and not the flag. #ms=<delay after drawCons fires> */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;

window.scrollTo(0, Math.round(secTop - 400));       // short of first contact
for (let i = 0; i < 90; i++) await raf();
const before = window.WK.state().drawn;

window.scrollTo(0, Math.round(secTop + 900));       // well past it
let n = 0;
while (!window.WK.state().drawn && n++ < 300) await raf();
const t0 = performance.now();
const want = H.has('ms') ? +H.get('ms') : 400;
while (performance.now() - t0 < want) await raf();

const cons = document.getElementById('wkCons');
const solid = [...cons.querySelectorAll('.wcons__line')].filter(
  e => e.getAttribute('class').indexOf('--dash') < 0);
const dash = [...cons.querySelectorAll('.wcons__line--dash')];
const masks = [...cons.querySelectorAll('mask path')];
return {
  drawnBefore: before, drawnNow: window.WK.state().drawn,
  isDrawingClass: col.classList.contains('is-drawing'),
  colTop: Math.round(col.getBoundingClientRect().top),
  solidStrokes: solid.map(e => ({ dasharray: e.style.strokeDasharray.slice(0, 24),
                                  offset: e.style.strokeDashoffset,
                                  computed: getComputedStyle(e).strokeDashoffset })),
  dashHasMask: dash.map(e => e.getAttribute('mask')),
  maskOffsets: masks.map(e => getComputedStyle(e).strokeDashoffset),
  crossTransforms: [...cons.querySelectorAll('.wcons__cross')].slice(0, 4)
    .map(e => getComputedStyle(e).transform)
};
