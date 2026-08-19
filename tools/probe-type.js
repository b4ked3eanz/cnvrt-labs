/* TYPE AUDIT for 952:2990 — every text node in both frames, measured against
   the width Figma itself gives the node. An auto-width TEXT node's box IS its
   ink, so a mismatch is a face, a size or a tracking that is not the file's. */
await document.fonts.ready;
await new Promise(r => setTimeout(r, 400));

const el = document.createElement('span');
el.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:pre;';
document.body.appendChild(el);

/* [text, figma width, css font shorthand, letter-spacing, where] */
const CASES = [
  ['Are we for',                          243, "500 56px/67.2px 'Neue Montreal', sans-serif", '-0.56px', 'studio head'],
  ['you?',                                117, "500 56px/67.2px 'Neue Montreal', sans-serif", '-0.56px', 'studio head'],
  ['Not everyone',                        109, "450 16px/16px 'OT Marmo', serif",              '.32px',   'studio kicker'],
  ['Understands you and your audience.',  511, "350 32px/43.2px 'OT Scholar', serif",          '-0.64px', 'studio line unfocused'],
  ['Executes with ownership.',            356, "350 32px/43.2px 'OT Scholar', serif",          '-0.64px', 'studio line unfocused'],
  ['Thinks like a partner.',              334, "400 35.2px/47.52px 'OT Scholar', serif",       '-0.704px','studio line FOCUSED (file: OTScholar-Book)'],
  ['If you were',                         null, "500 56px/67.2px 'Neue Montreal', sans-serif", '-0.56px', 'faq head (box is fixed 428)'],
  ['What does CNVRT actually do?',        232, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question (file: NeueMontreal-Bold)'],
  ['Who do you work with?',               173, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question'],
  ['What does agent-first mean?',         216, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question'],
  ["What don't you do?",                  143, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question'],
  ['Who owns the work?',                  155, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question'],
  ['Where are you based?',                167, "700 16px/16px 'Neue Montreal', sans-serif",    '.32px',   'faq question'],
];

const rows = CASES.map(([text, want, font, ls, where]) => {
  el.style.font = font; el.style.letterSpacing = ls; el.textContent = text;
  const got = +el.getBoundingClientRect().width.toFixed(1);
  return { where, text: text.slice(0, 26), want, got,
           d: want == null ? null : +(got - want).toFixed(1),
           pct: want == null ? null : +(100 * (got - want) / want).toFixed(1) };
});
el.remove();

/* which faces does the page actually have? */
const faces = [];
document.fonts.forEach(f => faces.push(f.family + ' ' + f.weight + ' ' + f.style + ' [' + f.status + ']'));

/* what the live nodes are really using */
const live = {};
[['.studio__head', 'studio head'], ['.studio__line', 'studio line'],
 ['.faq__q', 'faq question'], ['.faq__a', 'faq answer'],
 ['.faq__head', 'faq head']].forEach(([sel, name]) => {
  const n = document.querySelector(sel);
  if (!n) return;
  const cs = getComputedStyle(n);
  live[name] = cs.fontWeight + ' ' + cs.fontSize + '/' + cs.lineHeight + ' ' +
               cs.fontFamily.split(',')[0] + ' ls=' + cs.letterSpacing;
});
return { rows, faces: faces.sort(), live };
