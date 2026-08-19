const ids = [...document.querySelectorAll('[id^="st-m"], [id^="st-f"]')].map(e => e.id);
const t = [...document.querySelectorAll('.studio__head, .studio__note, .studio__line')];
const dup = ids.filter(i => document.querySelectorAll('[id="' + i + '"]').length > 1);
return {
  hasTRST: !!window.TRST,
  maskIds: ids,
  masked: t.map(e => (getComputedStyle(e).mask || getComputedStyle(e).webkitMask || '').slice(0, 40)),
  collision: dup,
  /* section 2's must be untouched */
  tr2: [...document.querySelectorAll('[id^="tr-m"]')].length,
  tr3: [...document.querySelectorAll('[id^="tr3-m"]')].length,
};
