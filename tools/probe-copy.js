/* WHY IS THE COPY NOT ON SCREEN. The mirror diff says the headline vanished
   between the property-scoping patch and the build before it. This walks
   #wkContent and reports, per node, the three things that can remove it —
   opacity, visibility, and where its box actually is — plus the text it holds,
   so the culprit is a row in a table rather than a guess. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));

scrollTo(0, 3600);
for (let i = 0; i < 150; i++) await raf();

const root = document.getElementById('wkContent');
const rows = [];
const walk = (el, d) => {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  rows.push({
    d, tag: el.tagName.toLowerCase(),
    cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '',
    op: cs.opacity, vis: cs.visibility, disp: cs.display,
    clip: cs.clipPath === 'none' ? '' : cs.clipPath.slice(0, 40),
    tf: cs.transform === 'none' ? '' : cs.transform,
    color: cs.color,
    box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    txt: (el.children.length ? '' : (el.textContent || '').trim().slice(0, 34))
  });
  if (d < 4) for (const c of el.children) walk(c, d + 1);
};
if (root) walk(root, 0);

return {
  colClasses: document.getElementById('wkCol').className,
  wkState: window.WK && window.WK.state ? window.WK.state() : null,
  contentInline: root ? root.getAttribute('style') : null,
  rows
};
