var cv = document.getElementById('env');
return JSON.stringify({
  fin: document.documentElement.hasAttribute('data-fin'),
  css: [cv.clientWidth, cv.clientHeight],
  backing: [cv.width, cv.height],
  mpx: +((cv.width * cv.height) / 1e6).toFixed(3),
  dpr: window.devicePixelRatio
});
