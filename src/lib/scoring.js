/* =============================================================================
   SCORING — pure functions, no DOM, no map.
   Everything in this file is a deterministic transform over config + GeoJSON,
   which is what makes the scoring auditable and unit-testable in isolation.

   Load order: this file runs before the rest of src/ and shares its global scope.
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

/** Standard deviation of every region (divides by n, because this isn't a sample of them). */
function stdDev(values){
  var m = meanOf(values);
  return Math.sqrt(meanOf(values.map(function(v){ return (v - m) * (v - m); })));
}

function medianOf(values){
  var s = values.slice().sort(function(a, b){ return a - b; }), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * The four breaks between the five map colors: -1.5, -0.5, +0.5 and +1.5 standard
 * deviations from the mean. If every value is the same, all are near average.
 */
function sdBreaks(values){
  var m = meanOf(values), sd = stdDev(values) || 1;
  return [-1.5, -0.5, 0.5, 1.5].map(function(z){ return m + z * sd; });
}

/** Share of `values` strictly below `v`, as 0-100. The site's "healthier than X%". */
function percentileOf(v, values){
  if (v == null || !values.length) return null;
  var below = values.filter(function(x){ return x < v; }).length;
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
 * Turn the raw src/config/indicators.js into the runtime shape the app uses:
 * a categories lookup and a countries lookup, with defaults filled in and
 * every indicator carrying a back-reference to its category.
 *
 * Kept separate from validation so a malformed file fails loudly at load
 * rather than silently producing a half-built index.
 */
function resolveConfig(raw){
  var problems = [];
  if (!raw || !Array.isArray(raw.categories) || !Array.isArray(raw.countries)){
    throw new Error('indicators.js is missing a "categories" or "countries" array.');
  }

  var categories = raw.categories.map(function(c, i){
    if (!c.id || !c.label) problems.push('Category #' + i + ' needs both an id and a label.');
    return { id: c.id, label: c.label, description: c.description || '', order: i };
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
        weight: ind.weight == null ? 1 : ind.weight,
        context: !!isContext
      };
    }

    countries[c.id] = {
      id: c.id,
      label: c.label || c.id,
      nameField: c.nameField,
      unitSingular: c.unitSingular || 'region',
      unitPlural: c.unitPlural || 'regions',
      center: c.center || [0, 0],
      zoom: c.zoom || 5,
      categoryWeights: c.categoryWeights || {},
      planned: c.planned || {},
      indicators: (c.indicators || []).map(function(i){ return prepIndicator(i, false); }),
      context: (c.context || []).map(function(i){ return prepIndicator(i, true); })
    };
    order.push(c.id);
  });

  if (problems.length) throw new Error('indicators.js problems:\n  - ' + problems.join('\n  - '));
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
 * configured field that is missing from the data. Must run once per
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

/** A category's variables that have data for this country. */
function categoryIndicators(cfg, catId){
  return cfg.indicators.filter(function(i){ return i.category === catId && !i.missing; });
}

/** True when a category has enough variables to be given a score. */
function isScoredCategory(schema, cfg, catId){
  return categoryIndicators(cfg, catId).length >= (schema.scoring.minIndicatorsPerCategory || 1);
}

/** Which categories this country can actually score, in schema order. */
function activeCategories(schema, cfg){
  return schema.categories.filter(function(cat){ return isScoredCategory(schema, cfg, cat.id); });
}

/**
 * One region's 0-100 category score: the weighted mean of its variables, which
 * all have a weight of 1 unless the config says otherwise. Null when the
 * category has too few variables ("Not Enough Data") or no usable values.
 */
function categoryScore(schema, cfg, catId, props){
  if (!isScoredCategory(schema, cfg, catId)) return null;
  var score = weightedMean(categoryIndicators(cfg, catId).map(function(ind){
    return { value: goodness(props[ind.f], ind.resolvedDomain, ind.invert), weight: ind.weight };
  }));
  return score == null ? null : score * 100;
}

/**
 * Full index for one region: every category score plus the overall score, which
 * is the weighted mean of the CATEGORY scores (not of all variables pooled).
 * Unscored categories are null and excluded. Scores keep full precision and are
 * rounded only for display.
 */
function scoreRegion(schema, cfg, props){
  var cats = {};
  var entries = schema.categories.map(function(cat){
    var score = categoryScore(schema, cfg, cat.id, props);
    var w = cfg.categoryWeights[cat.id];
    cats[cat.id] = { score: score };
    return { value: score, weight: w == null ? 1 : w };
  });
  return {
    composite: weightedMean(entries),
    categories: cats
  };
}

function regionName(cfg, props){
  return String(props[cfg.nameField] || 'Unnamed region');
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
 *   - Composites become strictly within-country, so scores from two countries
 *     can't be compared.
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
    s.composite = n * 100;
  });
  return { min: mn, max: mx, applied: true };
}
