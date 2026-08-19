while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const kids = [...document.body.children];
const px = document.getElementById('pxenv');
const env = document.getElementById('env');
const off = document.querySelector('.offerings');
const frame = document.querySelector('.offerings__frame');
const cs = n => getComputedStyle(n);
return {
  bodyOrder: kids.map((n, i) => i + ':' + (n.id || n.className || n.tagName)).join(' | '),
  pxIdx: kids.indexOf(px), envIdx: kids.indexOf(env), offIdx: kids.indexOf(off),
  pxParent: px.parentElement.tagName + '.' + px.parentElement.className,
  pxPos: cs(px).position, pxZ: cs(px).zIndex, pxDisplay: cs(px).display,
  frameWillChange: cs(frame).willChange, frameZ: cs(frame).zIndex,
  frameStacking: cs(frame).transform !== 'none',
  bodyPos: cs(document.body).position, bodyZ: cs(document.body).zIndex,
  bodyIsolation: cs(document.body).isolation,
  studioColZ: cs(document.querySelector('.studio__col')).zIndex,
  studioColWC: cs(document.querySelector('.studio__col')).willChange,
  studioColTransform: cs(document.querySelector('.studio__col')).transform
};
