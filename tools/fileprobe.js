return (() => {
  const cs = el => getComputedStyle(el);
  return {
    fontsLoaded: [...document.fonts].map(f => `${f.family}|${f.weight}|${f.status}`),
    marmoActive: cs(document.querySelector('.headline .line')).fontFamily,
    bgComplete: document.querySelector('.hero__bg img').complete,
    logosComplete: [...document.querySelectorAll('.logostrip__row img')].every(i => i.complete && i.naturalWidth > 0),
    markComplete: document.querySelector('.headline .mark').complete,
    clipApplied: !!document.querySelector('.card--top').style.clipPath,
    docHeight: document.documentElement.scrollHeight,
    viewport: innerHeight,
    sections: document.querySelectorAll('section').length
  };
})()
