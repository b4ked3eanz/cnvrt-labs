var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var want = +(location.hash.slice(1) || 0.4);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 12000; y += 120) { window.scrollTo(0, y); await sleep(20); }
var hit = null;
for (y = 12000; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  var s = window.WK.state();
  if ((s.envP || 0) >= want) { hit = { y: y, envP: s.envP }; break; }
}
for (var k = 0; k < 30; k++) await sleep(30);
function r(sel){var e=document.querySelector(sel); if(!e) return null; var b=e.getBoundingClientRect();
  return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)];}
var mask=document.getElementById('pxmask');
return JSON.stringify({ hit: hit, wk: window.WK.state(), wkx: window.WKEXIT.state(),
  rig: r('.wkx__rig'), seed: r('#wkSeed'), img: r('.work__seed__img'),
  lens: r('#wkLens'), mask: mask?r('#pxmask'):null,
  pxFloor: mask?mask.style.getPropertyValue('--px-floor'):null,
  pxAlpha: mask?mask.style.getPropertyValue('--px-alpha'):null,
  pxZoom: (document.querySelector('.work__seed__img')||{style:{}}).style.getPropertyValue('--px-zoom'),
  lensT: r('#wkLens') && getComputedStyle(document.getElementById('wkLens')).transform });
