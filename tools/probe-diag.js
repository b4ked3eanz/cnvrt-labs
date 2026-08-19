/* Why does scrollTo(max) not land the footer? Sample the scroll itself. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const off = () => parseFloat(getComputedStyle(document.querySelector('.offerings'))
                    .getPropertyValue('--sec2-y')) || 0;

const t = [];
const snap = tag => t.push({ tag, scrollY: Math.round(scrollY),
  max: Math.round(document.documentElement.scrollHeight - innerHeight),
  sec2y: Math.round(off()), top: Math.round(off() + 4287),
  bodyOverflow: getComputedStyle(document.body).overflow,
  htmlOverflow: getComputedStyle(document.documentElement).overflow });

snap('after-load');
await wait(1500); snap('idle+1.5s');

/* one jump, the way probe-warp did it */
scrollTo(0, document.documentElement.scrollHeight);
await raf(); snap('jump+1raf');
await wait(1000); snap('jump+1s');
await wait(3000); snap('jump+4s');
await wait(4000); snap('jump+8s');

/* now try again — is a second call needed because the doc grew? */
scrollTo(0, document.documentElement.scrollHeight);
await wait(2000); snap('jump2+2s');
scrollTo(0, document.documentElement.scrollHeight);
await wait(2000); snap('jump3+2s');

/* and walk the last stretch in steps */
const max = document.documentElement.scrollHeight - innerHeight;
for (let s = Math.max(0, scrollY); s <= max; s += 500) { scrollTo(0, s); await raf(); }
scrollTo(0, max); await raf();
await wait(3000); snap('walked+3s');
await wait(5000); snap('walked+8s');

return { vh: innerHeight, vw: innerWidth,
         docHeight: document.documentElement.scrollHeight,
         bodyHeight: document.body.scrollHeight,
         footerSpacer: getComputedStyle(document.querySelector('.footer')).height,
         trail: t, state: window.FOOT.state(), errs };
