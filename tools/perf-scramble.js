/* WORK.JS scramble() MEASUREMENT COST — DOM probe vs canvas measureText,
   benchmarked on the live page with the real, loaded faces.
   Replicates work.js:466-475 exactly, then the canvas equivalent, then
   compares the ADVANCE GROUPINGS the two produce (which is the only thing
   the randomiser actually consumes). */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
if (document.fonts && document.fonts.ready) await document.fonts.ready;
await new Promise(r => setTimeout(r, 800));
{ let last=-1, stable=0, t0=Date.now();
  while (Date.now()-t0 < 60000){ const h=document.documentElement.scrollHeight;
    const ok = window.WK && window.SY && document.readyState==='complete'
      && !document.documentElement.classList.contains('is-loading') && h-innerHeight>15000;
    if (ok && h===last){ if(++stable>=6) break; } else stable=0;
    last=h; await new Promise(r=>setTimeout(r,250)); } }

const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const IDS = ['wkHead','wkBrand','wkSub','wkDesc','wkDate'];
const raf = () => new Promise(r => requestAnimationFrame(r));

/* --- exactly what work.js:466-475 does, timed ------------------------------ */
function domMeasure(el, text){
  const cs = getComputedStyle(el);
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;top:-9999px;left:-9999px';
  probe.style.font = cs.font || (cs.fontWeight+' '+cs.fontSize+'/'+cs.lineHeight+' '+cs.fontFamily);
  probe.style.letterSpacing = cs.letterSpacing;
  document.body.appendChild(probe);
  const w = c => { probe.textContent = c; return Math.round(probe.getBoundingClientRect().width*100); };
  const byChar = {}; POOL.split('').forEach(c => { byChar[c] = w(c); });
  const pool = text.split('').map(ch => {
    if (!/[A-Za-z0-9]/.test(ch)) return null;
    const tw = w(ch), p = POOL.split('').filter(c => byChar[c] === tw);
    return p.length ? p : null;
  });
  probe.remove();
  return { byChar, pool, reads: POOL.length + text.length };
}

let _ctx = null;
function canvasMeasure(el, text){
  const cs = getComputedStyle(el);
  const ctx = _ctx || (_ctx = document.createElement('canvas').getContext('2d'));
  ctx.font = cs.font || (cs.fontWeight+' '+cs.fontSize+'/'+cs.lineHeight+' '+cs.fontFamily);
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = cs.letterSpacing;
  const w = c => Math.round(ctx.measureText(c).width*100);
  const byChar = {}; POOL.split('').forEach(c => { byChar[c] = w(c); });
  const pool = text.split('').map(ch => {
    if (!/[A-Za-z0-9]/.test(ch)) return null;
    const tw = w(ch), p = POOL.split('').filter(c => byChar[c] === tw);
    return p.length ? p : null;
  });
  return { byChar, pool, reads: 0 };
}

/* group signature: which glyphs are interchangeable with which */
function groups(byChar){
  const g = {};
  for (const c of POOL) (g[byChar[c]] = g[byChar[c]] || []).push(c);
  return Object.keys(g).sort((a,b)=>a-b).map(k => g[k].join('')).join('|');
}

const out = [];
for (const id of IDS){
  const el = document.getElementById(id);
  if (!el) { out.push({id, missing:true}); continue; }
  const text = (el.textContent || 'placeholder text for measurement').slice(0, 200) || 'x';
  /* warm both once so neither pays a cold-cache penalty */
  domMeasure(el, text); canvasMeasure(el, text);
  await raf();

  const RUNS = 12;
  let dTot = 0, dMax = 0;
  for (let i=0;i<RUNS;i++){
    /* dirty layout the way paintLines does — the previous frame wrote
       textContent on these very elements, so the first read reflows */
    el.style.setProperty('--x', i);
    const t = performance.now(); domMeasure(el, text); const d = performance.now()-t;
    dTot += d; if (d>dMax) dMax = d;
  }
  let cTot = 0;
  for (let i=0;i<RUNS;i++){
    el.style.setProperty('--x', i);
    const t = performance.now(); canvasMeasure(el, text); cTot += performance.now()-t;
  }
  const a = domMeasure(el, text), b = canvasMeasure(el, text);
  const ga = groups(a.byChar), gb = groups(b.byChar);
  /* also compare the per-slot pools the randomiser actually uses */
  let slotMatch = 0, slotTotal = 0;
  for (let i=0;i<a.pool.length;i++){
    slotTotal++;
    const x = a.pool[i], y = b.pool[i];
    if ((x===null&&y===null) || (x&&y&&x.join('')===y.join(''))) slotMatch++;
  }
  const cs = getComputedStyle(el);
  out.push({ id, chars: text.length, domReadsPerCall: a.reads,
    domMsPerCall: +(dTot/RUNS).toFixed(3), domMaxMs: +dMax.toFixed(3),
    canvasMsPerCall: +(cTot/RUNS).toFixed(3),
    speedup: +((dTot/RUNS)/(cTot/RUNS)).toFixed(1),
    font: cs.font || (cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily),
    letterSpacing: cs.letterSpacing,
    groupsIdentical: ga === gb,
    slotPoolsIdentical: slotMatch === slotTotal,
    slotMatch, slotTotal });
}

/* how many scramble() calls the copy actually costs per handover:
   COPY has 5 elements, each folded into n line-blocks, and paintLines()
   fires one scramble per block that crosses. */
let blocks = 0;
IDS.forEach(id => { const el = document.getElementById(id);
  if (el) blocks += Math.max(1, el.querySelectorAll(':scope > span').length); });
return { perElement: out, liveLineBlocks: blocks,
  note: 'domMsPerCall is the whole work.js:466-475 measuring block (getComputedStyle + append + 62+len forced rect reads + remove) taken on the live page' };
