/* The "!" data review buttons and their notes. */

/* ------------------------------------------------------------- data flags -- */
// Round "!" buttons for data review, defined in src/config/data-flags.js.
// Red = a value looks wrong. Orange = something to confirm or decide.

var FLAGS_ON = new URLSearchParams(location.search).get('flags') !== 'off';

/** At most one red and one orange button per variable; each lists all its notes. */
function flagsHtml(ind){
  if (!FLAGS_ON) return '';
  var all = ((window.CHI_FLAGS || {})[state.country] || []).filter(function(f){
    return f.fields.indexOf(ind.f) !== -1;
  });
  return ['error', 'suggestion'].map(function(level){
    var count = all.filter(function(f){ return f.level === level; }).length;
    if (!count) return '';
    var name = level === 'error' ? 'Possible data error' : 'Data suggestion';
    return '<button type="button" class="flag flag-' + level + '" data-field="' + esc(ind.f) +
      '" data-level="' + level + '" aria-describedby="flag-tip" aria-label="' +
      esc(name + ': ' + ind.label) + '" onclick="event.stopPropagation()">!</button>';
  }).join('');
}

// One tooltip on <body>: inside the scrolling sidebar it would be cut off.
var flagTip = document.createElement('div');
flagTip.id = 'flag-tip';
flagTip.setAttribute('role', 'tooltip');
flagTip.hidden = true;
document.body.appendChild(flagTip);

function showFlag(btn){
  var level = btn.dataset.level, field = btn.dataset.field;
  flagTip.className = 'flag-tip-' + level;
  flagTip.innerHTML =
    '<div class="flag-kind">' + (level === 'error' ? 'Possible data error' : 'To confirm or decide') +
      ' · <code>' + esc(field) + '</code></div>' +
    window.CHI_FLAGS[state.country].filter(function(f){
      return f.level === level && f.fields.indexOf(field) !== -1;
    }).map(function(f){
      return '<b>' + esc(f.title) + '</b><p>' + esc(f.detail) + '</p>';
    }).join('');
  flagTip.hidden = false;

  var b = btn.getBoundingClientRect(), gap = 8;
  var left = Math.min(b.left, window.innerWidth - flagTip.offsetWidth - gap);
  var top = b.bottom + gap;
  if (top + flagTip.offsetHeight > window.innerHeight - gap) top = b.top - flagTip.offsetHeight - gap;
  flagTip.style.left = Math.max(gap, left) + 'px';
  flagTip.style.top = Math.max(gap, top) + 'px';
}
function hideFlag(){ flagTip.hidden = true; }

['mouseover', 'focusin', 'click'].forEach(function(type){
  // Capture phase, because the button stops its click from reaching the row.
  document.addEventListener(type, function(e){
    var btn = e.target.closest && e.target.closest('.flag');
    if (btn) showFlag(btn);
    else if (type === 'click') hideFlag();
  }, true);
});
['mouseout', 'focusout'].forEach(function(type){
  document.addEventListener(type, function(e){
    if (e.target.closest && e.target.closest('.flag')) hideFlag();
  });
});
document.getElementById('sidebar-content').addEventListener('scroll', hideFlag);
