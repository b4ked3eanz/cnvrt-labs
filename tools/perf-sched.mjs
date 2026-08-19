/* tools/perf-sched.mjs — SCHEDULER dimension probe.
   Instruments, before any page script runs:
     requestAnimationFrame / cancelAnimationFrame   (site, live outstanding, cost)
     addEventListener / removeEventListener         (type, site, passive, live count)
     setTimeout / setInterval / clear*              (site, delay, live count)
     IntersectionObserver/ResizeObserver/MutationObserver
     layout-forcing accessors, tagged with the dispatch context on the stack
   Usage: node tools/perf-sched.mjs --w=1440 --h=900 --mode=<idle|scroll|bands|resize|pointer|hidden|all>
*/
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const A = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) A[m[1]] = m[2] === undefined ? true : m[2]; }
const URL_ = A.url || 'http://127.0.0.1:8811/';
const WIDTH = +(A.w || 1440), HEIGHT = +(A.h || 900);
const MODE = A.mode || 'all';
const STEP = +(A.step || 24), TICK = +(A.tick || 16);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function instr() { return `(function(){
var now = performance.now.bind(performance);
var natRAF = window.requestAnimationFrame.bind(window);
var natCAF = window.cancelAnimationFrame.bind(window);
var natSI  = window.setInterval.bind(window);
var natST  = window.setTimeout.bind(window);
var P = window.__S__ = {};
P.ctx = '-';
P.rafSites = {};
P.rafLive = {};
P.listeners = {};
P.timers = {};
P.timerLive = {};
P.obs = { IntersectionObserver:{}, ResizeObserver:{}, MutationObserver:{} };
P.reads = {};
P.readsN = 0;
P.ctxCost = {};
P.iv = { reads:0, sites:{}, rafMs:{}, ctxMs:{} };
P.frames = []; P.slow=[]; P.sampling=false; P.t0=0; P.ys=[];
P.perFrameRaf = [];

function site(){
  var s; try { throw new Error(); } catch(e){ s=e.stack; }
  if(!s) return '?';
  var L=s.split('\\n');
  for(var i=1;i<L.length;i++){
    if(L[i].indexOf('sched-instr.js')!==-1) continue;
    var m=L[i].match(/\\(?((?:https?|file):\\/\\/[^\\s)]+?):(\\d+):(\\d+)\\)?\\s*$/);
    if(!m) continue;
    return m[1].replace(/^https?:\\/\\/[^/]+\\//,'')+':'+m[2];
  }
  return '?';
}
function bump(label){
  var k = label+'  ['+P.ctx+']';
  P.reads[k]=(P.reads[k]||0)+1; P.readsN++;
  P.iv.reads++; P.iv.sites[k]=(P.iv.sites[k]||0)+1;
  var c=P.ctxCost[P.ctx]||(P.ctxCost[P.ctx]={n:0,ms:0,reads:0}); c.reads++;
}
function wrapGet(proto,prop){
  var d=Object.getOwnPropertyDescriptor(proto,prop); if(!d||!d.get) return; var g=d.get;
  Object.defineProperty(proto,prop,{configurable:true,enumerable:d.enumerable,
    get:function(){ bump(prop+'  '+site()); return g.call(this); }, set:d.set});
}
function wrapFn(proto,name,label){
  var f=proto&&proto[name]; if(typeof f!=='function') return;
  proto[name]=function(){ bump(label+'  '+site()); return f.apply(this,arguments); };
}
var E=Element.prototype,H=HTMLElement.prototype;
['clientWidth','clientHeight','clientTop','clientLeft','scrollWidth','scrollHeight','scrollTop','scrollLeft'].forEach(function(p){wrapGet(E,p);});
['offsetWidth','offsetHeight','offsetTop','offsetLeft','offsetParent'].forEach(function(p){wrapGet(H,p);});
wrapFn(E,'getBoundingClientRect','getBoundingClientRect');
wrapFn(E,'getClientRects','getClientRects');
if(window.SVGGraphicsElement) wrapFn(SVGGraphicsElement.prototype,'getBBox','getBBox');
var gcs=window.getComputedStyle;
window.getComputedStyle=function(){ bump('getComputedStyle  '+site()); return gcs.apply(window,arguments); };

window.requestAnimationFrame=function(cb){
  var s=site();
  var a=P.rafSites[s]||(P.rafSites[s]={reg:0,cost:0,max:0,live:0,cancels:0,fires:0});
  a.reg++; a.live++;
  var h=natRAF(function(t){
    a.live--; delete P.rafLive[h];
    var prev=P.ctx; P.ctx='raf'; var t0=now(),r;
    try{ r=cb(t); } finally {
      var d=now()-t0; P.ctx=prev;
      a.cost+=d; a.fires++; if(d>a.max)a.max=d;
      P.iv.rafMs[s]=(P.iv.rafMs[s]||0)+d;
      var c=P.ctxCost['raf']||(P.ctxCost['raf']={n:0,ms:0,reads:0}); c.n++; c.ms+=d;
      if(P.curFrameRaf) P.curFrameRaf[s]=(P.curFrameRaf[s]||0)+1;
    }
    return r;
  });
  P.rafLive[h]=s;
  return h;
};
window.cancelAnimationFrame=function(h){
  var s=P.rafLive[h]; if(s&&P.rafSites[s]){P.rafSites[s].cancels++;P.rafSites[s].live--;}
  delete P.rafLive[h]; return natCAF(h);
};

var ael=EventTarget.prototype.addEventListener;
var rel=EventTarget.prototype.removeEventListener;
var HOT={pointermove:1,mousemove:1,scroll:1,resize:1,wheel:1,touchmove:1,visibilitychange:1,pointerenter:1,pointerleave:1};
EventTarget.prototype.addEventListener=function(type,fn,opt){
  var s=site();
  var pass = (opt&&typeof opt==='object')?(opt.passive===true?'passive':(opt.passive===false?'NONpassive':'default')) : 'default';
  var k=type+'  '+s+'  '+pass;
  var L=P.listeners[k]||(P.listeners[k]={add:0,remove:0,live:0,fires:0,ms:0,max:0,reads:0,target:''});
  L.add++; L.live++;
  try{ L.target = (this===window)?'window':(this===document?'document':(this.id?'#'+this.id:(this.tagName||'obj'))); }catch(e){}
  var wrapped=fn;
  if(HOT[type]&&typeof fn==='function'){
    wrapped=function(ev){
      var prev=P.ctx; P.ctx=type; var r0=P.readsN, t0=now(),r;
      try{ r=fn.call(this,ev); } finally {
        var d=now()-t0; P.ctx=prev;
        L.fires++; L.ms+=d; if(d>L.max)L.max=d; L.reads+=(P.readsN-r0);
        var c=P.ctxCost[type]||(P.ctxCost[type]={n:0,ms:0,reads:0}); c.n++; c.ms+=d;
        P.iv.ctxMs[type]=(P.iv.ctxMs[type]||0)+d;
      }
      return r;
    };
    try{ Object.defineProperty(fn,'__sw',{value:wrapped,configurable:true}); }catch(e){}
  }
  return ael.call(this,type,wrapped,opt);
};
EventTarget.prototype.removeEventListener=function(type,fn,opt){
  var arr=Object.keys(P.listeners).filter(function(k){return k.indexOf(type+'  ')===0;});
  if(arr.length===1){P.listeners[arr[0]].remove++;P.listeners[arr[0]].live--;}
  return rel.call(this,type,(fn&&fn.__sw)||fn,opt);
};

window.setInterval=function(fn,ms){
  var s=site(); var k='setInterval  '+s+'  '+(ms|0);
  var T=P.timers[k]||(P.timers[k]={n:0,live:0,fires:0,ms:0,max:0}); T.n++; T.live++;
  var args=[].slice.call(arguments,2);
  var id=natSI(function(){ var prev=P.ctx;P.ctx='interval';var t0=now();
    try{ return fn.apply(null,args);}finally{var d=now()-t0;P.ctx=prev;T.fires++;T.ms+=d;if(d>T.max)T.max=d;} }, ms);
  P.timerLive[id]=k; return id;
};
window.setTimeout=function(fn,ms){
  var s=site(); var k='setTimeout  '+s+'  '+(ms|0);
  var T=P.timers[k]||(P.timers[k]={n:0,live:0,fires:0,ms:0,max:0}); T.n++; T.live++;
  var args=[].slice.call(arguments,2);
  var id=natST(function(){ T.live--; delete P.timerLive[id]; var prev=P.ctx;P.ctx='timeout';var t0=now();
    try{ return (typeof fn==='function')?fn.apply(null,args):undefined;}finally{var d=now()-t0;P.ctx=prev;T.fires++;T.ms+=d;if(d>T.max)T.max=d;} }, ms);
  P.timerLive[id]=k; return id;
};
var nCI=window.clearInterval.bind(window), nCT=window.clearTimeout.bind(window);
window.clearInterval=function(id){var k=P.timerLive[id];if(k&&P.timers[k])P.timers[k].live--;delete P.timerLive[id];return nCI(id);};
window.clearTimeout =function(id){var k=P.timerLive[id];if(k&&P.timers[k])P.timers[k].live--;delete P.timerLive[id];return nCT(id);};

['IntersectionObserver','ResizeObserver','MutationObserver'].forEach(function(N){
  var Nat=window[N]; if(!Nat) return;
  var store=P.obs[N];
  function Wrapped(cb,opt){
    var s=site();
    var R=store[s]||(store[s]={made:0,observe:0,fires:0,ms:0,max:0,entries:0,targets:[]});
    R.made++;
    var o=new Nat(function(entries,ob2){
      var prev=P.ctx;P.ctx=N;var t0=now();
      try{ return cb(entries,ob2);}finally{var d=now()-t0;P.ctx=prev;R.fires++;R.ms+=d;if(d>R.max)R.max=d;R.entries+=entries.length;}
    },opt);
    var ob=o.observe.bind(o);
    o.observe=function(t){ R.observe++; try{ if(R.targets.length<8) R.targets.push(t&&(t.id?'#'+t.id:(String(t.className||'').slice(0,28))||t.nodeName)); }catch(e){}; return ob.apply(null,arguments); };
    return o;
  }
  Wrapped.prototype=Nat.prototype;
  window[N]=Wrapped;
});

var last=0;
(function tick(t){
  if(P.sampling){
    P.ys.push(Math.round(window.scrollY));
    if(last){ var d=t-last; P.frames.push(Math.round(d*100)/100);
      if(d>=50) P.slow.push({at:Math.round(t-P.t0),ms:Math.round(d*100)/100,y:Math.round(window.scrollY),
                             reads:P.iv.reads,rafMs:P.iv.rafMs,ctxMs:P.iv.ctxMs}); }
    last=t;
    if(P.curFrameRaf) P.perFrameRaf.push(P.curFrameRaf);
  } else last=0;
  P.curFrameRaf={};
  P.iv={reads:0,sites:{},rafMs:{},ctxMs:{}};
  natRAF(tick);
})(now());

function snap(){ return JSON.parse(JSON.stringify({rafSites:P.rafSites,listeners:P.listeners,timers:P.timers,obs:P.obs,ctxCost:P.ctxCost,reads:P.reads,readsN:P.readsN})); }
P.begin=function(name){ P.name=name; P.base=snap(); P.frames=[];P.slow=[];P.ys=[];P.perFrameRaf=[];P.t0=now();P.sampling=true; };
function pct(a,p){ if(!a.length)return null; var s=a.slice().sort(function(x,y){return x-y;}); return s[Math.min(s.length-1,Math.floor(p*s.length))]; }
function dsub(nw,base,keys){
  var out={};
  for(var k in nw){ var n=nw[k],b=base[k]||{}; var o={},any=false;
    for(var i=0;i<keys.length;i++){var kk=keys[i]; var v=(n[kk]||0)-(b[kk]||0); if(kk==='live')v=n[kk]; o[kk]=Math.round(v*10)/10; if(v)any=true;}
    if(any||o.live) out[k]=o; }
  return out;
}
P.end=function(){
  P.sampling=false;
  var f=P.frames,n=f.length,sum=0,o16=0,o50=0,worst=0;
  for(var i=0;i<n;i++){sum+=f[i];if(f[i]>16.7)o16++;if(f[i]>50)o50++;if(f[i]>worst)worst=f[i];}
  var B=P.base, S=snap();
  var occ={}; var FR=P.perFrameRaf.length;
  for(var j=0;j<P.perFrameRaf.length;j++){ var fr=P.perFrameRaf[j]; for(var s in fr) occ[s]=(occ[s]||0)+1; }
  var occupancy={}; for(var s2 in occ) occupancy[s2]=Math.round(occ[s2]/Math.max(1,FR)*100);
  var rd={}; for(var k in S.reads){ var d=(S.reads[k]||0)-(B.reads[k]||0); if(d>0) rd[k]=d; }
  var topReads=Object.keys(rd).map(function(k){return [k,rd[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,30);
  var ctx={}; for(var c in S.ctxCost){ var b2=B.ctxCost[c]||{n:0,ms:0,reads:0};
    ctx[c]={calls:S.ctxCost[c].n-b2.n, ms:Math.round((S.ctxCost[c].ms-b2.ms)*10)/10, reads:S.ctxCost[c].reads-b2.reads,
            msPerFrame: n?Math.round((S.ctxCost[c].ms-b2.ms)/n*100)/100:null}; }
  return {
    name:P.name, wallMs:Math.round(now()-P.t0), frames:n,
    avg:n?Math.round(sum/n*100)/100:null, p50:pct(f,.5), p95:pct(f,.95), worst:Math.round(worst*100)/100,
    over16pct:n?Math.round(o16/n*100):null, over50:o50,
    y:P.ys.length?{first:P.ys[0],last:P.ys[P.ys.length-1],moved:Math.max.apply(null,P.ys)-Math.min.apply(null,P.ys)}:null,
    layoutReads:(S.readsN-B.readsN), readsPerFrame:n?Math.round((S.readsN-B.readsN)/n*10)/10:null,
    rafSites:dsub(S.rafSites,B.rafSites,['reg','fires','cost','max','live','cancels']),
    rafOccupancyPct:occupancy,
    rafMsPerFrame:(function(){var o={};for(var k2 in S.rafSites){var b3=B.rafSites[k2]||{cost:0};var v=(S.rafSites[k2].cost-b3.cost);if(v>0.05&&n)o[k2]=Math.round(v/n*100)/100;}return o;})(),
    listeners:dsub(S.listeners,B.listeners,['add','remove','live','fires','ms','max','reads']),
    timers:dsub(S.timers,B.timers,['n','live','fires','ms','max']),
    obs:{IntersectionObserver:dsub(S.obs.IntersectionObserver,B.obs.IntersectionObserver,['made','observe','fires','ms','max','entries']),
         ResizeObserver:dsub(S.obs.ResizeObserver,B.obs.ResizeObserver,['made','observe','fires','ms','max','entries']),
         MutationObserver:dsub(S.obs.MutationObserver,B.obs.MutationObserver,['made','observe','fires','ms','max','entries'])},
    ctxCost:ctx, topReads:topReads, slowFrames:P.slow.slice(0,10)
  };
};
P.inventory=function(){
  var lis={},tot={};
  for(var k in P.listeners){ var L=P.listeners[k]; if(L.live>0){ lis[k]={live:L.live,target:L.target}; var t=k.split('  ')[0]; tot[t]=(tot[t]||0)+L.live; } }
  var raf={}; for(var k2 in P.rafSites) raf[k2]={reg:P.rafSites[k2].reg,live:P.rafSites[k2].live,cancels:P.rafSites[k2].cancels,costMs:Math.round(P.rafSites[k2].cost)};
  var tim={}; for(var k3 in P.timers) tim[k3]={made:P.timers[k3].n,live:P.timers[k3].live,fires:P.timers[k3].fires,ms:Math.round(P.timers[k3].ms)};
  var obs={}; ['IntersectionObserver','ResizeObserver','MutationObserver'].forEach(function(N){ var o={};for(var k in P.obs[N]){o[k]={made:P.obs[N][k].made,observe:P.obs[N][k].observe,fires:P.obs[N][k].fires,ms:Math.round(P.obs[N][k].ms*10)/10,targets:P.obs[N][k].targets};} obs[N]=o; });
  return {listenersByType:tot, listeners:lis, rafSites:raf, timers:tim, observers:obs,
          liveRafHandles:Object.keys(P.rafLive).length, liveTimers:Object.keys(P.timerLive).length,
          totalRafRegistrations:Object.keys(P.rafSites).reduce(function(a,k){return a+P.rafSites[k].reg;},0)};
};
P.drive=function(from,to,step,tick2){ return new Promise(function(res){ window.scrollTo(0,from); var y=from;
  var iv=natSI(function(){ y+=step; if(y>=to){window.scrollTo(0,to);nCI(iv);natST(res,200);} else window.scrollTo(0,y); },tick2); }); };
P.geo=function(){ var out={};['hero','offerings','work','studio','pricing','faq','footer'].forEach(function(id){var el=document.getElementById(id);if(!el)return;var r=el.getBoundingClientRect();out[id]={top:Math.round(r.top+window.scrollY),h:Math.round(r.height)};});
  var y0=window.scrollY;window.scrollTo(0,1e7);var probed=window.scrollY;window.scrollTo(0,y0);
  return {sections:out,maxScroll:probed,vh:window.innerHeight,vw:window.innerWidth}; };
//# sourceURL=sched-instr.js
})();`; }

