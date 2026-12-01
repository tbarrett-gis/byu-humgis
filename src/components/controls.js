/* What clicks and keys do: selecting, switching layers and opening sections. */

function selectRegion(fid){
  if (state.selectedId != null) setFState(state.selectedId, 'selected', false);
  state.selectedId = fid;
  setFState(fid, 'selected', true);
  applySelectionPaint();
  fitTo(geo().features[fid], 7.5);
  renderSidebar();
}

function clearSelection(){
  if (state.selectedId != null) setFState(state.selectedId, 'selected', false);
  state.selectedId = null;
  applySelectionPaint();
  fitTo(geo());
  renderSidebar();
}

/* --------------------------------------------------------------- controls -- */

function setLayer(key){
  state.layerKey = key;
  renderMap();
  renderSidebar();
}

function toggleStats(){
  state.statsOpen = !state.statsOpen;
  renderSidebar();
}

function toggleCategory(id){
  state.openCategories[id] = !state.openCategories[id];
  renderSidebar();
}

function setCountry(id){
  if (id === state.country) return;
  state.country = id;
  state.layerKey = LAYER_COMPOSITE;
  if (state.selectedId != null) setFState(state.selectedId, 'selected', false);
  state.selectedId = null;
  hoverId = null;
  applySelectionPaint();
  buildTabs();
  renderMap();
  fitTo(geo());
  renderSidebar();
}

// Enter and Space open and close categories and the summary.
document.addEventListener('keydown', function(e){
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (!e.target.matches || !e.target.matches('.cat-toggle, .summary-toggle')) return;
  e.preventDefault();
  e.target.click();
});

// Escape leaves a selected region. Without it the only way out was the back
// button, which is not where anyone looks first after zooming into a province.
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape' && e.key !== 'Esc') return;
  var t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (!flagTip.hidden){ hideFlag(); return; }
  if (state.selectedId == null) return;
  e.preventDefault();
  clearSelection();
});
