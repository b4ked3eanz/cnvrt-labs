/* park at the scroll in location.hash, stepping so the eased scroll tracks */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var target = +(location.hash.slice(1) || 13800);
for (var y = 0; y <= target; y += 120) { window.scrollTo(0, y); await sleep(22); }
for (var k = 0; k < 90; k++) await sleep(30);
var col = document.getElementById('wkCol'), ex = document.getElementById('wkExit');
return JSON.stringify({ at: target,
  zoom: ex.classList.contains('is-zoom'), priced: col.classList.contains('is-priced'),
  pops: [].slice.call(document.querySelectorAll('.price__card')).map(function(c){return c.classList.contains('is-pop')?1:0;}).join(''),
  plateCut: (document.querySelector('.wkx__plate')||{style:{}}).style.clipPath });
