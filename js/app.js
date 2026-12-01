/* =============================================================================
   APP — config loading, map wiring, sidebar rendering, portable-copy export.
   Depends on core-logic.js (pure scoring) and maplibre-gl.js, both loaded first.
   ============================================================================= */

/* ------------------------------------------------------------- constants -- */

// Two ramps, because the site shows two different KINDS of number.
//
// RAMP_INDEX is diverging orange -> blue and encodes a value judgement: one end
// is unhealthy, the other healthy. Orange and blue are the one hue pair that
// stays distinguishable under every common form of color vision deficiency,
// which the green-to-blue ramps common in this genre are not.
//
// RAMP_CONTEXT is a single-hue sequential wood brown and encodes magnitude
// only. Population is not "good" at one end and "bad" at the other, so painting
// it on a diverging health ramp would assert something false. Single-hue ramps
// are inherently CVD-safe, and the browns sit far enough from the index ramp's
// orange to stay legible beside it in the sidebar.
var RAMP_INDEX   = ['#B4441C', '#DE8A50', '#EDE4D6', '#6FA3C4', '#1D5A80'];
var RAMP_CONTEXT = ['#EDE5DA', '#CDB69B', '#A88A64', '#7C5F3D', '#4A3320'];

var LAYER_COMPOSITE = 'composite';

var SRC_ID = 'regions', FILL_ID = 'regions-fill', LINE_ID = 'regions-line';

/* ----------------------------------------------------------------- state -- */

var SCHEMA = null;              // resolved config: categories, countries, order

var state = {
  country: null,
  layerKey: LAYER_COMPOSITE,    // 'composite' | 'cat:<id>' | 'ind:<field>'
  data: {},                     // countryId -> GeoJSON FeatureCollection
  scores: {},                   // countryId -> [scoreRegion result] by feature id
  selectedId: null,
  openCategories: {}            // categoryId -> bool, accordion memory
};

var breaks = [];
var hoverId = null;

/* --------------------------------------------------------- boot progress -- */
// The previous build hung with no diagnostic when one of its startup promises
// never settled. Every stage now reports, and a watchdog names what is stuck.

var stages = { config: false, map: false, data: false };
function stageDone(name){
  stages[name] = true;
  console.log('[CHI] stage complete:', name, JSON.stringify(stages));
}
var watchdog = setTimeout(function(){
  var stuck = Object.keys(stages).filter(function(k){ return !stages[k]; });
  if (!stuck.length) return;
  fail('Startup stalled waiting on: ' + esc(stuck.join(', ')) +
       '. Check the browser console for the underlying error.');
}, 20000);

/** Show a terminal startup error. `html` is inserted as-is, so callers must
    escape anything that came from an exception message. */
function fail(html){
  console.error('[CHI]', html);
  var el = document.getElementById('loading');
  if (el) el.innerHTML = '<div class="load-err"><b>Could not start the map.</b><br><br>' + html + '</div>';
}

/* ------------------------------------------------------------- utilities -- */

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

function cfg(){ return SCHEMA.countries[state.country]; }
function geo(){ return state.data[state.country]; }
function scoresOf(){ return state.scores[state.country]; }

/* ------------------------------------------------------------- basemap -- */

/* -----------------------------------------------------------------------------
   BASEMAP
   -----------------------------------------------------------------------------
   Vector, not raster. A raster basemap is soft on a high-DPI screen because the
   tile is a fixed-resolution image, and there is no @2x variant of Esri's canvas
   to fix that — its labels were visibly blurry. Vector tiles re-render text at
   device resolution, so labels stay sharp at any zoom or pixel ratio.

   The earlier slowness was never "vector tiles are slow", it was one specific
   band of zooms. Measured from Asia:

       z2  1.3 MB/tile      z5  185 KB      z7   86 KB
       z3  1.1 MB/tile      z6  148 KB      z8   55 KB

   Only the world view is expensive. Every zoom this map actually uses is cheap.
   The fix was therefore to stop the camera from ever passing through z2-4 (see
   fitTo), not to abandon vector tiles.

   Switch by changing BASEMAP to another key in BASEMAPS. Nothing else changes.
   -------------------------------------------------------------------------- */

var ESRI_CANVAS = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/';

