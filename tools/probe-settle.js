/* Cross the settle's trigger, then capture exactly N ms into the 2400ms move.
   #ms=<delay after land() fires>   #pre parks short of the trigger. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const devEl = document.getElementById('wkDev');
const secTop = off.getBoundingClientRect().top + window.scrollY;

window.scrollTo(0, Math.round(secTop + 1800 * 0.80));
for (let i = 0; i < 90; i++) await raf();
const posed = getComputedStyle(devEl).transform;

if (!H.has('pre')) {
  window.scrollTo(0, Math.round(secTop + 1800 * 0.99));
  /* poll for the trigger rather than guessing how many frames SY needs */
  let n = 0;
  while (!window.WK.state().landed && n++ < 400) await raf();
  const t0 = performance.now();
  const want = H.has('ms') ? +H.get('ms') : 0;
  while (performance.now() - t0 < want) await raf();
}
const m = getComputedStyle(devEl).transform.match(/matrix\(([\d.-]+)/);
return {
  posedBeforeTrigger: posed,
  scaleNow: m ? +(+m[1]).toFixed(4) : null,
  clip: getComputedStyle(document.querySelector('.work__devclip')).clipPath,
  colTop: +col.getBoundingClientRect().top.toFixed(1),
  monitorTop: +document.querySelector('.work__monitor').getBoundingClientRect().top.toFixed(1),
  glowTop: +document.querySelector('.work__glow i.g-far').getBoundingClientRect().top.toFixed(1),
  screenTop: +document.querySelector('.work__screen').getBoundingClientRect().top.toFixed(1),
  consDrawing: col.classList.contains('is-drawing'),
  wk: window.WK.state(),
  TR3f: window.TR3 ? +window.TR3.get().toFixed(3) : null
};
