/* Categories, their variables and the context section. */

/**
 * The category accordion — the heart of the sidebar. Each row is a category
 * score with its own bar; expanding one reveals the indicators feeding it.
 * Clicking a category header maps that category; clicking an indicator row
 * maps that indicator.
 */
function categoriesHtml(sel, score){
  var c = cfg();
  var html = '<div class="block"><h3 class="sb-heading">Index categories</h3>';

  // Every category is always shown. One with too few variables has no score
  // ("Not Enough Data"), but still expands to show the variables it does have.
  SCHEMA.categories.forEach(function(cat){
    var inCountry = categoryIndicators(c, cat.id);
    var open = !!state.openCategories[cat.id];
    var hasData = isScoredCategory(SCHEMA, c, cat.id);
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
             'role="button" tabindex="0" data-focus="cat-' + cat.id + '" aria-expanded="' + open + '">' +
          '<div class="cat-head">' +
            '<span class="cat-caret" aria-hidden="true"></span>' +
            '<span class="cat-name">' + esc(cat.label) + '</span>' +
            '<span class="cat-val">' + (hasData ? fmt(v) : 'Not Enough Data') + '</span>' +
          '</div>' +
          (hasData
            ? barHtml(key, v, sel == null ? null : avg)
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
                  '<button class="map-btn' + (isActiveLayer(key) ? ' active' : '') + '" data-focus="' + key + '"' +
                    ' onclick="setLayer(\'' + key + '\')">' +
                    (isActiveLayer(key) ? '\u2713 Shown on map' : 'Show this category on the map') +
                  '</button>'
                : '<p class="cat-note">' + (inCountry.length
                    ? 'A category needs at least ' + SCHEMA.scoring.minIndicatorsPerCategory +
                      ' variables to be scored, so this one isn\u2019t included in the overall ' +
                      'index. You can still map its variable.'
                    : 'Data forthcoming. This category isn\u2019t included in the overall index yet.') +
                  '</p>') +
              (inCountry.length ? indicatorsHtml(inCountry, sel) : '') +
              plannedHtml(c.planned[cat.id]) +
            '</div>'
          : '') +
      '</div>';
  });

  return html + '</div>';
}

/** Variables the client wants that have no data yet. */
function plannedHtml(list){
  if (!list || !list.length) return '';
  return '<div class="planned"><h4>Planned indicators</h4><ul>' +
    list.map(function(name){ return '<li>' + esc(name) + '</li>'; }).join('') + '</ul></div>';
}

/** Variable rows inside an expanded category. */
function indicatorsHtml(list, sel){
  var g = geo();
  var props = sel == null ? null : g.features[sel].properties;
  var html = '<div class="ind-list">';

  list.forEach(function(ind){
    var key = 'ind:' + ind.f;
    var raw = sel == null
      ? meanOf(g.features.map(function(f){ return f.properties[ind.f]; }))
      : props[ind.f];
    var avg = meanOf(g.features.map(function(f){ return f.properties[ind.f]; }));

    html +=
      '<div class="ind-row' + (isActiveLayer(key) ? ' on-map' : '') + '"' +
        ' onclick="setLayer(\'' + key + '\')" title="Map this indicator">' +
        '<div class="ind-head">' +
          '<span class="ind-name">' + mapLink(key, ind.label) +
            (ind.invert ? ' <span class="dim">(lower is better)</span>' : '') + flagsHtml(ind) + '</span>' +
          '<span class="ind-raw">' + fmt(raw, ind.unit) + '</span>' +
        '</div>' +
        barHtml(key, raw, sel == null ? null : avg) +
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
  var html = '<div class="block"><h3 class="sb-heading">Context</h3>' +
    '<p class="sb-hint">These describe a place rather than rank its health, so they ' +
    'are excluded from the index. They are still mappable.</p>';

  list.forEach(function(ind){
    var key = 'ind:' + ind.f;
    var raw = props ? props[ind.f] : meanOf(g.features.map(function(f){ return f.properties[ind.f]; }));
    html +=
      '<div class="ind-row ctx' + (isActiveLayer(key) ? ' on-map' : '') + '"' +
        ' onclick="setLayer(\'' + key + '\')" title="Map this indicator">' +
        '<div class="ind-head"><span class="ind-name">' + mapLink(key, ind.label) + flagsHtml(ind) + '</span>' +
        '<span class="ind-raw">' + fmt(raw, ind.unit) + '</span></div>' +
        barHtml(key, raw) +
      '</div>';
  });

  return html + '</div>';
}
