/* Does Chrome interpolate `filter: none` -> `drop-shadow(...)`, or is it the
   hard cut offerings.css and work.css both claim it is? */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var box = document.createElement('div');
box.style.cssText = 'position:fixed;left:-9999px;width:100px;height:100px;' +
                    'background:#fff;filter:none;transition:filter 800ms linear';
document.body.appendChild(box);
void box.getBoundingClientRect().width;
var samples = [];
samples.push({ t: 0, f: getComputedStyle(box).filter });
box.style.filter = 'drop-shadow(0px 0px 6px rgba(255,255,255,0.7))';
for (var i = 1; i <= 4; i++) { await sleep(160); samples.push({ t: i * 160, f: getComputedStyle(box).filter }); }
await sleep(400);
samples.push({ t: 'end', f: getComputedStyle(box).filter });
/* and the control: the zero-strength base the files actually ship */
var box2 = document.createElement('div');
box2.style.cssText = 'position:fixed;left:-9999px;width:100px;height:100px;background:#fff;' +
  'filter:drop-shadow(0px 0px 0px rgba(255,255,255,0));transition:filter 800ms linear';
document.body.appendChild(box2);
void box2.getBoundingClientRect().width;
var s2 = [];
box2.style.filter = 'drop-shadow(0px 0px 6px rgba(255,255,255,0.7))';
for (i = 1; i <= 3; i++) { await sleep(200); s2.push({ t: i * 200, f: getComputedStyle(box2).filter }); }
box.remove(); box2.remove();
return JSON.stringify({ fromNone: samples, fromZero: s2 }, null, 1);
