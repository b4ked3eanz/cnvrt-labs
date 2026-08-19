/* Park in the band, arm the zoom, then PAUSE every animation and transition on
   the piece at #<ms>. shot.js screenshots 900ms after this returns, so a live
   capture of a 1400ms beat is impossible — freezing is the only way to see a
   given frame of it. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var at = +(location.hash.slice(1) || 700);
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var st = function () { return window.WKEXIT ? window.WKEXIT.state() : { e: 0 }; };
for (y = 10500; y <= maxY; y += 20) { window.scrollTo(0, y); await sleep(16); if (st().e >= 0.45) break; }
await sleep(60);
var anims = document.getAnimations();
anims.forEach(function (a) { try { a.pause(); a.currentTime = at; } catch (e) {} });
await sleep(120);
anims.forEach(function (a) { try { a.pause(); a.currentTime = at; } catch (e) {} });
var ex = document.getElementById('wkExit');
return JSON.stringify({ at: at, anims: anims.length,
  scale: getComputedStyle(ex).transform.match(/matrix\(([-\d.]+)/)[1],
  ghostOpacity: [].map.call(document.querySelectorAll('.wkx__ghost'), function (g) {
    return getComputedStyle(g).opacity; }) });
