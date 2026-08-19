/* wait the loader out — it locks scroll, so a probe that starts scrolling
   while it is up measures nothing and reports 0 */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
/* THE TEST for section 2's construction trigger.
     1. it starts EARLY  — around the documented scroll 731 at a 1080 viewport
     2. it FINISHES      — reaches is-settled
     3. it NEVER rewinds — no is-settled -> not-settled anywhere, on the way
        down, at max scroll, or on the way back up: once per session
     4. section 3 does not move — it lands where the baseline says it lands   */
const raf = () => new Promise(r => requestAnimationFrame(r));
const root  = document.querySelector('.offerings');
const wkCol = document.getElementById('wkCol') || document.querySelector('.work__col');
const drawing = () => root.classList.contains('is-drawing');
const settled = () => root.classList.contains('is-settled');
const live    = () => drawing() || settled();

let firstDraw = null, firstSettle = null, rewinds = [], everLive = false, wkFirst = null;
const maxS = document.documentElement.scrollHeight - innerHeight;

async function at(s) {
  scrollTo(0, Math.max(0, Math.min(maxS, s)));
  for (let i = 0; i < 4; i++) await raf();
  if (firstDraw === null && drawing()) firstDraw = scrollY;
  if (firstSettle === null && settled()) firstSettle = scrollY;
  if (everLive && !live()) rewinds.push(Math.round(scrollY));
  if (live()) everLive = true;
  if (wkFirst === null && wkCol &&
      (wkCol.classList.contains('is-drawing') || wkCol.classList.contains('is-settled')))
    wkFirst = scrollY;
}

for (let s = 0; s <= maxS; s += 100) await at(s);      // all the way down
for (let i = 0; i < 40; i++) await raf();             // sit at the bottom
await at(maxS);
for (let s = maxS; s >= 0; s -= 400) await at(s);     // all the way back up
for (let s = 0; s <= 2400; s += 300) await at(s);     // and down again

const st = window.WK && window.WK.state ? window.WK.state() : null;
return { vh: innerHeight, maxScroll: maxS,
         sec2FirstDrawScroll: firstDraw, sec2FirstSettleScroll: firstSettle,
         rewindCount: rewinds.length, rewindAt: rewinds.slice(0, 8),
         stillSettledAtEnd: settled(),
         sec3DrawStartScroll: wkFirst, landLog: st ? st.landLog : null };
