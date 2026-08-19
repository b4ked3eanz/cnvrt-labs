/* The starfield warp: the zone's box, the arming, the clearing and the warp —
   walked on the live page. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const ce = console.error; console.error = function () { errs.push([].join.call(arguments, ' ')); ce.apply(console, arguments); };
const cw = console.warn;  console.warn  = function () { errs.push('WARN ' + [].join.call(arguments, ' ')); cw.apply(console, arguments); };

while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

/* Get to the bottom and let all three beats run.
   WAIT ON THE STATE, NOT ON THE CLOCK. --sec2-y is eased per rAF frame, so an
   instant scrollTo takes a few hundred FRAMES to settle, not a few seconds of
   wall clock — and on a loaded machine running at 7fps a fixed 7s wait samples
   the panel still 5777px short and reports the whole interaction dead. */
scrollTo(0, document.documentElement.scrollHeight);
let settleFrames = 0;
while (window.FOOT.state().u < 0.999 && settleFrames < 3000) { await raf(); settleFrames++; }
/* the three beats are timed once armed: swap 600 + gap 300 + planet 1200 */
await wait(2500);

const col  = document.getElementById('footCol');
const zone = document.getElementById('footZone');
const cta  = document.getElementById('footCta');
const hud  = document.getElementById('footHud');
const stars = document.getElementById('ftrStars');
const lens  = document.getElementById('ftrLens');
const R = e => { const r = e.getBoundingClientRect();
                 return [+r.x.toFixed(1), +r.y.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]; };
const T = e => getComputedStyle(e).transform;
const O = e => +getComputedStyle(e).opacity;

/* panel-local box of an element, which is what the Figma numbers are in */
const cr = col.getBoundingClientRect();
const local = e => { const r = e.getBoundingClientRect();
  return [+(r.x - cr.x).toFixed(1), +(r.y - cr.y).toFixed(1),
          +r.width.toFixed(1), +r.height.toFixed(1)]; };

const before = {
  landed: window.FOOT.state(),
  fit: window.FOOT.fit(),
  maxScroll: Math.round(document.documentElement.scrollHeight - innerHeight),
  scrollY: Math.round(scrollY),
  zoneLocal: zone ? local(zone) : null,
  ctaLocal:  cta  ? local(cta)  : null,
  zonePE: zone ? getComputedStyle(zone).pointerEvents : null,
  layers: {
    stars: stars ? { box: R(stars), vis: getComputedStyle(stars).visibility,
                     bg: getComputedStyle(stars).backgroundColor } : null,
    lens:  lens  ? { box: R(lens) } : null
  },
  colBg: getComputedStyle(col).backgroundColor,
  hudOpacity: O(hud),
  sky:    { t: T(document.querySelector('.footer__sky')), o: O(document.querySelector('.footer__sky')) },
  plus:   { t: T(document.querySelector('.footer__plus')) },
  closer: { t: T(document.querySelector('.footer__closer')), o: O(document.querySelector('.footer__closer')) },
  jump:   { t: T(document.querySelector('.footer__jump')),   o: O(document.querySelector('.footer__jump')) }
};

/* ---- enter the zone ---- */
const pe = (el, type) => el.dispatchEvent(new PointerEvent(type, { bubbles: false, cancelable: false }));
pe(zone, 'pointerenter');
await wait(1400);

const open = {
  html: document.documentElement.className,
  colBg: getComputedStyle(col).backgroundColor,
  starsVis: getComputedStyle(stars).visibility,
  hudOpacity: O(hud),
  lens:  window.FTR_LENS  && window.FTR_LENS.state(),
  stars: window.FTR_STARS && window.FTR_STARS.state(),
  sky:    { t: T(document.querySelector('.footer__sky')), o: O(document.querySelector('.footer__sky')) },
  plus:   { t: T(document.querySelector('.footer__plus')), o: O(document.querySelector('.footer__plus')) },
  closer: { t: T(document.querySelector('.footer__closer')), o: O(document.querySelector('.footer__closer')) },
  jump:   { t: T(document.querySelector('.footer__jump')),   o: O(document.querySelector('.footer__jump')) },
  addr:   { t: T(document.querySelector('.footer__addr')),   o: O(document.querySelector('.footer__addr')) },
  ctaVisible: O(cta)
};

/* ---- arm the warp ---- */
pe(cta, 'pointerenter');
await wait(1400);
const warped = {
  html: document.documentElement.className,
  lens:  window.FTR_LENS  && window.FTR_LENS.state(),
  stars: window.FTR_STARS && window.FTR_STARS.state()
};

/* ---- relax: off the CTA, still in the zone ---- */
pe(cta, 'pointerleave');
await wait(1800);
const relaxed = { lens: window.FTR_LENS.state(), stars: window.FTR_STARS.state(),
                  html: document.documentElement.className };

/* ---- leave entirely ---- */
pe(zone, 'pointerleave');
await wait(2500);
const closed = {
  html: document.documentElement.className,
  colBg: getComputedStyle(col).backgroundColor,
  starsVis: getComputedStyle(stars).visibility,
  hudOpacity: O(hud),
  lens: window.FTR_LENS.state(), stars: window.FTR_STARS.state(),
  sky:    { t: T(document.querySelector('.footer__sky')), o: O(document.querySelector('.footer__sky')) },
  closer: { o: O(document.querySelector('.footer__closer')) }
};

return { settleFrames, before, open, warped, relaxed, closed, errs,
         DESIGN: { zone: [597, 352, 726, 351], cta: [908, 511, 105, 29] } };
