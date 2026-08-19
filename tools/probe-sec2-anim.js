/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* Exercise the whole state machine of section 2's construction:
   draw -> settle -> hover boost -> scroll fully away -> scroll back.

   It used to end in reset -> replay. It does NOT any more, and the last two
   stages are the assertion of that: the draw-on is ONCE PER SESSION, so
   `drawn` must stay 1 and the classes must stay `is-marked is-settled` both
   after leaving and after coming back. Anything else is the rewind returning. */
const raf   = () => new Promise(r => requestAnimationFrame(r));
const wait  = ms => new Promise(r => setTimeout(r, ms));
const sec   = document.getElementById('offerings');
const top   = Math.round(sec.getBoundingClientRect().top + window.scrollY);
const lines = [...document.querySelectorAll('.cons__line--rect,.cons__line--arc')];
const grad  = document.getElementById('consSpot');
const stopIn  = document.querySelector('.cons__stop--in');
const stopOut = document.querySelector('.cons__stop--out');

const snap = label => {
  const off = lines.map(p => parseFloat(getComputedStyle(p).strokeDashoffset) || 0);
  const len = lines.map(p => p.getTotalLength());
  return {
    at: label,
    classes: sec.className.replace('offerings sec2', '').trim() || '(none)',
    /* 1 = untouched, 0 = fully drawn. Averaged over all 8 strokes. */
    drawn: +(1 - off.reduce((a, v, i) => a + v / len[i], 0) / off.length).toFixed(3),
    stops: [ +getComputedStyle(stopIn).stopOpacity,  +getComputedStyle(stopOut).stopOpacity ],
    glow: getComputedStyle(document.querySelector('.cons')).filter.slice(0, 46),
    spot: [ +grad.getAttribute('cx'), +grad.getAttribute('cy') ]
  };
};

const trace = [];

/* --- enter -------------------------------------------------------------- */
window.scrollTo(0, top);
for (let i = 0; i < 4; i++) await raf();
trace.push(snap('t=0 just entered'));
await wait(700);   trace.push(snap('t=700ms mid-draw'));
await wait(700);   trace.push(snap('t=1.4s  mid-draw'));
await wait(2600);  trace.push(snap('t=4.0s  settled'));

/* --- hover -------------------------------------------------------------- */
const box = document.querySelector('.cons').getBoundingClientRect();
sec.dispatchEvent(new PointerEvent('pointermove', {
  clientX: box.left + 500, clientY: box.top + 900, bubbles: true
}));
await raf();
trace.push(snap('after pointermove'));

/* --- leave completely: it must NOT rewind ------------------------------- */
window.scrollTo(0, 0);
for (let i = 0; i < 40; i++) await raf();
await wait(400);
trace.push(snap('scrolled fully away — must stay drawn'));

/* --- come back: it must NOT replay -------------------------------------- */
window.scrollTo(0, top);
for (let i = 0; i < 4; i++) await raf();
trace.push(snap('back again — must still be drawn'));
await wait(900);
trace.push(snap('t=900ms later — must still be drawn'));

/* --- and off the far end of the document, the other direction ----------- */
window.scrollTo(0, document.documentElement.scrollHeight);
for (let i = 0; i < 40; i++) await raf();
await wait(400);
trace.push(snap('bottom of the document — must stay drawn'));

return {
  trace,
  strokes: lines.length,
  lengths: lines.map(p => +p.getTotalLength().toFixed(1))
};
