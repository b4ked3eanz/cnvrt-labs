/* Freeze the reveal mid-run at a REAL scroll position — not parked from cold —
   so the still shows it against whatever section 2 actually looks like there.
   #ms= is how far into the reveal to freeze. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
if (!window.TR) return { error: 'TR missing' };
const ms = parseFloat((location.hash.match(/ms=([\d.]+)/) || [])[1] ?? '600');
scrollTo(0, 1400);
for (let i = 0; i < 4; i++) await raf();
await wait(ms);
const p = TR.get();
TR.park(p);
for (let i = 0; i < 3; i++) await raf();
const head = document.querySelector('.offerings__head').getBoundingClientRect();
return { frozenAt: +p.toFixed(3), afterMs: ms,
         headTop: +head.top.toFixed(0), headAtVh: +(head.top / innerHeight).toFixed(3) };
