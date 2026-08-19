/* ABLATION 2: work.js:473 only — scramble()'s per-glyph DOM probe replaced by
   canvas measureText, in place, on the running page.

   The wrapped getBoundingClientRect sees `this` = work.js's own hidden probe
   span. Its font and letter-spacing are INLINE (work.js:470-471), so they can
   be read with no layout at all; measureText on them returns the same advance
   the rect would have. Verified separately (tools/perf-scramble.js): the
   advance GROUPINGS and the per-slot pools are byte-identical for all five
   copy elements and both faces. So the page scrambles exactly the same glyphs;
   only the reflows go away. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
{ let last=-1, stable=0, t0=Date.now();
  while (Date.now()-t0 < 60000){ const h=document.documentElement.scrollHeight;
    const ok = window.WK && window.SY && document.readyState==='complete'
      && !document.documentElement.classList.contains('is-loading') && h-innerHeight>15000;
    if (ok && h===last){ if(++stable>=6) break; } else stable=0;
    last=h; await new Promise(r=>setTimeout(r,250)); } }
const max = document.documentElement.scrollHeight - innerHeight;
if (max < 15000) return { ERROR:'not settled max='+max };

let ABLATE = false, served = 0, missed = 0;
function callsite(){ let s; try { throw new Error(); } catch(e){ s=e.stack; }
  if(!s) return '';
  const L=s.split('\n');
  for(let i=1;i<L.length;i++){
    if(L[i].indexOf('perf-ablate')!==-1) continue;
    const m=L[i].match(/\(?((?:https?|file):\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
    if(m) return m[1].replace(/^https?:\/\/[^/]+\//,'')+':'+m[2]; }
  return ''; }
let CTX = null;
const natRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function(){
  if (ABLATE && callsite() === 'assets/js/work.js:473') {
    const f = this.style && this.style.font;
    if (f) {
      const ctx = CTX || (CTX = document.createElement('canvas').getContext('2d'));
      if (ctx.font !== f) ctx.font = f;
      const ls = this.style.letterSpacing;
      if (ctx.letterSpacing !== undefined && ls && ctx.letterSpacing !== ls) ctx.letterSpacing = ls;
      served++;
      const w = ctx.measureText(this.textContent || '').width;
      return { width:w, height:0, top:0, left:0, right:w, bottom:0, x:0, y:0, toJSON(){return{};} };
    }
    missed++;
  }
  return natRect.apply(this, arguments);
};

let sampling=false, F=[], lastT=0;
(function tick(t){ if(sampling){ if(lastT) F.push(t-lastT); lastT=t; } else lastT=0;
  requestAnimationFrame(tick); })(performance.now());
const raf=()=>new Promise(r=>requestAnimationFrame(r));
function stats(f){ if(!f.length) return null;
  const s=f.slice().sort((a,b)=>a-b), sum=f.reduce((a,b)=>a+b,0);
  return { frames:f.length, avg:+(sum/f.length).toFixed(2),
    p50:+s[Math.floor(s.length*.5)].toFixed(2), p95:+s[Math.floor(s.length*.95)].toFixed(2),
    p99:+s[Math.floor(s.length*.99)].toFixed(2), worst:+s[s.length-1].toFixed(2),
    over16pct:Math.round(f.filter(x=>x>16.7).length/f.length*100),
    over50:f.filter(x=>x>50).length, fps:+(1000/(sum/f.length)).toFixed(1) }; }
async function band(from,to,ab){
  ABLATE=false; served=0; missed=0;
  scrollTo(0,from); await raf(); await new Promise(r=>setTimeout(r,900));
  ABLATE=ab; F=[]; sampling=true;
  await new Promise(res=>{ let y=from;
    const iv=setInterval(()=>{ y+=24;
      if(y>=to){ scrollTo(0,to); clearInterval(iv); setTimeout(res,200); }
      else scrollTo(0,y); },16); });
  sampling=false; ABLATE=false;
  const r=stats(F); r.servedReads=served; r.missedReads=missed; return r; }

const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
const out={};
for (const [name,a,b] of [['work-pin-scrub',3017,9137]]) {
  const B=[],A=[];
  for(let i=0;i<3;i++){ B.push(await band(a,b,false)); A.push(await band(a,b,true)); }
  out[name]={ baseline:B, ablated:A,
    baselineMeanMs:+(B.reduce((s,r)=>s+r.avg,0)/B.length).toFixed(2),
    ablatedMeanMs:+(A.reduce((s,r)=>s+r.avg,0)/A.length).toFixed(2),
    baselineMedianAvg:med(B.map(r=>r.avg)), ablatedMedianAvg:med(A.map(r=>r.avg)),
    baselineMedianP95:med(B.map(r=>r.p95)), ablatedMedianP95:med(A.map(r=>r.p95)),
    baselineMedianOver50:med(B.map(r=>r.over50)), ablatedMedianOver50:med(A.map(r=>r.over50)) };
}
return { maxScroll:max, bands:out };
