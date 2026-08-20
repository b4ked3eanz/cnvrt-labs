/* Does the bar ride the viewport in step with the counter, and does it land
   on the bottom inset exactly as the document ends?
   Expected at a 1080 viewport: travel = 1080 - 20 - 29 - 20 = 1011, so the bar
   top runs 20 -> 1031 and its bottom edge 49 -> 1060 = 1080 - 20. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(500);
try { await document.fonts.ready; } catch (e) {}
await sleep(300);

var bar = document.getElementById('topnav'), pct = document.getElementById('navPct');
var H = document.documentElement.scrollHeight - innerHeight;
var rows = [], marks = [0, .25, .5, .75, 1];
var mi = 0, target = 0;

function snap(tag) {
  var r = bar.getBoundingClientRect();
  return { at: tag, sy: Math.round(SY.y),
           top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1),
           pct: pct.textContent,
           expectPct: ('00' + Math.round(Math.min(1, SY.y / H) * 100)).slice(-3) };
}
rows.push(snap('start'));
for (mi = 1; mi < marks.length; mi++) {
  target = Math.round(marks[mi] * H);
  var y = window.scrollY;
  while (y < target) { y = Math.min(target, y + 60); window.scrollTo(0, y); await sleep(16); }
  /* let the eased SY catch up */
  for (var k = 0; k < 90; k++) await sleep(16);
  rows.push(snap((marks[mi] * 100) + '%'));
}
return JSON.stringify({ vh: innerHeight, maxScroll: H,
                        travelExpected: innerHeight - 69, rows: rows });
