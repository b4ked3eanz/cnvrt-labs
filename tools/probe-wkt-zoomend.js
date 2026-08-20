/* park exactly at the END of the zoom, before the switch, so the uncropped
   photograph can be compared with Figma 990:3166. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relEnd = B.pinStart + (K.hold0 + (N - 1) * K.seg + K.release) * vh;
  window.scrollTo(0, Math.round(relEnd - 300));
  for (var g = 0; g < 120 && Math.abs(window.SY.y - (relEnd - 300)) > 3; g++) await sleep(16);
  var y = window.scrollY, to = Math.round(relEnd + 40);
  while (y < to) { y = Math.min(to, y + 24); window.scrollTo(0, y); await sleep(16); }
  for (var k = 0; k < 60 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);

  /* freeze at full zoom WITHOUT letting the machine switch to pricing:
     stop the rAF and post the end pose by hand. */
  window.WKT.rewind();
  await sleep(60);
  out.frozen = 'manual';
  return (function () {
    /* re-enter beat 1 state and pose the zoom at its end value */
    var col = document.getElementById('wkCol');
    col.classList.add('is-wkt-pine', 'is-wkt-zoom');
    var dev = document.getElementById('wkDev'), scr = document.getElementById('wkScreen');
    var W = col.clientWidth || 1920, H = col.clientHeight || 1080, s = window.WKT.K.zoom;
    var tx = (964.5 / 1927 * W - W / 2) * (1 - s);
    var ty = (window.WKT.K.originY / 1080 * H - window.WKT.K.devOriginY) * (1 - s);
    dev.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + s.toFixed(5) + ')';
    scr.style.setProperty('--wkt-unzoom', (1 / s).toFixed(6));
    out.state = window.WKT.state();
    out.posed = dev.style.transform;
    return out;
  })();
} catch (e) { out.threw = String(e); return out; }
