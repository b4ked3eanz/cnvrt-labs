var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= maxY; y += 200) { window.scrollTo(0, y); await sleep(10); }
window.scrollTo(0, maxY); await sleep(1600);
var m = document.querySelector('.footer__meta'), l = document.querySelector('.footer__links');
function fam(e){ return e ? getComputedStyle(e).fontFamily + ' | ' + getComputedStyle(e).textTransform : null; }
return JSON.stringify({ meta: fam(m), links: fam(l),
  hudText: fam(document.querySelector('.footer__hud text')),
  navA: fam(document.querySelector('.nav a')),
  loaded: Array.from(document.fonts).map(function(f){return f.family;}).filter(function(v,i,a){return a.indexOf(v)===i;}) });