var BASEMAPS = {
  // Default. Pale and near-monochrome, so it stays out of the choropleth's way.
  'openfreemap-positron': {
    label: 'OpenFreeMap positron',
    style: 'https://tiles.openfreemap.org/styles/positron'
  },

  // Fallback with no OpenFreeMap dependency. Raster, so labels are softer, and
  // its ocean carries a lavender cast — `raster-saturation: -1` strips that out.
  'esri-light-gray': {
    label: 'Esri light gray canvas',
    style: {
      version: 8,
      sources: {
        'basemap': {
          type: 'raster', tileSize: 256, maxzoom: 16,
          attribution: 'Tiles &copy; Esri',
          tiles: [ESRI_CANVAS + 'World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}']
        },
        'basemap-labels': {
          type: 'raster', tileSize: 256, maxzoom: 16,
          tiles: [ESRI_CANVAS + 'World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}']
        }
      },
      layers: [
        { id: 'basemap', type: 'raster', source: 'basemap',
          paint: { 'raster-saturation': -1, 'raster-contrast': -0.12 } },
        { id: 'basemap-labels', type: 'raster', source: 'basemap-labels' }
      ]
    }
  }
};

var BASEMAP = 'openfreemap-positron';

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
  style: BASEMAPS[BASEMAP].style,
  center: startView.center,
  zoom: startView.zoom,
  // Tiles pop in rather than cross-fading. On a slow link the fade reads as lag.
  fadeDuration: 0,
  attributionControl: { compact: true }
});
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

/* --------------------------------------------------------------- loading -- */

/**
 * The schema arrives as a global set by config/indicators.js, which is loaded
 * as a plain <script> tag. It is deliberately NOT fetched: a browser refuses to
 * fetch() a local file from a page opened over file://, and that single request
 * was the only thing stopping index.html from working with a double-click.
 */
function loadConfig(){
  if (!window.CHI_CONFIG){
    throw new Error('config/indicators.js did not load, so there is no schema to ' +
      'read. Check that the file sits next to index.html in a config/ folder and ' +
      'that it still ends with a semicolon.');
  }
  return window.CHI_CONFIG;
}

function loadCountry(c){
  if (window.__BAKED__ && window.__BAKED__[c.id]){
    return Promise.resolve({ id: c.id, geo: window.__BAKED__[c.id], source: 'baked' });
  }
  var url = c.service + '/query?where=1%3D1&outFields=*&f=geojson' +
            '&geometryPrecision=4&maxAllowableOffset=0.003';
  return fetch(url).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status + ' from the ' + c.label + ' service');
    return r.json();
  }).then(function(g){
    if (g.error) throw new Error(c.label + ' service error: ' + JSON.stringify(g.error));
    if (!g.features || !g.features.length) throw new Error(c.label + ' service returned no features');
    return { id: c.id, geo: g, source: 'live' };
  });
}

/** Resolve domains, assign feature ids, and score every region once. */
function computeCountry(id){
  var c = SCHEMA.countries[id];
  var g = state.data[id];
  var missing = prepareCountry(c, g.features);

  state.scores[id] = [];
  g.features.forEach(function(f, i){
    f.id = i;                                   // MapLibre feature-state needs an id
    state.scores[id][i] = scoreRegion(SCHEMA, c, f.properties);
  });

  // Final rescale runs once here, after every region in the country is scored,
  // because min-max needs the whole population before it can place anyone.
  c.rawRange = normalizeComposites(state.scores[id], SCHEMA.scoring.finalNormalization);

  c.activeCategories = activeCategories(SCHEMA, c);
  if (missing.length){
    console.warn('[CHI] ' + c.label + ': fields absent from the service and excluded: ' + missing.join(', '));
    c.missingFields = missing;
  }
}

/* ------------------------------------------------- current-layer accessors -- */

function layerKind(){
  if (state.layerKey === LAYER_COMPOSITE) return 'composite';
  return state.layerKey.slice(0, 3) === 'cat' ? 'category' : 'indicator';
}
function layerId(){ return state.layerKey.slice(4); }

function currentIndicator(){
  if (layerKind() !== 'indicator') return null;
  var id = layerId();
  var all = cfg().indicators.concat(cfg().context);
  for (var i = 0; i < all.length; i++) if (all[i].f === id) return all[i];
  return null;
}

