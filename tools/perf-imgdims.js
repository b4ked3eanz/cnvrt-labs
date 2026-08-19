const fs=require('fs'),path=require('path');
function dims(b){
  if(b[0]===0x89&&b[1]===0x50)return{t:'png',w:b.readUInt32BE(16),h:b.readUInt32BE(20),color:b[25],bitdepth:b[24]};
  if(b[0]===0xFF&&b[1]===0xD8){let o=2;while(o<b.length-9){if(b[o]!==0xFF){o++;continue;}
    const m=b[o+1];if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC)
      return{t:'jpg',h:b.readUInt16BE(o+5),w:b.readUInt16BE(o+7),comps:b[o+9]};
    o+=2+b.readUInt16BE(o+2);}return{t:'jpg',w:0,h:0};}
  if(b.slice(0,4).toString()==='RIFF')return{t:'webp'};
  if(b.slice(0,300).toString().indexOf('<svg')>=0)return{t:'svg'};
  return{t:'?'};
}
function walk(d,out){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
  const s=fs.statSync(p);if(s.isDirectory())walk(p,out);else out.push([p,s.size]);}return out;}
const rows=walk(process.argv[2]||'assets/img',[]);
let totMem=0;
const res=rows.map(function(r){var p=r[0],size=r[1];var b=fs.readFileSync(p);var d=dims(b);
  var mp=d.w&&d.h?(d.w*d.h/1e6):0;var mem=d.w&&d.h?(d.w*d.h*4/1048576):0;totMem+=mem;
  return{file:p.split(path.sep).join('/'),bytes:size,kb:+(size/1024).toFixed(1),w:d.w||null,h:d.h||null,
   type:d.t,mp:+mp.toFixed(2),decodedMB:+mem.toFixed(2),png_colortype:d.color,jpg_comps:d.comps};});
res.sort(function(a,b){return b.decodedMB-a.decodedMB||b.bytes-a.bytes;});
console.log(JSON.stringify({total_decoded_MB:+totMem.toFixed(1),
 total_disk_MB:+(rows.reduce(function(s,r){return s+r[1];},0)/1048576).toFixed(2),files:res},null,1));
