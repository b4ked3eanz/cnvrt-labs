/* Two things the envelope must not have broken, plus its own far end.
   1. THE HERO, against PLAN.md's own published table.
   2. THE RETIRE: alpha 0 and the canvas parked on the frame studio lands. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const hero = document.getElementById('hero');
const cs = () => getComputedStyle(hero);
const at = async (y) => { scrollTo(0, y); for (let i = 0; i < 30; i++) await raf(); };
const hero_rows = [];
for (const y of [0, 300, 800, 1200, 1490]) {
  await at(y);
  hero_rows.push({ y,
    dark: +cs().getPropertyValue('--hero-dark').trim(),
    zoom: +cs().getPropertyValue('--hero-zoom').trim(),
    creep: cs().getPropertyValue('--hero-creep').trim(),
    off: hero.getAttribute('data-off') });
}
/* the far end of the pricing beat */
const B = window.WK_BEAT();
const tail = [];
for (const tg of [1.0, 1.1, 1.2, 1.26, 1.35]) {
  const want = B.pinStart + B.held + tg * (B.start / B.rate);
  const max = document.documentElement.scrollHeight - innerHeight;
  for (let s = 0; s <= max; s += 500) { scrollTo(0, s); await raf(); if (s >= want - 500) break; }
  scrollTo(0, Math.min(want, max));
  for (let i = 0; i < 30; i++) await raf();
  const st = window.PXE.state();
  const stCol = document.querySelector('.studio__col');
  tail.push({ tg, envT: st.envT, raw: st.raw, alpha: st.alpha, live: st.live,
              display: getComputedStyle(document.getElementById('pxenv')).display,
              studioTop: +stCol.getBoundingClientRect().top.toFixed(2),
              weld: +(stCol.getBoundingClientRect().top - st.frontY).toFixed(2) });
}
return { hero: hero_rows, tail, docHeight: document.documentElement.scrollHeight };
