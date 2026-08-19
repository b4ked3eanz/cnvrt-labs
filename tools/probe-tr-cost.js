/* What the mask costs, measured at ONE scroll position so nothing else moves.

   Section 2 is at scroll 1400 with the shader already retired, so the only
   difference between the two censuses is whether the reveal's attributes are
   being rewritten each frame. Headless SwiftShader at dpr 1 — the absolute
   numbers are far worse than a real GPU; the DELTA is the signal. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
if (!window.TR) return { error: 'TR missing' };

async function census (n) {
  const t = []; let prev = performance.now();
  for (let i = 0; i < n; i++) { await raf(); const w = performance.now(); t.push(w - prev); prev = w; }
  const s = t.slice().sort((a, b) => a - b);
  return { median: +s[n >> 1].toFixed(2), p90: +s[Math.floor(n * .9)].toFixed(2),
           worst: +s[n - 1].toFixed(2) };
}

scrollTo(0, 1400); for (let i = 0; i < 20; i++) await raf(); await wait(TR.total() + 700);
TR.park(1);
for (let i = 0; i < 20; i++) await raf();
const settled = await census(120);

/* drive it by hand at a fixed rate so the census covers the busiest stretch,
   where every sentence is mid-transition at once */
let f = 0.18, dir = 1, live = true;
(function spin () { if (!live) return; f += 0.0035 * dir;
  if (f > 0.85 || f < 0.18) dir = -dir; TR.park(f); requestAnimationFrame(spin); })();
for (let i = 0; i < 20; i++) await raf();
const running = await census(120);
live = false;

/* how many sentences are mid-transition at the busiest moment */
let busiest = 0;
for (let e = 0; e <= TR.total(); e += 40) {
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const u = (e - i * TR.P.stagger) / TR.P.inMs;
    if (u > 0.001 && u < 0.999) n++;
  }
  busiest = Math.max(busiest, n);
}
TR.park(1);
return { settled, running, deltaMedian: +(running.median - settled.median).toFixed(2),
         busiest, totalMs: TR.total(), inMs: TR.P.inMs, stagger: TR.P.stagger };