/** { raw, g } for one feature under the currently mapped variable. */
function layerValue(fid, props){
  var kind = layerKind();
  if (kind === 'composite'){
    var s = scoresOf()[fid].composite;
    return { raw: s, g: s == null ? null : s / 100, unit: '' };
  }
  if (kind === 'category'){
    var cs = scoresOf()[fid].categories[layerId()].score;
    return { raw: cs, g: cs == null ? null : cs / 100, unit: '' };
  }
  var ind = currentIndicator();
  if (!ind) return { raw: null, g: null, unit: '' };
  return {
    raw: props[ind.f],
    g: goodness(props[ind.f], ind.resolvedDomain, ind.invert),
    unit: ind.unit
  };
}

function layerTitle(){
  var kind = layerKind();
  if (kind === 'composite') return 'Community Health Index';
  if (kind === 'category') return SCHEMA.catById[layerId()].label;
  var ind = currentIndicator();
  return ind ? ind.label : 'Unknown layer';
}

/* --------------------------------------------------------------- map paint -- */

/** True when the mapped variable is a context measure rather than an index one. */
function isContextLayer(){
  var ind = currentIndicator();
  return !!(ind && ind.context);
}

/** The ramp the map and legend should currently be drawn with. */
function activeRamp(){ return isContextLayer() ? RAMP_CONTEXT : RAMP_INDEX; }

function colorFor(g){
  var ramp = activeRamp();
  if (g == null) return '#C9C4B6';
  for (var i = 0; i < breaks.length; i++) if (g <= breaks[i]) return ramp[i];
  return ramp[ramp.length - 1];
}

/**
 * Id of the first label layer, so the choropleth can be inserted beneath it.
 * Works for both basemap kinds: a raster reference layer (Esri) or the first
 * symbol layer in a vector style (OpenFreeMap).
 */
function labelLayerId(){
  var layers = map.getStyle().layers || [];
  for (var i = 0; i < layers.length; i++){
    if (layers[i].id === 'basemap-labels' || layers[i].type === 'symbol') return layers[i].id;
  }
  return undefined;   // no labels found: append on top
}

function ensureLayers(){
  if (map.getSource(SRC_ID)) return;
  map.addSource(SRC_ID, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  var before = labelLayerId();

  map.addLayer({
    id: FILL_ID, type: 'fill', source: SRC_ID,
    paint: {
      // Colors are precomputed per feature in JS rather than expressed as a
      // MapLibre step expression, so the map and the sidebar can never disagree
      // about which class a region falls in.
      'fill-color': ['coalesce', ['get', '__color'], '#C9C4B6'],
      // Set by applySelectionPaint(); the initial value is the no-selection case.
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.95, 0.82]
    }
  }, before);
  map.addLayer({
    id: LINE_ID, type: 'line', source: SRC_ID,
    paint: { 'line-color': '#FBFAF6', 'line-width': 1.2 }
  }, before);
  wireMapEvents();
  applySelectionPaint();
}

/**
 * Selection styling.
 *
 * A dark outline on the selected polygon looked broken: neighbouring provinces
 * are drawn in arbitrary order, so parts of the outline were painted over by
 * whichever polygon happened to come next, leaving it half-drawn.
 *
 * Instead the selection is shown by removing emphasis from everything else. The
 * chosen region keeps its full fill; the rest drop to a fifth of their opacity
 * and their borders nearly vanish, so they read as pale context. Nothing is
 * drawn on top of anything, so draw order stops mattering.
 */
