/* What is dimming the faq panel? Land it, then walk what covers its centre. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const st = document.getElementById('stCol'), fq = document.getElementById('faqCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) { scrollTo(0, s); await raf();
  if (st.getBoundingClientRect().top <= 0) { hit = s; break; } }
for (let s = hit; s >= 0; s -= 20) { scrollTo(0, s); await raf();
  if (st.getBoundingClientRect().top >= 0) { hit = s; break; } }
scrollTo(0, hit); for (let i=0;i<50;i++) await raf();
await new Promise(r => setTimeout(r, 3000));
const b = fq.getBoundingClientRect();
const px = 900, py = Math.round(b.top + 260);
const stack = document.elementsFromPoint(px, py).slice(0, 8).map(e => {
  const cs = getComputedStyle(e);
  return { tag: e.tagName + '.' + (e.className && e.className.baseVal !== undefined ? e.className.baseVal : String(e.className||'')).split(' ')[0],
           op: cs.opacity, bg: cs.backgroundColor, filter: cs.filter,
           mixBlend: cs.mixBlendMode, z: cs.zIndex, pos: cs.position };
});
/* the opacity actually in force on the faq column and its ancestors */
const chain = []; let n = fq;
while (n && n !== document.documentElement) {
  const cs = getComputedStyle(n);
  if (cs.opacity !== '1' || cs.filter !== 'none' || cs.mixBlendMode !== 'normal')
    chain.push({ el: n.tagName + '.' + String(n.className||'').split(' ')[0],
                 op: cs.opacity, filter: cs.filter, blend: cs.mixBlendMode });
  n = n.parentNode;
}
return { vh: innerHeight, faqTop: Math.round(b.top), sample: [px, py],
         headOpacity: getComputedStyle(fq.querySelector('.faq__head')).opacity,
         colOpacity: getComputedStyle(fq).opacity,
         ancestorsWithOpacity: chain, stackAtSample: stack };
