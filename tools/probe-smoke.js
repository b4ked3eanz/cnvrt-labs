var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  var max = document.documentElement.scrollHeight - innerHeight;
  for (var f = 0; f <= 10; f++) {
    window.scrollTo(0, Math.round(max * f / 10));
    for (var k = 0; k < 40 && Math.abs(window.SY.y - max * f / 10) > 3; k++) await sleep(16);
  }
  window.scrollTo(0, 0);
  await sleep(600);
  out.docH = document.documentElement.scrollHeight;
  out.modules = { WK: !!window.WK, SP: !!window.SP, WKT: !!window.WKT,
                  WKEXIT: !!window.WKEXIT, PXE: !!window.PXE, SY: !!window.SY };
  out.panelRows = document.querySelectorAll('.sp__lane--sharp .sp__row').length;
} catch (e) { out.threw = String(e); }
return out;
