// ---------- portable-copy source builder ----------
// This file is now served as part of a normal multi-file web structure, so a raw
// outerHTML snapshot would reference css/ and js/ instead of containing them.
// We clone the pristine DOM up front (before Leaflet mutates it), then re-inline
// every external asset so "Save portable copy" still emits a single, standalone file.
var PAGE_SRC = null;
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
      // Preserve any non-src attributes (e.g. id="core-logic").
      Array.prototype.forEach.call(r.el.attributes, function(a){
        if (a.name !== 'src' && a.name !== 'href' && a.name !== 'rel') tag.setAttribute(a.name, a.value);
      });
      tag.textContent = bodies[i];
      r.el.parentNode.replaceChild(tag, r.el);
    });
    PAGE_SRC = '<!DOCTYPE html>\n' + clone.outerHTML;
    return PAGE_SRC;
  });
})();

var COLORS = ['#3F6C99', '#8FB6D9', '#D7E6D2', '#7CBF8C', '#2A7A4F'];
var COMPOSITE_KEY = '__composite__';

var state = {
  country: 'guatemala',
  layerKey: COMPOSITE_KEY,
  data: {},            // countryKey -> geojson
  stats: {},           // countryKey -> { scores: [], byName: {} }
  selectedName: null
};

var map = L.map('map', { zoomControl: true }).setView([13, -40], 3);
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; OpenStreetMap contributors &copy; CARTO', maxZoom: 19
}).addTo(map);

var geojsonLayer = null, selectedLayer = null, legendCtl = null;

// ---------- data loading (baked-in first, live fetch fallback) ----------
function loadCountry(key){
  var cfg = COUNTRIES[key];
  if (window.__BAKED__ && window.__BAKED__[key]){
    return Promise.resolve({ geo: window.__BAKED__[key], source: 'baked' });
  }
  var url = cfg.service + '/query?where=1%3D1&outFields=*&f=geojson&geometryPrecision=4&maxAllowableOffset=0.003';
  return fetch(url).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status + ' from ' + cfg.label + ' service');
    return r.json();
  }).then(function(geo){
    if (geo.error) throw new Error(cfg.label + ' service error: ' + JSON.stringify(geo.error));
    if (!geo.features || !geo.features.length) throw new Error(cfg.label + ' service returned no features');
    return { geo: geo, source: 'live' };
  });
}

function computeStats(key){
  var cfg = COUNTRIES[key];
  var geo = state.data[key];
  var missing = prepareCountry(cfg, geo.features);
  geo.features.forEach(function(f){
    f.properties[COMPOSITE_KEY] = compositeScore(cfg, f.properties);
  });
  if (missing.length){
    var b = document.getElementById('banner');
    b.style.display = 'block';
    b.textContent = '⚠ ' + cfg.label + ': ' + missing.length + ' configured field(s) not found in the service and excluded from the composite: ' + missing.join(', ');
  }
}

// ---------- per-layer helpers ----------
function currentIndicator(){
  if (state.layerKey === COMPOSITE_KEY) return null;
  return COUNTRIES[state.country].indicators.find(function(i){ return i.f === state.layerKey; }) || null;
}
// goodness value used for coloring & bars (composite is already 0-100 goodness)
function layerGoodness(props){
  if (state.layerKey === COMPOSITE_KEY){
    var s = props[COMPOSITE_KEY];
    return s == null ? null : s / 100;
  }
  var ind = currentIndicator();
  return ind ? goodness(props[ind.f], ind.resolvedDomain, ind.dir === 'inv') : null;
}
function layerRaw(props){
  return state.layerKey === COMPOSITE_KEY ? props[COMPOSITE_KEY] : props[state.layerKey];
}

var breaks = [];
function colorFor(g){
  if (g == null) return '#cccccc';
  for (var i = 0; i < breaks.length; i++){ if (g <= breaks[i]) return COLORS[i]; }
  return COLORS[COLORS.length - 1];
}

function fmt(v, unit){
  if (v == null || !isFinite(v)) return '—';
  var s = Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : (Math.round(v * 10) / 10).toLocaleString('en-US');
  return s + (unit || '');
}

