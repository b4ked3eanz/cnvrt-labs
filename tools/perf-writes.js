/* REDUNDANT STYLE WRITES IN THE SCROLL PATH.
   Every setProperty / style setter is attributed to a call site and compared
   against the last value written to that (element, property) pair. A write of
   the value already there still dirties the element and still costs a style
   recalculation on the subtree — optimizer.md §4. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
{ let last = -1, stable = 0, t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const h = document.documentElement.scrollHeight;
    const ok = window.WK && window.SY && window.FOOT && document.readyState === 'complete'
            && !document.documentElement.classList.contains('is-loading') && h - innerHeight > 15000;
    if (ok && h === last) { if (++stable >= 6) break; } else stable = 0;
    last = h; await new Promise(r => setTimeout(r, 250));
  } }
const max = document.documentElement.scrollHeight - innerHeight;
if (max < 15000) return { ERROR: 'not settled, max=' + max };

const S = {};
let on = false, frames = 0;
function site(){ let s; try { throw new Error(); } catch(e){ s = e.stack; }
  if (!s) return '?';
  const L = s.split('\n');
  for (let i=1;i<L.length;i++){
    if (L[i].indexOf('perf-writes') !== -1) continue;
    const m = L[i].match(/\(?((?:https?|file):\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
    if (m) return m[1].replace(/^https?:\/\/[^/]+\//,'') + ':' + m[2]; }
  return '?'; }
const KEY = new WeakMap();
function bump(el, prop, val){
  const k = site() + '  ' + prop;
  const a = S[k] || (S[k] = { n:0, same:0 });
  a.n++;
  let m = KEY.get(el); if (!m) KEY.set(el, m = {});
  if (m[prop] === val) a.same++;
  m[prop] = val;
}
const natSet = CSSStyleDeclaration.prototype.setProperty;
CSSStyleDeclaration.prototype.setProperty = function(p, v){
  if (on) { try { bump(this.__el || this, p, String(v)); } catch(e){} }
  return natSet.apply(this, arguments);
};
['opacity','visibility','transform','top','left','width','height','filter','strokeDashoffset','mask','backdropFilter']
 .forEach(function(prop){
  const d = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, prop);
  if (!d || !d.set) return;
  Object.defineProperty(CSSStyleDeclaration.prototype, prop, { configurable:true, get:d.get,
    set: function(v){ if (on) { try { bump(this, prop, String(v)); } catch(e){} } return d.set.call(this, v); } });
});
const natToggle = DOMTokenList.prototype.toggle, natAdd = DOMTokenList.prototype.add, natRem = DOMTokenList.prototype.remove;
DOMTokenList.prototype.toggle = function(c, f){ if (on) { const had = this.contains(c);
  const k = site() + '  classList.toggle(' + c + ')'; const a = S[k] || (S[k] = {n:0, same:0});
  a.n++; if (f !== undefined && f === had) a.same++; } return natToggle.apply(this, arguments); };

(function ftick(){ if(on) frames++; requestAnimationFrame(ftick); })();
const raf = () => new Promise(r => requestAnimationFrame(r));
scrollTo(0,0); await raf(); await new Promise(r=>setTimeout(r,900));
on = true;
await new Promise(res => { let y = 0;
  const iv = setInterval(() => { y += 24;
    if (y >= max) { scrollTo(0, max); clearInterval(iv); setTimeout(res, 250); }
    else scrollTo(0, y); }, 16); });
on = false;
const rows = Object.keys(S).map(k => ({ site:k, writes:S[k].n, redundant:S[k].same,
  pctRedundant: Math.round(S[k].same / S[k].n * 100), perFrame: +(S[k].n/frames).toFixed(2) }))
  .sort((a,b)=>b.writes-a.writes);
const tot = rows.reduce((s,r)=>s+r.writes,0), red = rows.reduce((s,r)=>s+r.redundant,0);
return { frames, totalWrites: tot, redundantWrites: red,
  pctRedundant: Math.round(red/tot*100), writesPerFrame: +(tot/frames).toFixed(1),
  rows: rows.slice(0,30) };
