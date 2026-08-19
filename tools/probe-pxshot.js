while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const max = document.documentElement.scrollHeight - innerHeight;
for (let s = 0; s <= max; s += 60) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= 1) break; }
for (let i = 0; i < 40; i++) await raf();
/* drag across every card's left column so all three carry a live ripple */
const cols = [...document.querySelectorAll('.price__left')];
for (const left of cols) {
  const cv = left.querySelector('.price__cv');
  const r = cv.getBoundingClientRect();
  for (let k = 0; k <= 30; k++) {
    left.dispatchEvent(new PointerEvent('pointermove', {
      clientX: r.left + r.width * (0.12 + 0.76 * (k / 30)),
      clientY: r.top + r.height * (0.30 + 0.40 * Math.sin(k / 5)),
      bubbles: true }));
    await raf();
  }
}
await wait(250);
return { hot: document.getElementById('wkSeed').classList.contains('is-hot'),
         live: [...document.querySelectorAll('.price__cv')].map(c => c.classList.contains('is-live')) };
