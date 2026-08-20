/* whole-page walk: any console error, any thrown exception, and the state at
   the far end. Errors are captured from the first byte by loader.js? no —
   hook here and re-walk; shot.js also reports Log/Runtime events. */
var errs = [];
window.addEventListener('error', function (e) { errs.push('E:' + e.message); });
var ce = console.error; console.error = function () {
  errs.push('C:' + Array.prototype.slice.call(arguments).join(' ')); ce.apply(console, arguments); };
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= maxY; y += 40) { window.scrollTo(0, y); await sleep(10); }
await sleep(600);
for (y = maxY; y >= 0; y -= 60) { window.scrollTo(0, y); await sleep(8); }
await sleep(400);
/* back at the top the beat must have handed everything back */
var seed = document.getElementById('wkSeed'), col = document.getElementById('wkCol');
var mask = document.getElementById('pxmask');
return JSON.stringify({ errs: errs.slice(0, 8), maxY: maxY,
  atTop: { seedVis: seed.style.visibility, cold: col.classList.contains('is-cold'),
           env: col.classList.contains('is-enveloping'),
           priced: col.classList.contains('is-priced'),
           floor: mask.style.getPropertyValue('--px-floor'),
           alpha: mask.style.getPropertyValue('--px-alpha'),
           wkx: window.WKEXIT ? window.WKEXIT.state() : null } });
