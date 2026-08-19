var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol'), st = document.getElementById('stCol'), fq = document.getElementById('faqCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
var ev = [], was = {};
function snap(y) {
  var s = { priced: col.classList.contains('is-priced'),
            envelope: col.classList.contains('is-enveloping'),
            studio: st.classList.contains('is-drawing') || st.classList.contains('is-settled'),
            faq: fq.classList.contains('is-drawing') || fq.classList.contains('is-settled') };
  for (var k in s) if (s[k] !== was[k]) { was[k] = s[k]; ev.push(k + '=' + s[k] + ' @' + y); }
}
snap(0);
for (var y = 0; y <= maxY; y += 60) { window.scrollTo(0, y); await sleep(18); snap(y); }
for (var k2 = 0; k2 < 40; k2++) { await sleep(30); snap(maxY); }
return JSON.stringify({ events: ev, maxY: maxY });
