/* Park the studio/faq seam mid-screen. Steps from 0 — the eased scroll will not
   follow a single far seek, and starting mid-page is unreliable because the
   loader may still be holding the document when the eval begins. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var st = document.getElementById('stCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var target = 16200, tries = 0;
while (tries++ < 3) {
  for (var y = 0; y <= target; y += 200) { window.scrollTo(0, y); await sleep(22); }
  for (var k = 0; k < 50; k++) await sleep(30);
  if (Math.abs(st.getBoundingClientRect().bottom - 379) < 260) break;
}
var r = st.getBoundingClientRect();
return JSON.stringify({ seamY: Math.round(r.bottom), sec2y: Math.round(window.SEC2.y),
                        tries: tries, ok: Math.abs(r.bottom - 379) < 260 });
