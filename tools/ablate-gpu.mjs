/* tools/ablate-gpu.mjs — attribute the GPU-process cost.

   tools/ablate.mjs compares FRAME TIME across ?kill= classes, and frame time on
   a machine somebody is using is noise: the sweep on 2026-08-18 ranked its runs
   in canary order rather than in ablation order and said `will-change` cost
   29 ms, which it does not.

   This compares the trace instead. `CrGpuMain :: GPUTask` is measured inside the
   GPU process; CPU contention on the renderer cannot manufacture or hide it, and
   it is the row that carries this page's frame (71 ms a tick against
   RasterTask's 1.5). Every run's own canary is still printed.

     node tools/ablate-gpu.mjs --from=1217 --to=5000
     node tools/ablate-gpu.mjs --kill=none,nogl,blend --from=3017 --to=6000

   Runs are sequential with a gap in front of each: Chrome's teardown overlaps
   the next launch, and that overlap is what wrecked the earlier sweep.

   PAIRED, because one baseline is not a baseline. The sweep on 2026-08-19
   measured `none` once, at canary 40/38 against every other run's 14-25, and
   every delta after it was nonsense: the control class f-mon - whose filter had
   already been baked into its asset, so it can only be a no-op - came back at
   -18.2 ms of GPU, and the five disjoint classes summed to 170.8 ms against the
   64.0 that killing ALL filters cost. Both of those are impossible, and both
   are what a drifting baseline looks like.

   So `none` is re-run BETWEEN every pair now, and each class is compared
   against the mean of the two `none` runs either side of it. Slow drift - a
   background process waking up, a thermal step, the profile directory filling -
   cancels instead of accumulating. The cost is roughly double the runs and it
   is not optional: without it the output is a ranking of when each run happened.

   Two things are printed that make a bad sweep obvious instead of plausible:

     CONTROL   a class named with --control that is known to cost nothing. Its
               delta is the sweep's own noise floor. Any real finding has to be
               larger than it, and if it is not, the sweep says so.
     SUM       the disjoint classes added up against the all-in one. They cannot
               exceed it by much; when they do, the baseline moved.

     node tools/ablate-gpu.mjs --kill=blur,f-mon,f-sglow,f-glow --control=f-mon
     node tools/ablate-gpu.mjs --kill=blur --paired=0        (the old behaviour)
*/
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const A = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) A[m[1]] = m[2] === undefined ? true : m[2];
}
const FROM = +(A.from || 1217), TO = +(A.to || 5000);
const W = +(A.w || 1440), H = +(A.h || 900);
const BASE = A.url || 'http://127.0.0.1:8811/';
const KILLS = (A.kill || 'none,nogl,noraf,blend,bdf,blur').split(',').filter(k => k !== 'none');
const PAIRED = A.paired !== '0';
const CONTROL = A.control || null;
const ALLIN = A.allin || 'blur';
const GAP = +(A.gap || 3000);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* the same fixed spin the perf harness uses, so a busy box is visible */
function canary() {
  const t = Date.now();
  let x = 0;
  for (let i = 0; i < 8e6; i++) x += Math.sqrt(i);
  return Date.now() - t;
}

const WANT = [
  ['GPU', 'CrGpuMain :: GPUTask'],
  ['GpuMain', 'CrGpuMain :: RunTask'],
  ['Viz', 'VizCompositorThread :: RunTask'],
  ['Compositor', 'Compositor :: RunTask'],
  ['Main', 'CrRendererMain :: RunTask'],
  ['Raster', 'ThreadPoolForegroundWorker :: RasterTask'],
  ['Paint', 'CrRendererMain :: Paint'],
  ['StyleTree', 'CrRendererMain :: UpdateLayoutTree']
];

