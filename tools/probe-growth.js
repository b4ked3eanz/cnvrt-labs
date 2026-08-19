/* WATCH THE CONSTRUCTION GROW. Samples every reveal path's progress over the
   whole draw, so "one by one, growing" is a number and not an impression.
   Also checks the gate, the glow, the settle to 8%, and the cursor spotlight. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function watch(colId, sel, label) {
  const col = document.getElementById(colId);
  const max = document.documentElement.scrollHeight - innerHeight;

  /* where does the gate open? walk in and note the first frame it plays */
  let gateAt = null, gateShown = null;
  for (let s = 0; s <= max; s += 40) {
    scrollTo(0, s); await raf();
    const r = col.getBoundingClientRect();
    const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (col.classList.contains('is-drawing') || col.classList.contains('is-marked')) {
      gateAt = s; gateShown = +(shown / r.height).toFixed(2); break;
    }
    if (r.top > innerHeight) continue;
  }
  /* rewind and replay cleanly so t0 is the real start */
  scrollTo(0, 0); await raf(); await sleep(300);
  scrollTo(0, gateAt == null ? max : gateAt - 200); await raf(); await sleep(400);
  const reveals = [...col.querySelectorAll(sel)];
  scrollTo(0, gateAt == null ? max : gateAt); await raf();

  const t0 = performance.now();
  const frames = [];
  while (performance.now() - t0 < 3600) {
    const t = Math.round(performance.now() - t0);
    frames.push({ t,
      /* 0 = not started, 1 = fully drawn */
      p: reveals.map(el => {
        const cs = getComputedStyle(el);
        const len = parseFloat(cs.strokeDasharray) || 1;
        const off = parseFloat(cs.strokeDashoffset) || 0;
        return +(1 - off / len).toFixed(2);
      }),
      cls: (col.className.match(/is-\w+/g) || []).join(',')
    });
    await sleep(300);
  }
  await sleep(1200);

  /* settled: what opacity is a line far from the spotlight? */
  const line = col.querySelector(sel.replace('__reveal', '__line').replace('reveal', 'line'))
            || col.querySelector('[class*="cons__line"]');
  const grad = col.querySelector('radialGradient');
  const stops = [...col.querySelectorAll('stop')].map(s => getComputedStyle(s).stopOpacity);

  /* spotlight: move the pointer and confirm the gradient centre follows */
  const box = col.getBoundingClientRect();
  const before = grad ? [grad.getAttribute('cx'), grad.getAttribute('cy')] : null;
  col.dispatchEvent(new PointerEvent('pointermove', { clientX: box.left + 400,
    clientY: box.top + 300, bubbles: true }));
  await raf();
  const after = grad ? [grad.getAttribute('cx'), grad.getAttribute('cy')] : null;

  return { label, gateAt, gateShownFraction: gateShown, nReveals: reveals.length,
           frames: frames.filter((f, i) => i % 2 === 0),
           settledClasses: (col.className.match(/is-\w+/g) || []).join(','),
           stopOpacities: stops, spotBefore: before, spotAfter: after,
           lineStroke: line ? getComputedStyle(line).stroke : null };
}

const st = await watch('stCol', '.stcons__reveal', 'studio');
scrollTo(0, 0); await raf(); await sleep(600);
const fq = await watch('faqCol', '.faqcons__line', 'faq');
return { studio: st, faq: fq };
