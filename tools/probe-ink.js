/* Scroll section 2 into its trigger, then freeze partway through the ink so the
   blot edges are visible in a still. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const root = document.getElementById('offerings');
const frame = document.querySelector('.offerings__frame');
/* 40% of the 802 frame on screen: frameTop = 1080 - 321. Solve the phase-1
   parallax for that, then go a little past so the observer has fired. */
window.scrollTo(0, 2450);
for (let i = 0; i < 6; i++) await raf();
await new Promise(r => setTimeout(r, 620));          // partway into the reveal

const grads = [...document.querySelectorAll('[id^=ink][id$=g]')];
const frozen = grads.map(g => g.getAttribute('r'));
const lines  = [...document.querySelectorAll('.cons__line--rect,.cons__line--arc')];
const off    = lines.map(p => getComputedStyle(p).strokeDashoffset);
lines.forEach((p,i)=>{ p.style.transition='none'; p.style.strokeDashoffset=off[i]; });
for (let i = 0; i < 4; i++) await raf();

return {
  classes: root.className,
  frameTop: +frame.getBoundingClientRect().top.toFixed(1),
  arcPaths: document.querySelectorAll('.cons__line--arc').length,
  arcLen:   +document.querySelector('.cons__line--arc').getTotalLength().toFixed(1),
  inkRadii: frozen.map(v => Math.round(+v)),
  inkReach: grads.length,
  drawn: +(1 - lines.reduce((a,p,i)=>a+parseFloat(off[i])/p.getTotalLength(),0)/lines.length).toFixed(3)
};