async function run(k, tag) {
  await sleep(GAP);
  const c0 = canary();
  const url = k === 'none' ? BASE : BASE + '?kill=' + k;
  const tmp = path.join(__dirname, '..', 'ref', '_gpu-' + k + '.json');
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'raster.mjs'),
      '--from=' + FROM, '--to=' + TO, '--w=' + W, '--h=' + H,
      '--url=' + url, '--top=1', '--out=' + tmp],
      { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { console.log(k + ': raster.mjs failed'); return null; }
  const c1 = canary();
  const j = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  const by = new Map(j.rows.map(r => [r.k, r]));
  const row = { kill: k, tag: tag, ticks: j.run.ticks, frame: j.run.p50,
                c0: c0, c1: c1, canary: c0 + '/' + c1 };
  for (const [label, key] of WANT) {
    const r = by.get(key);
    row[label] = r ? +(r.ms / j.run.ticks).toFixed(2) : 0;
  }
  console.log(String(tag).padEnd(9) +
    'frame' + String(row.frame).padStart(7) +
    '  GPU' + String(row.GPU).padStart(7) +
    '  Viz' + String(row.Viz).padStart(6) +
    '  Comp' + String(row.Compositor).padStart(6) +
    '  Main' + String(row.Main).padStart(7) +
    '  Raster' + String(row.Raster).padStart(6) +
    '  Paint' + String(row.Paint).padStart(6) +
    '   canary ' + row.canary);
  return row;
}

const rows = [];
const pairs = [];
let prevNone = await run('none', 'none');
if (prevNone) rows.push(prevNone);
for (const k of KILLS) {
  const r = await run(k, k);
  if (r) rows.push(r);
  let nextNone = prevNone;
  if (PAIRED) {
    nextNone = await run('none', 'none');
    if (nextNone) rows.push(nextNone); else nextNone = prevNone;
  }
  if (r && prevNone && nextNone) {
    /* THE MEAN OF THE TWO NEIGHBOURS, not of every none in the sweep: the
       point is to cancel drift local to this pair, and averaging in a baseline
       from twenty minutes earlier puts the drift straight back. */
    const mid = (a, b, f) => (a[f] + b[f]) / 2;
    pairs.push({
      kill: k,
      dGPU: r.GPU - mid(prevNone, nextNone, 'GPU'),
      dFrame: r.frame - mid(prevNone, nextNone, 'frame'),
      dMain: r.Main - mid(prevNone, nextNone, 'Main'),
      canary: r.canary,
      baseCanary: prevNone.canary + ' .. ' + nextNone.canary
    });
  }
  prevNone = nextNone;
}

console.log();
console.log('--- per tick, ms, vs the MEAN OF THE TWO none RUNS EITHER SIDE ---');
console.log('          frame      GPU     Main   canary (this / the two baselines)');
for (const p of pairs)
  console.log(String(p.kill).padEnd(9) +
    String(p.dFrame.toFixed(1)).padStart(7) +
    String(p.dGPU.toFixed(1)).padStart(9) +
    String(p.dMain.toFixed(1)).padStart(9) +
    '   ' + p.canary + '  [' + p.baseCanary + ']');

/* ---- and now say whether any of it can be believed --------------------- */
console.log();
const ctl = CONTROL ? pairs.find(p => p.kill === CONTROL) : null;
const all = pairs.find(p => p.kill === ALLIN);
const parts = pairs.filter(p => p.kill !== ALLIN && p.kill !== CONTROL);
const sum = parts.reduce((a, p) => a + p.dGPU, 0);
const floor = ctl ? Math.abs(ctl.dGPU) : null;

if (ctl)
  console.log('CONTROL  ' + CONTROL + ' is known to cost nothing and measured ' +
    ctl.dGPU.toFixed(1) + ' ms of GPU.  |' + floor.toFixed(1) +
    '| is this sweep\'s noise floor; nothing smaller is a finding.');
if (all)
  console.log('SUM      the disjoint classes total ' + sum.toFixed(1) +
    ' ms against ' + ALLIN + "'s " + all.dGPU.toFixed(1) +
    ' ms for all of them at once.' +
    (Math.abs(sum) > Math.abs(all.dGPU) * 1.35
      ? '  <-- THE PARTS EXCEED THE WHOLE. The baseline moved; do not read the ranking.'
      : '  Consistent.'));
const cs = rows.map(r => Math.min(r.c0, r.c1)).filter(Boolean);
if (cs.length) {
  const best = Math.min(...cs), worst = Math.max(...cs);
  console.log('CANARY   best ' + best + ' ms, worst ' + worst + ' ms' +
    (worst > best * 1.6
      ? '  <-- more than 1.6x apart. This box was not quiet; re-run it on one that is.'
      : '  Steady.'));
}

if (A.out) fs.writeFileSync(path.join(__dirname, '..', A.out),
  JSON.stringify({ band: [FROM, TO], rows, pairs, control: CONTROL, sum, allin: all && all.dGPU }, null, 1));
