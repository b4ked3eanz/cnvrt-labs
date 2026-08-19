/* Verifies the FINHOPEFULLY fork against the four things it is supposed to do.
   Run against BOTH pages: index.html must fail 1-3 (that is the control) and
   finhopefully.html must pass all four.

     node tools/shot.js http://127.0.0.1:8811/finhopefully.html shots/fin.png tools/probe-fin.js 6000 1440 900
*/
var col = document.getElementById('wkCol');
  var dev = document.querySelector('.work__dev');
  var off = document.getElementById('offerings');
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* the posed scale, as the page actually renders it */
  function devS() {
    var v = getComputedStyle(dev).getPropertyValue('--wk-dev-s').trim();
    return v === '' ? 1 : +v;
  }
  /* how much of the work construction is still hidden: 1 = fully armed, 0 = drawn */
  function consHidden() {
    var p = document.querySelectorAll('#wkCons path, #wkCons mask path');
    var n = 0, tot = 0;
    for (var i = 0; i < p.length; i++) {
      var o = parseFloat(p[i].style.strokeDashoffset || '0');
      if (!isFinite(o)) continue;
      tot++; if (o > 0.5) n++;
    }
    return tot ? +(n / tot).toFixed(3) : null;
  }
  function log(y) {
    return { y: y,
             colTop: Math.round(col.getBoundingClientRect().top),
             devS: +devS().toFixed(4),
             scaling: dev.classList.contains('is-scaling'),
             offDrawing: off.classList.contains('is-drawing'),
             offSettled: off.classList.contains('is-settled'),
             wkDrawing: col.classList.contains('is-drawing'),
             wkSettled: col.classList.contains('is-settled'),
             consHidden: consHidden(),
             revealed: window.WK ? window.WK.state().revealed : null,
             devP: window.WK ? window.WK.state().devP : null,
             shown: window.WK ? window.WK.state().shown : null };
  }

  var out = [];
  /* the offerings trigger is ~731 at a 1080 viewport; walk across it slowly,
     then on down through the arrival and into the switching */
  var stops = [0, 400, 600, 700, 800, 900, 1100, 1500, 2000, 2600, 3200, 4000,
               5000, 6000, 7000, 8000, 9000];
  for (var i = 0; i < stops.length; i++) {
    window.scrollTo(0, stops[i]);
    await sleep(260);
    out.push(log(stops[i]));
  }
  return JSON.stringify({ fin: document.documentElement.hasAttribute('data-fin'),
                          walk: out }, null, 1);