function applySelectionPaint(){
  if (!map.getLayer(FILL_ID)) return;
  var sel = ['boolean', ['feature-state', 'selected'], false];
  var hov = ['boolean', ['feature-state', 'hover'], false];
  var has = state.selectedId != null;

  map.setPaintProperty(FILL_ID, 'fill-opacity',
    has ? ['case', sel, 0.88, 0.17]
        : ['case', hov, 0.95, 0.82]);

  map.setPaintProperty(LINE_ID, 'line-color',
    has ? ['case', sel, '#FBFAF6', 'rgba(251,250,246,0.45)'] : '#FBFAF6');

  map.setPaintProperty(LINE_ID, 'line-width',
    has ? ['case', sel, 2, 0.6]
        : ['case', hov, 2.2, 1.2]);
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

    var v = layerValue(f.id, f.properties);
    popup.setLngLat(e.lngLat)
         .setHTML('<b>' + esc(regionName(cfg(), f.properties)) + '</b><br>' +
                  esc(layerTitle()) + ': ' + fmt(v.raw, v.unit))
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

  var gv = [];
  g.features.forEach(function(f){
    var v = layerValue(f.id, f.properties).g;
    f.properties.__color = null;   // set below, after breaks are known
    if (v != null) gv.push(v);
  });
  breaks = quantileBreaks(gv, activeRamp().length);
  g.features.forEach(function(f){
    f.properties.__color = colorFor(layerValue(f.id, f.properties).g);
  });

  ensureLayers();
  map.getSource(SRC_ID).setData(g);
  // Replacing source data clears feature state, so reapply the selection.
  if (state.selectedId != null) setFState(state.selectedId, 'selected', true);
  applySelectionPaint();

  renderLegend();
}

function renderLegend(){
  var kind = layerKind();
  var ctx = isContextLayer();
  var ind = currentIndicator();
  var lo = ctx ? 'Lower' : 'Less healthy';
  var hi = ctx ? 'Higher' : 'More healthy';

  document.getElementById('legend').innerHTML =
    '<div class="lg-title">' + esc(layerTitle()) +
      (ctx ? '<span class="lg-tag">context</span>' : '') + '</div>' +
    '<div class="lg-grad" style="background:linear-gradient(90deg,' + activeRamp().join(',') + ')"></div>' +
    '<div class="lg-caption"><span>' + lo + '</span><span>' + hi + '</span></div>' +
    (ctx ? '<div class="lg-note">Magnitude only — not part of the index.</div>' : '') +
    (kind === 'composite' ? '' :
      '<button class="lg-reset" onclick="setLayer(\'' + LAYER_COMPOSITE + '\')">← Back to the index</button>');
}

/**
 * Move the camera to fit a GeoJSON object, with a flyover.
 *
 * Deliberately `easeTo` and not `fitBounds`/`flyTo`. MapLibre's flight curve
 * zooms OUT to frame both the start and the destination before zooming back in
 * — flying Guatemala to Nigeria passed through the world view and pulled 1.3 MB
 * planet tiles the whole way, which is what made the switch take five seconds.
 *
 * `easeTo` interpolates zoom linearly between the current and target zoom, so a
 * z6 -> z5 move never leaves the 5-6 band and requests only tiles it will
 * actually show. Same visual flyover, a fraction of the data.
 */
function fitTo(obj, maxZoom, duration){
  var b = bboxOf(obj);
  if (!b) return;

  var cam = map.cameraForBounds(b, { padding: 70 });
  if (!cam){ map.fitBounds(b, { padding: 70, maxZoom: maxZoom || 20, duration: 0 }); return; }

  map.easeTo({
    center: cam.center,
    zoom: Math.min(cam.zoom, maxZoom || 20),
    duration: duration == null ? 900 : duration,
    essential: true      // still animates for users who prefer reduced motion off
  });
}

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

/* ------------------------------------------------------ sidebar rendering -- */

/**
 * Position of a value on a 0-100 scale, as a percentage for CSS `left`.
 * Category and composite scores are already 0-100 so they map directly; this
 * keeps every bar in the sidebar on one shared, comparable scale.
 */
function pos100(v){ return v == null ? null : clamp01(v / 100) * 100; }

/** A gradient track with an optional national-average tick and value marker. */
function trackHtml(value, avg){
  var p = pos100(value), a = pos100(avg);
  return '<div class="track">' +
    (a != null ? '<div class="tk-avg" style="left:' + a + '%"></div>' : '') +
    (p != null ? '<div class="tk-mark" style="left:' + p + '%"></div>' : '') +
  '</div>';
}

/** National mean of a category score (or the composite) across all regions. */
function nationalMean(catId){
  return meanOf(scoresOf().map(function(s){
    return catId ? s.categories[catId].score : s.composite;
  }));
}

/** All regions' values for one category/composite, for ranking + percentiles. */
function allValues(catId){
  return scoresOf().map(function(s){
    return catId ? s.categories[catId].score : s.composite;
  }).filter(function(v){ return v != null; });
}

function isActiveLayer(key){ return state.layerKey === key; }

