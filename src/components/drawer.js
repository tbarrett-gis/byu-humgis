/* Puts the drawer together. */

/* ------------------------------------------------------ sidebar rendering -- */

function renderSidebar(){
  hideFlag();
  // Rebuilding the sidebar drops keyboard focus, so remember where it was.
  var focusKey = document.activeElement && document.activeElement.getAttribute('data-focus');
  var c = cfg();
  var sel = state.selectedId;
  var props = sel == null ? null : geo().features[sel].properties;
  var score = sel == null ? null : scoresOf()[sel];

  var html = '';

  /* --- header: either the country overview or the selected region --- */
  if (sel == null){
    html +=
      '<div class="block">' +
        '<h2 class="sb-title">' + esc(c.label) + '</h2>' +
        '<p class="sb-hint">Select a ' + esc(c.unitSingular) + ', category or variable to explore.</p>' +
      '</div>';
  } else {
    html +=
      '<button class="back-btn" onclick="clearSelection()" ' +
        'title="Return to the country overview (Esc)">' +
        '<span class="back-arrow" aria-hidden="true">‹</span>' +
        '<span>Back to ' + esc(c.label) + ' overview</span>' +
        '<kbd class="back-kbd">Esc</kbd>' +
      '</button>' +
      '<div class="block">' +
        '<h2 class="sb-title">' + esc(regionName(c, props)) + '</h2>' +
      '</div>';
  }

  html += summaryHtml(sel);
  html += categoriesHtml(sel, score);
  html += contextHtml(props);

  document.getElementById('sidebar-content').innerHTML = html;
  if (focusKey){
    var again = document.querySelector('[data-focus="' + focusKey + '"]');
    if (again) again.focus({ preventScroll: true });
  }
}
