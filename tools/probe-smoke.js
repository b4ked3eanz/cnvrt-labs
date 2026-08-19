/* SMOKE. Every module's own debug hook plus the console, at rest and after a
   full pass down the page. If any of these are missing the module threw. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
await new Promise(r => setTimeout(r, 800));
const imgs = [].map.call(document.images, i => ({
  src: (i.currentSrc || i.src).replace(/^.*\/assets\//, 'assets/'),
  ok: i.complete && i.naturalWidth > 0, nat: i.naturalWidth + 'x' + i.naturalHeight }));
const broken = imgs.filter(i => !i.ok);
const max = document.documentElement.scrollHeight - innerHeight;
const stops = [];
for (let s = 0; s <= max; s += 600) {
  scrollTo(0, s); await raf(); await raf();
}
for (let i = 0; i < 40; i++) await raf();
scrollTo(0, 0); await raf();
for (let i = 0; i < 40; i++) await raf();
return {
  errors: errs,
  brokenImages: broken,
  imageCount: imgs.length,
  hero: !!document.querySelector('.hero__bg img').currentSrc,
  heroSrc: (document.querySelector('.hero__bg img').currentSrc || '').replace(/^.*\/assets\//, 'assets/'),
  SEC2: window.SEC2 || null,
  modules: { SY: !!window.SY, WK: !!window.WK, ST: !!window.ST, FAQ: !!window.FAQ,
             FOOT: !!window.FOOT, PW: !!window.PW, TR: !!window.TR },
  wk: window.WK && window.WK.state ? Object.keys(window.WK.state()).length : null,
  foot: window.FOOT && window.FOOT.state ? window.FOOT.state().u : null,
  maxScroll: max
};
