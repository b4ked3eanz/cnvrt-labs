/* THE REAL QUESTION: is any studio element rendered ABOVE the front?
   The panel's box is welded 290 below it, but the panel is not what draws —
   its arcs and dashed verticals are authored above its own top edge, and an
   SVG with a negative viewBox draws wherever it likes. Walk every descendant
   and take the true topmost rendered edge. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const col = document.querySelector('.studio__col');
const rows = [];
for (const tg of [0.1, 0.3, 0.5, 0.7, 0.9, 1.0]) {
  const want = B.pinStart + B.held + tg * (B.start / B.rate);
  for (let s = 0; s <= max; s += 500) { scrollTo(0, s); await raf(); if (s >= want - 500) break; }
  scrollTo(0, Math.min(want, max));
  for (let i = 0; i < 25; i++) await raf();
  const st = window.PXE.state();
  let top = Infinity, who = '';
  const walk = n => {
    const r = n.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top < top) {
      top = r.top; who = (n.tagName || '') + '.' + (typeof n.className === 'string' ? n.className : (n.className.baseVal || ''));
    }
    for (const c of n.children) walk(c);
  };
  walk(col);
  rows.push({ tg, raw: st.raw, frontY: st.frontY,
              colTop: +col.getBoundingClientRect().top.toFixed(1),
              trueTop: +top.toFixed(1), who,
              /* NEGATIVE means studio is drawing ABOVE the front */
              clearance: +(top - st.frontY).toFixed(1) });
}
return rows;
