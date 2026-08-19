while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const chain = n => { const out=[]; while (n && n !== document.documentElement) {
  out.push((n.tagName||'') + (n.id ? '#'+n.id : '') + (n.className && typeof n.className==='string' ? '.'+n.className.split(' ')[0] : ''));
  n = n.parentElement; } return out.join(' < '); };
const kids = [...document.body.children];
const bodyIdx = n => { while (n && n.parentElement !== document.body) n = n.parentElement; return kids.indexOf(n); };
const st = document.querySelector('.studio__col');
const px = document.getElementById('pxenv');
return { studioCol: chain(st), studioBodyIdx: bodyIdx(st),
         pxenv: chain(px), pxBodyIdx: bodyIdx(px),
         stageChildren: [...document.querySelector('.offerings__frame').children]
            .map(n => n.className).join(' | ') };
