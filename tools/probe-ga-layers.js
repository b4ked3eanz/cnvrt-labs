/* Show one layer at a time so it is obvious which is (not) painting. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const sec = document.getElementById('offerings');
scrollTo(0, Math.round(sec.getBoundingClientRect().top + scrollY));
for (let i = 0; i < 30; i++) await raf();
await wait(2200);
const which = location.hash.slice(1) || 'all';
const L = { base: document.querySelector('.glasset__l--base'),
            mid:  document.querySelector('.glasset__l--mid'),
            top:  document.querySelector('.glasset__l--top') };
Object.keys(L).forEach(k => { if (which !== 'all' && k !== which) L[k].style.display = 'none'; });
for (let i = 0; i < 8; i++) await raf();
await wait(300);
const m = L.mid && getComputedStyle(L.mid);
return { which, present: Object.keys(L).map(k => k + ':' + !!L[k]).join(','),
         midBlend: m && m.mixBlendMode, midFilter: m && m.filter, midOpacity: m && m.opacity,
         midChildClip: L.mid && getComputedStyle(L.mid.querySelector('i')).clipPath,
         midChildBg: L.mid && getComputedStyle(L.mid.querySelector('i')).backgroundColor,
         hiMask: L.mid && getComputedStyle(L.mid.querySelector('.glasset__hi')).maskImage.slice(0,40) };
