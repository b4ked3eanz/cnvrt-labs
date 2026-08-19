/* The pin is a drift, not a stop: report the stage's position across the whole
   item run and what it costs the screen at the far end. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const PIN = secTop + 1800;
const K = window.WORK_TUNE, out = [];
for (const f of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
  const st0 = window.WK.state();
  window.scrollTo(0, Math.round(PIN + f * (st0.pinLen || 7344)));
  for (let i = 0; i < 40; i++) await raf();
  const t = col.getBoundingClientRect().top;
  const sc = document.querySelector('.work__screen').getBoundingClientRect();
  const st = window.WK.state();
  out.push({ f, pinT: st.pinT, colTop: Math.round(t),
             screenTop: Math.round(sc.top), screenBot: Math.round(sc.bottom),
             item: st.shown, devP: st.devP });
}
return { drift: K.drift, pinLen: window.WK.state().pinLen, rows: out };
