/* Balance-check stylesheets: unmatched comment closers and braces.
   node tools/csscheck.js assets/css/*.css

   Written because two separate edits in one session left a stray comment
   closer. CSS has no error for that — the parser simply discards what follows
   until it resynchronises, so the rule after it vanishes with no warning
   anywhere. Both times the symptom looked like a geometry bug: elements fell
   back to `position: static` and measured thousands of pixels out of place.
   Twenty lines here is cheaper than finding that a third time. */
const fs = require('fs');

let bad = 0;
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8');
  let depth = 0, i = 0;
  const stray = [];
  for (;;) {
    const a = s.indexOf('/*', i), b = s.indexOf('*/', i);
    if (a < 0 && b < 0) break;
    if (a >= 0 && (b < 0 || a < b)) { i = a + 2; depth++; }
    else {
      depth--;
      if (depth < 0) { stray.push(s.slice(0, b).split(/\r?\n/).length); depth = 0; }
      i = b + 2;
    }
  }
  const noc = s.replace(/\/\*[\s\S]*?\*\//g, '');
  const open = (noc.match(/\{/g) || []).length;
  const close = (noc.match(/\}/g) || []).length;
  const ok = stray.length === 0 && depth === 0 && open === close;
  if (!ok) bad++;
  console.log(
    (ok ? 'ok   ' : 'BAD  ') + f +
    (stray.length ? '   stray closer at line ' + stray.join(', ') : '') +
    (depth ? '   ' + depth + ' unclosed comment(s)' : '') +
    (open !== close ? '   braces ' + open + ' open / ' + close + ' close' : ''));
}
process.exit(bad ? 1 : 0);
