/* Sample every blur-bearing element through the end of work, looking for one
   whose filter/opacity jumps around rather than ramping. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var SEL = ['.work__glow', '.work__glow i', '.work__sglow', '.work__sglow--far',
           '.wcons', '.work__head', '.work__rule > div + div', '.work__screen',
           '.work__devcut', '.work__devclip', '#wkPic', '#wkWipe'];
var rows = [];
for (var y = 0; y <= 9000; y += 150) { window.scrollTo(0, y); await sleep(18); }
for (y = 9000; y <= 13600; y += 40) {
  window.scrollTo(0, y); await sleep(18);
  var r = { y: y };
  SEL.forEach(function (s) {
    var el = document.querySelector(s); if (!el) return;
    var cs = getComputedStyle(el);
    r[s] = cs.filter.replace(/\s+/g, '') + '|' + (+cs.opacity).toFixed(2) + '|' + cs.visibility[0];
  });
  rows.push(r);
}
return JSON.stringify(rows);
