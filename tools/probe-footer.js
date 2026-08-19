/* Land the footer panel and hold it at a chosen u, then clip its own 1080.
   #u= picks the step (0.15 = step 1, 0.50 = step 2, 0.85 = step 3). */
const H = new URLSearchParams(location.hash.slice(1));
const WANT = +(H.get('u') || 0.15);
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('footCol');
if (!col) return { error: 'no #footCol' };
const max = document.documentElement.scrollHeight - innerHeight;

/* Land the panel where the asked-for u puts it. COARSE TO FINE, because a
   40px walk over a 26,000px document is ~650 scroll+rAF pairs and times the
   probe out before it ever shoots.

   And NOT by matching --f-u: footer.js clamps u to [0,1], so every scroll past
   the landing reads exactly 1 and "closest to 1" picks the end of the page,
   where the panel is far above the viewport — the clip then starts at scrollY
   instead of the panel top and the whole shot is offset. u = (vh - top) / vh,
   so the target is a panel TOP, which is monotonic and unclamped. */
const wantTop = (1 - WANT) * innerHeight;
async function topAt(s) { scrollTo(0, s); await raf(); return col.getBoundingClientRect().top; }
let lo = 0, hi = max;
for (const step of [800, 120, 16, 2]) {
  let best = lo, bestErr = 1e9;
  for (let s = lo; s <= hi; s += step) {
    const t = await topAt(s);
    const e = Math.abs(t - wantTop);
    if (e < bestErr) { bestErr = e; best = s; }
  }
  lo = Math.max(0, best - step); hi = Math.min(max, best + step);
}
let best = Math.round((lo + hi) / 2);
/* prefer a small POSITIVE top so the clip and the panel start on the same row */
{ let bT = 1e9, bS = best;
  for (let s = best - 40; s <= best + 40; s += 2) {
    if (s < 0 || s > max) continue;
    const t = await topAt(s);
    if (t >= 0 && t < bT) { bT = t; bS = s; }
  }
  if (bT < 1e9) best = bS;
}
/* REWIND BEFORE LANDING. The walk above scrolls past the target to find it,
   which arms and swaps the beats on the way; settling back does not undo them
   because the rewind only fires when the panel is fully gone. Go to the top,
   let it rewind, then come in once. */
scrollTo(0, 0); await raf();
await new Promise(r => setTimeout(r, 500));
scrollTo(0, best);
for (let i = 0; i < 40; i++) await raf();
await new Promise(r => setTimeout(r, 1600));
for (let i = 0; i < 20; i++) await raf();

const r = col.getBoundingClientRect();
window.__clip = { x: 0, y: Math.round(scrollY + Math.max(0, r.top)), w: 1920, h: 1080 };
const box = sel => { const e = col.querySelector(sel); if (!e) return null;
  const b = e.getBoundingClientRect();
  return { x: +(b.left - r.left).toFixed(1), y: +(b.top - r.top).toFixed(1),
           w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
return {
  wantU: WANT, scroll: best, u: +getComputedStyle(col).getPropertyValue('--f-u'),
  colTop: +r.top.toFixed(1), colH: +r.height.toFixed(1),
  state: window.FOOT ? window.FOOT.state() : null,
  headA: box('.footer__line--a'), headB: box('.footer__line--b'),
  cta: box('.footer__cta'), sky: box('.footer__sky'),
  closer: box('.footer__closer'), rule: box('.footer__rule'),
  jump: box('.footer__jump'), addr: box('.footer__addr'),
};
