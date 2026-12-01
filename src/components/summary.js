/* Summary bar, map legend and statistics. */

// Plain names for the five colors, so nobody needs to know about SDs to read the map.
var GROUP_NAMES = {
  scored:  ['Much worse', 'Worse', 'Near average', 'Better', 'Much better'],
  context: ['Much lower', 'Lower', 'Near average', 'Higher', 'Much higher']
};
function groupNames(info){ return GROUP_NAMES[info.context ? 'context' : 'scored']; }

/** "Worse than average" or "Near average", for one value of a layer. */
function comparedText(info, stats, raw){
  var i = classOf(orient(info, raw), stats.breaks);
  return groupNames(info)[i] + (i === 2 ? '' : ' than average');
}

/**
 * The summary: the score, bar and map legend in one, for whatever is on the map.
 * It stays at the top as the drawer scrolls, and opens to show more statistics.
 */
function summaryHtml(sel){
  var key = state.layerKey, info = layerInfo(key), stats = layerStats(key);
  var c = cfg(), open = state.statsOpen;
  var raw = sel == null ? null : info.value(sel);
  var picked = hasValue(raw);
  var value = sel == null ? stats.mean : raw;
  // Rank 1 is the healthiest. Tied states share a rank.
  var rank = picked && 1 + stats.xs.filter(function(x){ return x > orient(info, raw); }).length;

  var sub = sel == null
    ? 'Average of ' + stats.xs.length + ' ' + esc(c.unitPlural) +
        (info.context ? '. Not part of the index.' : info.invert ? '. Lower is healthier.' : '. Higher is healthier.')
    : !picked ? 'No data'
    : (info.context ? '' : 'Rank ' + rank + ' of ' + stats.xs.length + '. ') + comparedText(info, stats, raw) + '.';

  var avgAt = barPos(key, stats.mean);

  return '<section class="summary' + (open ? ' open' : '') + '" aria-label="On the map">' +
    '<div class="summary-toggle" role="button" tabindex="0" data-focus="summary" onclick="toggleStats()" ' +
        'aria-expanded="' + open + '" title="' + (open ? 'Hide' : 'Show') + ' color groups and statistics">' +
      '<div class="summary-head">' +
        '<span class="cat-caret" aria-hidden="true"></span>' +
        '<h3 class="sb-heading">' + esc(info.title) + '</h3>' +
        '<span class="score-value">' + fmtShort(value, info.unit.trim() === '%' ? '%' : '') + '</span>' +
      '</div>' +
      '<p class="sb-sub">' + sub + '</p>' +
      '<div class="avg-label"><span style="left:clamp(44px,' + avgAt + '%,calc(100% - 44px))">Average' +
        (sel == null ? '' : ' ' + fmtShort(stats.mean, info.unit)) + '</span></div>' +
      '<div class="track main-track" style="background:' + barColors(key) + '">' +
        '<div class="tk-avg" style="left:' + avgAt + '%"></div>' +
        (picked ? '<div class="tk-mark" style="left:' + barPos(key, raw) + '%"></div>' : '') +
      '</div>' +
      minMaxHtml(key) +
      '<div class="bar-ends bar-names">' +
        '<span>' + (info.context ? 'Lower' : 'Worse') + ' than average</span>' +
        '<span>' + (info.context ? 'Higher' : 'Better') + ' than average</span></div>' +
    '</div>' +
    (open ? statsHtml(sel, raw) : '') +
    (key === LAYER_COMPOSITE ? '' :
      '<button class="text-btn" data-focus="reset" onclick="setLayer(\'' + LAYER_COMPOSITE + '\')">Back to the overall index</button>') +
  '</section>';
}

function signed(v){ return (v > 0 ? '+' : '') + fmt(v); }

/** The open part of the summary: what each color means, then the statistics. */
function statsHtml(sel, raw){
  var key = state.layerKey, info = layerInfo(key), stats = layerStats(key);
  var c = cfg(), units = esc(c.unitPlural), names = groupNames(info);
  var picked = hasValue(raw);
  var mine = picked ? classOf(orient(info, raw), stats.breaks) : -1;

  var groups = stats.classes.map(function(r, i){
    var values = !r ? '–' : r.min === r.max ? fmtShort(r.min, info.unit)
      : fmtShort(r.min) + '–' + fmtShort(r.max, info.unit);
    return '<tr' + (i === mine ? ' class="mine"' : '') + '>' +
      '<th scope="row"><span class="swatch" style="background:' + onLand(info.ramp[i]) + '"></span>' +
        names[i] + '</th><td>' + values + '</td><td>' + (r ? r.count : 0) + '</td></tr>';
  }).join('');

  function stat(label, text){ return '<div><dt>' + label + '</dt><dd>' + text + '</dd></div>'; }
  function place(r){ return esc(r.name) + ', ' + fmtShort(r.raw, info.unit); }
  var rescaled = key === LAYER_COMPOSITE && c.rawRange && c.rawRange.applied;

  return '<div class="stats">' +
    '<table><thead><tr><th scope="col">Color group</th><th scope="col">Values</th>' +
      '<th scope="col">' + esc(c.unitPlural.charAt(0).toUpperCase() + c.unitPlural.slice(1)) + '</th></tr></thead>' +
      '<tbody>' + groups + '</tbody></table>' +
    '<p>Colors compare the ' + units + ' with each other. <b>“Near average” doesn’t always mean ' +
      'good.</b> Wider colors cover more values, not more ' + units + '. ' +
      'Some maps don’t use all five colors.</p>' +
    '<dl>' +
      stat('Average', fmtShort(stats.mean, info.unit)) +
      stat('Median', fmtShort(stats.median, info.unit)) +
      stat('Standard deviation (SD)', fmtShort(stats.sd)) +
      stat(info.context ? 'Lowest' : 'Worst', place(stats.lowest)) +
      stat(info.context ? 'Highest' : 'Best', place(stats.highest)) +
      (picked ? stat(esc(regionName(c, geo().features[sel].properties)) + ' vs. average',
        signed((raw - stats.mean) / (stats.sd || 1)) + ' SD') : '') +
    '</dl>' +
    '<p>“Near average” is within 0.5 SD of the average. “Much” means more than 1.5 SD away. ' +
      'Each ' + esc(c.unitSingular) + ' counts equally, regardless of population.' +
      (key === LAYER_COMPOSITE
        ? ' The index is the equal-weight average of ' + c.activeCategories.length + ' categories.' : '') +
      (rescaled ? ' Scores are rescaled to 0–100 (originally ' + fmt(c.rawRange.min) + '–' +
        fmt(c.rawRange.max) + ').' : '') + '</p>' +
  '</div>';
}
