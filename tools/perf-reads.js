/* SCROLL-PATH READ ATTRIBUTION + COST.
   Wraps every layout-forcing accessor, attributes each call to file:line from
   the stack, and TIMES THE UNDERLYING CALL ONLY (the stack is captured before
   the clock starts), so the ms column is the real forced-reflow cost, not the
   instrumentation's. Then drives a scroll over a band. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 1200));

const FROM = +(window.__FROM ?? 0), TO = +(window.__TO ?? 0);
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
const to = TO || max;
scrollTo(0, FROM); await raf(); await new Promise(r=>setTimeout(r,900));
on = true;
const t0 = performance.now();
await new Promise(res => { let y = FROM;
  const iv = setInterval(() => { y += 24;
    if (y >= to) { scrollTo(0, to); clearInterval(iv); setTimeout(res, 250); }
    else scrollTo(0, y); }, 16); });
const wall = performance.now() - t0;
on = false;

const rows = Object.keys(S).map(k => ({ site:k, n:S[k].n, ms:+S[k].ms.toFixed(1),
  max:+S[k].max.toFixed(2), perCall:+(S[k].ms/S[k].n).toFixed(3) }))
  .sort((a,b) => b.ms - a.ms);
const totN = rows.reduce((s,r)=>s+r.n,0), totMs = rows.reduce((s,r)=>s+r.ms,0);
return { band:{from:FROM, to}, wallMs:Math.round(wall), frames,
  totalReads:totN, totalReadMs:+totMs.toFixed(1),
  readsPerFrame:+(totN/frames).toFixed(1), readMsPerFrame:+(totMs/frames).toFixed(2),
  rows: rows.slice(0,30) };
