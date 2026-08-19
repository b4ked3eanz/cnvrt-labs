while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const m = /y=(\d+)/.exec(location.hash);
scrollTo(0, m ? +m[1] : 700);
for (let i = 0; i < 40; i++) await raf();
const env = document.getElementById('env');
const frame = document.querySelector('.offerings__frame');
const hero = document.getElementById('hero');
return { scroll: scrollY,
  raw: getComputedStyle(hero).getPropertyValue('--hero-dark').trim(),
  envIdx: [...document.body.children].indexOf(env),
  frameSecIdx: [...document.body.children].indexOf(document.querySelector('.offerings')),
  envZ: getComputedStyle(env).zIndex,
  frameZ: getComputedStyle(frame).zIndex,
  sec2Top: +frame.getBoundingClientRect().top.toFixed(1) };
