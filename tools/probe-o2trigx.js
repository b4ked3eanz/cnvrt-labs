/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* The exact scroll the construction starts at, and the rule it obeys:
   col top == vh - 0.4*802 == vh - 321 on the frame it fires. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const root = document.querySelector('.offerings');
const col  = root.querySelector('.offerings__col');
let fired = null;
for (let s = 300; s <= 1400; s += 10) {
  scrollTo(0, s);
  for (let i = 0; i < 4; i++) await raf();
  if (root.classList.contains('is-drawing') || root.classList.contains('is-settled')) {
    fired = { scroll: s, colTop: Math.round(col.getBoundingClientRect().top) };
    break;
  }
}
return { vh: innerHeight, colH: Math.round(col.getBoundingClientRect().height),
         expectedColTopAtFire: innerHeight - 321, fired: fired };