// ---------- rendering ----------
function renderMap(){
  if (geojsonLayer){ map.removeLayer(geojsonLayer); geojsonLayer = null; selectedLayer = null; }
  var cfg = COUNTRIES[state.country];
  var geo = state.data[state.country];

  var gvals = geo.features.map(function(f){ return layerGoodness(f.properties); })
                          .filter(function(v){ return v != null; });
  breaks = quantileBreaks(gvals, COLORS.length);

  geojsonLayer = L.geoJSON(geo, {
    style: function(feature){
      return { fillColor: colorFor(layerGoodness(feature.properties)), fillOpacity: 0.85, color: '#FBFAF6', weight: 1.5 };
    },
    onEachFeature: function(feature, layer){
      var name = regionName(cfg, feature.properties);
      layer.on('click', function(){ selectRegion(feature, layer); });
      layer.on('mouseover', function(){ layer.setStyle({ weight: 2.5 }); });
      layer.on('mouseout', function(){ if (layer !== selectedLayer) layer.setStyle({ weight: 1.5 }); });
      layer.bindTooltip(String(name) + ' — ' + fmt(layerRaw(feature.properties), state.layerKey === COMPOSITE_KEY ? '' : (currentIndicator() || {}).unit), { sticky: true });
      if (state.selectedName && name === state.selectedName){
        selectedLayer = layer;
        layer.setStyle({ weight: 3, color: '#C4682F' });
        layer.bringToFront();   // keep the highlighted province on top after re-render
      }
    }
  }).addTo(map);

  renderLegend();
}

function renderLegend(){
  if (legendCtl){ map.removeControl(legendCtl); }
  legendCtl = L.control({ position: 'bottomleft' });
  legendCtl.onAdd = function(){
    var div = L.DomUtil.create('div', 'legend');
    var ind = currentIndicator();
    var title = state.layerKey === COMPOSITE_KEY ? 'Composite Health Index' : ind.label + (ind.context ? ' (context)' : '');
    var lo = 'Less healthy', hi = 'More healthy';
    if (ind && ind.context){ lo = 'Lower'; hi = 'Higher'; }
    div.innerHTML =
      '<div class="title">' + title + '</div>' +
      '<div class="grad" style="background:linear-gradient(90deg,' + COLORS.join(',') + ')"></div>' +
      '<div class="caption"><span>' + lo + '</span><span>' + hi + '</span></div>';
    return div;
  };
  legendCtl.addTo(map);
}

function selectRegion(feature, layer){
  if (selectedLayer) geojsonLayer.resetStyle(selectedLayer);
  layer.setStyle({ weight: 3, color: '#C4682F' });
  layer.bringToFront();   // lift above neighbors so the whole highlight border is visible
  selectedLayer = layer;
  state.selectedName = regionName(COUNTRIES[state.country], feature.properties);
  map.fitBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 9 });
  renderSidebar(feature.properties);
}

function positionPct(value, min, max){
  if (max === min) return 50;
  return clamp01((value - min) / (max - min)) * 100;
}

function renderSidebar(props){
  var cfg = COUNTRIES[state.country];
  var geo = state.data[state.country];
  var name = regionName(cfg, props);

  var scores = geo.features.map(function(f){ return f.properties[COMPOSITE_KEY]; })
                           .filter(function(s){ return s != null; });
  var score = props[COMPOSITE_KEY];
  var mn = Math.min.apply(null, scores), mx = Math.max.apply(null, scores);
  var avg = meanOf(scores);
  var sortedDesc = scores.slice().sort(function(a,b){ return b-a; });
  var rank = sortedDesc.indexOf(score) + 1;
  var pctile = Math.round(scores.filter(function(s){ return s <= score; }).length / scores.length * 100);
  var pos = positionPct(score, mn, mx), avgPos = positionPct(avg, mn, mx);

  var html =
    '<button class="reset-btn" onclick="resetSelection()">‹ ' + cfg.label + ' overview</button>' +
    '<div class="block">' +
      '<p class="region-name">' + name + '</p>' +
      '<p class="region-rank">Rank ' + rank + ' of ' + scores.length + ' ' + cfg.unitPlural + '</p>' +
    '</div>' +
    '<div class="block">' +
      '<div class="metric-label">Composite Health Index</div>' +
      '<div class="metric-value">' + fmt(score) + '</div>' +
      '<div class="metric-sub">Equal-weight index of ' + slotCount(cfg) + ' components · higher = healthier conditions</div>' +
      '<div class="barwrap">' +
        '<div class="bar"><div class="marker" style="left:' + pos + '%"></div><div class="avg-tick" style="left:' + avgPos + '%"></div></div>' +
        '<div class="avg-label" style="left:' + avgPos + '%">Nat\u2019l avg ' + fmt(avg) + '</div>' +
      '</div>' +
      '<div class="scale-caption" style="margin-top:22px;"><span>Less healthy</span><span>More healthy</span></div>' +
      '<div class="metric-sub" style="margin-top:6px;">Healthier conditions than ' + pctile + '% of ' + cfg.label + ' ' + cfg.unitPlural + '</div>' +
    '</div>' +
    '<div class="block"><div class="metric-label">Indicator breakdown</div>' + breakdownHtml(cfg, geo, props) + '</div>';

  document.getElementById('sidebar-content').innerHTML = html;
}

