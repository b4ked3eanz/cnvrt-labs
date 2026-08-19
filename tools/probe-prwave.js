while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE RIPPLE. Does it build, does the gate open only at the end, does a
   pointer sweep actually put points in the trail and light the grid? */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const seed = document.getElementById('wkSeed');
const max = document.documentElement.scrollHeight - innerHeight;
const out = { built: !!window.PW, cols: window.PW && window.PW.COLS,
              rows: window.PW && window.PW.ROWS, n: window.PW && window.PW.N };
/* gate must be shut mid-turn */
for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 0.7) break; }
for (let i = 0; i < 6; i++) await raf();
out.hotMidTurn = seed.classList.contains('is-hot');
out.cvPointerMid = getComputedStyle(document.querySelector('.price__card')).pointerEvents;
/* ...and open at the end */
for (let s = scrollY; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 1) break; }
for (let i = 0; i < 30; i++) await raf();
out.hotAtEnd = seed.classList.contains('is-hot');
out.cvPointerEnd = getComputedStyle(document.querySelector('.price__card')).pointerEvents;
out.seedVis = seed.style.visibility;
/* sweep the pointer across card 1's left column */
const left = document.querySelector('.price__left');
const cv = document.querySelector('.price__cv');
const r = cv.getBoundingClientRect();
out.cvRect = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
for (let k = 0; k <= 24; k++) {
  left.dispatchEvent(new PointerEvent('pointermove', {
    clientX: r.left + r.width * (k / 24), clientY: r.top + r.height * 0.5, bubbles: true }));
  await raf();
}
await wait(400);
out.isLive = cv.classList.contains('is-live');
/* read the canvas back — is anything non-uniform on it? */
const g = cv.getContext('webgl2') || cv.getContext('webgl');
out.glOK = !!g;
out.drawingBuffer = g ? [g.drawingBufferWidth, g.drawingBufferHeight] : null;
return out;
