/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE RELEASE. Three things have to be true:
     1. the item carousel FREEZES at the last item — nothing advances, drifts
        or re-fires once the release starts
     2. `--wk-par` changes slope from K.parallax to 1:1 exactly at pinLen
     3. the copy and the construction actually clear the top of the panel
     4. the device does NOT move */
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('wkCol');
const content = document.querySelector('.work__content');
const cons = document.getElementById('wkCons');
const tv = document.getElementById('wkDev');
const scr = document.getElementById('wkScreen');
const st0 = window.WK.state();
const base = document.getElementById('work').getBoundingClientRect().top + scrollY;
const rows = [];
for (let d = -400; d <= st0.pinLen + st0.relLen + 400; d += 200) {
  scrollTo(0, Math.max(0, Math.round(base + d)));
  for (let i = 0; i < 5; i++) await raf();
  const s = window.WK.state();
  const c = content.getBoundingClientRect(), k = cons.getBoundingClientRect();
  const t = tv ? tv.getBoundingClientRect() : null;
  rows.push({ d, pinT: s.pinT, relP: s.relP, par: s.par, shown: s.shown,
              copyBottom: Math.round(c.bottom), consTop: Math.round(k.top),
              tvTop: t ? Math.round(t.top) : null,
              scrTop: scr ? Math.round(scr.getBoundingClientRect().top) : null });
}
return { pinLen: st0.pinLen, relLen: st0.relLen, vh: innerHeight, sweep: rows };