function slotCount(cfg){
  var keys = {};
  cfg.indicators.forEach(function(i){ if (!i.context && !i.missing) keys[i.sub || i.f] = 1; });
  return Object.keys(keys).length;
}

function breakdownHtml(cfg, geo, props){
  var groups = [];
  var byGroup = {};
  cfg.indicators.forEach(function(ind){
    if (ind.missing) return;
    if (!byGroup[ind.group]){ byGroup[ind.group] = []; groups.push(ind.group); }
    byGroup[ind.group].push(ind);
  });
  var html = '';
  groups.forEach(function(g){
    var subNames = {};
    byGroup[g].forEach(function(i){ if (i.sub) subNames[i.sub] = 1; });
    html += '<div class="group-title">' + g + '</div>';
    if (Object.keys(subNames).length){
      html += '<div class="sub-note">Sub-composite — these count as one slot in the final score</div>';
    }
    byGroup[g].forEach(function(ind){
      var raw = props[ind.f];
      var g01 = goodness(raw, ind.resolvedDomain, ind.dir === 'inv');
      var natAvgRaw = meanOf(geo.features.map(function(f){ return f.properties[ind.f]; }));
      var natG = goodness(natAvgRaw, ind.resolvedDomain, ind.dir === 'inv');
      html +=
        '<div class="ind-row" onclick="setLayer(\'' + ind.f + '\')" title="Click to map this indicator">' +
          '<div class="ind-head"><span class="ind-name">' + ind.label + (ind.dir === 'inv' ? ' <span style="color:var(--ink-soft);font-weight:400;">(lower is better)</span>' : '') + '</span>' +
          '<span class="ind-raw">' + fmt(raw, ind.unit) + '</span></div>' +
          '<div class="ind-track">' +
            (natG != null ? '<div class="ind-avg" style="left:' + (natG*100) + '%"></div>' : '') +
            (g01 != null ? '<div class="ind-marker" style="left:' + (g01*100) + '%"></div>' : '') +
          '</div>' +
        '</div>';
    });
  });
  return html;
}

function resetSelection(){
  if (selectedLayer){ geojsonLayer.resetStyle(selectedLayer); selectedLayer = null; }
  state.selectedName = null;
  var cfg = COUNTRIES[state.country];
  var geo = state.data[state.country];
  map.fitBounds(geojsonLayer.getBounds(), { padding: [20, 20] });

  var scores = geo.features.map(function(f){ return f.properties[COMPOSITE_KEY]; })
                           .filter(function(s){ return s != null; });
  var avg = meanOf(scores), mn = Math.min.apply(null, scores), mx = Math.max.apply(null, scores);
  var ranked = geo.features.slice().sort(function(a,b){ return b.properties[COMPOSITE_KEY] - a.properties[COMPOSITE_KEY]; });
  function li(f){ return '<div class="metric-sub" style="margin-top:2px;">' + regionName(cfg, f.properties) + ' — <b>' + fmt(f.properties[COMPOSITE_KEY]) + '</b></div>'; }

  document.getElementById('sidebar-content').innerHTML =
    '<div class="block empty-state">Click any ' + cfg.unitSingular + ' to zoom in and see its Composite Health Index, its rank, and every indicator that feeds the final score. Use the dropdown above to map any single indicator.</div>' +
    '<div class="block"><div class="metric-label">National average — Composite Health Index</div>' +
      '<div class="metric-value">' + fmt(avg) + '</div>' +
      '<div class="metric-sub">Across ' + scores.length + ' ' + cfg.unitPlural + ' · range ' + fmt(mn) + '–' + fmt(mx) + '</div></div>' +
    '<div class="block"><div class="metric-label">Healthiest conditions</div>' + ranked.slice(0,3).map(li).join('') + '</div>' +
    '<div class="block"><div class="metric-label">Least healthy conditions</div>' + ranked.slice(-3).reverse().map(li).join('') + '</div>';
}

