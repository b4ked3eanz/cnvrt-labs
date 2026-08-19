await new Promise(r => setTimeout(r, 2500));
const off = document.querySelector('.offerings');
return {
  loading: document.documentElement.className,
  sec2y: off ? getComputedStyle(off).getPropertyValue('--sec2-y').trim() : 'no .offerings',
  docH: document.documentElement.scrollHeight,
  vh: innerHeight,
  mods: { FOOT: typeof window.FOOT, SY: typeof window.SY, WORK_PIN: typeof window.WORK_PIN,
          STARS: typeof window.FTR_STARS, LENS: typeof window.FTR_LENS,
          THREE: typeof window.THREE, HUDFONT: typeof window.CNVRT_HUD_FONT },
  footState: window.FOOT ? window.FOOT.state() : null
};
