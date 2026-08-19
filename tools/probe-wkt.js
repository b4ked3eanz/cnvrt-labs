/* Walk Figma 990:4328's five beats and report the state machine at each. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = { log: [] };
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);

  if (!window.WKT) { out.err = 'no window.WKT'; return out; }
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relEnd = B.pinStart + (K.hold0 + (N - 1) * K.seg + K.release) * vh;
  out.pinStart = Math.round(B.pinStart);
  out.relEnd = Math.round(relEnd);

  window.scrollTo(0, Math.round(relEnd - 900));
  for (var g = 0; g < 90 && Math.abs(window.SY.y - (relEnd - 900)) > 2; g++) await sleep(16);
  out.beforeSY = Math.round(window.SY.y);
  out.phaseBefore = window.WKT.state();

  async function step(to) {
    var y = window.scrollY;
    while (y < to) { y = Math.min(to, y + 24); window.scrollTo(0, y); await sleep(16); }
    for (var k = 0; k < 60 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);
  }

  await step(Math.round(relEnd - 60));
  out.log.push('relEnd-60   ' + JSON.stringify(window.WKT.state()));
  await step(Math.round(relEnd + 40));
  out.log.push('relEnd+40   ' + JSON.stringify(window.WKT.state()));

  await sleep(250);  out.log.push('  +250ms    ' + JSON.stringify(window.WKT.state()));
  await sleep(500);  out.log.push('  +750ms    ' + JSON.stringify(window.WKT.state()));
  await sleep(750);  out.log.push('  +1500ms   ' + JSON.stringify(window.WKT.state()));
  await sleep(1500); out.log.push('  +3000ms   ' + JSON.stringify(window.WKT.state()));

  out.classes = document.getElementById('wkCol').className;
  out.unzoom = getComputedStyle(document.getElementById('wkScreen')).getPropertyValue('--wkt-unzoom');
  var fr = document.querySelector('.wkt__frame');
  out.frameVis = fr ? getComputedStyle(fr).visibility : 'NO FRAME';
  out.pineBoxes = [].slice.call(document.querySelectorAll('.wkt-pine')).map(function (p) {
    var r = p.getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
  });
  out.done = window.WKT.done();
  var ps = document.querySelectorAll('.wkt-pine');
  out.inline = [].slice.call(ps).map(function (e) {
    var r = e.getBoundingClientRect(), pr = e.parentNode.getBoundingClientRect();
    return { where: e.parentNode.className,
             styleLeft: e.style.left, styleTop: e.style.top,
             rect: [+r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)],
             parentRect: [+pr.left.toFixed(1), +pr.top.toFixed(1), +pr.width.toFixed(1), +pr.height.toFixed(1)],
             xform: getComputedStyle(e).transform };
  });
  out.colBox = (function () { var r = document.getElementById('wkCol').getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })();
} catch (e) {
  out.threw = String(e);
  out.where = (e && e.stack ? e.stack.split('\n').slice(1, 3).join(' | ') : '');
}
return out;