function renderSidebar(){
  var c = cfg();
  var sel = state.selectedId;
  var props = sel == null ? null : geo().features[sel].properties;
  var score = sel == null ? null : scoresOf()[sel];

  var html = '';

  /* --- header: either the country overview or the selected region --- */
  if (sel == null){
    html +=
      '<div class="block">' +
        '<p class="sb-eyebrow">Country overview</p>' +
        '<p class="sb-title">' + esc(c.label) + '</p>' +
        '<p class="sb-hint">Click any ' + esc(c.unitSingular) +
          ' on the map to see its score. Click any category or indicator below to map it.</p>' +
      '</div>';
  } else {
    var comp = allValues(null);
    var rank = comp.slice().sort(function(a, b){ return b - a; }).indexOf(score.composite) + 1;
    html +=
      '<button class="back-btn" onclick="clearSelection()" ' +
        'title="Return to the country overview (Esc)">' +
        '<span class="back-arrow" aria-hidden="true">‹</span>' +
        '<span>Back to ' + esc(c.label) + ' overview</span>' +
        '<kbd class="back-kbd">Esc</kbd>' +
      '</button>' +
      '<div class="block">' +
        '<p class="sb-title">' + esc(regionName(c, props)) + '</p>' +
        '<p class="sb-hint">Rank ' + rank + ' of ' + comp.length + ' ' + esc(c.unitPlural) + '</p>' +
      '</div>';
  }

  html += scoreBlockHtml(sel, score);
  html += categoriesHtml(sel, score);
  html += contextHtml(props);

  document.getElementById('sidebar-content').innerHTML = html;
}

/** The headline composite number, its bar, and the percentile sentence. */
function scoreBlockHtml(sel, score){
  var c = cfg();
  var values = allValues(null);
  var avg = meanOf(values);
  var v = sel == null ? avg : score.composite;
  var nCats = sel == null ? c.activeCategories.length : score.scoredCategories;
  var rescaled = c.rawRange && c.rawRange.applied;
  var pct = sel == null ? null : percentileOf(v, values);

  // After a min-max rescale the composite range is 0-100 by construction, so
  // reporting it would say nothing. The raw range is the informative one.
  var rangeLine = rescaled
    ? 'Rescaled 0–100 within ' + esc(c.label) + ' · raw index range ' +
      fmt(c.rawRange.min) + '–' + fmt(c.rawRange.max)
    : 'Range ' + fmt(Math.min.apply(null, values)) + '–' + fmt(Math.max.apply(null, values));

  return '<div class="block score-block' + (isActiveLayer(LAYER_COMPOSITE) ? ' on-map' : '') + '"' +
      ' onclick="setLayer(\'' + LAYER_COMPOSITE + '\')" title="Map the composite index">' +
    '<div class="sb-label">Community Health Index' +
      (isActiveLayer(LAYER_COMPOSITE) ? '<span class="chip">on map</span>' : '') + '</div>' +
    '<div class="score-value">' + fmt(v) + '</div>' +
    '<div class="sb-sub">' +
      (sel == null
        ? 'National average across ' + values.length + ' ' + esc(c.unitPlural)
        : 'Equal-weight mean of ' + nCats + ' categories' +
          (rescaled ? ' · raw score ' + fmt(score.compositeRaw) : '')) +
      ' · higher is healthier</div>' +
    trackHtml(v, sel == null ? null : avg) +
    '<div class="track-caption">' +
      (rescaled
        ? '<span>Lowest in ' + esc(c.label) + '</span><span>Highest in ' + esc(c.label) + '</span>'
        : '<span>Less healthy</span><span>More healthy</span>') +
    '</div>' +
    '<div class="sb-sub rng">' + rangeLine + '</div>' +
    (sel == null
      ? ''
      : '<div class="sb-sub">Healthier conditions than <b>' + pct + '%</b> of ' +
        esc(c.label) + ' ' + esc(c.unitPlural) + ' · national average ' + fmt(avg) + '</div>') +
  '</div>';
}

/**
 * The category accordion — the heart of the sidebar. Each row is a category
 * score with its own bar; expanding one reveals the indicators feeding it.
 * Clicking a category header maps that category; clicking an indicator row
 * maps that indicator.
 */
