/* Does the panel exist, and does each control actually move the thing it says? */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 20; i++) await raf();
await wait(1200);
const p = document.querySelector('div[style*="99999"]');
const base = document.querySelector('.glasset__l--base');
const sliders = p ? p.querySelectorAll('input[type=range]') : [];
const before = { bloom: base.getAttribute('data-glass-bloom'),
                 refr: base.getAttribute('data-glass-refraction'),
                 fill: getComputedStyle(document.documentElement).getPropertyValue('--ga-fill'),
                 par: window.GA_TUNE && window.GA_TUNE.parallax };
// drive three different control KINDS and confirm each lands
const set = (i, v) => { const s = sliders[i]; s.value = v; s.oninput(); };
set(0, 0.55);                       // attr  -> refraction
set(9, 0.42);                       // bloom -> opacity 1
set(12, 0.33);                      // fill  -> alpha
set(18, 2.2);                       // tune  -> parallax
await wait(500);
return {
  panelFound: !!p, sliderCount: sliders.length,
  refraction: base.getAttribute('data-glass-refraction'),
  bloomAttr: base.getAttribute('data-glass-bloom'),
  fillVar: getComputedStyle(document.documentElement).getPropertyValue('--ga-fill').trim(),
  parallax: window.GA_TUNE.parallax,
  gaY: getComputedStyle(document.getElementById('offerings')).getPropertyValue('--ga-y').trim(),
  before
};
