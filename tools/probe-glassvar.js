/* What is darkening the screen under the headline box? Rebuild the glass with
   a few parameter sets and read the same probe pixel each time. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
window.scrollTo(0, Math.round(off.getBoundingClientRect().top + scrollY + 1800 + 500));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, 6500));
for (let i = 0; i < 10; i++) await raf();

const box = document.getElementById('wkHeadBox');
const cs = getComputedStyle(box);
const rim = box.querySelector('.glass__rim');
const out = { computed: { backdropFilter: cs.backdropFilter, filter: cs.filter,
                          background: cs.background.slice(0, 60),
                          rimBg: rim ? getComputedStyle(rim).background.slice(0, 60) : null,
                          rimClip: rim ? getComputedStyle(rim).clipPath.slice(0, 40) : null },
              attrs: [...box.attributes].filter(a => a.name.startsWith('data-glass'))
                       .map(a => a.name.replace('data-glass-', '') + '=' + a.value) };
return out;
