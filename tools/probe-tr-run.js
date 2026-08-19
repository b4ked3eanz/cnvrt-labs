/* The reveal as it actually runs: does the trigger fire, does p reach 1, does
   the reverse trigger drain it back, and what does the mask cost per frame.

   Frame times here are headless SwiftShader at dpr 1 — the absolute numbers are
   far worse than a real GPU. The signal is the DELTA between "reveal running"
   and "reveal idle" at the same scroll position, which is the mask+filter's
   own cost with everything else held constant. */
const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

if (!window.TR) return { error: 'TR missing' };

async function census (frames) {
  const t = []; let prev = performance.now();
  for (let i = 0; i < frames; i++) {
    await raf();
    const now = performance.now(); t.push(now - prev); prev = now;
  }
  const s = t.slice().sort((a, b) => a - b);
  return { median: +s[s.length >> 1].toFixed(2),
           p90: +s[Math.floor(s.length * .9)].toFixed(2),
           worst: +s[s.length - 1].toFixed(2) };
}

const head = document.querySelector('.offerings__head');
/* headTop as a fraction of the viewport: the trigger lines are at 0.75 (fill)
   and 0.92 (drain), so this says which side of them the anchor is on. */
const headAt = () => +(head.getBoundingClientRect().top / innerHeight).toFixed(3);
const trail = [];
const snap = l => trail.push({ at: l, y: scrollY, headAt: headAt(), p: +TR.get().toFixed(3) });

/* --- sit above the trigger ------------------------------------------------ */
scrollTo(0, 300); for (let i = 0; i < 10; i++) await raf(); await wait(400);
snap('above trigger');
const idle = await census(50);

/* --- cross it: p must climb on its own -------------------------------------*/
scrollTo(0, 1400); for (let i = 0; i < 3; i++) await raf();
snap('crossed +0f');
const running = await census(45);        // partway into the staggered fill
snap('crossed +45f');
await wait(TR.total() + 500);   // read the clock from the module, not a constant
snap('crossed +settled');
const settled = await census(50);

/* --- reverse: back above OUT ---------------------------------------------- */
scrollTo(0, 300); for (let i = 0; i < 3; i++) await raf();
snap('back up +0f');
const reversing = await census(30);
snap('back up +30f');
await wait(TR.P.outMs + 500);
snap('back up +settled');

/* --- and forward again ---------------------------------------------------- */
scrollTo(0, 1400); for (let i = 0; i < 3; i++) await raf(); await wait(TR.total() + 500);
snap('forward again');

return { trail, cost: { idleAbove: idle, revealRunning: running,
                        revealSettled: settled, reversing: reversing } };
