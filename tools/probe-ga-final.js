/* Final pass: geometry, wiring and a clean console, all from the shipped file
   with no attributes overridden. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
scrollTo(0, secTop);
for (let i = 0; i < 40; i++) await raf();
await wait(2600);
const base = document.querySelector('.glasset__l--base');
const b = base.getBoundingClientRect(), p = document.querySelector('.offerings__pill').getBoundingClientRect();
const m = new DOMMatrix(getComputedStyle(base).transform);
const r = n => +n.toFixed(2);
return {
  jsErrors: errs,
  rotation: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(3),
  box: { x: r(b.left), y: r(b.top), w: r(b.width), h: r(b.height) },
  eyeVsButton: { dx: r(b.left + 300.5655 - (p.left + p.width / 2)),
                 dy: r(b.top + 297.354 - (p.top + p.height / 2)) },
  specTextureSet: !!getComputedStyle(document.documentElement)
                     .getPropertyValue('--ga-spec').trim(),
  lensAttached: /url\("#cnvrt-glass/.test(getComputedStyle(base).backdropFilter),
  clip: getComputedStyle(base).clipPath,
  blends: [...document.querySelectorAll('.glasset__l')]
            .map(e => getComputedStyle(e).mixBlendMode + '|' + getComputedStyle(e).filter
                    + '|' + getComputedStyle(e).opacity)
};
