/* Resolve the sub-bands inside the #work spacer so the per-section walk can
   split "work (pin+scrub)" from "pricing (the turn)" honestly. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const b = window.WK_BEAT ? window.WK_BEAT() : null;
const s = window.WK && window.WK.state ? window.WK.state() : null;
const el = id => { const e = document.getElementById(id); if (!e) return null;
  const r = e.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), h: Math.round(r.height) }; };
return {
  vh: innerHeight, max: document.documentElement.scrollHeight - innerHeight,
  sections: { hero: el('hero'), offerings: el('offerings'), work: el('work'),
              studio: el('studio'), faq: el('faq'), footer: el('footer') },
  beat: b, state: s,
  hasPricingEl: !!document.getElementById('pxStack'),
  loaderMs: null
};
