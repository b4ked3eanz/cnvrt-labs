/* WHERE DOES THE FRAME'S VISIBLE BOTTOM EDGE COME FROM?
   Report every ancestor's rect and clip so the straight line can be attributed. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const want = B.pinStart + B.held + 0.6 * (B.start / B.rate);
for (let s = 0; s <= max; s += 500) { scrollTo(0, s); await raf(); if (s >= want - 500) break; }
scrollTo(0, Math.min(want, max));
for (let i = 0; i < 25; i++) await raf();
const st = window.PXE.state();
const out = { front: st.frontY, raw: st.raw, chain: [] };
let n = document.getElementById('wkSeed');
while (n && n !== document.body) {
  const r = n.getBoundingClientRect(), cs = getComputedStyle(n);
  out.chain.push({
    el: (n.tagName || '') + (n.id ? '#' + n.id : '') +
        (typeof n.className === 'string' && n.className ? '.' + n.className.split(' ')[0] : ''),
    top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1),
    overflow: cs.overflow, clip: (n.style.clipPath || cs.clipPath || 'none').slice(0, 60)
  });
  n = n.parentElement;
}
return out;
