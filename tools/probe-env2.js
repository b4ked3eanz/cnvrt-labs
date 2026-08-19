/* walk the envelope band and report where the pricing frame actually sits */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 12500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var rows = [], seen = false;
for (y = 12500; y <= maxY; y += 60) {
  window.scrollTo(0, y); await sleep(18);
  var st = window.WKEXIT.state();
  var seed = document.getElementById('wkSeed').getBoundingClientRect();
  var mask = document.getElementById('pxmask');
  var env = col.classList.contains('is-enveloping');
  if (env) seen = true;
  if (st.priced || env) rows.push({ y: y, q: st.q, shift: st.shift,
      seedTop: Math.round(seed.top), env: env,
      floor: mask ? mask.style.getPropertyValue('--px-floor') : '',
      zoom: (document.querySelector('.work__seed__img')||{style:{}}).style.getPropertyValue('--px-zoom') });
  if (seen && !env && rows.length > 3) break;
}
return JSON.stringify(rows.filter(function(r,i){return i%2===0;}).slice(0,18));
