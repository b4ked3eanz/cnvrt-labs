/* The coverage gate: studio must not paint until the fade, whatever the shader
   is doing. Also reports whether the second WebGL context is actually alive,
   which is the thing that cannot be assumed on a page now asking for five. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const col = document.querySelector('.studio__col');
const px = document.getElementById('pxenv');
const ctx = px.getContext('webgl');
const rows = [];
for (const tg of [0, 0.25, 0.5, 0.75, 0.999, 1.05, 1.2, 1.27, 1.4]) {
  const want = B.pinStart + B.held + tg * (B.start / B.rate);
  for (let s = 0; s <= max; s += 500) { scrollTo(0, s); await raf(); if (s >= want - 500) break; }
  scrollTo(0, Math.min(want, max));
  for (let i = 0; i < 25; i++) await raf();
  const st = window.PXE.state();
  rows.push({ tg, raw: st.raw, alpha: st.alpha,
              studioVis: getComputedStyle(col).visibility,
              studioTop: +col.getBoundingClientRect().top.toFixed(1),
              seedVis: document.getElementById('wkSeed').style.visibility,
              canvas: getComputedStyle(px).display });
}
return { glAlive: !!ctx && !ctx.isContextLost(), rows };
