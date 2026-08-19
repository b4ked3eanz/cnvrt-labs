while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const out=[]; let e=document.getElementById('footCol');
while(e && e!==document.documentElement){
  const cs=getComputedStyle(e);
  out.push({tag:e.tagName, id:e.id||null, cls:e.className||null,
            pos:cs.position, overflow:cs.overflow, transform:cs.transform.slice(0,40),
            w:cs.width, h:cs.height, isolation:cs.isolation, zIndex:cs.zIndex});
  e=e.parentElement;
}
return out;
