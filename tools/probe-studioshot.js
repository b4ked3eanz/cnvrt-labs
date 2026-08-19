while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const B = window.WK_BEAT();
const max = document.documentElement.scrollHeight - innerHeight;
const m = /d=(\d+)/.exec(location.hash);
const want = Math.min(B.pinStart + B.held + B.len + (m ? +m[1] : 600), max);
for (let s = 0; s <= max; s += 600) { scrollTo(0, s); await raf(); if (s >= want - 600) break; }
scrollTo(0, want);
for (let i = 0; i < 25; i++) await raf();
const seed = document.getElementById('wkSeed');
return { seedVis: seed.style.visibility,
         cardsVis: document.getElementById('pxCards').style.visibility,
         colOverflow: getComputedStyle(document.getElementById('wkCol')).overflow };
