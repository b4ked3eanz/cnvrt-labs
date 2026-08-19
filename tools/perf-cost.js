/* Wall-clock cost of the layout/style READS themselves, attributed to source
   line, summed over a scroll band. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const T={}, N={};
let ON=false;
function site(){ const st=(new Error().stack||'').split('\n');
  for(let i=3;i<st.length;i++){ const m=st[i].match(/assets\/js\/([a-z0-9-]+\.js):(\d+):/i); if(m) return m[1]+':'+m[2]; }
  return 'other'; }
function wrap(obj, name, label){
  const d=Object.getOwnPropertyDescriptor(obj,name);
  if(d && d.value){ const f=d.value; obj[name]=function(){ if(!ON) return f.apply(this,arguments);
      const k=label+' '+site(), t=performance.now(); const r=f.apply(this,arguments);
      T[k]=(T[k]||0)+(performance.now()-t); N[k]=(N[k]||0)+1; return r; }; }
  else if(d && d.get){ const g=d.get; Object.defineProperty(obj,name,{configurable:true,get:function(){
      if(!ON) return g.call(this); const k=label+' '+site(), t=performance.now(); const r=g.call(this);
      T[k]=(T[k]||0)+(performance.now()-t); N[k]=(N[k]||0)+1; return r; }}); }
}
// getComputedStyle: time the gCS call AND the getPropertyValue that flushes
const _gcs=window.getComputedStyle;
window.getComputedStyle=function(){ if(!ON) return _gcs.apply(window,arguments);
  const k='getComputedStyle '+site(), t=performance.now(); const cs=_gcs.apply(window,arguments);
  const gpv=cs.getPropertyValue.bind(cs);
  const shim={ getPropertyValue:function(p){ const t2=performance.now(); const v=gpv(p);
      T[k]=(T[k]||0)+(performance.now()-t2); N[k]=(N[k]||0)+1; return v; } };
  T[k]=(T[k]||0)+(performance.now()-t);
  return new Proxy(cs,{ get:(o,p)=> p==='getPropertyValue' ? shim.getPropertyValue : (typeof o[p]==='function'?o[p].bind(o):o[p]) });
};
wrap(Element.prototype,'getBoundingClientRect','gBCR');
wrap(HTMLElement.prototype,'offsetTop','offsetTop');
wrap(Element.prototype,'clientWidth','clientWidth');
wrap(Element.prototype,'clientHeight','clientHeight');

const out={};
for (const [name,a,b] of [['offerings',1217,3017],['work',3017,9137],['pricing',10037,14087],['faq',14200,17400],['footer',17400,19298]]){
  for(const k in T){delete T[k];delete N[k];}
  scrollTo(0,a); for(let i=0;i<12;i++) await raf();
  ON=true; let f=0;
  for(let s=a;s<=b;s+=24){ scrollTo(0,s); await raf(); f++; }
  ON=false;
  const rows=Object.entries(T).sort((x,y)=>y[1]-x[1]).slice(0,10)
    .map(([k,v])=>({site:k, total_ms:+v.toFixed(1), ms_per_frame:+(v/f).toFixed(2), calls:N[k]}));
  out[name]={frames:f, total_read_ms:+Object.values(T).reduce((s,v)=>s+v,0).toFixed(1), rows};
}
return out;
