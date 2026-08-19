/* ABLATION: what does the scroll path cost WITHOUT its forced layout reads?

   Not a "delete the feature and see" test — every ablated read is served the
   SAME NUMBER it would have returned, derived arithmetically instead of by
   forcing a reflow:

     --sec2-y  is captured as offerings.js writes it (setProperty hook), so it
               is the exact value, that frame, before anyone reads it back.
     work.js:1611  col.getBoundingClientRect().top === sec2y + 1080
               (.work__col is position:absolute; top:1080px inside the stage,
                work.css:92-95, and STAGE_2 = 1080 in work.js:145)
     work.js:988   the head box rect — its only consumer is the LANDLOG push
     studio:366 / faq:269 / footer:153  getComputedStyle(.offerings)['--sec2-y']

   So the page draws the same pixels; only the reflows go away. Baseline and
   ablated are measured in the same tab, same load, alternating, so neither
   pays a warm-up the other does not. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
{ let last = -1, stable = 0, t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const h = document.documentElement.scrollHeight;
    const ok = window.WK && window.SY && window.FOOT && document.readyState === 'complete' && !document.documentElement.classList.contains('is-loading') && h - innerHeight > 15000;
    if (ok && h === last) { if (++stable >= 6) break; } else stable = 0;
    last = h; await new Promise(r => setTimeout(r, 250));
  } }
const max = document.documentElement.scrollHeight - innerHeight;
if (max < 15000) return { ERROR: 'not settled, max=' + max };

/* ---- capture --sec2-y as it is written ---------------------------------- */
let SEC2Y = 0;
const sp = CSSStyleDeclaration.prototype.setProperty;
CSSStyleDeclaration.prototype.setProperty = function (k, v) {
  if (k === '--sec2-y') SEC2Y = parseFloat(v) || 0;
  return sp.apply(this, arguments);
};

/* ---- the ablation switch ------------------------------------------------ */
let ABLATE = false, served = 0;
function callsite() {
  let s; try { throw new Error(); } catch (e) { s = e.stack; }
  if (!s) return '';
  const L = s.split('\n');
  for (let i = 1; i < L.length; i++) {
    if (L[i].indexOf('perf-ablate') !== -1) continue;
    const m = L[i].match(/\(?((?:https?|file):\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
    if (m) return m[1].replace(/^https?:\/\/[^/]+\//, '') + ':' + m[2];
  }
  return '';
}
const ABL_RECT = new Set(['assets/js/work.js:1611', 'assets/js/work.js:988']);
const ABL_GCS  = new Set(['assets/js/studio.js:366', 'assets/js/faq.js:269', 'assets/js/footer.js:153']);

const natRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () {
  if (ABLATE) {
    const s = callsite();
    if (ABL_RECT.has(s)) {
      served++;
      const top = s === 'assets/js/work.js:1611' ? SEC2Y + 1080 : SEC2Y + 1080 + 593;
      return { top, bottom: top + 100, left: 0, right: 0, width: 0, height: 100,
               x: 0, y: top, toJSON(){ return {}; } };
    }
  }
  return natRect.apply(this, arguments);
};
const natGCS = window.getComputedStyle;
const fakeCS = { getPropertyValue: k => (k === '--sec2-y' ? SEC2Y + 'px' : '') };
window.getComputedStyle = function () {
  if (ABLATE && ABL_GCS.has(callsite())) { served++; return fakeCS; }
  return natGCS.apply(window, arguments);
};

/* ---- sampler ------------------------------------------------------------ */
let sampling = false, F = [], lastT = 0;
(function tick(t) { if (sampling) { if (lastT) F.push(t - lastT); lastT = t; } else lastT = 0;
  requestAnimationFrame(tick); })(performance.now());
const raf = () => new Promise(r => requestAnimationFrame(r));
function stats(f) {
  if (!f.length) return null;
  const s = f.slice().sort((a, b) => a - b), sum = f.reduce((a, b) => a + b, 0);
  return { frames: f.length, avg: +(sum / f.length).toFixed(2),
           p50: +s[Math.floor(s.length * .5)].toFixed(2),
           p95: +s[Math.floor(s.length * .95)].toFixed(2),
           worst: +s[s.length - 1].toFixed(2),
           over16pct: Math.round(f.filter(x => x > 16.7).length / f.length * 100),
           over50: f.filter(x => x > 50).length,
           fps: +(1000 / (sum / f.length)).toFixed(1) };
}
async function band(from, to, ablate) {
  ABLATE = false; served = 0;
  scrollTo(0, from); await raf(); await new Promise(r => setTimeout(r, 900));
  ABLATE = ablate;
  F = []; sampling = true;
  await new Promise(res => { let y = from;
    const iv = setInterval(() => { y += 24;
      if (y >= to) { scrollTo(0, to); clearInterval(iv); setTimeout(res, 200); }
      else scrollTo(0, y); }, 16); });
  sampling = false; ABLATE = false;
  const r = stats(F); r.servedReads = served; return r;
}

/* FULL PAGE ONLY, alternated 4x4. The short bands sampled 6-11 frames each,
   which is not enough to separate a 15% effect from this box's variance. */
const B = [], A = [];
for (let i = 0; i < 4; i++) { B.push(await band(0, max, false)); A.push(await band(0, max, true)); }
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const bavg = B.reduce((s, r) => s + r.avg, 0) / B.length;
const aavg = A.reduce((s, r) => s + r.avg, 0) / A.length;
return { maxScroll: max, sec2yAtEnd: SEC2Y,
  baseline: B, ablated: A,
  baselineMeanMs: +bavg.toFixed(2), ablatedMeanMs: +aavg.toFixed(2),
  baselineMedianMs: +med(B.map(r => r.avg)).toFixed(2),
  ablatedMedianMs: +med(A.map(r => r.avg)).toFixed(2),
  savedMsPerFrame: +(bavg - aavg).toFixed(2),
  savedPct: +((bavg - aavg) / bavg * 100).toFixed(1),
  baselineP95: +med(B.map(r => r.p95)).toFixed(1),
  ablatedP95: +med(A.map(r => r.p95)).toFixed(1),
  bands: 'full-page x4 alternating' };
