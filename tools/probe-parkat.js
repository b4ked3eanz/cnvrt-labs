var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var t = +(location.hash.slice(1) || 16700);
for (var y = 0; y <= t; y += 60) { window.scrollTo(0, y); await sleep(15); }
for (var k = 0; k < 60; k++) await sleep(30);
var seed = document.getElementById('wkSeed').getBoundingClientRect();
return JSON.stringify({ at: t, seedTop: Math.round(seed.top),
  wkx: window.WKEXIT.state(),
  floor: document.getElementById('pxmask').style.getPropertyValue('--px-floor') });
