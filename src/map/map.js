/* The map: setup, state layers, hover and click, and camera. */

var SRC_ID = 'regions', FILL_ID = 'regions-fill', LINE_ID = 'regions-line', SELECTED_ID = 'regions-selected';

var hoverId = null;

/* ------------------------------------------------------------- basemap -- */

/* The basemap style is in src/map/basemap.js. Its world-view tiles (zooms 2-4) are very
   large, so the camera must never pass through those zooms. See fitTo(). */

/** First enabled country, read before the map is built so the initial camera
    starts on real data instead of rendering a whole globe nobody asked for. */
function firstCountryView(){
  var list = (window.CHI_CONFIG && window.CHI_CONFIG.countries) || [];
  for (var i = 0; i < list.length; i++){
    if (list[i].enabled !== false) return { center: list[i].center || [0, 0], zoom: list[i].zoom || 5 };
  }
  return { center: [0, 0], zoom: 2 };
}

var startView = firstCountryView();

var map = new maplibregl.Map({
  container: 'map',
  center: startView.center,
  zoom: startView.zoom,
  // Tiles pop in rather than cross-fading. On a slow link the fade reads as lag.
  fadeDuration: 0,
  attributionControl: false
});
map.setStyle(BASEMAP_URL, { transformStyle: buildBasemap });
map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
// MapLibre opens the credits when it first adds this class. Adding it now keeps
// them closed until someone clicks the (i) button.
document.querySelector('.maplibregl-ctrl-attrib').classList.add('maplibregl-compact');
document.querySelector('.maplibregl-ctrl-attrib').removeAttribute('open');
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

map.on('error', function(e){ console.warn('[CHI] map error', e && e.error); });

map.on('style.load', function(){
  // Globe is a MapLibre 5 projection. Applied on style.load so it survives any
  // future basemap swap. Guarded because a failure here must not block startup.
  try {
    map.setProjection({ type: 'globe' });
    map.setSky({
      'sky-color': '#A8C3DA',
      'sky-horizon-blend': 0.6,
      'horizon-color': '#F5F2EB',
      'horizon-fog-blend': 0.6,
      'fog-color': '#EBE7DD',
      'fog-ground-blend': 0.05
    });
  } catch (err){
    console.warn('[CHI] globe/sky unavailable, falling back to flat map:', err);
  }
});

var mapReady = new Promise(function(resolve){
  if (map.loaded()) return resolve();
  map.on('load', resolve);
});

var popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });

/* --------------------------------------------------------------- map paint -- */

/** Id of the first label layer, so the choropleth can be inserted beneath it. */
function labelLayerId(){
  var layers = map.getStyle().layers || [];
  for (var i = 0; i < layers.length; i++){
    if (layers[i].type === 'symbol') return layers[i].id;
  }
  return undefined;   // no labels found: append on top
}

function ensureLayers(){
  if (map.getSource(SRC_ID)) return;
  var EMPTY = { type: 'FeatureCollection', features: [] };
  map.addSource(SRC_ID, { type: 'geojson', data: EMPTY });
  var before = labelLayerId();

  map.addLayer({
    id: FILL_ID, type: 'fill', source: SRC_ID,
    paint: {
      // Colors are precomputed per feature in JS rather than expressed as a
      // MapLibre step expression, so the map and the sidebar can never disagree
      // about which class a region falls in.
      'fill-color': ['coalesce', ['get', '__color'], NO_DATA],
      // Set by applySelectionPaint(); the initial value is the no-selection case.
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.85, FILL_OPACITY]
    }
  }, 'terrain');
  map.addLayer({
    id: LINE_ID, type: 'line', source: SRC_ID,
    paint: { 'line-color': MAP_COLORS.ink, 'line-width': 0.6, 'line-opacity': 0.5 }
  }, before);

  map.addSource('outline', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'outline-line', type: 'line', source: 'outline', layout: { 'line-join': 'round' },
    paint: { 'line-color': MAP_COLORS.ink, 'line-width': 1.5 }
  }, before);

  // Its own layer on top, so neighboring states can't cover part of it.
  map.addLayer({
    id: SELECTED_ID, type: 'line', source: SRC_ID, filter: ['==', ['id'], -1],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': MAP_COLORS.navy, 'line-width': 2.5 }
  }, before);

  // One name per state. Small states' names appear as you zoom in.
  map.addSource('state-labels', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'state-names', type: 'symbol', source: 'state-labels',
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-max-width': 7,
      'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 8, 13], 'text-padding': 1
    },
    paint: { 'text-color': '#141414', 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': 1 }
  });
  wireMapEvents();
  applySelectionPaint();
}

