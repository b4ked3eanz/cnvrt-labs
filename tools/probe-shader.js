/* Scroll the page to #sy=<px>, let SY settle, then report what the shader
   subsystem is actually publishing. Used with tools/shot.js:

     node tools/shot.js "http://127.0.0.1:8811/index.html#sy=1500" \
          "shots/sh-1500.png" "tools/probe-shader.js" 5000 1920 1080          */
const m = /sy=(-?\d+)/.exec(location.hash);
const target = m ? +m[1] : 0;

const raf = () => new Promise(r => requestAnimationFrame(r));

window.scrollTo(0, target);
/* SY eases at 0.14/frame and stops when it lands; 180 frames is far past the
   settle at any rate, and the shader only draws on frames SY is running OR on
   its own rAF, which is unconditional. */
for (let i = 0; i < 180; i++) await raf();

const hero = document.getElementById('hero');
const cs   = getComputedStyle(hero);
const sec2 = document.querySelector('.sec2');
const env  = document.getElementById('env');
const bg   = document.querySelector('.hero__bg img');
const r    = s => { const e = document.querySelector(s); if (!e) return null;
                    const b = e.getBoundingClientRect();
                    return [+b.x.toFixed(1), +b.y.toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)]; };

/* Re-derive the front the same way draw() does, so the probe reports the
   boundary independently of what the canvas happens to show. */
const vh      = innerHeight;
const sec2Top = sec2.getBoundingClientRect().top;
const gap     = 116 * 2.5 * (hero.clientWidth / 1920);
const frontY  = sec2Top - gap;
const START   = vh * (1200 / 1080);
const raw     = Math.min(1, Math.max(0, 1 - frontY / START));

return {
  scroll:   { target, scrollY: window.scrollY, SY: +window.SY.y.toFixed(1) },
  doc:      { height: document.documentElement.scrollHeight, vh },
  heroBox:  r('.hero'),
  panelBox: r('.hero__panel'),
  sec2Top:  +sec2Top.toFixed(1),
  front:    { gapPx: +gap.toFixed(1), frontY: +frontY.toFixed(1),
              startLine: +START.toFixed(1), raw: +raw.toFixed(4) },
  sec2Drift: getComputedStyle(sec2).getPropertyValue('--sec2-drift').trim(),
  frameTop: +(document.querySelector('.offerings__frame')||sec2).getBoundingClientRect().top.toFixed(1),
  published:{ creep: cs.getPropertyValue('--hero-creep').trim(),
              dark:  cs.getPropertyValue('--hero-dark').trim(),
              zoom:  cs.getPropertyValue('--hero-zoom').trim(),
              off:   hero.getAttribute('data-off') },
  bgXform:  getComputedStyle(bg).transform,
  canvas:   { css: [env.clientWidth, env.clientHeight],
              backing: [env.width, env.height] },
  panelPos:  getComputedStyle(document.querySelector('.hero__panel')).position,
  panelXform: getComputedStyle(document.querySelector('.hero__panel')).transform,
  vhlineShown: getComputedStyle(document.querySelector('.vhline')).display
};