// ---------- controls ----------
function setLayer(key){
  state.layerKey = key;
  document.getElementById('layer-select').value = key;
  renderMap();
}
function setCountry(key){
  state.country = key;
  state.layerKey = COMPOSITE_KEY;
  state.selectedName = null;
  buildLayerSelect();
  buildTabs();
  renderMap();
  resetSelection();
}
function buildTabs(){
  var el = document.getElementById('country-tabs');
  el.innerHTML = '';
  Object.keys(COUNTRIES).forEach(function(k){
    var b = document.createElement('button');
    b.textContent = COUNTRIES[k].label;
    b.className = k === state.country ? 'active' : '';
    b.onclick = function(){ if (k !== state.country) setCountry(k); };
    el.appendChild(b);
  });
}
function buildLayerSelect(){
  var sel = document.getElementById('layer-select');
  sel.innerHTML = '';
  var cfg = COUNTRIES[state.country];
  var optC = document.createElement('option');
  optC.value = COMPOSITE_KEY; optC.textContent = '★ Composite Health Index';
  sel.appendChild(optC);
  var groups = {};
  cfg.indicators.forEach(function(ind){
    if (ind.missing) return;
    if (!groups[ind.group]){
      groups[ind.group] = document.createElement('optgroup');
      groups[ind.group].label = ind.group;
      sel.appendChild(groups[ind.group]);
    }
    var o = document.createElement('option');
    o.value = ind.f; o.textContent = ind.label;
    groups[ind.group].appendChild(o);
  });
  sel.value = state.layerKey;
  sel.onchange = function(){ setLayer(sel.value); };
}

// ---------- save portable copy ----------
document.getElementById('save-btn').onclick = function(){
  var btn = this;
  btn.disabled = true;
  PAGE_SRC_READY.then(function(pageSrc){
    var payload = 'window.__BAKED__=' + JSON.stringify(state.data).replace(/<\//g, '<\\/') + ';';
    var src = pageSrc.replace('/*__BAKED_DATA__*/', payload);
    var blob = new Blob([src], { type: 'text/html' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'health_index_webmap_PORTABLE.html';
    a.click();
    URL.revokeObjectURL(a.href);
  }).catch(function(err){
    alert('Could not build a portable copy: ' + (err && err.message || err) +
          '\n\nThis page must be served over http:// (e.g. `python3 -m http.server`). ' +
          'Opening index.html directly via file:// blocks the asset reads the ' +
          'portable copy needs.');
  }).then(function(){ btn.disabled = false; });
};

// ---------- boot ----------
Promise.all([loadCountry('guatemala'), loadCountry('nigeria')])
  .then(function(results){
    state.data.guatemala = results[0].geo;
    state.data.nigeria = results[1].geo;
    computeStats('guatemala');
    computeStats('nigeria');

    var srcs = [results[0].source, results[1].source];
    var status = document.getElementById('data-status');
    if (srcs.indexOf('live') !== -1){
      status.textContent = '● Live from ArcGIS Online';
      status.className = 'live';
    } else {
      status.textContent = '● Embedded data (portable copy)';
      status.className = 'baked';
    }
    document.getElementById('save-btn').disabled = false;
    document.getElementById('loading').remove();

    buildTabs();
    buildLayerSelect();
    renderMap();
    resetSelection();
  })
  .catch(function(err){
    console.error(err);
    document.getElementById('loading').innerHTML =
      '<div><b>Could not load the health data.</b><br><br>' +
      (navigator.onLine === false
        ? 'You appear to be offline. This copy needs internet to fetch the ArcGIS Online services (a portable copy with embedded data does not).'
        : 'Details: ' + String(err.message || err) + '<br><br>Check the browser console (F12) for more.') +
      '</div>';
  });
