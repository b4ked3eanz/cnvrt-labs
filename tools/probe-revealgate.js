const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const out = [];
for (const dy of [-200, 200, 900, 1500, 1800]) {
  window.scrollTo(0, Math.round(secTop + dy));
  for (let i = 0; i < 40; i++) await raf();
  await new Promise(r => setTimeout(r, 600));
  const st = window.WK.state();
  out.push({ dy, colTop: Math.round(col.getBoundingClientRect().top),
             landed: st.landed, revealed: st.revealed, drawn: st.drawn,
             TR3: window.TR3 ? +window.TR3.get().toFixed(2) : null });
}
window.scrollTo(0, Math.round(secTop + 1800 + 400));
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 6000));
out.push({ dy: 'pinned+settled', TR3: +window.TR3.get().toFixed(2),
           headMask: getComputedStyle(document.getElementById('wkHead')).maskImage,
           headH: +document.getElementById('wkHead').getBoundingClientRect().height.toFixed(1) });
return out;
