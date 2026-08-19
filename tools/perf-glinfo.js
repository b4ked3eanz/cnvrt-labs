var g=document.createElement('canvas').getContext('webgl2')||document.createElement('canvas').getContext('webgl');
var out={};
if(g){var d=g.getExtension('WEBGL_debug_renderer_info');
 out.vendor=d?g.getParameter(d.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR);
 out.renderer=d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER);
 out.version=g.getParameter(g.VERSION);
 out.maxTex=g.getParameter(g.MAX_TEXTURE_SIZE);}
out.dpr=devicePixelRatio;
// count live canvases and their pixel budgets (GPU memory)
out.canvases=[].slice.call(document.querySelectorAll('canvas')).map(function(c){
 return{id:c.id||c.className||'(anon)',w:c.width,h:c.height,
  cssW:c.clientWidth,cssH:c.clientHeight,
  bufMB:+((c.width*c.height*4)/1048576).toFixed(2)};});
out.canvasTotalMB=+out.canvases.reduce(function(s,c){return s+c.bufMB;},0).toFixed(2);
// images in the DOM: intrinsic vs largest rendered
out.imgs=[].slice.call(document.querySelectorAll('img')).map(function(i){
 var r=i.getBoundingClientRect();
 return{src:i.currentSrc.split('/').slice(-2).join('/'),nw:i.naturalWidth,nh:i.naturalHeight,
  rw:+r.width.toFixed(0),rh:+r.height.toFixed(0),
  decodedMB:+((i.naturalWidth*i.naturalHeight*4)/1048576).toFixed(2)};});
out.imgDecodedTotalMB=+out.imgs.reduce(function(s,i){return s+i.decodedMB;},0).toFixed(2);
out.heapMB=performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(2):null;
out.svgFilters=document.querySelectorAll('svg filter').length;
out.feImages=document.querySelectorAll('feImage').length;
out.feDisplacement=document.querySelectorAll('feDisplacementMap').length;
// data: URL blobs held in SVG filters (glass.js displacement maps) — GPU+heap cost
var dat=0,n=0;[].slice.call(document.querySelectorAll('feImage')).forEach(function(f){
 var h=f.getAttribute('href')||f.getAttribute('xlink:href')||'';if(h.indexOf('data:')===0){dat+=h.length;n++;}});
out.feImageDataURI={count:n,totalKB:+(dat/1024).toFixed(1)};
return out;
