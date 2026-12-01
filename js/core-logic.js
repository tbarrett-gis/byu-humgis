/* =============================================================================
   CORE LOGIC — pure functions, no DOM, no map.
   Everything in this file is a deterministic transform over config + GeoJSON,
   which is what makes the scoring auditable and unit-testable in isolation.

   Load order: this file runs before app.js and shares its global scope.
   ============================================================================= */

/* ---------------------------------------------------------------- helpers -- */

function clamp01(v){ return Math.min(Math.max(v, 0), 1); }

/**
 * Normalize a raw value to a 0-1 "goodness" score, where 1 is always healthier.
 * Min-max over `domain`, then flipped when a lower raw value is the better one.
 * Returns null for missing/non-finite input so callers can drop it cleanly
 * rather than treating an absent measurement as a zero.
 */
function goodness(raw, domain, invert){
  if (raw == null || !isFinite(raw)) return null;
  var min = domain[0], max = domain[1];
  var n = (max === min) ? 0.5 : (raw - min) / (max - min);
  n = clamp01(n);
  return invert ? 1 - n : n;
}

function meanOf(arr){
  var v = arr.filter(function(x){ return x != null && isFinite(x); });
  if (!v.length) return null;
  return v.reduce(function(a, b){ return a + b; }, 0) / v.length;
}

/** Weighted mean over [{value, weight}]; null when nothing usable is present. */
function weightedMean(entries){
  var num = 0, den = 0;
  entries.forEach(function(e){
    if (e.value == null || !isFinite(e.value) || !(e.weight > 0)) return;
    num += e.value * e.weight;
    den += e.weight;
  });
  return den > 0 ? num / den : null;
}

/** Quantile class breaks over a value array, for `classes` equal-count bins. */
function quantileBreaks(values, classes){
  var sorted = values.slice().sort(function(a, b){ return a - b; });
  var b = [];
  for (var i = 1; i < classes; i++){
    var idx = Math.floor((i / classes) * sorted.length);
    b.push(sorted[Math.min(idx, sorted.length - 1)]);
  }
  return b;
}

/** Share of `values` at or below `v`, as 0-100. The site's "healthier than X%". */
function percentileOf(v, values){
  if (v == null || !values.length) return null;
  var below = values.filter(function(x){ return x <= v; }).length;
  return Math.round((below / values.length) * 100);
}

/** Bounding box [[minLng,minLat],[maxLng,maxLat]] of any GeoJSON object. */
function bboxOf(obj){
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  function walk(c){
    if (typeof c[0] === 'number'){
      if (c[0] < minX) minX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] > maxY) maxY = c[1];
      return;
    }
    for (var i = 0; i < c.length; i++) walk(c[i]);
  }
  var feats = obj.type === 'FeatureCollection' ? obj.features : [obj];
  feats.forEach(function(f){
    var g = f.geometry || f;
    if (g && g.coordinates) walk(g.coordinates);
  });
  return minX === Infinity ? null : [[minX, minY], [maxX, maxY]];
}

/* ------------------------------------------------------- config resolution -- */

/**
 * Turn the raw config/indicators.json into the runtime shape the app uses:
 * a categories lookup and a countries lookup, with defaults filled in and
 * every indicator carrying a back-reference to its category.
 *
 * Kept separate from validation so a malformed file fails loudly at load
 * rather than silently producing a half-built index.
 */
function resolveConfig(raw){
  var problems = [];
  if (!raw || !Array.isArray(raw.categories) || !Array.isArray(raw.countries)){
    throw new Error('indicators.json is missing a "categories" or "countries" array.');
  }

  var categories = raw.categories.map(function(c, i){
    if (!c.id || !c.label) problems.push('Category #' + i + ' needs both an id and a label.');
    return { id: c.id, label: c.label, short: c.short || c.label, description: c.description || '', order: i };
  });
  var catById = {};
  categories.forEach(function(c){ catById[c.id] = c; });

  var countries = {};
  var order = [];
  raw.countries.forEach(function(c){
    if (c.enabled === false) return;             // stage a country without shipping it
    if (!c.id) { problems.push('A country entry has no id.'); return; }

    function prepIndicator(ind, isContext){
      if (!ind.field) problems.push(c.id + ': an indicator has no "field".');
      if (!isContext && !catById[ind.category]){
        problems.push(c.id + ' / ' + (ind.label || ind.field) + ': unknown category "' + ind.category + '".');
      }
      return {
        f: ind.field,
        label: ind.label || ind.field,
        unit: ind.unit || '',
        // 'inverse' means a lower raw value is the healthier one.
        invert: ind.direction === 'inverse',
        category: isContext ? null : ind.category,
        domain: ind.domain == null ? [0, 100] : ind.domain,
        sub: ind.subComposite || null,
        weight: ind.weight == null ? 1 : ind.weight,
        note: ind.note || '',
        context: !!isContext
      };
    }

    countries[c.id] = {
      id: c.id,
      label: c.label || c.id,
      service: c.service,
      nameField: c.nameField,
      unitSingular: c.unitSingular || 'region',
      unitPlural: c.unitPlural || 'regions',
      center: c.center || [0, 0],
      zoom: c.zoom || 5,
      categoryWeights: c.categoryWeights || {},
      indicators: (c.indicators || []).map(function(i){ return prepIndicator(i, false); }),
      context: (c.context || []).map(function(i){ return prepIndicator(i, true); })
    };
    order.push(c.id);
  });

  if (problems.length) throw new Error('indicators.json problems:\n  - ' + problems.join('\n  - '));
  return {
    categories: categories,
    catById: catById,
    countries: countries,
    order: order,
    // Methodology switches, so changing the model stays a config edit.
    scoring: raw.scoring || { finalNormalization: 'none' }
  };
}

