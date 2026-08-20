/* Beat 1: does work.js's own scroller + band wipe run into the seventh slide? */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = { steps: [] };
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relLen = K.release * vh;
  var relStart = B.pinStart + (K.hold0 + (N - 1) * K.seg) * vh;
  out.slides = document.querySelectorAll('#wkPic .work__slide').length;
  var ps = document.querySelector('.wkt__slide');
  out.pineSlide = ps ? getComputedStyle(ps).backgroundSize + ' @ ' + getComputedStyle(ps).backgroundPosition : 'MISSING';

  window.scrollTo(0, Math.round(relStart - 600));
  for (var g = 0; g < 120 && Math.abs(window.SY.y - (relStart - 600)) > 3; g++) await sleep(16);
  async function step(to) {
    var y = window.scrollY;
    while (y < to) { y = Math.min(to, y + 24); window.scrollTo(0, y); await sleep(16); }
    for (var k = 0; k < 60 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);
  }
  function snap(tag) {
    var strips = document.querySelectorAll('#wkWipe i');
    var f = [].slice.call(strips, 0, 26).map(function (e) { return +(e.style.getPropertyValue('--f') || 0); });
    var open = f.filter(function (v) { return v > 0.01; }).length;
    var vis = [].slice.call(document.querySelectorAll('#wkPic .work__slide'))
      .map(function (e, n) { return e.style.visibility === 'visible' ? n : -1; })
      .filter(function (n) { return n >= 0; });
    var scr = document.getElementById('wkScr');
    out.steps.push(tag + '  stripsOpen=' + open + '/26  baseSlide=' + JSON.stringify(vis) +
      '  scrY=' + Math.round(scr.getBoundingClientRect().top));
  }
  for (var f = 0; f <= 10; f++) {
    await step(Math.round(relStart + relLen * f / 10));
    snap('relP ' + (f / 10).toFixed(1));
  }
  out.wktAfter = window.WKT.state().names;
} catch (e) { out.threw = String(e); out.at = (e.stack||'').split('\n')[1]; }
return out;
