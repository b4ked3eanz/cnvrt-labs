/* Is there any stretch of scroll after the pricing frame lands where NOTHING
   moves? Walks from the end of the turn and reports what changes per step. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const rows = [];
let prev = null;
for (let d = -200; d <= 1600; d += 200) {
  scrollTo(0, B.pinStart + B.held + d);
  for (let i = 0; i < 20; i++) await raf();
  const st = window.PXE.state();
  const stCol = document.querySelector('.studio__col');
  const now = { d, exitP: +window.WK.state().exitP.toFixed(3),
                raw: st.raw, front: st.frontY,
                studioTop: +stCol.getBoundingClientRect().top.toFixed(1) };
  now.moved = prev ? +(prev.studioTop - now.studioTop).toFixed(1) : null;
  prev = now; rows.push(now);
}
return { held: B.held, envLen: B.len, rows };
