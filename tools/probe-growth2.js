/* Clean replay through each module's own hook, sampled from a real t=0. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function land(colId, frac) {
  const col = document.getElementById(colId);
  const max = document.documentElement.scrollHeight - innerHeight;
  for (let s = 0; s <= max; s += 200) {
    scrollTo(0, s); await raf();
    const r = col.getBoundingClientRect();
    const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (shown / r.height >= frac) return s;
  }
  return max;
}

async function watch(colId, label, replay) {
  const col = document.getElementById(colId);
  await land(colId, 0.75);
  await sleep(2600);                       // let whatever fired finish
  replay();                                // clean reset + play, from now
  const t0 = performance.now();
  const paths = [...col.querySelectorAll('[class*="cons__line"], [class*="cons__reveal"]')];
  const marks = [...col.querySelectorAll('[class*="cons__mark"], [class*="cons__cross"]')];
  const rows = [];
  while (performance.now() - t0 < 3400) {
    const t = Math.round(performance.now() - t0);
    const drawn = paths.map(el => {
      const cs = getComputedStyle(el);
      const len = parseFloat(cs.strokeDasharray) || 0;
      if (!len) return 1;
      return Math.min(1, Math.max(0, 1 - (parseFloat(cs.strokeDashoffset) || 0) / len));
    });
    rows.push({ t,
      started: drawn.filter(v => v > 0.02).length,
      done: drawn.filter(v => v > 0.98).length,
      of: drawn.length,
      marks: +getComputedStyle(marks[0] || document.body).opacity,
      glow: getComputedStyle(col.querySelector('svg')).filter !== 'none',
      cls: (col.className.match(/is-\w+/g) || []).join(',') });
    await sleep(200);
  }
  await sleep(900);
  const stops = [...col.querySelectorAll('stop')].map(s => +getComputedStyle(s).stopOpacity);
  return { label, rows: rows.filter((r, i) => i % 2 === 0), stops,
           settled: (col.className.match(/is-\w+/g) || []).join(',') };
}

const st = await watch('stCol', 'studio', () => window.ST.redraw());
scrollTo(0, 0); await raf(); await sleep(500);
const fq = await watch('faqCol', 'faq', () => { window.FAQ.reset(); window.FAQ.play(); });
return { studio: st, faq: fq };
