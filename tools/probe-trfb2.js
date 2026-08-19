const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const de = document.documentElement;
for (let i = 0; i < 300 && !window.FOOT; i++) await wait(100);
while (de.classList.contains('is-loading')) await wait(100);
await wait(1200);
let ok = false;
for (let i = 0; i < 60 && !ok; i++) {
  scrollTo(0, de.scrollHeight); await raf(); await wait(500);
  ok = window.FOOT.state().bar === true;
}
await wait(6500);
const sel = ['.footer__jump', '.footer__reach', '.footer__legal', '.footer__addr', '.footer__closer'];
const rows = sel.map(s => {
  const el = document.querySelector(s);
  if (!el) return { s, missing: true };
  const c = getComputedStyle(el), r = el.getBoundingClientRect();
  return { s,
    inlineOpacity: el.style.opacity || '(none)',
    opacity: c.opacity,
    transitionDur: c.transitionDuration,
    transitionProp: c.transitionProperty,
    mask: (c.mask || c.webkitMask || '').slice(0, 60),
    filter: c.filter,
    rect: [r.x, r.y, r.width, r.height].map(n => +n.toFixed(1))
  };
});
return { landed: ok, html: de.className,
         trfb: window.TRFB ? { total: window.TRFB.total(), state: window.TRFB.state() } : 'no TRFB',
         rows };
