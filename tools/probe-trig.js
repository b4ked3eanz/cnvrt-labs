/* Where does the settle fire now? Walk the scroll and report the first frame
   at which land() fires, plus what is on screen at that moment. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const vh = innerHeight;
const trace = [];
for (let y = secTop - 900; y <= secTop + 1800; y += 100) {
  window.scrollTo(0, Math.round(y));
  for (let i = 0; i < 30; i++) await raf();
  const t = col.getBoundingClientRect().top;
  const mt = document.querySelector('.work__monitor').getBoundingClientRect().top;
  const st = window.WK.state();
  trace.push({ dy: Math.round(y - secTop), colTop: Math.round(t), monTop: Math.round(mt),
               landed: st.landed, revealed: st.revealed,
               s: +(getComputedStyle(document.getElementById('wkDev')).transform
                    .match(/matrix\(([\d.]+)/) || [0, 1])[1] });
  if (st.landed && trace.filter(r => r.landed).length > 3) break;
}
return { vh, firstLand: trace.find(r => r.landed), trace: trace.slice(0, 22),
         scrollerColor: getComputedStyle(document.querySelector('.work__rule i')).backgroundColor };
