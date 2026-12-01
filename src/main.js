/* Startup: loads the config and data, then draws the page. Runs last. */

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

/* --------------------------------------------------------------- loading -- */

/** The schema, flags and data are plain <script> globals, so nothing is fetched. */
function loadConfig(){
  if (!window.CHI_CONFIG){
    throw new Error('src/config/indicators.js did not load. Check the file for a typo.');
  }
  return window.CHI_CONFIG;
}

function loadCountry(c){
  var g = window.CHI_DATA && window.CHI_DATA[c.id];
  if (!g || !g.features || !g.features.length){
    throw new Error('data/' + c.id + '.js did not load. Run scripts/build_data.py to rebuild it.');
  }
  return g;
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
    console.warn('[CHI] ' + c.label + ': columns missing from the data and excluded: ' + missing.join(', '));
    c.missingFields = missing;
  }
}

/* ------------------------------------------------------------------- boot -- */

Promise.resolve()
  .then(function(){
    SCHEMA = resolveConfig(loadConfig());
    if (!SCHEMA.order.length) throw new Error('No enabled countries in src/config/indicators.js.');
    stageDone('config');

    SCHEMA.order.forEach(function(id){
      state.data[id] = loadCountry(SCHEMA.countries[id]);
      computeCountry(id);
    });
    stageDone('data');

    return mapReady;
  })
  .then(function(){
    stageDone('map');
    clearTimeout(watchdog);

    var missing = SCHEMA.order
      .filter(function(id){ return SCHEMA.countries[id].missingFields; })
      .map(function(id){
        return SCHEMA.countries[id].label + ': ' + SCHEMA.countries[id].missingFields.join(', ');
      });
    if (missing.length){
      var b = document.getElementById('banner');
      b.style.display = 'block';
      b.textContent = '⚑ Columns missing from the data and excluded from scoring: ' + missing.join(' | ');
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
    fail(esc(String(err && err.message || err)));
  });
