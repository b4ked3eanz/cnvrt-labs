return (() => {
  const cs = el => getComputedStyle(el);
  const out = {};
  const p = document.querySelector('.recent p');
  out.recent = { fam: cs(p).fontFamily, weight: cs(p).fontWeight, size: cs(p).fontSize };
  out.checks = {
    nm500:  document.fonts.check('500 16px "Neue Montreal"'),
    nm400:  document.fonts.check('400 16px "Neue Montreal"'),
    marmo:  document.fonts.check('400 96px "OT Marmo"'),
    schol:  document.fonts.check('400 32px "OT Scholar"'),
    vcr:    document.fonts.check('400 14px "VCR OSD Mono"')
  };
  out.faces = [...document.fonts].map(f => `${f.family}|${f.weight}|${f.status}`);
  out.rects = {};
  for (const s of ['.hero__content','.recent','.headline','.logostrip','.stack','.card--top','.card--btm','.nav','.avail','.hero__scrim','.field']) {
    const e = document.querySelector(s); if (!e) continue;
    const r = e.getBoundingClientRect();
    out.rects[s] = [+r.x.toFixed(1), +r.y.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)];
  }
  out.logos = [...document.querySelectorAll('.logostrip__row img')].map(i => {
    const r = i.getBoundingClientRect();
    return `${i.alt} nat=${i.naturalWidth}x${i.naturalHeight} box=${r.width.toFixed(1)}x${r.height.toFixed(1)} fit=${cs(i).objectFit}`;
  });
  out.clipTop = (document.querySelector('.card--top').style.clipPath || 'MISSING').slice(0, 60);
  return out;
})()
