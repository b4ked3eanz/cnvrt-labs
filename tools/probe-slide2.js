var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
for (y = 10500; y <= maxY; y += 20) { window.scrollTo(0, y); await sleep(16); if (col.classList.contains('is-priced')) break; }
for (var k = 0; k < 60; k++) await sleep(30);
var pic = document.getElementById('wkPic');
var vis = [].filter.call(pic.children, function (d) { return getComputedStyle(d).visibility === 'visible'; });
return JSON.stringify({
  visibleCount: vis.length,
  visible: vis.map(function (d) { return { idx: [].indexOf.call(pic.children, d),
                                           bg: getComputedStyle(d).backgroundImage }; }),
  wkState: window.WK ? window.WK.state() : null
}, null, 1);
