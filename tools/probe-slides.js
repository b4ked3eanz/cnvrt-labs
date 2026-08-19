/* WHICH CANDIDATE DID THE DEVICE ACTUALLY TAKE. image-set() picking the wrong
   file is silent - the picture still draws, it is just the 6 MB one - so this
   reports the declaration, the resolved background, and what the network was
   asked for. dpr is printed because it is the only input. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
scrollTo(0, 3600);
for (let i = 0; i < 120; i++) await raf();

const slides = [].map.call(document.querySelectorAll('.work__slide'), (d, i) => ({
  i,
  inline: (d.style.backgroundImage || '').slice(0, 96),
  computed: getComputedStyle(d).backgroundImage.slice(0, 96),
  box: (r => [Math.round(r.width), Math.round(r.height)])(d.getBoundingClientRect())
}));
const fetched = performance.getEntriesByType('resource')
  .filter(e => /work\/0\d/.test(e.name))
  .map(e => ({ url: e.name.replace(/^.*\/assets\//, 'assets/'),
               kb: Math.round(e.transferSize / 1024) }));
return { dpr: devicePixelRatio, slides, fetched };
