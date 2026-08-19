const out = { typeofFactory: typeof window.makeReveal, TR: !!window.TR, TR3: !!window.TR3 };
try {
  window.makeReveal({ name: 'TRX', pfx: 'trx-', once: true,
    root: '#wkCol', col: null,
    targets: ['#wkHead', '#wkBrand', '#wkSub', '#wkDesc', '#wkDate'],
    anchor: '.work__head' });
  out.manual = !!window.TRX;
} catch (e) { out.threw = e.message + ' | ' + (e.stack || '').split('\n')[1]; }
return out;
