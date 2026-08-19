/* Park section 2 at the top of the viewport, let its draw-on finish, then force
   the construction to Figma's own 20% so a diff against the Figma render
   measures GEOMETRY rather than the 12% resting state we deliberately ship. */
const raf = () => new Promise(r => requestAnimationFrame(r));

const sec = document.getElementById('offerings');
window.scrollTo(0, Math.round(sec.getBoundingClientRect().top + window.scrollY));
for (let i = 0; i < 60; i++) await raf();

/* the draw runs ~2.4s; wait it out plus the settle transition */
await new Promise(r => setTimeout(r, 3600));

const st = document.createElement('style');
st.textContent = '.cons__stop--in,.cons__stop--out{stop-opacity:.2 !important}';
document.head.appendChild(st);
for (let i = 0; i < 30; i++) await raf();

const r = s => { const e = document.querySelector(s); if (!e) return null;
                 const b = e.getBoundingClientRect();
                 return [+b.x.toFixed(1), +b.y.toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)]; };
const col = document.querySelector('.offerings__col').getBoundingClientRect();

return {
  scrollY: window.scrollY,
  classes: sec.className,
  colBox:  [+col.x.toFixed(1), +col.y.toFixed(1), +col.width.toFixed(1), +col.height.toFixed(1)],
  frame:   r('.offerings__frame'),
  lede:    r('.offerings__lede'),
  head:    r('.offerings__head'),
  pill:    r('.offerings__pill'),
  note:    r('.offerings__note'),
  noteT:   r('.offerings__note-t'),
  noteB:   r('.offerings__note-b'),
  pin:     r('.offerings__pin'),
  plant:   r('.offerings__plant'),
  svg:     r('.cons'),
  paths:   document.querySelectorAll('.cons__line').length,
  crosses: document.querySelectorAll('.cons__cross').length,
  dashOffsets: [...document.querySelectorAll('.cons__line--rect,.cons__line--arc')]
                 .map(p => +parseFloat(p.style.strokeDashoffset || '0').toFixed(2)),
  fonts: {
    marmo450: document.fonts.check('450 56px "OT Marmo"'),
    marmo500: document.fonts.check('500 16px "OT Marmo"'),
    scholar:  document.fonts.check('350 32px "OT Scholar"')
  },
  headFont: getComputedStyle(document.querySelector('.offerings__head')).fontWeight,
  pillClip: getComputedStyle(document.querySelector('.offerings__pill')).clipPath.slice(0, 60)
};
