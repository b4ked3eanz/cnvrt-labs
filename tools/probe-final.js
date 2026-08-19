/* The remaining checks in one pass:
   1. the marks really do wait for the lines (correct selector this time)
   2. the settled field is 8% away from the cursor and lifts under it
   3. no synthesised bold anywhere
   4. every construction stroke lands on a whole device pixel                */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));

async function land(colId, frac) {
  const col = document.getElementById(colId);
  const max = document.documentElement.scrollHeight - innerHeight;
  for (let s = 0; s <= max; s += 200) {
    scrollTo(0, s); await raf();
    const r = col.getBoundingClientRect();
    if ((Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height >= frac) return s;
  }
  return max;
}

async function check(colId, markSel, lineSel, replay, label) {
  const col = document.getElementById(colId);
  await land(colId, 0.8);
  await sleep(3600);
  replay();
  const marks = [...col.querySelectorAll(markSel)];
  const t0 = performance.now();
  const trace = [];
  while (performance.now() - t0 < 3600) {
    trace.push({ t: Math.round(performance.now() - t0),
                 op: +(+getComputedStyle(marks[0]).opacity).toFixed(2),
                 lit: marks.filter(m => +getComputedStyle(m).opacity > 0.5).length });
    await sleep(400);
  }
  await sleep(1400);

  /* the settled field: sample a line far from the spot, then under it */
  const svg = col.querySelector('svg');
  const box = svg.getBoundingClientRect();
  const grad = col.querySelector('radialGradient');
  const far = { cx: grad.getAttribute('cx'), cy: grad.getAttribute('cy') };
  const stopsSettled = [...col.querySelectorAll('stop')].map(s => +getComputedStyle(s).stopOpacity);
  col.dispatchEvent(new PointerEvent('pointermove',
    { clientX: box.left + 260, clientY: box.top + 300, bubbles: true }));
  await raf();
  const near = { cx: grad.getAttribute('cx'), cy: grad.getAttribute('cy') };

  return { label, markTrace: trace, markCount: marks.length,
           stopsSettled, spotFar: far, spotNear: near,
           lineStroke: getComputedStyle(col.querySelector(lineSel)).stroke,
           settled: (col.className.match(/is-\w+/g) || []).join(',') };
}

const st = await check('stCol', '.stcons__cross', '.stcons__line',
                       () => window.ST.redraw(), 'studio');
scrollTo(0, 0); await raf(); await sleep(500);
const fq = await check('faqCol', '.faqcons__mark', '.faqcons__line',
                       () => { window.FAQ.reset(); window.FAQ.play(); }, 'faq');

/* ---- fonts: is anything being synthesised? -------------------------------
   A synthesised bold is wider than the same face at its real weight. Measure
   the identical string with and without synthesis; equal means no faking. */
const el = document.createElement('span');
el.style.cssText = 'position:absolute;left:-9999px;white-space:pre';
document.body.appendChild(el);
function w(font, ls, syn) {
  el.style.font = font; el.style.letterSpacing = ls;
  el.style.fontSynthesisWeight = syn;
  el.textContent = 'What does CNVRT actually do?';
  return +el.getBoundingClientRect().width.toFixed(1);
}
const fonts = {
  faqQuestion_live: getComputedStyle(document.querySelector('.faq__q')).fontSynthesisWeight,
  studioFocus_live: getComputedStyle(document.querySelector('.studio__line[data-i="1"] > span')).fontSynthesisWeight,
  bold700_synthOff: w("700 16px 'Neue Montreal', sans-serif", '.32px', 'none'),
  bold700_synthOn:  w("700 16px 'Neue Montreal', sans-serif", '.32px', 'auto'),
  medium500:        w("500 16px 'Neue Montreal', sans-serif", '.32px', 'none'),
};
el.remove();
return { studio: st, faq: fq, fonts, consoleErrors: errs };
