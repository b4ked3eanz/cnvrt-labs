var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
for (var y = 0; y <= 14000; y += 200) { window.scrollTo(0, y); await sleep(8); }
for (y = 14000; y <= 14700; y += 20) { window.scrollTo(0, y); await sleep(16); }
window.scrollTo(0, 14700); await sleep(800);

function path(el) { var p = [], n = el;
  while (n && n !== document.documentElement) {
    p.unshift(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') +
      (n.className && n.className.baseVal === undefined && typeof n.className === 'string'
        ? '.' + n.className.trim().split(/\s+/).join('.') : ''));
    n = n.parentElement; }
  return p.join(' > '); }
function info(el, tag) { if (!el) return { tag: tag, missing: true };
  var cs = getComputedStyle(el), r = el.getBoundingClientRect();
  return { tag: tag, path: path(el), z: cs.zIndex, pos: cs.position,
    op: cs.opacity, mixb: cs.mixBlendMode, iso: cs.isolation,
    tr: cs.transform === 'none' ? 'none' : 'set', filt: cs.filter,
    disp: cs.display, vis: cs.visibility,
    rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    idx: el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : -1,
    sibs: el.parentElement ? el.parentElement.children.length : 0 }; }

var stage = document.querySelector('.hero__panel, .stage, #stage');
var col   = document.getElementById('wkCol');
var out = {};
out.mask  = info(document.getElementById('pxmask'), 'pxmask');
out.seed  = info(document.getElementById('wkSeed'), 'wkSeed');
out.rig   = info(document.querySelector('.wkx__rig'), 'rig');
out.col   = info(col, 'wkCol');
out.canvas= info(document.querySelector('canvas'), 'canvas0');
out.studio= info(document.querySelector('.studio__col'), 'studioCol');
out.lens  = info(document.getElementById('wkLens'), 'wkLens');
/* every canvas on the page */
out.canvases = Array.prototype.map.call(document.querySelectorAll('canvas'), function (c, i) {
  return info(c, 'canvas' + i); });
/* who is actually on top in the middle of the screen */
out.hit = [[720,120],[720,450],[720,800]].map(function (p) {
  var e = document.elementFromPoint(p[0], p[1]);
  return { at: p, el: e ? path(e) : null }; });
/* the stage's own child order */
if (col && col.parentElement) out.stageKids = Array.prototype.map.call(
  col.parentElement.children, function (c) {
    var cs = getComputedStyle(c);
    return (c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') +
      (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/).join('.') : '')) +
      ' z=' + cs.zIndex + ' pos=' + cs.position + ' op=' + cs.opacity; });
out.colKids = col ? Array.prototype.map.call(col.children, function (c) {
    var cs = getComputedStyle(c);
    return (c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') +
      (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/).join('.') : '')) +
      ' z=' + cs.zIndex + ' pos=' + cs.position + ' tr=' + (cs.transform==='none'?'none':'set'); }) : [];
out.pxenv = typeof window.PXENV !== 'undefined' ? Object.keys(window.PXENV) : null;
return JSON.stringify(out);
