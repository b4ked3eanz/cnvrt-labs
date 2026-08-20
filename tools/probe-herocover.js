/* From what scroll is the fixed hero panel completely covered? Everything above
   that point it must keep painting; below it, it is 1.51 Mpx of masked grid and
   a 16.8px backdrop-filter for nothing. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var hero = document.querySelector('.hero__panel');
var frame = document.querySelector('.offerings__frame');
var col2 = document.querySelector('.offerings__col');
var rows = [];
for (var y = 0; y <= 5200; y += 40) {
  window.scrollTo(0, y); await sleep(15);
  if (y % 200) continue;
  var h = hero.getBoundingClientRect(), c = col2.getBoundingClientRect();
  /* does panel 1 of the stage cover the whole viewport? */
  rows.push({ y: y, sy: Math.round(SY.y),
    heroTop: Math.round(h.top), heroBot: Math.round(h.bottom),
    col2Top: Math.round(c.top), col2Bot: Math.round(c.bottom),
    covers: (c.top <= 0 && c.bottom >= innerHeight) ? 1 : 0,
    sec2y: Math.round(parseFloat(getComputedStyle(frame).getPropertyValue('--sec2-y')) || 0) });
}
return JSON.stringify(rows);
