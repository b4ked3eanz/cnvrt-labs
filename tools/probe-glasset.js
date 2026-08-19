/* The asset at the anchor. Checks the one thing the placement exists for: that
   the mark's eye — the midpoint of the two lobes in the exported path,
   (300.5655, 297.354) in the 591 box — is sitting on the Get manifesto button.
   At rotation 0 that is a plain offset from the element's own top-left. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 12; i++) await raf();
await wait(2800);

const el = document.querySelector('.glasset__l');
const pill = document.querySelector('.offerings__pill');
const PAD = parseFloat(getComputedStyle(el).getPropertyValue('--ga-pad')) || 0;
const r0 = el.getBoundingClientRect();
// the element is padded around the shape now; the shape's own box is inside it
const b = { left: r0.left + PAD, top: r0.top + PAD, width: 591, height: 591 };
const p = pill.getBoundingClientRect();
const m = new DOMMatrix(getComputedStyle(el).transform);
const f = el.__glassId && document.getElementById(el.__glassId);
const r = n => +n.toFixed(2);
return {
  layers: document.querySelectorAll('.glasset__l').length,
  rotation: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(3),
  pad: PAD,
  shapeBox: { x: r(b.left), y: r(b.top), w: b.width, h: b.height },
  eyeVsButton: { dx: r(b.left + 300.5655 - (p.left + p.width / 2)),
                 dy: r(b.top  + 297.354  - (p.top  + p.height / 2)) },
  backdrop: getComputedStyle(el).backdropFilter,
  clip: getComputedStyle(el).clipPath,
  dispScales: f ? [...f.querySelectorAll('feDisplacementMap')].map(n => +n.getAttribute('scale')) : null,
  peakPx: f ? +f.querySelector('feDisplacementMap').getAttribute('scale') / 2 : null
};
