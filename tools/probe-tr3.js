/* Both text-reveal instances at once: section 2's original and section 3's
   one-shot. #at=<px offset from section 3's pin start> parks the page. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const at = H.has('at') ? +H.get('at') : -40;
const off = document.getElementById('offerings');
const PIN = off.getBoundingClientRect().top + window.scrollY + 1800;
window.scrollTo(0, Math.round(PIN + at));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, H.has('wait') ? +H.get('wait') : 900));
for (let i = 0; i < 10; i++) await raf();
const g = s => { const e = document.querySelector(s); if (!e) return 'MISSING';
  const cs = getComputedStyle(e);
  return { mask: (cs.maskImage || cs.webkitMaskImage || '').slice(0, 34),
           vis: cs.visibility, op: cs.opacity }; };
return {
  at,
  TR:  window.TR  ? window.TR.state()  : 'MISSING',
  TR3: window.TR3 ? window.TR3.state() : 'MISSING',
  TR3f: window.TR3 ? +window.TR3.get().toFixed(3) : null,
  TRf:  window.TR  ? +window.TR.get().toFixed(3)  : null,
  head: g('#wkHead'), brand: g('#wkBrand'), desc: g('#wkDesc'), date: g('#wkDate'),
  lede: g('.offerings__lede'),
  sec3masks: document.querySelectorAll('mask[id^="tr3-m"]').length,
  sec2masks: document.querySelectorAll('mask[id^="tr-m"]').length
};
