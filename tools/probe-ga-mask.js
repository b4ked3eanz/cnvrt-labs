const raf = () => new Promise(r => requestAnimationFrame(r));
for (let i = 0; i < 10; i++) await raf();
const cs = getComputedStyle(document.documentElement);
const hi = document.querySelector('.glasset__hi');
const h = hi ? getComputedStyle(hi) : null;
return {
  shapeVarSet: (cs.getPropertyValue('--ga-shape') || '').slice(0, 40),
  lx: cs.getPropertyValue('--ga-lx'), ly: cs.getPropertyValue('--ga-ly'),
  rot: cs.getPropertyValue('--ga-rot'),
  hiExists: !!hi,
  maskImage: h && h.maskImage.slice(0, 60),
  maskComposite: h && (h.maskComposite || h.webkitMaskComposite),
  maskPosition: h && h.maskPosition,
  maskSize: h && h.maskSize,
  bg: h && h.backgroundColor,
  box: hi && JSON.stringify(hi.getBoundingClientRect().toJSON())
};