/**
 * Selection styling: the other states fade and the selected one gets a thick
 * border from its own layer.
 */
function applySelectionPaint(){
  if (!map.getLayer(FILL_ID)) return;
  var sel = ['boolean', ['feature-state', 'selected'], false];
  var hov = ['boolean', ['feature-state', 'hover'], false];
  var has = state.selectedId != null;

  map.setPaintProperty(FILL_ID, 'fill-opacity',
    has ? ['case', sel, 0.8, hov, 0.45, 0.28]
        : ['case', hov, 0.85, FILL_OPACITY]);
  map.setPaintProperty(LINE_ID, 'line-opacity', has ? 0.3 : 0.5);
  map.setFilter(SELECTED_ID, ['==', ['id'], has ? state.selectedId : -1]);
}

function setFState(id, key, val){
  if (id == null) return;
  var o = {}; o[key] = val;
  map.setFeatureState({ source: SRC_ID, id: id }, o);
}

function wireMapEvents(){
  map.on('mousemove', FILL_ID, function(e){
    map.getCanvas().style.cursor = 'pointer';
    var f = e.features[0];
    if (hoverId !== null && hoverId !== f.id) setFState(hoverId, 'hover', false);
    hoverId = f.id;
    setFState(hoverId, 'hover', true);

    var info = layerInfo(state.layerKey);
    popup.setLngLat(e.lngLat)
         .setHTML('<b>' + esc(regionName(cfg(), f.properties)) + '</b><br>' +
                  esc(info.title) + ': ' + fmt(info.value(f.id), info.unit))
         .addTo(map);
  });

  map.on('mouseleave', FILL_ID, function(){
    map.getCanvas().style.cursor = '';
    setFState(hoverId, 'hover', false);
    hoverId = null;
    popup.remove();
  });

  map.on('click', FILL_ID, function(e){
    selectRegion(e.features[0].id);
  });
}

function renderMap(){
  var g = geo();
  var info = layerInfo(state.layerKey);
  var breaks = layerStats(state.layerKey).breaks;
  g.features.forEach(function(f){
    var v = info.value(f.id);
    f.properties.__color = hasValue(v) ? info.ramp[classOf(orient(info, v), breaks)] : NO_DATA;
  });

  ensureLayers();
  map.getSource(SRC_ID).setData(g);
  var extras = (window.CHI_MAP_EXTRAS || {})[state.country];
  if (extras){
    map.getSource('outline').setData(extras.outline);
    map.getSource('state-labels').setData(extras.labels);
  }
  // Replacing source data clears feature state, so reapply the selection.
  if (state.selectedId != null) setFState(state.selectedId, 'selected', true);
  applySelectionPaint();
}

/**
 * Move the camera to fit a GeoJSON object, with a flyover.
 *
 * Deliberately `easeTo` and not `fitBounds`/`flyTo`. MapLibre's flight curve
 * zooms OUT to frame both the start and the destination before zooming back in
 * — flying between countries passed through the world view and pulled 1.3 MB
 * planet tiles the whole way, which is what made the switch take five seconds.
 *
 * `easeTo` interpolates zoom linearly between the current and target zoom, so a
 * z6 -> z5 move never leaves the 5-6 band and requests only tiles it will
 * actually show. Same visual flyover, a fraction of the data.
 */
function fitTo(obj, maxZoom, duration){
  var b = bboxOf(obj);
  if (!b) return;

  var padding = window.innerWidth > 860 ? 40 : 24;
  var cam = map.cameraForBounds(b, { padding: padding });
  if (!cam){ map.fitBounds(b, { padding: padding, maxZoom: maxZoom || 20, duration: 0 }); return; }

  map.easeTo({
    center: cam.center,
    zoom: Math.min(cam.zoom, maxZoom || 20),
    duration: duration == null ? 900 : duration,
    essential: true      // still animates for users who prefer reduced motion off
  });
}
