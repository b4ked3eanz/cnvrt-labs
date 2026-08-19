/* Everything the page is holding after settle: decoded bitmaps (img + CSS bg),
   data: URIs generated at runtime, canvas backing stores, JS heap. */
var out={};
function px(w,h){return w*h*4/1048576;}
// 1. <img>
var imgs=[].slice.call(document.querySelectorAll('img'));
var seen={},imgMB=0;
imgs.forEach(function(i){var k=i.currentSrc||i.src;if(!k||seen[k])return;seen[k]=1;
  imgMB+=px(i.naturalWidth,i.naturalHeight);});
out.uniqueImgDecodedMB=+imgMB.toFixed(2);
out.uniqueImgCount=Object.keys(seen).length;
// 2. CSS background images — collect urls, load each to read intrinsic size
var urls={};
[].slice.call(document.querySelectorAll('*')).forEach(function(e){
  var b=getComputedStyle(e).backgroundImage;
  if(!b||b==='none')return;
  (b.match(/url\((["']?)([^"')]+)\1\)/g)||[]).forEach(function(u){
    var m=u.match(/url\((["']?)([^"')]+)\1\)/);if(!m)return;
    var s=m[2];if(s.indexOf('data:')===0){urls['DATA:'+s.length]=(urls['DATA:'+s.length]||0);return;}
    urls[new URL(s,location.href).href]=1;});});
var list=Object.keys(urls).filter(function(u){return u.indexOf('DATA:')!==0;});
var bgs=await Promise.all(list.map(function(u){return new Promise(function(res){
  var im=new Image();im.onload=function(){res({url:u.split('/').slice(-2).join('/'),
    w:im.naturalWidth,h:im.naturalHeight,mb:+px(im.naturalWidth,im.naturalHeight).toFixed(2)});};
  im.onerror=function(){res({url:u,w:0,h:0,mb:0});};im.src=u;});}));
out.cssBackgrounds=bgs.sort(function(a,b){return b.mb-a.mb;});
out.cssBgDecodedMB=+bgs.reduce(function(s,b){return s+b.mb;},0).toFixed(2);
// 3. runtime-generated data: URIs held in SVG (textreveal masks, glass maps)
var dataBytes=0,dataN=0,byTag={};
[].slice.call(document.querySelectorAll('image,feImage,use')).forEach(function(n){
  var h=n.getAttribute('href')||n.getAttributeNS('http://www.w3.org/1999/xlink','href')||'';
  if(h.indexOf('data:')===0){dataBytes+=h.length;dataN++;
    byTag[n.tagName]=(byTag[n.tagName]||0)+h.length;}});
out.svgDataURI={count:dataN,totalKB:+(dataBytes/1024).toFixed(1),byTag:Object.keys(byTag).map(function(k){
  return k+'='+(byTag[k]/1024).toFixed(1)+'KB';})};
// 4. canvases
var cv=[].slice.call(document.querySelectorAll('canvas'));
out.canvasCount=cv.length;
out.canvasBackingMB=+cv.reduce(function(s,c){return s+px(c.width,c.height);},0).toFixed(2);
// 5. heap + counts
out.heapUsedMB=performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(2):null;
out.heapLimitMB=performance.memory?+(performance.memory.jsHeapSizeLimit/1048576).toFixed(0):null;
out.domNodes=document.getElementsByTagName('*').length;
out.willChange=[].slice.call(document.querySelectorAll('*')).filter(function(e){
  var w=getComputedStyle(e).willChange;return w&&w!=='auto';}).length;
out.TOTAL_DECODED_MB=+(out.uniqueImgDecodedMB+out.cssBgDecodedMB+out.canvasBackingMB).toFixed(1);
return out;
