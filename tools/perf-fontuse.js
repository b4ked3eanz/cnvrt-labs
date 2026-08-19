/* Which @font-face faces does the page actually paint with? */
var tally={},N=0;
var all=document.querySelectorAll('*');
for(var i=0;i<all.length;i++){var e=all[i];
  if(!e.textContent||!e.textContent.trim())continue;
  // only elements with direct text
  var hasText=false;for(var c=0;c<e.childNodes.length;c++)
    if(e.childNodes[c].nodeType===3&&e.childNodes[c].nodeValue.trim()){hasText=true;break;}
  if(!hasText)continue;
  var cs=getComputedStyle(e);
  var fam=(cs.fontFamily||'').split(',')[0].replace(/['"]/g,'').trim();
  var w=cs.fontWeight;var k=fam+' @'+w;
  tally[k]=(tally[k]||0)+1;N++;}
// canvas-drawn text (work.js/footer hud) uses ctx.font — scan JS-set fonts too
var faces=[];document.fonts.forEach(function(f){faces.push({family:f.family,weight:f.weight,
  status:f.status,display:f.display});});
// does the page ever need each declared face?
var checks={};faces.forEach(function(f){
  checks[f.family+' @'+f.weight]=document.fonts.check(f.weight+' 16px "'+f.family+'"');});
return {elementsWithText:N,usedFamilyWeight:tally,declaredFaces:faces,
        fontsReady:document.fonts.status,
        loadedFaceCount:faces.filter(function(f){return f.status==='loaded';}).length};
