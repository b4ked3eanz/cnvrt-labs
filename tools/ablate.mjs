/* tools/ablate.mjs — run tools/perf.mjs once per ?kill= class and table the
   result. The point is attribution of the RASTER half of the frame, which no
   JS profile can see: perf.mjs reports notMainThread, and the only way to know
   what is in it is to remove one thing at a time and re-measure.

     node tools/ablate.mjs --from=1217 --to=14087
     node tools/ablate.mjs --kill=none,blur,blend --from=10037 --to=14087

   Runs are sequential on purpose — two Chromes measuring at once is the trap
   that produced the 2026-08-17 numbers. Each run's canary is printed; if it
   climbs across the sweep the box was not quiet and the sweep is void. */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const A = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) A[m[1]] = m[2] === undefined ? true : m[2]; }
const FROM = +(A.from || 1217), TO = +(A.to || 14087);
const W = +(A.w || 1440), H = +(A.h || 900);
const KILLS = (A.kill || 'none,blur,blend,bdf,wc,shadow,clip,gl,allfx').split(',');
const BASE = A.url || 'http://127.0.0.1:8811/';
const rows = [];
/* Chrome's teardown overlaps the next launch and shows up as an inflated
   canary on the run AFTER it, so every run gets a quiet gap in front of it. */
const settle = ms => new Promise(r => setTimeout(r, ms));   /* a real sleep: a spin loop here would BE the noise */
for (const k of KILLS) {
  await settle(+(A.gap || 2500));
  const url = k === 'none' ? BASE : BASE + '?kill=' + k;
  const out = execFileSync(process.execPath, [path.join(__dirname, 'perf.mjs'),
    '--mode=range', '--from=' + FROM, '--to=' + TO, '--w=' + W, '--h=' + H,
    '--warm', '--url=' + url], { encoding: 'utf8', maxBuffer: 1 << 28 });
  let j; try { j = JSON.parse(out.slice(out.indexOf('{'))); } catch (e) { console.log('parse fail for ' + k); continue; }
  const v = (j.windows || []).find(x => /range|scroll/.test(x.name)) || (j.windows || [])[0] || {};
  const p = v.perFrameMs || {};
  rows.push({ kill: k, n: v.frames, avg: v.avg, p50: v.p50, p95: v.p95,
              main: p.mainThreadTask, recalc: p.recalcStyle, raf: p.rafCallbacks,
              notMain: p.notMainThread, valid: v.valid,
              canary: j.canary ? j.canary.beforeMs + '/' + j.canary.afterMs : '?' });
  const r = rows[rows.length - 1];
  console.log(String(r.kill).padEnd(8), 'n', String(r.n).padEnd(5), 'avg', String(r.avg).padEnd(7),
              'p95', String(r.p95).padEnd(7), 'main', String(r.main).padEnd(7),
              'recalc', String(r.recalc).padEnd(6), 'raf', String(r.raf).padEnd(6),
              'NOTmain', String(r.notMain).padEnd(7), 'canary', r.canary, r.valid === false ? 'INVALID' : '');
}
const base = rows.find(r => r.kill === 'none');
if (base) {
  console.log('\n--- delta vs none (negative = faster) ---');
  for (const r of rows) if (r.kill !== 'none')
    console.log(String(r.kill).padEnd(8), 'frame', String((r.avg - base.avg).toFixed(1)).padStart(7),
                '  notMain', String((r.notMain - base.notMain).toFixed(1)).padStart(7),
                '  main', String((r.main - base.main).toFixed(1)).padStart(7));
}
if (A.out) fs.writeFileSync(A.out, JSON.stringify({ from: FROM, to: TO, rows }, null, 1));
