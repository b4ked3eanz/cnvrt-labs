/* The loader must: show, lock scroll, run the warm pass, clear itself, and
   leave the page exactly as it would have been. Then the settle must be
   cheaper than it was cold. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const t0 = performance.now();
const el0 = document.getElementById('loader');
const up = !!el0 && !el0.classList.contains('is-done');
const lockedAtStart = document.documentElement.classList.contains('is-loading');
/* try to scroll while it is up — must not move */
scrollTo(0, 4000); await raf();
const scrolledWhileLocked = window.scrollY;
scrollTo(0, 0); await raf();

/* wait for it to clear */
let cleared = null;
for (let i = 0; i < 200; i++) {
  await wait(100);
  if (!document.documentElement.classList.contains('is-loading')) { cleared = performance.now() - t0; break; }
}
await wait(700);

/* now census the DEVICE SETTLE, warm */
async function census(ms) {
  const t = []; let last = performance.now(); const t1 = last;
  while (performance.now() - t1 < ms) { await raf(); const n = performance.now(); t.push(n - last); last = n; }
  t.sort((a,b)=>a-b);
  return { median: +t[t.length>>1].toFixed(1), p90: +t[Math.floor(t.length*.9)].toFixed(1) };
}
const max = document.documentElement.scrollHeight - innerHeight;
/* scrub through the device settle (devP 0 -> 1) */
let s0 = 0, s1 = 0;
for (let s = 0; s <= max; s += 40) { scrollTo(0, s); await raf();
  if (window.WK.state().devP > 0.01) { s0 = s; break; } }
for (let s = s0; s <= max; s += 40) { scrollTo(0, s); await raf();
  if (window.WK.state().devP >= 0.999) { s1 = s; break; } }
scrollTo(0, s0); for (let i=0;i<20;i++) await raf();
const tt = []; let last = performance.now(); const tA = last;
while (performance.now() - tA < 1600) {
  scrollTo(0, Math.round(s0 + (s1-s0)*((performance.now()-tA)/1600)));
  await raf(); const n = performance.now(); tt.push(n-last); last = n;
}
tt.sort((a,b)=>a-b);
return { loaderWasUp: up, scrollLockedAtStart: lockedAtStart,
         scrollYWhileLocked: scrolledWhileLocked,
         clearedAfterMs: cleared === null ? null : Math.round(cleared),
         loaderRemoved: !document.getElementById('loader'),
         settleScrub: { median: +tt[tt.length>>1].toFixed(1),
                        p90: +tt[Math.floor(tt.length*.9)].toFixed(1) } };
