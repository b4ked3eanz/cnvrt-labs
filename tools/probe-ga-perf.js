/* What the asset costs. Three full-size backdrop-filter layers, one of them
   carrying a 94px Gaussian, all re-evaluated every frame because the transform
   changes every frame — that is exactly the shape of thing that quietly eats a
   frame budget, so measure it rather than assume.

   Compares like for like: the same scroll motion with the layers displayed and
   with them display:none, at the scroll band where the asset is on screen. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sec = document.getElementById('offerings');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);
const layers = [...document.querySelectorAll('.glasset__l')];

async function census(label, from, to, frames) {
  scrollTo(0, from);
  for (let i = 0; i < 25; i++) await raf();
  const t = []; let prev = performance.now();
  for (let i = 0; i < frames; i++) {
    scrollTo(0, from + (to - from) * (i / frames));   // keep it MOVING
    await raf();
    const now = performance.now();
    t.push(now - prev); prev = now;
  }
  t.sort((a, b) => a - b);
  return { at: label,
           median: +t[t.length >> 1].toFixed(2),
           p90: +t[Math.floor(t.length * 0.9)].toFixed(2),
           worst: +t[t.length - 1].toFixed(2) };
}

const out = [];
// the band where the asset is actually on screen, scrolled through
out.push(await census('asset visible, ON',  secTop - 500, secTop + 500, 90));
layers.forEach(l => l.style.display = 'none');
out.push(await census('asset visible, OFF', secTop - 500, secTop + 500, 90));
layers.forEach(l => l.style.display = '');
out.push(await census('asset back ON',      secTop - 500, secTop + 500, 90));
// and the phase where the shader is also running, to see if they stack
out.push(await census('shader band, ON',    700, 1200, 90));
return out;
