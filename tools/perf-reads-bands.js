/* SCROLL-PATH READ ATTRIBUTION + COST.
   Wraps every layout-forcing accessor, attributes each call to file:line from
   the stack, and TIMES THE UNDERLYING CALL ONLY (the stack is captured before
   the clock starts), so the ms column is the real forced-reflow cost, not the
   instrumentation's. Then drives a scroll over a band. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 1200));
/* HARD READINESS GATE. A run that starts before work.js has sized its spacer
   measures a 8658px document with none of the drivers subscribed and reports
   zero reads per frame — which reads as "this page has no layout thrash".
   Wait for the real scroll range AND for the modules' own hooks. */
{ let last = -1, stable = 0, t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const h = document.documentElement.scrollHeight;
    const ok = window.WK && window.SY && window.WK_BEAT && window.FOOT && document.readyState === 'complete' && !document.documentElement.classList.contains('is-loading') && h - innerHeight > 15000;
    if (ok && h === last) { if (++stable >= 6) break; } else stable = 0;
    last = h;
    await new Promise(r => setTimeout(r, 250));
  } }

window.__BANDS = [[0,1217],[1217,3017],[3017,9137],[9137,10037],[10037,14087],[14087,16400],[16400,19298]];
const S = {};                       // site -> {n, ms, max}
let frames = 0, on = false;
function rec(label){
  let s; try { throw new Error(); } catch(e){ s = e.stack; }
  let site = '?';
  if (s){ const L = s.split('\n');
    for (let i=1;i<L.length;i++){
      if (L[i].indexOf('perf-reads') !== -1) continue;
      const m = L[i].match(/\(?((?:https?|file):\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
      if (!m) continue;
      site = m[1].replace(/^https?:\/\/[^/]+\//,'') + ':' + m[2]; break; } }
  return label + '  ' + site;
}
function bump(k, ms){ const a = S[k] || (S[k] = {n:0, ms:0, max:0});
  a.n++; a.ms += ms; if (ms > a.max) a.max = ms; }
function wrapGet(proto, prop){
  const d = Object.getOwnPropertyDescriptor(proto, prop); if (!d || !d.get) return;
  const g = d.get;
  Object.defineProperty(proto, prop, { configurable:true, enumerable:d.enumerable, set:d.set,
    get: function(){ if(!on) return g.call(this);
      const k = rec(prop); const t = performance.now(); const v = g.call(this);
      bump(k, performance.now()-t); return v; } });
}
function wrapFn(proto, name, label){
  const f = proto && proto[name]; if (typeof f !== 'function') return;
  proto[name] = function(){ if(!on) return f.apply(this, arguments);
    const k = rec(label); const t = performance.now(); const v = f.apply(this, arguments);
    bump(k, performance.now()-t); return v; };
}
const E = Element.prototype, H = HTMLElement.prototype;
['clientWidth','clientHeight','clientTop','clientLeft','scrollWidth','scrollHeight','scrollTop','scrollLeft'].forEach(p=>wrapGet(E,p));
['offsetWidth','offsetHeight','offsetTop','offsetLeft','offsetParent'].forEach(p=>wrapGet(H,p));
wrapFn(E,'getBoundingClientRect','getBoundingClientRect');
wrapFn(E,'getClientRects','getClientRects');
if (window.Range) wrapFn(Range.prototype,'getBoundingClientRect','Range.gBCR');
const gcs = window.getComputedStyle;
window.getComputedStyle = function(){ if(!on) return gcs.apply(window,arguments);
  const k = rec('getComputedStyle'); const t = performance.now();
  const v = gcs.apply(window, arguments); bump(k, performance.now()-t); return v; };

const raf = () => new Promise(r => requestAnimationFrame(r));
(function ftick(){ if(on) frames++; requestAnimationFrame(ftick); })();


const max = Math.max(document.documentElement.scrollHeight - innerHeight, 0);
if (max < 15000) return { ERROR: 'scroll range only ' + max + 'px — page not settled, refusing to report', max };
const BANDS = (window.__BANDS || [[0,max]]);
const results = [];
for (const [a0, b0] of BANDS) {
  const a = Math.max(0, Math.round(a0)), b = Math.min(max, Math.round(b0));
  for (const k in S) delete S[k];
  frames = 0;
  scrollTo(0, a); await raf(); await new Promise(r=>setTimeout(r,1000));
  on = true;
  const t0 = performance.now();
  await new Promise(res => { let y = a;
    const iv = setInterval(() => { y += 24;
      if (y >= b) { scrollTo(0, b); clearInterval(iv); setTimeout(res, 250); }
      else scrollTo(0, y); }, 16); });
  const wall = performance.now() - t0;
  on = false;
  const rows = Object.keys(S).map(k => ({ site:k, n:S[k].n, ms:+S[k].ms.toFixed(1),
    max:+S[k].max.toFixed(2), perCall:+(S[k].ms/S[k].n).toFixed(3) }))
    .sort((x,y) => y.ms - x.ms);
  const totN = rows.reduce((s,r)=>s+r.n,0), totMs = rows.reduce((s,r)=>s+r.ms,0);
  results.push({ band:[a,b], px:b-a, wallMs:Math.round(wall), frames,
    msPerFrame:+(wall/frames).toFixed(1),
    totalReads:totN, totalReadMs:+totMs.toFixed(1),
    readsPerFrame:+(totN/frames).toFixed(1), readMsPerFrame:+(totMs/frames).toFixed(2),
    rows: rows.slice(0,14) });
  await new Promise(r=>setTimeout(r,400));
}
return { maxScroll:max, bands:results };
