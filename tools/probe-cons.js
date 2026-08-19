/* The construction after the Figma update: is Line 278 there, does it sit where
   the file puts it, and do the two fading elements read brighter than the
   solids while the solids are unchanged?

   Alphas are measured off the rendered pixels, not off the stylesheet. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 8; i++) await raf();
await wait(2600);                                   // drawn and settled

const svg  = document.querySelector('.cons');
const box  = svg.getBoundingClientRect();
const k    = box.width / 1400;                      // css px per cons unit
const toScreenX = x => box.left + x * k;
const toScreenY = y => box.top + (y + 576) * k;     // viewBox min-y is -576

const vline = svg.querySelector('.cons__line--vline');
const dash  = svg.querySelector('.cons__line--dashed');
return {
  vlinePresent: !!vline,
  vlineD: vline && vline.getAttribute('d'),
  vlineDash: vline && getComputedStyle(vline).strokeDasharray,
  dashDash: dash && getComputedStyle(dash).strokeDasharray,
  strokeOpacity: {
    rect: getComputedStyle(svg.querySelector('.cons__line--rect')).strokeOpacity,
    arc:  getComputedStyle(svg.querySelector('.cons__line--arc')).strokeOpacity,
    dashed: dash && getComputedStyle(dash).strokeOpacity,
    vline: vline && getComputedStyle(vline).strokeOpacity
  },
  fieldStops: [...document.querySelectorAll('.cons__stop')]
                .map(s => getComputedStyle(s).stopOpacity),
  /* where the file says the vline runs, in screen px, for the pixel check */
  vlineScreenX: +toScreenX(535).toFixed(1),
  vlineTopY:    +toScreenY(-489).toFixed(1),
  vlineBotY:    +toScreenY(4).toFixed(1),
  masks: {
    vlineWrapMask: vline && vline.parentNode.getAttribute('mask'),
    dashWrapMask:  dash  && dash.parentNode.getAttribute('mask')
  }
};
