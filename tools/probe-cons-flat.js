/* The construction with its opacity field FLATTENED to the file's own levels,
   so a diff against Figma's render measures geometry and the new gradients
   rather than the cursor spotlight and the 5% resting state (both deliberate
   deviations — see PLAN.md). Both stops pinned to .30; the solids keep their
   .6667 so they land on the file's .20. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 8; i++) await raf();
await wait(4200);
if (window.TR) TR.park(1);
document.querySelectorAll('.cons__stop').forEach(s => {
  s.style.transition = 'none'; s.style.stopOpacity = '0.30';
});
const cons = document.querySelector('.cons');
cons.style.transition = 'none'; cons.style.filter = 'none';   // kill the draw glow
document.querySelector('.offerings__frame').style.transform = 'translateY(0px)';
for (let i = 0; i < 4; i++) await raf();
return { stops: [...document.querySelectorAll('.cons__stop')].map(s => getComputedStyle(s).stopOpacity),
         glow: getComputedStyle(cons).filter };
