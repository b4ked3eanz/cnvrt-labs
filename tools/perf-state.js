/* Attribute layout reads + style reads to source lines, per scroll band. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
scrollTo(0,0); for (let i=0;i<30;i++) await raf();

const C = {};            // key -> count
let ON = false;
function site(depth){
  const st = (new Error().stack||'').split('\n');
  for (let i=2;i<st.length;i++){
    const m = st[i].match(/assets\/js\/([a-z0-9-]+\.js):(\d+):/i);
    if (m) return m[1]+':'+m[2];
  }
  return 'other';
}
function tally(tag){ if(!ON) return; const k=tag+' '+site(); C[k]=(C[k]||0)+1; }

const _gcs = window.getComputedStyle;
window.getComputedStyle = function(){ tally('getComputedStyle'); return _gcs.apply(window, arguments); };
const _gbcr = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function(){ tally('gBCR'); return _gbcr.apply(this, arguments); };
const _gcr = Range.prototype.getBoundingClientRect;
Range.prototype.getBoundingClientRect = function(){ tally('rangeBCR'); return _gcr.apply(this, arguments); };
for (const p of ['offsetTop','offsetHeight','offsetWidth','clientWidth','clientHeight','scrollHeight']) {
  const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, p) || Object.getOwnPropertyDescriptor(Element.prototype, p);
  if (!d || !d.get) continue;
  const base = HTMLElement.prototype.hasOwnProperty(p) ? HTMLElement.prototype : Element.prototype;
  Object.defineProperty(base, p, { configurable:true, get: function(){ tally(p); return d.get.call(this); } });
}

const max = document.documentElement.scrollHeight - innerHeight;
const bands = [['offerings',1217,3017],['work',3017,9137],['pricing',10037,14087],['faq',14200,17400],['footer',17400,19298]];
const out = [];
for (const [name,a,b] of bands){
  for (const k in C) delete C[k];
  scrollTo(0,a); for(let i=0;i<10;i++) await raf();
  const t0=performance.now(); let frames=0, worst=0, last=performance.now(), tot=0;
  ON = true;
  for (let s=a; s<=b; s+=24){
    scrollTo(0,s);
    await raf();
    const n=performance.now(), d=n-last; last=n; frames++; tot+=d; if(d>worst) worst=d;
  }
  ON = false;
  const top = Object.entries(C).sort((x,y)=>y[1]-x[1]).slice(0,14);
  out.push({ band:name, from:a, to:b, frames, avg_ms:+(tot/frames).toFixed(1), worst_ms:+worst.toFixed(1),
             reads_per_frame:+(Object.values(C).reduce((s,v)=>s+v,0)/frames).toFixed(1),
             top: top.map(([k,v])=>k+' = '+v+' ('+(v/frames).toFixed(2)+'/frame)') });
}
return { max, innerHeight, out };
