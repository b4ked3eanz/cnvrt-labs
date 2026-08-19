while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const max=document.documentElement.scrollHeight-innerHeight;
const foot=document.getElementById('footCol'), faq=document.querySelector('.faq__col')||document.querySelector('.faq');
const rows=[];
for(let s=0;s<=max;s+=200){ scrollTo(0,s); await raf();
  rows.push([s, Math.round(foot?foot.getBoundingClientRect().top:NaN), Math.round(faq?faq.getBoundingClientRect().top:NaN)]);
}
return {max, vh:innerHeight, docH:document.documentElement.scrollHeight,
        faqEnters: rows.filter(r=>r[2]<innerHeight&&r[2]>-1080).map(r=>r[0]).slice(0,1),
        faqBand:[ (rows.find(r=>r[2]<innerHeight)||[])[0], (rows.filter(r=>r[2]>-1080).pop()||[])[0] ],
        footBand:[ (rows.find(r=>r[1]<innerHeight)||[])[0], max ],
        sample: rows.filter((r,i)=>i%8===0)};
