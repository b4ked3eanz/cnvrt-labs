/* What setting reproduces the FAQ's authored text widths?
   Targets are the Figma TEXT nodes' own box widths (auto-width, so = the ink). */
await document.fonts.ready;
const T = [['What does CNVRT actually do?',232],['Who do you work with?',173],
           ['What does agent-first mean?',216],["What don't you do?",143],
           ['Who owns the work?',155],['Where are you based?',167]];
const el = document.createElement('span');
el.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:pre;';
document.body.appendChild(el);
function widths(css) {
  el.style.font = css.font; el.style.letterSpacing = css.ls;
  el.style.fontSynthesisWeight = css.syn || 'auto';
  return T.map(([s, target]) => {
    el.textContent = s;
    const w = el.getBoundingClientRect().width;
    return { s: s.slice(0, 14), target, got: +w.toFixed(1), d: +(w - target).toFixed(1) };
  });
}
const CASES = {
  'A 500 / ls 0     (current)': { font: "500 16px/16px 'Neue Montreal', sans-serif", ls: 'normal' },
  'B 500 / ls .32'            : { font: "500 16px/16px 'Neue Montreal', sans-serif", ls: '.32px' },
  'C 700 synth / ls .32'      : { font: "700 16px/16px 'Neue Montreal', sans-serif", ls: '.32px' },
  'D 700 synth / ls 0'        : { font: "700 16px/16px 'Neue Montreal', sans-serif", ls: 'normal' },
  'E 700 no-synth / ls .32'   : { font: "700 16px/16px 'Neue Montreal', sans-serif", ls: '.32px', syn: 'none' },
};
const out = {};
for (const k in CASES) {
  const r = widths(CASES[k]);
  const err = r.reduce((a, x) => a + Math.abs(x.d), 0) / r.length;
  out[k] = { meanAbsErr: +err.toFixed(2), rows: r.map(x => `${x.target}->${x.got} (${x.d>0?'+':''}${x.d})`) };
}
/* the heading, for its own letter-spacing */
el.style.fontSynthesisWeight='auto';
const head = {};
for (const ls of ['normal', '-0.56px']) {
  el.style.font = "500 56px/67.2px 'Neue Montreal', sans-serif"; el.style.letterSpacing = ls;
  el.textContent = 'If you were';   const a = el.getBoundingClientRect().width;
  el.textContent = 'wondering...';  const b = el.getBoundingClientRect().width;
  head[ls] = { 'If you were': +a.toFixed(1), 'wondering...': +b.toFixed(1) };
}
el.remove();
return { questions: out, heading: head,
         boldLoaded: document.fonts.check("700 16px 'Neue Montreal'") };
