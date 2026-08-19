/* The HUD's three phases. The interesting states are mid-animation, so this
   samples DURING the change, not only at rest — and it checks the jump case. */
if (!window.ST || !window.ST.hud) return { error: 'no ST.hud' };
const raf = () => new Promise(r => requestAnimationFrame(r));
const hud = document.getElementById('stHud');
const br  = hud.querySelector('.studio__hud-br.st-l');
const brR = hud.querySelector('.studio__hud-br.st-r');
const at = async ms => {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) await raf();
  const h = getComputedStyle(hud), b = getComputedStyle(br), r = getComputedStyle(brR);
  return { top: +parseFloat(h.top).toFixed(1),
           op: +(+b.opacity).toFixed(2), filter: b.filter,
           txL: +(new DOMMatrixReadOnly(b.transform)).e.toFixed(1),
           txR: +(new DOMMatrixReadOnly(r.transform)).e.toFixed(1),
           phase: window.ST.hud().phase, row: window.ST.hud().row };
};
window.ST.park(0); await at(700);
const rest0 = await at(0);
window.ST.park(0.5);                        /* 0 -> 1, a single step */
const step = [await at(60), await at(130), await at(260), await at(700)];
window.ST.park(0); await at(800);
window.ST.park(1);                          /* 0 -> 2, must SKIP the retract */
const jump = [await at(40), await at(120), await at(600)];
return { rowMid: window.ST.hud().rowMid, rest0, step, jump };
