/* the footer's staged beats: what is on, and when */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var col = document.getElementById('footCol');
var plus = document.querySelector('.footer__plus');
var maxY = document.documentElement.scrollHeight - innerHeight;
function snap(tag) {
  var f = window.FOOT ? window.FOOT.state() : {};
  return { tag: tag, u: +(getComputedStyle(col).getPropertyValue('--f-u') || 0),
    swap: col.classList.contains('is-swap') ? 1 : 0,
    planet: col.classList.contains('is-planet') ? 1 : 0,
    bar: col.classList.contains('is-bar') ? 1 : 0,
    plusy: plus.style.getPropertyValue('--f-plusy'),
    zonePE: getComputedStyle(document.getElementById('footZone')).pointerEvents };
}
var rows = [];
for (var y = 0; y <= maxY - 900; y += 300) { window.scrollTo(0, y); await sleep(10); }
await sleep(500); rows.push(snap('approach'));
for (y = maxY - 900; y <= maxY; y += 30) { window.scrollTo(0, y); await sleep(16); }
window.scrollTo(0, maxY);
await sleep(60);  rows.push(snap('landed+60ms'));
await sleep(400); rows.push(snap('landed+460ms'));
await sleep(500); rows.push(snap('landed+960ms'));
await sleep(900); rows.push(snap('landed+1.9s'));
/* and back up, to prove it re-arms */
for (y = maxY; y >= maxY - 2600; y -= 60) { window.scrollTo(0, y); await sleep(10); }
await sleep(500); rows.push(snap('scrolled away'));
return JSON.stringify(rows);