const PORT = 9000 + Math.floor(Math.random()*900);
const profile = path.join(__dirname, 'cprofile-sched-' + process.pid);
function launch(){ return spawn(CHROME,['--headless=new','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--remote-debugging-port='+PORT,'--user-data-dir='+profile,'--window-size='+WIDTH+','+HEIGHT,'--force-device-scale-factor=1','--hide-scrollbars','--no-first-run','--no-default-browser-check','--disable-extensions','--enable-unsafe-swiftshader','--allow-file-access-from-files','about:blank'],{stdio:'ignore'}); }
let CHILD=null;
async function target(){ let up=false;
  for(let attempt=0; attempt<4 && !up; attempt++){
    if(attempt>0){ try{CHILD&&CHILD.kill();}catch(e){} await sleep(1500); CHILD=launch(); }
    for(let i=0;i<120&&!up;i++){ try{await fetch('http://127.0.0.1:'+PORT+'/json/version');up=true;}catch(e){await sleep(250);} }
  }
  if(!up) throw new Error('chrome never came up after 4 attempts'); for(const m of ['PUT','GET']){ try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/new?about:blank',{method:m}); if(!r.ok)continue; const t=await r.json(); if(t&&t.webSocketDebuggerUrl)return t;}catch(e){} }
  const j=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const b=j.filter(t=>t.type==='page'&&t.webSocketDebuggerUrl); return b[b.length-1]; }
function connect(url){ const ws=new WebSocket(url); let id=0; const pending=new Map(),events=[];
  ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);} else if(m.method)events.push(m);};
  const send=(method,params)=>new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method,params:params||{}}));});
  return {ws,send,events,ready:new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;})}; }

