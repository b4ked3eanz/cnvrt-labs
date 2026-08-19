/* park mid-way through the LAST switch, where the strips are carrying it */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
var wipe = document.getElementById('wkWipe');
for (var y = 0; y <= 9500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var best = null;
for (y = 9500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  var st = window.WK.state();
  var drawn = [].filter.call(wipe.children, function (c) {
    var h = parseFloat(getComputedStyle(c).height); return h > 2; }).length;
  if (st.shown === 6 && drawn > 4 && drawn < 22) { best = { y: y, drawn: drawn, st: st.shown }; break; }
}
for (var k = 0; k < 20; k++) await sleep(30);
var drawn2 = [].filter.call(wipe.children, function (c) {
  var h = parseFloat(getComputedStyle(c).height); return h > 2; }).length;
return JSON.stringify({ best: best, strips: wipe.children.length, drawnNow: drawn2 });