function categoriesHtml(sel, score){
  var c = cfg();
  var html = '<div class="block"><div class="sb-label">Index categories</div>';

  // Every category in the schema is rendered for every country, always. A
  // country with no data for one still shows the row, marked null, so the
  // shared spine stays visible and the gap is a stated fact rather than an
  // absence the reader has to notice.
  SCHEMA.categories.forEach(function(cat){
    var inCountry = c.indicators.filter(function(i){ return i.category === cat.id && !i.missing; });
    var open = !!state.openCategories[cat.id];
    var hasData = inCountry.length > 0;
    var key = 'cat:' + cat.id;

    var avg = hasData ? nationalMean(cat.id) : null;
    var v = !hasData ? null : (sel == null ? avg : score.categories[cat.id].score);
    var pct = (hasData && sel != null) ? percentileOf(v, allValues(cat.id)) : null;

    html +=
      '<div class="cat-row' + (isActiveLayer(key) ? ' on-map' : '') +
        (open ? ' open' : '') + (hasData ? '' : ' absent') + '">' +

        // The whole header strip — caret, name, value and bar — is one hit
        // target. Previously only the text row toggled, so clicking the bar
        // did nothing while the cursor still said it would.
        '<div class="cat-toggle" onclick="toggleCategory(\'' + cat.id + '\')" ' +
             'role="button" tabindex="0" aria-expanded="' + open + '">' +
          '<div class="cat-head">' +
            '<span class="cat-caret" aria-hidden="true"></span>' +
            '<span class="cat-name">' + esc(cat.label) + '</span>' +
            '<span class="cat-val">' + (hasData ? fmt(v) : 'null') + '</span>' +
          '</div>' +
          (hasData
            ? trackHtml(v, sel == null ? null : avg)
            : '<div class="track track-null"></div>') +
        '</div>' +

        (open
          ? '<div class="cat-body">' +
              '<p class="cat-note">' + esc(cat.description) + '</p>' +
              (hasData
                ? (pct != null
                    ? '<p class="cat-note">Healthier than <b>' + pct + '%</b> of ' +
                      esc(c.unitPlural) + '.</p>'
                    : '') +
                  '<button class="map-btn' + (isActiveLayer(key) ? ' active' : '') + '"' +
                    ' onclick="setLayer(\'' + key + '\')">' +
                    (isActiveLayer(key) ? '\u2713 Shown on map' : 'Show this category on the map') +
                  '</button>' +
                  indicatorsHtml(inCountry, sel)
                : '<p class="cat-empty">No indicators for this category are published for ' +
                  esc(c.label) + ' yet. The category is kept in place and scored as ' +
                  'null, so it can be filled in without restructuring the index.</p>') +
            '</div>'
          : '') +
      '</div>';
  });

  return html + '</div>';
}

/** Indicator rows inside an expanded category. */
function indicatorsHtml(list, sel){
  var g = geo();
  var props = sel == null ? null : g.features[sel].properties;

  // Group by sub-composite so shared slots are visibly shared, matching how
  // they are actually scored.
  var html = '<div class="ind-list">';
  var seenSub = {};

  list.forEach(function(ind){
    if (ind.sub && !seenSub[ind.sub]){
      seenSub[ind.sub] = true;
      html += '<p class="sub-note">The ' +
        esc(list.filter(function(i){ return i.sub === ind.sub; }).length) +
        ' indicators below are averaged together and count as one slot.</p>';
    }

    var key = 'ind:' + ind.f;
    var raw = sel == null
      ? meanOf(g.features.map(function(f){ return f.properties[ind.f]; }))
      : props[ind.f];
    var gv = goodness(raw, ind.resolvedDomain, ind.invert);
    var natRaw = meanOf(g.features.map(function(f){ return f.properties[ind.f]; }));
    var natG = goodness(natRaw, ind.resolvedDomain, ind.invert);

    html +=
      '<div class="ind-row' + (isActiveLayer(key) ? ' on-map' : '') + '"' +
        ' onclick="setLayer(\'' + key + '\')" title="Map this indicator">' +
        '<div class="ind-head">' +
          '<span class="ind-name">' + esc(ind.label) +
            (ind.invert ? ' <span class="dim">(lower is better)</span>' : '') + '</span>' +
          '<span class="ind-raw">' + fmt(raw, ind.unit) + '</span>' +
        '</div>' +
        trackHtml(gv == null ? null : gv * 100, sel == null ? null : (natG == null ? null : natG * 100)) +
        (ind.note ? '<p class="ind-note">⚑ ' + esc(ind.note) + '</p>' : '') +
      '</div>';
  });

  return html + '</div>';
}

