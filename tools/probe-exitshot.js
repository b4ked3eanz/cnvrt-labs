/* Scrub to a given exitP and hold there. Target comes off the URL hash
   (#e=0.35) so one probe file serves every checkpoint — shot.js passes the URL
   straight through. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const raf = () => new Promise(r => requestAnimationFrame(r));
const m = /e=([\d.]+)/.exec(location.hash);
const P = m ? +m[1] : 0.5;
const max = document.documentElement.scrollHeight - innerHeight;
let s = 0;
for (; s <= max; s += 100) { scrollTo(0, s); for (let i=0;i<2;i++) await raf();
  if (window.WK.state().exitP >= P) break; }
for (let t = Math.max(0, s - 120); t <= max; t += 4) {
  scrollTo(0, t); await raf();
  if (window.WK.state().exitP >= P) { s = t; break; } }
scrollTo(0, s); for (let i = 0; i < 30; i++) await raf();
const st = window.WK.state();
/* a document-space crop round the device, for CLIP=auto */
(function(){ var r = document.querySelector('.work__screen').getBoundingClientRect();
  var pad = 150;
  window.__clip = { x: Math.max(0, r.left - pad), y: scrollY + Math.max(0, r.top - pad),
                    w: Math.min(1920, r.width + 2*pad), h: r.height + 2*pad }; })();
/* A/B toggles, kept because they are how the shut was diagnosed: #nosg drops
   the two inner screen-bloom plates, #noglow the three outer room-light ones.
   The bands beside the narrowing picture going black under #nosg is what
   identified .work__sglow as what was washing over the image. */
if (/nosg/.test(location.hash))
  document.querySelectorAll('.work__sglow').forEach(n => n.style.display = 'none');
if (/noglow/.test(location.hash))
  document.querySelector('.work__glow').style.display = 'none';
const col = document.querySelector('.work');
const glow = document.querySelector('.work__glow');
const near = document.querySelector('.work__glow i.g-near');
const far  = document.querySelector('.work__glow i.g-far');
const sg   = document.querySelector('.work__sglow--far');
const cs = n => n ? getComputedStyle(n) : null;
return { e: +st.exitP.toFixed(4), a: +st.a.toFixed(4), rot: st.rot,
  shut: getComputedStyle(col).getPropertyValue('--wk-shut').trim(),
  glowOpacity: glow.style.opacity, glowVis: cs(glow).visibility,
  nearBlur: cs(near).filter, farBlur: cs(far).filter,
  bScale: cs(far.querySelector('b')).transform,
  sgFilter: cs(sg).filter, sgOpacity: cs(sg).opacity,
  picClip: document.querySelector('.work__pic').style.clipPath,
  seedVis: document.getElementById('wkSeed').style.visibility };
