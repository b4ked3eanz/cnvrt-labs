const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
window.scrollTo(0, 4200);
for (let i = 0; i < 10; i++) await raf();
await wait(4500);                       // let the whole reveal finish first
const g = document.getElementById('ink0g');
const mode = new URLSearchParams(location.search).get('r');
if (mode) g.setAttribute('r', mode);
await wait(250);
return { requested: mode, readback: g.getAttribute('r') };
