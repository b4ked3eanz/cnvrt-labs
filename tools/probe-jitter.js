/* Does section 2's position depend on ONE clock, or two?

   A race is not "it keeps moving after the scroll stops" — a pinned, eased
   element is supposed to do that, and the hero does. A race is the position
   carrying the DIFFERENCE between the eased value and native scroll, so it
   cannot be predicted from either alone.

   So: sample SY and the frame's visual top together, and compare against what
   the placement formula alone says it should be. A residual of zero means
   nothing but SY is moving it. Anything non-zero is a second mover. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const root  = document.getElementById('offerings');
const frame = document.querySelector('.offerings__frame');
const LANDED = 0.60;
const secTop = root.getBoundingClientRect().top + window.scrollY;
const expect = y => (y <= secTop) ? (secTop - y) : -LANDED * (y - secTop);

const rows = [];
function sample(tag){
  const y = window.SY.y;
  const top = frame.getBoundingClientRect().top;
  rows.push({ tag, sy: window.scrollY, SY: +y.toFixed(1),
              top: +top.toFixed(2), want: +expect(y).toFixed(2),
              residual: +(top - expect(y)).toFixed(2) });
}

window.scrollTo(0,0); for (let i=0;i<30;i++) await raf();
/* a hard jump, sampled every frame while SY chases it */
window.scrollTo(0, 2000);
for (let i=0;i<20;i++){ await raf(); sample('jump'); }
/* then a fast continuous drag, where a race is worst */
let y = 300; window.scrollTo(0,y); for (let i=0;i<25;i++) await raf();
for (let i=0;i<20;i++){ y += 55; window.scrollTo(0,y); await raf(); sample('drag'); }

const res = rows.map(r => Math.abs(r.residual));
const mono = rows.filter(r=>r.tag==='jump').map(r=>r.top);
return {
  samples: rows.length,
  residual_max: +Math.max(...res).toFixed(3),
  residual_mean: +(res.reduce((a,b)=>a+b,0)/res.length).toFixed(3),
  monotonic_during_jump: mono.every((v,i,a)=> i===0 || v <= a[i-1] + 0.01),
  first3: rows.slice(0,3), last3: rows.slice(-3)
};