/** Context indicators: mappable and described, but never scored. */
function contextHtml(props){
  var c = cfg();
  var list = c.context.filter(function(i){ return !i.missing; });
  if (!list.length) return '';

  var g = geo();
  var html = '<div class="block"><div class="sb-label">Context</div>' +
    '<p class="sb-hint">These describe a place rather than rank its health, so they ' +
    'are excluded from the index. They are still mappable.</p>';

  list.forEach(function(ind){
    var key = 'ind:' + ind.f;
    var raw = props ? props[ind.f] : meanOf(g.features.map(function(f){ return f.properties[ind.f]; }));
    var span = ind.resolvedDomain;
    var frac = span[1] === span[0] ? 0.5 : clamp01((raw - span[0]) / (span[1] - span[0]));

    html +=
      '<div class="ind-row ctx' + (isActiveLayer(key) ? ' on-map' : '') + '"' +
        ' onclick="setLayer(\'' + key + '\')" title="Map this indicator">' +
        '<div class="ind-head"><span class="ind-name">' + esc(ind.label) + '</span>' +
        '<span class="ind-raw">' + fmt(raw, ind.unit) + '</span></div>' +
        '<div class="track ctx-track"><div class="tk-mark" style="left:' + (frac * 100) + '%"></div></div>' +
        '<div class="track-caption"><span>' + fmt(span[0], ind.unit) + '</span>' +
        '<span>' + fmt(span[1], ind.unit) + '</span></div>' +
      '</div>';
  });

  return html + '</div>';
}

/* --------------------------------------------------------------- controls -- */

function setLayer(key){
  state.layerKey = key;
  renderMap();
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

function buildTabs(){
  var el = document.getElementById('country-tabs');
  el.innerHTML = '';
  SCHEMA.order.forEach(function(id){
    var b = document.createElement('button');
    b.textContent = SCHEMA.countries[id].label;
    b.className = id === state.country ? 'active' : '';
    b.onclick = function(){ setCountry(id); };
    el.appendChild(b);
  });
}

// Escape leaves a selected region. Without it the only way out was the back
// button, which is not where anyone looks first after zooming into a province.
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape' && e.key !== 'Esc') return;
  var t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (state.selectedId == null) return;
  e.preventDefault();
  clearSelection();
});

/* --------------------------------------------------- portable-copy export -- */
// A portable copy must survive with no server, so the exporter inlines every
// referenced asset AND bakes in both the config and the fetched GeoJSON.

// Reading the site's own assets needs fetch(), which a file:// page cannot do
// against local files. Startup does not depend on this, so the failure is
// captured here and only surfaced if someone presses the button.
var PAGE_SRC_READY = (function(){
  var clone = document.documentElement.cloneNode(true);
  var refs = [];
  Array.prototype.forEach.call(clone.querySelectorAll('link[rel="stylesheet"][href]'), function(el){
    refs.push({ el: el, url: el.getAttribute('href'), kind: 'css' });
  });
  Array.prototype.forEach.call(clone.querySelectorAll('script[src]'), function(el){
    refs.push({ el: el, url: el.getAttribute('src'), kind: 'js' });
  });

  return Promise.all(refs.map(function(r){
    return fetch(r.url).then(function(res){
      if (!res.ok) throw new Error(r.url + ' -> HTTP ' + res.status);
      return res.text();
    });
  })).then(function(bodies){
    refs.forEach(function(r, i){
      var tag = clone.ownerDocument.createElement(r.kind === 'css' ? 'style' : 'script');
      Array.prototype.forEach.call(r.el.attributes, function(a){
        if (a.name !== 'src' && a.name !== 'href' && a.name !== 'rel') tag.setAttribute(a.name, a.value);
      });
      tag.textContent = bodies[i];
      r.el.parentNode.replaceChild(tag, r.el);
    });
    return '<!DOCTYPE html>\n' + clone.outerHTML;
  });
})();
PAGE_SRC_READY.catch(function(){ /* reported by the save button, not at load */ });

