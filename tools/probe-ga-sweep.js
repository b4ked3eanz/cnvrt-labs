/* Refraction sweep for the asset. The REST API strips every GLASS parameter
   (ref/glass-params.md), so the hero's panel reading is only an ASSUMPTION for
   this node — and Figma's own render says it is wrong: at refraction .8 x depth
   100 the peak displacement is 80px against a band only 67.8px thick, so every
   sample crosses the medial axis and lands past the far side, and the lens
   shatters instead of inverting.

   Reads "<refraction>,<depth>" out of location.hash, rebuilds, parks at the
   anchor. Run it once per candidate and crop the text band. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

const [ref, dep, sm, cl, di, so] = (location.hash.slice(1) || '1,100,3,0,0.2,0').split(',');
const base = document.querySelector('.glasset__l');
base.setAttribute('data-glass-refraction', ref);
base.setAttribute('data-glass-depth', dep);
base.setAttribute('data-glass-smooth', sm);
base.setAttribute('data-glass-clamp', cl);
base.setAttribute('data-glass-dispersion', di);
base.setAttribute('data-glass-solid', so);
base.setAttribute('data-glass-smooth', 7);
base.__glassKey = null;                       // force past the cache
CNVRT_GLASS.build(base);

const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 10; i++) await raf();
await wait(2600);

const f = document.getElementById(base.__glassId);
return {
  refraction: ref, depth: dep, smooth: sm,
  scales: [...f.querySelectorAll('feDisplacementMap')].map(n => +n.getAttribute('scale')),
  peakPx: +f.querySelector('feDisplacementMap').getAttribute('scale') / 2
};
