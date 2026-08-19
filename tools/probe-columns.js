/* EVERY construction stroke in every section, resolved into ONE page-space x.

   Each section draws into its own SVG with its own viewBox — work's is rebuilt
   in VIEWPORT pixels, section 2's has a -576 min-y — and each carries its own
   half-pixel convention. A line that is "1660" in four files can land on four
   different device columns, which is exactly the "slight horizontal offsets"
   between sections. This puts all of them on the same ruler. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SECTIONS = [
  { id: 'offerings', root: '.offerings',  svg: '.cons',    line: '[class*="cons__line"]' },
  { id: 'work',      root: '.work__col',  svg: '#wkCons',  line: '.wcons__line' },
  { id: 'studio',    root: '#stCol',      svg: '#stCons',  line: '.stcons__line' },
  { id: 'faq',       root: '#faqCol',     svg: '#faqCons', line: '.faqcons__line' },
];

/* walk a path `d` and emit its axis-aligned segments */
function segments(d) {
  const toks = d.match(/[MmLlHhVvZz]|-?[\d.]+(?:e-?\d+)?/g) || [];
  let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = null;
  const V = [], H = [];
  const num = () => +toks[i++];
  while (i < toks.length) {
    const t = toks[i];
    if (/[MmLlHhVvZz]/.test(t)) { cmd = t; i++; }
    if (cmd === 'M' || cmd === 'm') {
      const nx = num(), ny = num();
      x = cmd === 'M' ? nx : x + nx; y = cmd === 'M' ? ny : y + ny;
      sx = x; sy = y; cmd = cmd === 'M' ? 'L' : 'l'; continue;
    }
    if (cmd === 'H' || cmd === 'h') { const nx = num(); const x2 = cmd === 'H' ? nx : x + nx;
      H.push({ y, x0: Math.min(x, x2), x1: Math.max(x, x2) }); x = x2; continue; }
    if (cmd === 'V' || cmd === 'v') { const ny = num(); const y2 = cmd === 'V' ? ny : y + ny;
      V.push({ x, y0: Math.min(y, y2), y1: Math.max(y, y2) }); y = y2; continue; }
    if (cmd === 'L' || cmd === 'l') { const nx = num(), ny = num();
      const x2 = cmd === 'L' ? nx : x + nx, y2 = cmd === 'L' ? ny : y + ny;
      if (Math.abs(x2 - x) < 0.01 && Math.abs(y2 - y) > 0.5) V.push({ x, y0: Math.min(y, y2), y1: Math.max(y, y2) });
      else if (Math.abs(y2 - y) < 0.01 && Math.abs(x2 - x) > 0.5) H.push({ y, x0: Math.min(x, x2), x1: Math.max(x, x2) });
      x = x2; y = y2; continue; }
    if (cmd === 'Z' || cmd === 'z') {
      if (Math.abs(sx - x) < 0.01 && Math.abs(sy - y) > 0.5) V.push({ x, y0: Math.min(y, sy), y1: Math.max(y, sy) });
      else if (Math.abs(sy - y) < 0.01 && Math.abs(sx - x) > 0.5) H.push({ y, x0: Math.min(x, sx), x1: Math.max(x, sx) });
      x = sx; y = sy; i++; continue; }
    i++;                                    /* anything curved: skip the token */
  }
  return { V, H };
}

const report = [];
for (const S of SECTIONS) {
  const root = document.querySelector(S.root);
  if (!root) { report.push({ id: S.id, missing: S.root }); continue; }
  const max = document.documentElement.scrollHeight - innerHeight;
  for (let s = 0; s <= max; s += 250) {
    scrollTo(0, s); await raf();
    const r = root.getBoundingClientRect();
    if (r.top < innerHeight * 0.6 && r.bottom > 0) break;
  }
  await sleep(500);
  const svg = root.querySelector(S.svg);
  if (!svg) { report.push({ id: S.id, missing: S.svg }); continue; }
  const vb = (svg.getAttribute('viewBox') || '0 0 1 1').split(/[\s,]+/).map(Number);
  const box = svg.getBoundingClientRect();
  const kx = box.width / vb[2];
  const toPage = ux => +(box.left + (ux - vb[0]) * kx).toFixed(2);

  const cols = {};
  svg.querySelectorAll(S.line).forEach(p => {
    const cls = p.getAttribute('class') || '';
    const d = p.getAttribute('d') || '';
    if (d.length > 600) return;                       // arcs / spirals
    segments(d).V.forEach(v => {
      if (v.y1 - v.y0 < 20) return;                   // ignore stubs
      const page = toPage(v.x);
      const key = page.toFixed(2);
      (cols[key] = cols[key] || { page, user: v.x, cls: cls.slice(0, 30), n: 0 }).n++;
    });
  });
  report.push({ id: S.id, viewBox: svg.getAttribute('viewBox'),
                svgLeft: +box.left.toFixed(2), svgWidth: +box.width.toFixed(2),
                verticals: Object.values(cols).sort((a, b) => a.page - b.page) });
}
return report;
