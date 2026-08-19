/* What the hero shader is actually doing at rest, and how many layout reads
   its per-frame resize() costs. Read-only: patches nothing in shader.js, it
   counts Element.clientWidth/clientHeight accesses attributed by stack. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

/* --- count clientWidth/clientHeight reads per frame, attributed ---------- */
const hits = {};
function wrap(proto, prop) {
  const d = Object.getOwnPropertyDescriptor(proto, prop);
  if (!d || !d.get) return;
  const g = d.get;
  Object.defineProperty(proto, prop, {
    configurable: true, enumerable: d.enumerable, set: d.set,
    get: function () {
      let s = ''; try { throw new Error(); } catch (e) { s = e.stack || ''; }
      const L = s.split('\n');
      let site = '?';
      for (let i = 1; i < L.length; i++) {
        const m = L[i].match(/\(?((?:https?|file):\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/);
        if (!m) continue;
        if (/probe-envstate/.test(m[1])) continue;
        site = m[1].replace(/^https?:\/\/[^/]+\//, '') + ':' + m[2];
        break;
      }
      const k = prop + '  ' + site;
      hits[k] = (hits[k] || 0) + 1;
      return g.call(this);
    }
  });
}
['clientWidth', 'clientHeight'].forEach(p => wrap(Element.prototype, p));

/* --- count shader.js draw calls -------------------------------------- */
const cv = document.getElementById('env');
const P = window.ENVKIT && window.ENVKIT.P;

const out = { samples: [] };
async function sample(y, label) {
  scrollTo(0, y);
  for (let i = 0; i < 30; i++) await raf();
  for (const k in hits) delete hits[k];
  const n = 60;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) await raf();
  const ms = (performance.now() - t0) / n;
  const per = {};
  for (const k in hits) per[k] = +(hits[k] / n).toFixed(2);
  out.samples.push({
    label, y: Math.round(scrollY), avgFrameMs: +ms.toFixed(2),
    envDisplay: getComputedStyle(cv).display,
    envCanvas: cv.width + 'x' + cv.height,
    heroDataOff: document.querySelector('.hero') ? document.querySelector('.hero').getAttribute('data-off') : null,
    readsPerFrame: per
  });
}

await sample(0, 'top / hero at rest');
await sample(400, 'hero mid');
await sample(1200, 'hero exit');
await sample(2500, 'offerings');
await sample(19000, 'footer');
scrollTo(0, 0);
for (let i = 0; i < 30; i++) await raf();
await sample(0, 'back at top after full walk');

out.envkit = P ? {
  pxBudget: P.pxBudget, smoothScroll: P.smoothScroll, ease: P.ease,
  heroPar: P.heroPar, grainRate: P.grainRate
} : null;
out.dpr = devicePixelRatio;
out.vp = innerWidth + 'x' + innerHeight;
out.maxScroll = document.documentElement.scrollHeight - innerHeight;
return out;
