while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const max = document.documentElement.scrollHeight - innerHeight;
/* park where the device has fully settled and the turn has not begun */
for (let s = 0; s <= max; s += 40) { scrollTo(0, s); await raf();
  if (window.WK.state().devP >= 0.999) break; }
for (let i = 0; i < 40; i++) await raf();
const st = window.WK.state();
const cs = getComputedStyle(document.querySelector('.work__glow i > b'));
return { devP: st.devP, exitP: st.exitP,
         shutVar: getComputedStyle(document.getElementById('wkCol')).getPropertyValue('--wk-shut') || '(unset)',
         glowTransform: cs.transform };
