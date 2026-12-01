/* Values, color groups and statistics for each map layer. */

/* ------------------------------------------------- current-layer accessors -- */

function indicatorFor(key){
  return cfg().indicators.concat(cfg().context).filter(function(i){ return 'ind:' + i.f === key; })[0];
}

/** Everything the map and the bars need to know about one layer.
    value(fid) returns the real value, exactly as supplied. */
function layerInfo(key){
  if (key === LAYER_COMPOSITE){
    return { title: 'Overall Health Index', unit: '', ramp: RAMP_INDEX,
             value: function(fid){ return scoresOf()[fid].composite; } };
  }
  if (key.slice(0, 4) === 'cat:'){
    var id = key.slice(4);
    return { title: SCHEMA.catById[id].label, unit: '', ramp: RAMP_INDEX,
             value: function(fid){ return scoresOf()[fid].categories[id].score; } };
  }
  var ind = indicatorFor(key);
  return {
    title: ind.label, unit: ind.unit, invert: ind.invert, context: ind.context,
    ramp: ind.context ? RAMP_CONTEXT : RAMP_INDEX,
    value: function(fid){ return geo().features[fid].properties[ind.f]; }
  };
}

/** Flip values where lower is better, so a larger number is always healthier. */
function orient(info, raw){ return info.invert ? -raw : raw; }

function hasValue(v){ return v != null && isFinite(v); }

/** Color groups and statistics for a layer. Calculated once, then reused.
    Breaks, and each range's lo and hi, are oriented: larger is healthier. */
function layerStats(key){
  var cache = cfg().stats || (cfg().stats = {});
  if (cache[key]) return cache[key];

  var info = layerInfo(key);
  var rows = geo().features.map(function(f){
    var raw = info.value(f.id);
    return { raw: raw, x: orient(info, raw), name: regionName(cfg(), f.properties) };
  }).filter(function(r){ return hasValue(r.raw); }).sort(function(a, b){ return a.x - b.x; });
  var xs = rows.map(function(r){ return r.x; });
  var raws = rows.map(function(r){ return r.raw; });

  function range(list){
    if (!list.length) return null;
    var first = list[0], last = list[list.length - 1];
    return { count: list.length, lo: first.x, hi: last.x,
             min: Math.min(first.raw, last.raw), max: Math.max(first.raw, last.raw) };
  }
  var breaks = sdBreaks(xs);
  return (cache[key] = {
    breaks: breaks, xs: xs, all: range(rows),
    classes: info.ramp.map(function(_, i){
      return range(rows.filter(function(r){ return classOf(r.x, breaks) === i; }));
    }),
    mean: meanOf(raws), median: medianOf(raws), sd: stdDev(raws),
    lowest: rows[0], highest: rows[rows.length - 1]
  });
}

function classOf(x, breaks){
  for (var i = 0; i < breaks.length; i++) if (x <= breaks[i]) return i;
  return breaks.length;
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
