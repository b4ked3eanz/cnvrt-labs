/* The invariant the offset is supposed to buy: studio's frame is NOT ON SCREEN
   at any point of the eat. Walks the beat finely and reports studio's top
   against the fold — positive clearance means it is still below it. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const col = document.querySelector('.studio__col');
const rows = []; let worst = Infinity;
for (let i = 0; i <= 12; i++) {
  const tg = i / 12;
  const want = B.pinStart + B.held + tg * (B.start / B.rate);
  for (let s = 0; s <= max; s += 600) { scrollTo(0, s); await raf(); if (s >= want - 600) break; }
  scrollTo(0, Math.min(want, max));
  for (let k = 0; k < 20; k++) await raf();
  const st = window.PXE.state();
  /* topmost rendered edge of ANYTHING inside studio, not the panel's own box */
  let top = Infinity;
  const walk = n => { const r = n.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top < top) top = r.top;
    for (const c of n.children) walk(c); };
  walk(col);
  const clear = top - innerHeight;      // >0 = still below the fold
  if (st.raw < 1 && clear < worst) worst = clear;
  rows.push({ tg: +tg.toFixed(2), raw: st.raw, frontY: st.frontY,
              studioTop: +top.toFixed(1), belowFold: +clear.toFixed(1),
              vis: getComputedStyle(col).visibility });
}
return { beat: B, worstClearanceDuringEat: +worst.toFixed(1), rows };
