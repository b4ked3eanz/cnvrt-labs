/* DOES THE GATE REACH ALL FIVE, and does it flip where it should. Reports the
   computed will-change on each plate at four scroll stops, so a selector that
   does not actually reach its target shows up as `auto` at the footer rather
   than as a mystery in the layer census. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const SEL = ['.footer__sky', '.footer__plus', '.footer__head', '.footer__hud', '.footer__cta'];
const out = [];
for (const y of [6000, 14000, 17500, 19098]) {
  scrollTo(0, y);
  for (let i = 0; i < 140; i++) await raf();
  const col = document.getElementById('footCol');
  const row = { y, isNear: col.classList.contains('is-near'),
                foot: window.FOOT && window.FOOT.state ? window.FOOT.state() : null, wc: {} };
  for (const s of SEL) {
    const el = document.querySelector(s);
    row.wc[s] = el ? { inCol: !!el.closest('#footCol'), wc: getComputedStyle(el).willChange } : 'MISSING';
  }
  out.push(row);
}
return out;
