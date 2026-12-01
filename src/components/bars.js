/* Color bars and the buttons that map a layer. */

/** Where a value sits on its layer's bar, 0 to 100, left to right. */
function barPos(key, raw){
  var all = layerStats(key).all, x = orient(layerInfo(key), raw);
  return all.hi === all.lo ? 50 : clamp01((x - all.lo) / (all.hi - all.lo)) * 100;
}

/**
 * The bar's five colors as a CSS gradient. A color's width is the range of values
 * it covers, not how many states it has, and a state's marker always sits on that
 * state's map color.
 * Colors change at the SD breaks. Any beyond the min or max aren't shown.
 */
function barColors(key){
  var info = layerInfo(key), stats = layerStats(key);
  if (stats.all.hi === stats.all.lo) return onLand(info.ramp[2]);

  var start = 0, stops = [];
  info.ramp.forEach(function(color, i){
    // orient() undoes itself, so this turns a break back into a real value.
    var end = i === info.ramp.length - 1 ? 100 : barPos(key, orient(info, stats.breaks[i]));
    if (end > start) stops.push(onLand(color) + ' ' + start + '% ' + end + '%');
    start = end;
  });
  return 'linear-gradient(90deg,' + stops.join(',') + ')';
}

/** The real min and max. When lower is better, the max is on the left. */
function minMaxHtml(key){
  var info = layerInfo(key), all = layerStats(key).all;
  var min = '<span>Min ' + fmtShort(all.min, info.unit) + '</span>';
  var max = '<span>Max ' + fmtShort(all.max, info.unit) + '</span>';
  return '<div class="bar-ends">' + (info.invert ? max + min : min + max) + '</div>';
}

/** A small bar for one category or variable. `avg` adds a thin tick. */
function barHtml(key, raw, avg){
  return '<div class="track" style="background:' + barColors(key) + '">' +
      (hasValue(avg) ? '<div class="tk-avg" style="left:' + barPos(key, avg) + '%"></div>' : '') +
      (hasValue(raw) ? '<div class="tk-mark" style="left:' + barPos(key, raw) + '%"></div>' : '') +
    '</div>' + minMaxHtml(key);
}

/** The name of something that can be mapped, as a button for keyboard users.
    It has no handler: its click bubbles up to the row, which is clickable too. */
function mapLink(key, label, cls){
  return '<button type="button" class="map-link ' + (cls || '') + '" data-focus="' + esc(key) +
    '" aria-pressed="' + isActiveLayer(key) + '">' + esc(label) + '</button>';
}
