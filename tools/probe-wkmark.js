/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* Does the construction / reveal actually fire AT 40% of the device settle,
   or does `headY <= vh` bind first and hold it later? Record devP at the
   frame each one flips. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('wkCol');
let landAt = null, revealAt = null, drawAt = null;
const maxS = document.documentElement.scrollHeight - innerHeight;
for (let s = 1500; s <= 5200; s += 20) {
  scrollTo(0, s);
  for (let i = 0; i < 3; i++) await raf();
  const st = window.WK.state();
  if (landAt === null && st.landed) landAt = { scroll: s, devP: st.devP };
  if (revealAt === null && st.revealed) revealAt = { scroll: s, devP: st.devP };
  if (drawAt === null && (col.classList.contains('is-drawing') ||
      col.classList.contains('is-settled'))) drawAt = { scroll: s, devP: st.devP };
  if (landAt && revealAt && drawAt) break;
}
return { landedAt: landAt, drawAt: drawAt, revealedAt: revealAt,
         landLog: window.WK.state().landLog };
