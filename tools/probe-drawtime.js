/* HOW LATE IS THE CONSTRUCTION? Scroll each panel in at a realistic speed and
   record, in scroll px and ms: when the draw is triggered, and when it lands.
   The answer is compared against how much scroll the panel has left before it
   is fully on screen — if the draw is still running past that, it is late. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

async function run(colId, panelH, label) {
  const col = document.getElementById(colId);
  const max = document.documentElement.scrollHeight - innerHeight;
  /* find the scroll where the panel's top first touches the viewport bottom */
  let enter = 0;
  for (let s = 0; s <= max; s += 100) {
    scrollTo(0, s); await raf();
    if (col.getBoundingClientRect().top <= innerHeight) { enter = s; break; }
  }
  scrollTo(0, Math.max(0, enter - 600)); await raf();
  for (let i = 0; i < 20; i++) await raf();

  /* scroll in at ~1200 px/s, which is an unhurried wheel scroll */
  const t0 = performance.now();
  let started = null, landed = null, s = Math.max(0, enter - 600);
  const startScroll = s;
  while (s < enter + 2600 && performance.now() - t0 < 9000) {
    s += 20; scrollTo(0, s);
    await raf();
    const drawing = col.classList.contains('is-drawing') ||
                    col.classList.contains('is-marked');
    const settled = col.classList.contains('is-settled');
    if (drawing && started === null)
      started = { scroll: s, ms: Math.round(performance.now() - t0),
                  topPct: +(1 - col.getBoundingClientRect().top / innerHeight).toFixed(2) };
    if (settled && landed === null)
      landed = { scroll: s, ms: Math.round(performance.now() - t0),
                 panelTop: Math.round(col.getBoundingClientRect().top) };
    await new Promise(r => setTimeout(r, 16));
  }
  /* how much scroll from trigger until the panel is fully on screen */
  const fullyOn = started ? (panelH / 0.6) : null;
  return { label, startScroll, enter, started, landed,
           scrollFromTriggerToLanded: started && landed ? landed.scroll - started.scroll : null,
           scrollForPanelToFullyArrive: Math.round(panelH / 0.6) };
}

const st = await run('stCol', 824, 'studio');
scrollTo(0, 0); await raf(); await new Promise(r => setTimeout(r, 400));
const fq = await run('faqCol', 1013, 'faq');
return { studio: st, faq: fq };