(async()=>{
  const chrome=launch(); CHILD=chrome; const out={harness:'tools/perf-sched.mjs',viewport:WIDTH+'x'+HEIGHT,mode:MODE,windows:[]}; let cdp;
  try{
    const page=await target(); cdp=connect(page.webSocketDebuggerUrl); await cdp.ready;
    const {send}=cdp;
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    await send('Network.setCacheDisabled',{cacheDisabled:true});
    await send('Emulation.setDeviceMetricsOverride',{width:WIDTH,height:HEIGHT,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:instr()});
    const ev=async(e,aw=false)=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:aw,returnByValue:true});
      if(r.result&&r.result.exceptionDetails) throw new Error('EVAL '+JSON.stringify(r.result.exceptionDetails.exception||r.result.exceptionDetails.text));
      return r.result&&r.result.result?r.result.result.value:null;};
    await send('Page.navigate',{url:URL_});
    for(let i=0;i<400;i++){ const at=await ev('document.documentElement&&window.__S__?location.href:""').catch(()=>''); if(at&&at.indexOf(URL_)===0)break; await sleep(25); }
    await ev(`(async()=>{var t=Date.now(),H=document.documentElement;
      while(!H.classList.contains('is-loading')&&Date.now()-t<8000&&document.readyState!=='complete')await new Promise(r=>setTimeout(r,20));
      while(H.classList.contains('is-loading')&&Date.now()-t<40000)await new Promise(r=>setTimeout(r,50));
      while((document.readyState!=='complete'||document.documentElement.scrollHeight<=innerHeight)&&Date.now()-t<40000)await new Promise(r=>setTimeout(r,50));
      return Date.now()-t;})()`,true);
    await ev('window.scrollTo(0,0)'); await sleep(1500);
    out.geo=JSON.parse(await ev('JSON.stringify(__S__.geo())'));
    out.inventoryAfterLoad=JSON.parse(await ev('JSON.stringify(__S__.inventory())'));

    if(MODE==='idle'||MODE==='all'){
      await ev('__S__.begin("idle@0")'); await sleep(3000);
      out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())')));
    }
    if(MODE==='hidden'||MODE==='all'){
      await ev(`Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return 'hidden';}});
                Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true;}});
                document.dispatchEvent(new Event('visibilitychange'));1`);
      await ev('__S__.begin("hidden-vischange")'); await sleep(2500);
      out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())')));
      await ev(`Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return 'visible';}});
                Object.defineProperty(document,'hidden',{configurable:true,get:function(){return false;}});
                document.dispatchEvent(new Event('visibilitychange'));1`);
      await sleep(600);
    }
    if(MODE==='resize'||MODE==='all'){
      await ev('__S__.begin("resize-burst")');
      for(let i=0;i<10;i++){ await send('Emulation.setDeviceMetricsOverride',{width:WIDTH-i*20,height:HEIGHT,deviceScaleFactor:1,mobile:false}); await sleep(120); }
      await send('Emulation.setDeviceMetricsOverride',{width:WIDTH,height:HEIGHT,deviceScaleFactor:1,mobile:false});
      await sleep(1200);
      out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())')));
      await ev('window.scrollTo(0,0)'); await sleep(800);
    }
    if(MODE==='pointer'||MODE==='all'){
      const off=(out.geo.sections.offerings||{top:1400}).top+200;
      for(const spot of [{n:'pointer@hero',y:0},{n:'pointer@offerings',y:Math.round(off)},{n:'pointer@footer',y:out.geo.maxScroll}]){
        await ev('window.scrollTo(0,'+spot.y+')'); await sleep(900);
        await ev('__S__.begin('+JSON.stringify(spot.n)+')');
        for(let i=0;i<90;i++){ const x=200+((i*17)%(WIDTH-400)), y=150+((i*29)%(HEIGHT-300));
          await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none',buttons:0,pointerType:'mouse'});
          await sleep(8); }
        await sleep(300);
        out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())')));
      }
      await ev('window.scrollTo(0,0)'); await sleep(600);
    }
    if(MODE==='scroll'||MODE==='all'){
      await ev('window.scrollTo(0,0)'); await sleep(800);
      await ev('__S__.begin("scroll-full")');
      await ev('__S__.drive(0,'+out.geo.maxScroll+','+STEP+','+TICK+')',true);
      out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())')));
    }
    if(MODE==='bands'||MODE==='all'){
      const S=out.geo.sections, M=out.geo.maxScroll;
      const wk=(S.work||{top:3000}).top;
      const bands=[['hero',0,Math.max(400,(S.offerings||{top:1200}).top)],
                   ['offerings',(S.offerings||{top:1200}).top,wk],
                   ['work-pin',wk,wk+6100],
                   ['turn-pricing',wk+7000,wk+11000],
                   ['faq-footer',Math.max(0,M-3200),M]];
      for(const b of bands){ const n=b[0],a=b[1],z=b[2]; if(z<=a) continue;
        await ev('window.scrollTo(0,'+Math.max(0,a-400)+')'); await sleep(700);
        await ev('__S__.begin("band:'+n+'")');
        await ev('__S__.drive('+a+','+z+','+STEP+','+TICK+')',true);
        out.windows.push(JSON.parse(await ev('JSON.stringify(__S__.end())'))); }
    }
    out.inventoryFinal=JSON.parse(await ev('JSON.stringify(__S__.inventory())'));
    const OUTF = A.out || 'sched-out.json';
    fs.writeFileSync(OUTF, JSON.stringify(out,null,1));
    console.log('wrote '+OUTF+' windows='+out.windows.length);
  }catch(e){ console.log('FAILED: '+e.message+'\n'+e.stack); }
  finally{ try{cdp&&cdp.ws.close();}catch(e){} try{chrome.kill();}catch(e){} try{CHILD&&CHILD.kill();}catch(e){} setTimeout(()=>process.exit(0),1500); }
})();
