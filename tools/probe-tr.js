/* Park the type reveal at a fixed point on its timeline, for a still.

   #f=  fraction of the WHOLE staggered timeline, 0..1 — not one sentence's own
        progress. Any other numeric key in the hash is pushed into TR.P and the
        field is re-baked, so a parameter sweep is a set of URLs:
          index.html#f=0.45&chunk=0.9&edge=0.12&gamma=2.4

   Reports the geometry each mask was built with, so the front's position can be
   checked against the arithmetic rather than by eye. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

const sec = document.getElementById('offerings');
window.scrollTo(0, Math.round(sec.getBoundingClientRect().top + window.scrollY));
for (let i = 0; i < 8; i++) await raf();
await wait(500);

if (!window.TR) return { error: 'TR missing — textreveal.js did not run' };

const hash = location.hash.slice(1);
const q = {};
hash.split('&').forEach(kv => {
  const [k, v] = kv.split('=');
  if (k && v !== undefined && isFinite(+v)) q[k] = +v;
});
const f = q.f !== undefined ? q.f : 0.5;
delete q.f;

const t0 = performance.now();
if (Object.keys(q).length) TR.tune(q);
const bakeMs = +(performance.now() - t0).toFixed(0);

TR.park(f);
for (let i = 0; i < 4; i++) await raf();

const col = document.querySelector('.offerings__col').getBoundingClientRect();
const SEL = ['.offerings__lede', '.offerings__head',
             '.offerings__note-t', '.offerings__note-b'];
const rows = SEL.map((s, i) => {
  const el = document.querySelector(s);
  if (!el) return { sel: s, missing: true };
  const b = el.getBoundingClientRect();
  const fn = document.querySelector('#tr-f' + i + ' feFuncR[type="linear"]');
  /* the sentence's OWN progress at this point on the shared timeline */
  const u = Math.max(0, Math.min(1, (f * TR.total() - i * TR.P.stagger) / TR.P.inMs));
  return { sel: s.replace('.offerings__', ''),
           colX: +(b.left - col.left).toFixed(0), colY: +(b.top - col.top).toFixed(0),
           w: +b.width.toFixed(0), h: +b.height.toFixed(0),
           u: +u.toFixed(3),
           intercept: fn ? +(+fn.getAttribute('intercept')).toFixed(2) : null };
});

return { f, totalMs: TR.total(), bakeMs,
         P: { cell: TR.P.cell, chunk: TR.P.chunk, fiber: TR.P.fiber,
              grain: TR.P.grain, warp: TR.P.warp, edge: TR.P.edge, gamma: TR.P.gamma },
         rows };
