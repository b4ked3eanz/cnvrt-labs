/* Paint the baked rim texture, alone, on a mid grey so its directionality is
   visible without the backdrop or the refraction confusing the read. */
const raf = () => new Promise(r => requestAnimationFrame(r));
for (let i = 0; i < 8; i++) await raf();
const url = getComputedStyle(document.documentElement).getPropertyValue('--ga-edge').trim();
const m = url.match(/url\("(.+)"\)/);
if (!m) return { error: 'no --ga-edge' };
const img = new Image();
await new Promise(r => { img.onload = r; img.src = m[1]; });
document.body.innerHTML = '';
document.body.style.cssText = 'margin:0;background:#333';
const c = document.createElement('canvas');
c.width = 600; c.height = 600;
c.style.cssText = 'position:fixed;left:0;top:0';
const cx = c.getContext('2d');
cx.fillStyle = '#222'; cx.fillRect(0, 0, 600, 600);
cx.drawImage(img, 0, 0);
document.body.appendChild(c);
for (let i = 0; i < 5; i++) await raf();
return { tex: [img.width, img.height] };
