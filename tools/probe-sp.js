/* Open the side panel and check it against Figma 984:2879.
   Expected numbers are all derived in assets/css/sidepanel.css's header. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
try { await document.fonts.ready; } catch (e) {}
await sleep(300);

var out = { err: [] };
out.hasWK = !!window.WK;
out.items = window.WK && window.WK.ITEMS ? window.WK.ITEMS.length : null;
out.hasSP = !!window.SP;

var btn = document.getElementById('navMenu');
var sp  = document.getElementById('sidePanel');
if (!btn) out.err.push('no #navMenu');
if (!sp)  out.err.push('no #sidePanel');
if (!btn || !sp) return out;

btn.click();
await sleep(1600);                    /* past the fade AND the whole 13-row stagger */

out.state = window.SP ? window.SP.state() : 'NO window.SP';
out.lanes = sp.querySelectorAll('.sp__lane').length;
out.rows  = sp.querySelectorAll('.sp__lane--sharp .sp__row').length;

var B = function (sel) {
  var e = sp.querySelector(sel); if (!e) { out.err.push('missing ' + sel); return null; }
  var r = e.getBoundingClientRect();
  return [+r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)];
};
out.col    = B('.sp__col');       /* want [27, 104, 444, 803] */
out.head   = B('.sp__head');      /* want [27, 104, 164, 43]  */
out.close  = B('.sp__close');     /* want [27, 111.5, 28, 28] */
out.jump   = B('.sp__jump');      /* want [75, 104, 116, 43]  */
out.body   = B('.sp__body');      /* want [27, 171, 444, 736] */
out.ruler  = B('.sp__ruler');     /* want [27, 171, 12, 681]  */
out.marker = B('.sp__marker');    /* want left 22, 20x20      */
out.list   = B('.sp__list');      /* want [42, 171, 406, 736] */

var rows = sp.querySelectorAll('.sp__lane--sharp .sp__row');
out.first4 = [].slice.call(rows, 0, 4).map(function (r) {
  var b = r.getBoundingClientRect();
  return r.querySelector('.sp__name').textContent + ' y=' + b.top.toFixed(1) +
         ' ' + b.width.toFixed(1) + 'x' + b.height.toFixed(1);
});
out.pitch = rows.length > 1
  ? +(rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top).toFixed(1)
  : null;

var act = sp.querySelector('.sp__lane--sharp .sp__row.is-active');
if (!act) out.err.push('no active row');
else {
  var pill = act.querySelector('.sp__pill'), pb = pill.getBoundingClientRect();
  var nm = act.querySelector('.sp__name').getBoundingClientRect();
  out.active   = act.querySelector('.sp__name').textContent;
  out.pill     = [+pb.width.toFixed(1), +pb.height.toFixed(1)];
  out.nameW    = +nm.width.toFixed(1);
  out.padCheck = +(pb.width - nm.width).toFixed(1);   /* want 28 = 14 + 14 */
  out.pillClip = (getComputedStyle(pill).clipPath || '').slice(0, 34);
  out.idxText  = act.querySelector('.sp__idx').textContent;
  out.idxOpacity = getComputedStyle(act.querySelector('.sp__idx')).opacity;
}

var cs = getComputedStyle(sp.querySelector('.sp__scrim'));
out.scrimBlur = cs.backdropFilter || cs.webkitBackdropFilter;
out.scrimBg   = cs.backgroundImage.slice(0, 70);
out.softFilter = getComputedStyle(sp.querySelector('.sp__lane--soft')).filter;
out.sharpMask  = (getComputedStyle(sp.querySelector('.sp__lane--sharp')).maskImage || '').slice(0, 60);
out.laneY = getComputedStyle(sp.querySelector('.sp__list')).getPropertyValue('--sp-y');
out.font  = getComputedStyle(sp.querySelector('.sp__name')).font;
out.jumpFont = getComputedStyle(sp.querySelector('.sp__jump')).font;
return out;
