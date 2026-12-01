/* Safe HTML text and number formatting. */

function esc(s){
  return String(s).replace(/[&<>"']/g, function(c){
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function fmt(v, unit){
  if (v == null || !isFinite(v)) return '—';
  var s = Math.abs(v) >= 1000
    ? Math.round(v).toLocaleString('en-US')
    : (Math.round(v * 10) / 10).toLocaleString('en-US');
  return s + (unit || '');
}

/** Like fmt(), but shortens large numbers: 11.1M, 730K. */
function fmtShort(v, unit){
  if (v >= 1e6) return fmt(v / 1e6) + 'M' + (unit || '');
  if (v >= 1e4) return Math.round(v / 1e3) + 'K' + (unit || '');
  return fmt(v, unit);
}