document.getElementById('save-btn').onclick = function(){
  var btn = this;
  btn.disabled = true;
  PAGE_SRC_READY.then(function(pageSrc){
    // __color is a render artifact; strip it so the baked GeoJSON stays clean.
    var clean = {};
    Object.keys(state.data).forEach(function(k){
      clean[k] = JSON.parse(JSON.stringify(state.data[k]));
      clean[k].features.forEach(function(f){ delete f.properties.__color; });
    });
    // Only the GeoJSON needs baking. config/indicators.js is a <script src>, so
    // the asset inliner above has already captured the schema verbatim.
    var payload = 'window.__BAKED__=' + JSON.stringify(clean).replace(/<\//g, '<\\/') + ';';
    var blob = new Blob([pageSrc.replace('/*__BAKED_DATA__*/', payload)], { type: 'text/html' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'community_health_index_PORTABLE.html';
    a.click();
    URL.revokeObjectURL(a.href);
  }).catch(function(err){
    alert('Could not build a portable copy.\n\n' + (err && err.message || err) +
      (location.protocol === 'file:'
        ? '\n\nThe page is open over file://, and a browser will not let a file:// ' +
          'page read its own css/ and js/ files, which the export needs. Serve the ' +
          'folder over http:// and press the button there — or use the single-file ' +
          'build from build.py, which has nothing external left to read.'
        : '\n\nCheck that css/ and js/ are reachable from this URL.'));
  }).then(function(){ btn.disabled = false; });
};

/* ------------------------------------------------------------------- boot -- */

var RAW_CONFIG = null;

Promise.resolve()
  .then(function(){
    RAW_CONFIG = loadConfig();
    SCHEMA = resolveConfig(RAW_CONFIG);
    if (!SCHEMA.order.length) throw new Error('No enabled countries in config/indicators.js.');
    stageDone('config');

    return Promise.all([
      Promise.all(SCHEMA.order.map(function(id){ return loadCountry(SCHEMA.countries[id]); })),
      mapReady.then(function(){ stageDone('map'); })
    ]);
  })
  .then(function(res){
    var results = res[0];
    results.forEach(function(r){ state.data[r.id] = r.geo; });
    SCHEMA.order.forEach(computeCountry);
    stageDone('data');
    clearTimeout(watchdog);

    var status = document.getElementById('data-status');
    var live = results.some(function(r){ return r.source === 'live'; });
    status.textContent = live ? '● Live from ArcGIS Online' : '● Embedded data (portable copy)';
    status.className = live ? 'live' : 'baked';
    document.getElementById('save-btn').disabled = false;

    var missing = SCHEMA.order
      .filter(function(id){ return SCHEMA.countries[id].missingFields; })
      .map(function(id){
        return SCHEMA.countries[id].label + ': ' + SCHEMA.countries[id].missingFields.join(', ');
      });
    if (missing.length){
      var b = document.getElementById('banner');
      b.style.display = 'block';
      b.textContent = '⚑ Configured fields not found in the service, excluded from scoring — ' + missing.join(' | ');
    }

    state.country = SCHEMA.order[0];
    buildTabs();
    renderMap();
    fitTo(geo(), 20, 0);
    renderSidebar();
    var el = document.getElementById('loading');
    if (el) el.remove();
  })
  .catch(function(err){
    clearTimeout(watchdog);
    console.error('[CHI] startup failed', err);
    var msg = esc(String(err && err.message || err));
    if (navigator.onLine === false){
      msg = 'You appear to be offline. This page needs internet access to reach ' +
            'the ArcGIS Online services and the basemap tiles. A portable copy ' +
            '(“Save portable copy”) carries its own data and does not.';
    } else if (/failed to fetch|networkerror|load failed/i.test(msg)){
      msg = 'A network request was refused: <code>' + msg + '</code><br><br>' +
            (location.protocol === 'file:'
              ? 'The page is open over <code>file://</code>. The schema and code load ' +
                'fine that way, so this is most likely the ArcGIS Online services ' +
                'being unreachable — check your connection, or use a served copy.'
              : 'Check that the ArcGIS Online feature services are reachable from ' +
                'this machine; a firewall or proxy blocking services.arcgis.com ' +
                'produces exactly this error.');
    }
    fail(msg);
  });
