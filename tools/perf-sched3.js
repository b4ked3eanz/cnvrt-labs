const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function settle(){let t=Date.now(),H=document.documentElement;
 while(!H.classList.contains('is-loading')&&Date.now()-t<8000&&document.readyState!=='complete')await sleep(20);
 while(H.classList.contains('is-loading')&&Date.now()-t<40000)await sleep(50);
 while(document.documentElement.scrollHeight<=innerHeight&&Date.now()-t<20000)await sleep(50);}
await settle(); const maxScroll=(()=>{const y=scrollY;scrollTo(0,1e7);const p=scrollY;scrollTo(0,y);return p;})();
/* count clientWidth reads on the pxenv canvas + display writes, per frame */
function instrument(){
  const cv=document.getElementById('pxenv'); if(!cv) return null;
  const d=Object.getOwnPropertyDescriptor(Element.prototype,'clientWidth'), g=d.get;
  const C={reads:0,writes:0,frames:0};
  Object.defineProperty(cv,'clientWidth',{configurable:true,get:function(){C.reads++;return g.call(this);}});
  const sd=Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype,'display');
  if(sd&&sd.set){const s0=sd.set,g0=sd.get;
    Object.defineProperty(cv.style,'display',{configurable:true,get:function(){return g0.call(this);},set:function(v){C.writes++;return s0.call(this,v);}});}
  return C;
}
async function at(y,n){ scrollTo(0,y); await sleep(800);
  const C=instrument(); if(!C) return {y,err:'no #pxenv'};
  const r0=C.reads,w0=C.writes; let f=0;
  await new Promise(res=>{(function t(){ if(++f>=n) return res(); requestAnimationFrame(t); })();});
  return {y, frames:f, resizeCallsPerFrame:+((C.reads-r0)/f).toFixed(2), displayWritesPerFrame:+((C.writes-w0)/f).toFixed(2),
          state: window.PXE?window.PXE.state():null, cvDisplay:getComputedStyle(document.getElementById('pxenv')).display};
}
const out=[]; for(const y of [13000,15000,16500,17500,maxScroll]) out.push(await at(y,120));
return {maxScroll,out:out.map(o=>({y:o.y,frames:o.frames,resizeCallsPerFrame:o.resizeCallsPerFrame,displayWritesPerFrame:o.displayWritesPerFrame,raw:o.state&&o.state.raw,alpha:o.state&&o.state.alpha,live:o.state&&o.state.live,cvDisplay:o.cvDisplay}))};
