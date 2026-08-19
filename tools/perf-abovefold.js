/* Which font faces does anything in the first viewport actually use? */
var vh=innerHeight,vw=innerWidth,need={};
[].slice.call(document.querySelectorAll('*')).forEach(function(e){
  var hasText=false;for(var c=0;c<e.childNodes.length;c++)
    if(e.childNodes[c].nodeType===3&&e.childNodes[c].nodeValue.trim()){hasText=true;break;}
  if(!hasText)return;
  var r=e.getBoundingClientRect();
  if(r.bottom<0||r.top>vh||r.right<0||r.left>vw||r.width===0)return;
  var cs=getComputedStyle(e);
  if(cs.visibility==='hidden'||cs.display==='none')return;
  var k=(cs.fontFamily||'').split(',')[0].replace(/['"]/g,'').trim()+' @'+cs.fontWeight;
  need[k]=(need[k]||0)+1;});
// css bytes in the blocking chain
var css=[].slice.call(document.querySelectorAll('link[rel=stylesheet]')).map(function(l){
  var e=performance.getEntriesByName(l.href)[0];
  return{href:l.href.split('/').slice(-1)[0],enc:e?e.encodedBodySize:null,
   start:e?+e.startTime.toFixed(0):null,end:e?+e.responseEnd.toFixed(0):null};});
return {viewport:vw+'x'+vh,aboveFoldFaces:need,
  stylesheets:css,blockingCssBytes:css.reduce(function(s,c){return s+(c.enc||0);},0),
  scriptTags:[].slice.call(document.querySelectorAll('script[src]')).map(function(s){
    return{src:s.src.split('/').slice(-1)[0],defer:s.defer,async:s.async};}),
  deferCount:[].slice.call(document.querySelectorAll('script[src]')).filter(function(s){return s.defer||s.async;}).length};
