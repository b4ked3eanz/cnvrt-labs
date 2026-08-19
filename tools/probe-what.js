var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
for (y = 10500; y <= maxY; y += 20) { window.scrollTo(0, y); await sleep(16); if (col.classList.contains('is-priced')) break; }
for (var k = 0; k < 60; k++) await sleep(30);
function stack(x, yy) {
  return document.elementsFromPoint(x, yy).slice(0, 6).map(function (e) {
    var cs = getComputedStyle(e);
    return (e.id ? '#' + e.id : '') + '.' + (typeof e.className === 'string' ? e.className : e.className.baseVal)
           + ' [' + (cs.backgroundImage || 'none').slice(0, 46) + ']';
  });
}
var pic = document.getElementById('wkPic');
return JSON.stringify({
  atLeftBg: stack(80, 500),
  picRect: (function(){var r=pic.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];})(),
  screenRect: (function(){var r=document.querySelector('.work__screen').getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];})()
}, null, 1);
