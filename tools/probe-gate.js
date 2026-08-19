/* Walk the approach and report, at each step, section 2's settle state, the
   device's scrub progress, and whether the construction has drawn. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const out = [];
for (let dy = -800; dy <= 1900; dy += 150) {
  window.scrollTo(0, Math.round(secTop + dy));
  for (let i = 0; i < 25; i++) await raf();
  const st = window.WK.state();
  out.push({ dy, colTop: Math.round(col.getBoundingClientRect().top),
             devP: st.devP, sec2: off.className.replace('offerings sec2', '').trim() || '-',
             drawn: st.drawn });
}
return { log: window.WK.state().landLog, rows: out };
