const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const PIN = off.getBoundingClientRect().top + window.scrollY + 1800;
window.scrollTo(0, Math.round(PIN + 200));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, 2400));
for (let i = 0; i < 20; i++) await raf();
window.TR3.park(0.25);
for (let i = 0; i < 6; i++) await raf();
const ids = ['#wkHead', '#wkBrand', '#wkSub', '#wkDesc', '#wkDate'];
return {
  total: window.TR3.total(),
  get: window.TR3.get(),
  per: ids.map((s, i) => {
    const el = document.querySelector(s);
    const m = document.getElementById('tr3-m' + i);
    const f = document.getElementById('tr3-f' + i);
    const fn = f && f.querySelector('feFuncA');
    const im = m && m.querySelector('image');
    const b = el.getBoundingClientRect();
    return { sel: s,
      box: [Math.round(b.width), Math.round(b.height)],
      maskImg: im ? [im.getAttribute('x'), im.getAttribute('y'),
                     im.getAttribute('width'), im.getAttribute('height')] : null,
      slope: fn && fn.getAttribute('slope'),
      intercept: fn && fn.getAttribute('intercept'),
      href: im ? (im.getAttribute('href') || '').slice(0, 22) : null,
      mask: getComputedStyle(el).maskImage };
  })
};
