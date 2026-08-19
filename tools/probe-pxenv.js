/* The pricing envelope: scrub the beat and report the weld on every step.
   #v=<raw target> holds at one point; bare, it walks the whole beat. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const rows = [];
const m = /v=([\d.]+)/.exec(location.hash);
const targets = m ? [+m[1]] : [0, 0.1, 0.25, 0.5, 0.75, 0.95, 1];
for (const tg of targets) {
  /* the beat opens at pinStart + held and raw reaches 1 over start/landed */
  const want = B.pinStart + B.held + tg * (B.start / B.rate);
  for (let s = 0; s <= max; s += 400) { scrollTo(0, s); await raf(); if (s >= want - 400) break; }
  scrollTo(0, Math.min(want, max));
  for (let i = 0; i < 30; i++) await raf();
  /* two experiments, to tell paint order from coverage:
       #nost  hide studio      -> if the black goes solid, studio was ON TOP
       #zt    z-index the canvas -> if studio vanishes, it is paint order   */
  if (/nost/.test(location.hash))
    document.querySelector('.studio__col').style.visibility = 'hidden';
  if (/zt/.test(location.hash))
    document.getElementById('pxenv').style.zIndex = '99';
  /* #dead simulates the GL context failing: the plate alone must still cover */
  if (/dead/.test(location.hash))
    document.getElementById('pxenv').style.display = 'none';
  if (/nowc/.test(location.hash))
    document.querySelector('.offerings__frame').style.willChange = 'auto';
  for (let i = 0; i < 6; i++) await raf();
  const st = window.PXE.state();
  const cs = getComputedStyle(document.querySelector('.work__seed__img'));
  const lens = document.getElementById('wkLens');
  const seed = document.getElementById('wkSeed');
  const stCol = document.querySelector('.studio__col');
  rows.push({
    tg, raw: st.raw, alpha: st.alpha, live: st.live,
    envT: st.envT, frontY: st.frontY,
    /* THE WELD: studio's real measured top against the front's row */
    stTopReal: +stCol.getBoundingClientRect().top.toFixed(2),
    stTopCalc: st.studioTop,
    weld: +(stCol.getBoundingClientRect().top - st.frontY).toFixed(2),
    zoom: cs.transform,
    dark: getComputedStyle(seed.querySelector('.work__seed__veil')).opacity,
    creep: lens.style.transform || 'none',
    seedVis: seed.style.visibility,
    cold: seed.classList.contains('is-cold')
  });
}
return { beat: B, rows };
