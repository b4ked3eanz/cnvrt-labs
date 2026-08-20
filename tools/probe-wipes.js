/* the wipes must be gone once each construction has settled, and the lines
   must still be there */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
function census(tag) {
  var out = { tag: tag };
  [['wcons', '#wkCons'], ['cons', '.cons'], ['stcons', '.stcons'], ['faqcons', '.faq__cons']]
    .forEach(function (pair) {
      var svg = document.querySelector(pair[1]);
      if (!svg) { out[pair[0]] = 'absent'; return; }
      out[pair[0]] = { masked: svg.querySelectorAll('[mask]').length,
                       maskNodes: svg.querySelectorAll('mask').length,
                       strokes: svg.querySelectorAll('path,line,circle,polyline').length,
                       settled: svg.closest('[class]') ? null : null };
    });
  return out;
}
var errs = []; addEventListener('error', function(e){errs.push(e.message);});
var rows = [];
rows.push(census('at load'));
for (var y = 0; y <= 3600; y += 60) { window.scrollTo(0, y); await sleep(14); }
await sleep(3600);                    /* the whole draw + settle */
rows.push(census('after sec2 draw'));
for (y = 3600; y <= 9200; y += 80) { window.scrollTo(0, y); await sleep(12); }
await sleep(3600);
rows.push(census('after work draw'));
for (y = 9200; y <= 17000; y += 40) { window.scrollTo(0, y); await sleep(14); }
await sleep(9000);
rows.push(census('after studio/faq'));
return JSON.stringify({ errs: errs, rows: rows });
