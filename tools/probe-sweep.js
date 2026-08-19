/* Walk the whole document in 30 steps and report anything that throws or
   reads wrong. The point is the console/error channel, not the numbers. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
const marks = [];
for (let i = 0; i <= 30; i++) {
  const y = Math.round(max * i / 30);
  scrollTo(0, y);
  for (let k = 0; k < 6; k++) await raf();
  marks.push({ y,
    wk: window.WK ? +window.WK.state().exitP.toFixed(3) : null,
    px: window.PXE ? window.PXE.state().raw : null,
    live: window.PXE ? window.PXE.state().live : null });
}
scrollTo(0, 0); for (let k = 0; k < 10; k++) await raf();
return { max, back: window.PXE.state(), marks: marks.filter(m => m.px > 0 || m.wk > 0).slice(0, 14) };
