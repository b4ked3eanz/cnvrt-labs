/* Freeze the construction mid-draw so the growing lines and the glow are
   visible in a still. Read every live value FIRST — killing the transition
   cancels it and snaps the property to its target, so a read afterwards
   reports the finished state. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
window.scrollTo(0, Math.round(sec.getBoundingClientRect().top + window.scrollY));
for (let i = 0; i < 4; i++) await raf();
await new Promise(r => setTimeout(r, 950));

const lines  = [...document.querySelectorAll('.cons__line--rect,.cons__line--arc')];
const frozen = lines.map(p => getComputedStyle(p).strokeDashoffset);   // read all
const glow   = getComputedStyle(document.querySelector('.cons')).filter;
lines.forEach((p, i) => { p.style.transition = 'none'; p.style.strokeDashoffset = frozen[i]; });
const cons = document.querySelector('.cons');
cons.style.transition = 'none'; cons.style.filter = glow;
for (let i = 0; i < 3; i++) await raf();

return { classes: sec.className, glow: glow.slice(0, 44),
         drawn: +(1 - lines.reduce((a,p,i)=>a+parseFloat(frozen[i])/p.getTotalLength(),0)/lines.length).toFixed(3),
         perStroke: lines.map((p,i)=>+(1-parseFloat(frozen[i])/p.getTotalLength()).toFixed(2)) };