/* --------------------------------------------------------------- scoring -- */

/**
 * Resolve every 'data' domain against the actual loaded features and flag any
 * configured field the service does not actually publish. Must run once per
 * country before any scoring. Returns the list of missing indicator labels.
 */
function prepareCountry(cfg, features){
  var missing = [];
  cfg.indicators.concat(cfg.context).forEach(function(ind){
    var vals = features.map(function(f){ return f.properties[ind.f]; })
                       .filter(function(v){ return v != null && isFinite(v); });
    if (!vals.length){
      ind.missing = true;
      missing.push(ind.label);
      return;
    }
    ind.missing = false;
    ind.dataMin = Math.min.apply(null, vals);
    ind.dataMax = Math.max.apply(null, vals);
    ind.resolvedDomain = (ind.domain === 'data') ? [ind.dataMin, ind.dataMax] : ind.domain;
  });
  return missing;
}

/** Which categories this country can actually score, in schema order. */
function activeCategories(schema, cfg){
  return schema.categories.filter(function(cat){
    return cfg.indicators.some(function(i){ return i.category === cat.id && !i.missing; });
  });
}

/**
 * Collapse a category's indicators into weighted slots for one region.
 * Indicators sharing a `sub` id average into a single slot, so a four-variable
 * education block does not out-vote a one-variable mortality block.
 *
 * Returns { score, slots, indicators } where score is 0-100 (null if no data).
 */
function categoryScore(cfg, catId, props){
  var slots = {};
  var order = [];
  var rows = [];

  cfg.indicators.forEach(function(ind){
    if (ind.category !== catId || ind.missing) return;
    var g = goodness(props[ind.f], ind.resolvedDomain, ind.invert);
    rows.push({ ind: ind, raw: props[ind.f], g: g });
    if (g == null) return;

    var key = ind.sub || ind.f;
    if (!slots[key]){ slots[key] = { members: [], sub: ind.sub }; order.push(key); }
    slots[key].members.push({ value: g, weight: ind.weight });
  });

  var slotEntries = order.map(function(k){
    var s = slots[k];
    return {
      key: k,
      sub: s.sub,
      // Sub-composite members average among themselves, then the slot as a whole
      // carries the mean of its members' weights into the category mean.
      value: weightedMean(s.members),
      weight: meanOf(s.members.map(function(m){ return m.weight; })) || 1
    };
  });

  var score = weightedMean(slotEntries);
  return {
    score: score == null ? null : Math.round(score * 100 * 10) / 10,
    slots: slotEntries,
    indicators: rows
  };
}

/**
 * Full index for one region: every category score plus the composite, which is
 * the weighted mean of the CATEGORY scores (not of all indicators pooled).
 * Categories with no usable data are returned with score null and excluded.
 */
function scoreRegion(schema, cfg, props){
  var cats = {};
  var entries = [];
  schema.categories.forEach(function(cat){
    var r = categoryScore(cfg, cat.id, props);
    cats[cat.id] = r;
    var w = cfg.categoryWeights[cat.id];
    entries.push({ value: r.score, weight: w == null ? 1 : w });
  });
  var composite = weightedMean(entries);
  return {
    composite: composite == null ? null : Math.round(composite * 10) / 10,
    categories: cats,
    scoredCategories: entries.filter(function(e){ return e.value != null && e.weight > 0; }).length
  };
}

/** Region label, with fallbacks that survive a bad table join leaving nulls. */
function regionName(cfg, props){
  var order = [cfg.nameField, 'State', 'adm1_name', 'Region', 'NAME', 'GEO_ID', 'OBJECTID'];
  for (var i = 0; i < order.length; i++){
    var v = props[order[i]];
    if (v != null && String(v).trim() !== '') return String(v);
  }
  return 'Unnamed region';
}

/**
 * FINAL NORMALIZATION — applied once, to the composite only, after every region
 * has been scored.
 *
 * mode 'minmax-within-country' rescales each country's composites so its
 * lowest-scoring region sits at 0 and its highest at 100. The raw value is kept
 * as `compositeRaw` and is what the UI reports as the underlying score.
 *
 * What this buys: the full color ramp and the full width of the bar are spent
 * on the range that actually exists. A country whose raw composites span 46-70
 * no longer renders as a narrow smear in the middle of the scale.
 *
 * What it costs, and why category scores are deliberately NOT rescaled:
 *   - Every country now has exactly one region at 0 and one at 100 by
 *     construction. Those are positions, not verdicts: a 0 means "lowest here",
 *     not "no health".
 *   - Composites become strictly within-country. Guatemala's 100 and Nigeria's
 *     100 are unrelated numbers.
 *   - Rank order and percentiles are untouched, because a min-max rescale is
 *     monotonic.
 * Category scores stay on the raw 0-100 goodness scale so the breakdown still
 * answers "how is this place doing" rather than only "how does it compare".
 *
 * Returns the raw range for display, so the UI can always show what was rescaled.
 */
function normalizeComposites(scores, mode){
  scores.forEach(function(s){ s.compositeRaw = s.composite; });

  var vals = scores.map(function(s){ return s.compositeRaw; })
                   .filter(function(v){ return v != null; });
  if (!vals.length) return null;

  var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
  if (mode !== 'minmax-within-country') return { min: mn, max: mx, applied: false };

  scores.forEach(function(s){
    if (s.compositeRaw == null){ s.composite = null; return; }
    var n = (mx === mn) ? 0.5 : (s.compositeRaw - mn) / (mx - mn);
    s.composite = Math.round(n * 100 * 10) / 10;
  });
  return { min: mn, max: mx, applied: true };
}
