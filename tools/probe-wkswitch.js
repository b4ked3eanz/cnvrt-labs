/* Park the item handover at any point in its gesture. #i=<from item> #w=<0..1>
   of the wipe. Reports where the scroller is, how far the tear has opened, and
   what the copy currently reads. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const i = H.has('i') ? +H.get('i') : 0;
const w = H.has('w') ? +H.get('w') : 0.5;

const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const K = window.WORK_TUNE;
const vh = innerHeight;
const PIN = off.getBoundingClientRect().top + window.scrollY + 1800;

/* invert place()'s own mapping: f = hold + w*(1-hold) inside segment i.
   pinT runs 1:1 with scroll, so this is a plain offset from the pin's start. */
const f = K.hold + w * (1 - K.hold);
window.scrollTo(0, Math.round(PIN + K.hold0 * vh + (i + f) * K.seg * vh));
for (let n = 0; n < 120; n++) await raf();
await new Promise(r => setTimeout(r, 700));
for (let n = 0; n < 20; n++) await raf();

const base = col.getBoundingClientRect().top;
const scr = document.getElementById('wkScr').getBoundingClientRect();
const strips = [...document.querySelectorAll('.work__wipe i')]
  .map(e => +(e.style.getPropertyValue('--f') || 0));

return {
  i, w,
  state: window.WK.state(),
  scrollerY: +(scr.top - base).toFixed(1),
  scrollerVisible: getComputedStyle(document.getElementById('wkScr')).opacity,
  strips: { open: strips.filter(v => v > 0.001).length,
            full: strips.filter(v => v > 0.999).length,
            first6: strips.slice(0, 6).map(v => +v.toFixed(2)) },
  glow: getComputedStyle(col).getPropertyValue('--wk-glow').trim(),
  slideVisible: [...document.querySelectorAll('.work__slide')].findIndex(
    s => getComputedStyle(s).visibility === 'visible'),
  copy: {
    head:  document.getElementById('wkHead').textContent,
    brand: document.getElementById('wkBrand').textContent,
    date:  document.getElementById('wkDate').textContent
  },
  headLines: document.getElementById('wkHead').children.length,
  tags: [...document.querySelectorAll('.work__tag span:last-child')].map(e => e.textContent)
};
