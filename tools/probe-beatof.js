var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var b = window.WK_BEAT ? window.WK_BEAT() : null;
return JSON.stringify({ beat: b, maxY: document.documentElement.scrollHeight - innerHeight,
  open: b ? Math.round(b.pinStart + b.held) : null,
  close: b ? Math.round(b.pinStart + b.held + b.len) : null });
