/* WHEN does each construction fire? Records the transition, not a sample.

   scroll.js eases SY, so seeking to a far y and sleeping measures a stage that
   has not arrived — two earlier probes did that and disagreed with each other.
   This advances in 80px steps at ~32ms, which is roughly a real wheel, and the
   ease tracks it. */
var st = document.getElementById('stCol');
var fq = document.getElementById('faqCol');
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function drawing(el) { return el.classList.contains('is-drawing') || el.classList.contains('is-settled'); }

var ev = [], stWas = false, fqWas = false, trail = [];
for (var y = 11000; y <= 19100; y += 80) {
  window.scrollTo(0, y);
  await sleep(32);
  var s = drawing(st), f = drawing(fq);
  if (s !== stWas) { stWas = s; ev.push({ what: 'studio ' + (s ? 'DRAW' : 'rewind'), y: y,
                                          sec2y: Math.round(window.SEC2.y),
                                          stTop: Math.round(st.getBoundingClientRect().top),
                                          fqTop: Math.round(fq.getBoundingClientRect().top) }); }
  if (f !== fqWas) { fqWas = f; ev.push({ what: 'faq    ' + (f ? 'DRAW' : 'rewind'), y: y,
                                          sec2y: Math.round(window.SEC2.y),
                                          stTop: Math.round(st.getBoundingClientRect().top),
                                          fqTop: Math.round(fq.getBoundingClientRect().top) }); }
  if (y % 800 === 0) trail.push({ y: y, sec2y: Math.round(window.SEC2.y),
                                  stTop: Math.round(st.getBoundingClientRect().top) });
}
return JSON.stringify({ fin: document.documentElement.hasAttribute('data-fin'),
                        events: ev, trail: trail }, null, 1);
