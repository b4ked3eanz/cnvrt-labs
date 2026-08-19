/* Park section 3 pinned at the top of the viewport, let the entrance and the
   construction draw-on finish, then report the geometry of every box against
   its Figma coordinate. Hash knobs:  #item=N  #hold  #nodraw */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));

const off = document.getElementById('offerings');
const sec = document.getElementById('work');
const col = document.getElementById('wkCol');
const K = window.WORK_TUNE;

const secTop = off.getBoundingClientRect().top + window.scrollY;
const PIN = secTop + 1800;                       // where section 3's top lands
const vh = innerHeight;

/* #figma — 876:15298 draws the LOGO screen with ABACOR's copy, which is not a
   state the page ever reaches on its own. Forced here so a diff against the
   file's render measures the build and not the difference between two items. */
if (H.has('figma')) {
  const I = window.WK.ITEMS;
  Object.assign(I[0], { brand: 'Abacor', sub: 'AI for Accountants.',
    head: 'Product launch for the leading AI native software for accountants.',
    desc: 'No compromise marketing websites than convey the vision of your brand to your audience.',
    date: 'May 25 - May 26',
    fav: 'assets/img/work/abacor.png',
    tags: [['product','Product'],['website','Website'],['video','Launch Video']] });
  /* the module already laid item 0 in at parse time, so the strings have to be
     written straight to the elements as well as to the data */
  document.getElementById('wkHead').textContent  = I[0].head;
  document.getElementById('wkBrand').textContent = I[0].brand;
  document.getElementById('wkSub').textContent   = I[0].sub;
  document.getElementById('wkDesc').textContent  = I[0].desc;
  document.getElementById('wkDate').textContent  = I[0].date;
  document.getElementById('wkFav').src           = I[0].fav;
  document.getElementById('wkFav').style.background = 'transparent';
}
/* #g=refraction,depth,splay — re-tune both glass boxes and rebuild, so a sweep
   is four screenshots instead of four edits. */
if (H.has('g')) {
  const [r, d, sp] = H.get('g').split(',');
  ['#wkHeadBox', '#wkView'].forEach(sel => {
    const e = document.querySelector(sel);
    e.setAttribute('data-glass-refraction', r);
    e.setAttribute('data-glass-depth', d);
    e.setAttribute('data-glass-splay', sp);
  });
  if (window.CNVRT_GLASS && window.CNVRT_GLASS.applyAll) window.CNVRT_GLASS.applyAll();
}
const item = H.has('item') ? +H.get('item') : 0;
/* Item 0 is measured at the pin's START, pinT = 0, and it has to be: the pin
   drifts at K.drift, so anywhere inside it the whole stage sits higher than the
   Figma frame does and a diff measures the offset rather than the build. */
let y = PIN + (item > 0 ? K.hold0 * vh + (item - 1) * K.seg * vh + K.seg * vh * 0.5
                        : 0);
window.scrollTo(0, Math.round(y));
for (let i = 0; i < 90; i++) await raf();
/* the reveal is 4280ms and now starts devMs (2400) AFTER the settle's trigger,
   so anything short of ~6700 measures a half-masked page, so anything short of that measures a half-masked page */
await new Promise(r => setTimeout(r, H.has('nodraw') ? 200 : 9200));
for (let i = 0; i < 30; i++) await raf();

const base = col.getBoundingClientRect();
const R = s => {
  const e = document.querySelector(s); if (!e) return null;
  const b = e.getBoundingClientRect();
  /* reported in FRAME space: x from the frame's left edge (centre - 960),
     y from the section's own top */
  const fx = (innerWidth / 2) - 960;
  return [+(b.x - fx).toFixed(1), +(b.y - base.top).toFixed(1),
          +b.width.toFixed(1), +b.height.toFixed(1)];
};

const cons = document.getElementById('wkCons');
const vlines = [...cons.querySelectorAll('.wcons__line--dash')].map(p => p.getAttribute('d'));
const crosses = cons.querySelectorAll('.wcons__cross').length;

return {
  scrollY: window.scrollY,
  sec2y: getComputedStyle(document.documentElement).getPropertyValue('--sec2-y').trim(),
  colTop: +base.top.toFixed(2),
  colW: +base.width.toFixed(1),
  wk: window.WK.state(),
  classes: col.className,
  devTransform: getComputedStyle(document.getElementById('wkDev')).transform,
  glow: {
    avg: getComputedStyle(col).getPropertyValue('--wk-avg').trim(),
    glow: getComputedStyle(col).getPropertyValue('--wk-glow').trim(),
    glow2: getComputedStyle(col).getPropertyValue('--wk-glow2').trim()
  },
  boxes: {
    'monitor      (-113,-98,2147,1125)': R('.work__monitor'),
    'screen       (494,163,933,488.6)':  R('.work__screen'),
    'glow near    (494,163,933,488.6)':  R('.work__glow i.g-near'),
    'glow soft    (326,50,1265,697)':    R('.work__glow i.g-soft'),
    'content      (260,593,1400,308)':   R('.work__content'),
    'head box     (260,593,1400,180)':   R('.work__head'),
    'headline     (280,621,1360,124)':   R('.work__head h2'),
    'row2         (260,773,1400,74)':    R('.work__row2'),
    'brand cell   (260,773,235,74)':     R('.work__brand'),
    'desc         (505,814,759,23)':     R('.work__desc'),
    'row3         (260,847,1400,54)':    R('.work__row3'),
    'date cell    (260,847,235,54)':     R('.work__date'),
    'tags cell    (495,847,930,54)':     R('.work__tags'),
    'view box     (1425,847,235,54)':    R('.work__view'),
    'tag 1        (505,862,92,24)':      R('.work__tag')
  },
  cons: { viewBox: cons.getAttribute('viewBox'), verticals: vlines, crosses },
  slideVisible: [...document.querySelectorAll('.work__slide')]
    .map(s => getComputedStyle(s).visibility)
};
