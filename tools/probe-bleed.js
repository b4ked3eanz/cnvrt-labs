/* Past the end of the beat, is any of the pricing frame still on screen? */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const seed = document.getElementById('wkSeed');
const col = document.getElementById('wkCol');
const rows = [];
for (const d of [0, 400, 800, 1200, 1600, 2200, 3000]) {
  const want = Math.min(B.pinStart + B.held + B.len + d, max);
  for (let s = 0; s <= max; s += 600) { scrollTo(0, s); await raf(); if (s >= want - 600) break; }
  scrollTo(0, want);
  for (let i = 0; i < 20; i++) await raf();
  const r = seed.getBoundingClientRect(), c = col.getBoundingClientRect();
  rows.push({ past: d,
    seedVis: seed.style.visibility || getComputedStyle(seed).visibility,
    seedTop: +r.top.toFixed(0), seedBottom: +r.bottom.toFixed(0),
    colBottom: +c.bottom.toFixed(0),
    colOverflow: getComputedStyle(col).overflow,
    onScreen: r.bottom > 0 && r.top < innerHeight });
}
return rows;
