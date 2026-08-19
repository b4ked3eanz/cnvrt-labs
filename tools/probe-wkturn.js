/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE TURN. Check the whole ladder against demon.md's stated poses:
     a=0.5 -> 90deg, zoom flat at 1.398148, picture shut to a hairline,
     room light out; a=1 -> 180deg. And that e=0 hands everything back. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('wkCol');
const exitEl = document.getElementById('wkExit');
const pic = document.getElementById('wkPic');
const glow = col.querySelector('.work__glow');
const scr = document.getElementById('wkScreen');
const max = document.documentElement.scrollHeight - innerHeight;
function m() {
  const t = getComputedStyle(exitEl).transform;
  let rot = null, sc = null;
  if (t && t !== 'none') {
    const M = new DOMMatrixReadOnly(t);
    rot = +(Math.atan2(M.b, M.a) * 180 / Math.PI).toFixed(2);
    if (rot < -0.01) rot += 360;
    sc = +Math.hypot(M.a, M.b).toFixed(5);
  }
  const s = window.WK.state();
  const r = scr.getBoundingClientRect();
  return { exitP: s.exitP, a: s.a, rot, scale: sc,
           picClip: pic.style.clipPath || '(none)',
           glowOp: glow.style.opacity || '(unset)',
           glowVis: glow.style.visibility || '(unset)',
           scrW: Math.round(r.width), scrH: Math.round(r.height),
           exiting: col.classList.contains('is-exiting') };
}
const rows = [];
let s = 0;
for (const target of [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]) {
  for (; s <= max; s += 100) {
    scrollTo(0, s); for (let i = 0; i < 2; i++) await raf();
    if (window.WK.state().exitP >= target) break;
  }
  for (let i = 0; i < 8; i++) await raf();
  rows.push(Object.assign({ target }, m()));
}
/* hand back */
scrollTo(0, 0); for (let i = 0; i < 40; i++) await raf();
const back = m();
return { rows, handBack: back };
