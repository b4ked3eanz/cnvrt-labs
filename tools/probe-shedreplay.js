/* DOES STUDIO STILL WIPE ON A SECOND PASS, now that the wipes are shed?

   shedWipes() removes the <mask> from <defs> AND the mask attribute from the
   line. work.js is safe because every replay there goes through buildCons(),
   which builds the masks from nothing. studio.js does not rebuild: reset()
   writes strokeDashoffset back onto the REVEAL paths, and after a shed those
   are detached nodes, so the write lands on nothing and the visible lines are
   already unmasked. This walks draw -> settle -> rewind -> replay and reports
   what is actually attached at each point. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var step = async function (to) {
  var y = window.scrollY;
  var d = to > y ? 20 : -20;
  while ((d > 0 && y < to) || (d < 0 && y > to)) { y += d; window.scrollTo(0, y); await sleep(16); }
  window.scrollTo(0, to); await sleep(16);
};
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);

var st = document.querySelector('.studio') || document.getElementById('studio');
var stDoc = st.getBoundingClientRect().top + window.scrollY;

function snap(tag) {
  var root = st;
  var lines  = document.querySelectorAll('.stcons__line');
  var masked = document.querySelectorAll('.stcons__line[mask]');
  var revs   = document.querySelectorAll('.stcons__reveal');
  /* a reveal that is still DRAWING has a non-zero dashoffset; one that has
     finished, or was never touched, sits at 0 */
  var offs = [];
  for (var i = 0; i < revs.length && i < 6; i++)
    offs.push(Math.round(parseFloat(getComputedStyle(revs[i]).strokeDashoffset) || 0));
  return { tag: tag, sy: Math.round(SY.y),
    drawing: root.classList.contains('is-drawing') ? 1 : 0,
    settled: root.classList.contains('is-settled') ? 1 : 0,
    lines: lines.length, masked: masked.length, revealsInDoc: revs.length, offs: offs };
}

var out = [];
/* studio's own band. its top has to be on screen for play() to fire. */
await step(Math.max(0, Math.round(stDoc - innerHeight * 0.4)));
out.push(snap('arrived'));
for (var k = 0; k < 60; k++) await sleep(100);      /* 6s: the verticals run 2540ms */
out.push(snap('settled'));

/* past it, far enough that bottom <= 0 and reset() fires */
await step(Math.round(stDoc + st.offsetHeight + innerHeight * 1.5));
await sleep(300);
out.push(snap('rewound'));

/* and back in, so play() runs a second time */
await step(Math.max(0, Math.round(stDoc - innerHeight * 0.4)));
await sleep(250);
out.push(snap('replay+250ms'));
await sleep(600);
out.push(snap('replay+850ms'));

return JSON.stringify({ stDoc: Math.round(stDoc), h: st.offsetHeight, out: out });
