while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r=>setTimeout(r,1500));
const H=document.documentElement, B=document.body;
const snap = () => ({
  htmlScrollH: H.scrollHeight, htmlClientH: H.clientHeight, htmlOffsetH: H.offsetHeight,
  bodyScrollH: B.scrollHeight, bodyOffsetH: B.offsetHeight,
  htmlCSS: getComputedStyle(H).height + ' ovf=' + getComputedStyle(H).overflow + ' ovfY=' + getComputedStyle(H).overflowY,
  bodyCSS: getComputedStyle(B).height + ' ovf=' + getComputedStyle(B).overflow + ' pos=' + getComputedStyle(B).position,
  innerH: innerHeight, scrollY: window.scrollY,
  footerBottom: (()=>{const e=document.getElementById('footer');const r=e.getBoundingClientRect();return Math.round(r.bottom+scrollY);})()
});
const a = snap();
window.scrollTo(0, 99999);
await new Promise(r=>requestAnimationFrame(r));
const after = { scrollY: window.scrollY, htmlScrollH: H.scrollHeight };
window.scrollTo(0,0);
return { before:a, afterScrollTo99999: after };
