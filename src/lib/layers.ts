/* Values, color groups and statistics for each map layer. */

import { NO_DATA, onLand, RAMP_CONTEXT, RAMP_INDEX } from '../map/colors';
import type { CountryModel, LayerKey } from '../types';
import { clamp01, hasValue, meanOf, medianOf, numberOf, regionName, sdBreaks, stdDev } from './scoring';

interface LayerInfo {
  title: string;
  unit: string;
  ramp: string[];
  /** True when a lower value is healthier. */
  invert: boolean;
  /** True for variables that are mapped but never scored. */
  context: boolean;
  /** A region's real value, exactly as supplied. */
  value: (id: number) => number | null;
}

interface Row {
  id: number;
  name: string;
  raw: number;
  /** Oriented: larger is healthier. */
  x: number;
}

/** A group of regions. lo and hi are oriented; min and max are real values. */
interface Range { count: number; lo: number; hi: number; min: number; max: number }

/** Everything the map and drawer need to know about one layer. */
export interface Layer extends LayerInfo {
  key: LayerKey;
  /** Regions with a value, least healthy (or lowest) first. */
  rows: Row[];
  /** Oriented values, lowest first. */
  xs: number[];
  /** Oriented edges between the five color groups. */
  breaks: number[];
  all: Range;
  /** One per color; null when no region falls in that group. */
  classes: (Range | null)[];
  mean: number;
  median: number;
  sd: number;
  lowest: Row;
  highest: Row;
}

function describeLayer(model: CountryModel, key: LayerKey): LayerInfo {
  const scored = { unit: '', ramp: RAMP_INDEX, invert: false, context: false };
  if (key === 'composite') {
    return { ...scored, title: 'Overall Health Index', value: (id) => model.scores[id].composite };
  }
  if (key.startsWith('cat:')) {
    const cat = model.schema.categories.find((c) => key === `cat:${c.id}`);
    if (!cat) throw new Error(`Unknown layer: ${key}`);
    return { ...scored, title: cat.label, value: (id) => model.scores[id].categories[cat.id] };
  }
  const ind = [...model.indicators, ...model.context].find((i) => key === `ind:${i.field}`);
  if (!ind) throw new Error(`Unknown layer: ${key}`);
  return {
    title: ind.label, unit: ind.unit, invert: ind.invert, context: ind.context,
    ramp: ind.context ? RAMP_CONTEXT : RAMP_INDEX,
    value: (id) => numberOf(model.regions[id].properties, ind.field),
  };
}

/** Flip values where lower is better, so a larger number is always healthier.
    Doing it twice gives the real value back. */
export function orient(layer: { invert: boolean }, raw: number): number {
  return layer.invert ? -raw : raw;
}

function classOf(x: number, breaks: number[]): number {
  const i = breaks.findIndex((b) => x <= b);
  return i === -1 ? breaks.length : i;
}

/** Which of the five color groups a real value falls in, worst or lowest first. */
export function groupOf(layer: Layer, raw: number): number {
  return classOf(orient(layer, raw), layer.breaks);
}

// Plain names for the five colors, so nobody needs to know about SDs to read the map.
const SCORED_NAMES = ['Much Worse', 'Worse', 'Near Average', 'Better', 'Much Better'];
const CONTEXT_NAMES = ['Much Lower', 'Lower', 'Near Average', 'Higher', 'Much Higher'];

export function groupNames(layer: Layer): string[] {
  return layer.context ? CONTEXT_NAMES : SCORED_NAMES;
}

/** A group name for use inside a sentence: "Much worse", not "Much Worse". */
export function inSentence(name: string): string {
  return name.charAt(0) + name.slice(1).toLowerCase();
}

/** A region's solid map color. FILL_OPACITY is applied by the map itself. */
export function regionColor(layer: Layer, id: number): string {
  const raw = layer.value(id);
  return hasValue(raw) ? layer.ramp[groupOf(layer, raw)] : NO_DATA;
}

function rangeOf(rows: Row[]): Range | null {
  if (!rows.length) return null;
  const first = rows[0], last = rows[rows.length - 1];
  return {
    count: rows.length, lo: first.x, hi: last.x,
    min: Math.min(first.raw, last.raw), max: Math.max(first.raw, last.raw),
  };
}

function buildLayer(model: CountryModel, key: LayerKey): Layer {
  const info = describeLayer(model, key);
  const rows = model.regions.flatMap((r): Row[] => {
    const raw = info.value(r.id);
    if (!hasValue(raw)) return [];
    return [{ id: r.id, raw, x: orient(info, raw), name: regionName(model.country, r.properties) }];
  }).sort((a, b) => a.x - b.x);

  const all = rangeOf(rows);
  if (!all) throw new Error(`No data for layer: ${key}`);

  const xs = rows.map((r) => r.x);
  const raws = rows.map((r) => r.raw);
  const breaks = sdBreaks(xs);
  return {
    ...info, key, rows, xs, breaks, all,
    classes: info.ramp.map((_, i) => rangeOf(rows.filter((r) => classOf(r.x, breaks) === i))),
    mean: meanOf(raws) ?? 0, median: medianOf(raws), sd: stdDev(raws),
    lowest: rows[0], highest: rows[rows.length - 1],
  };
}

const cache = new WeakMap<CountryModel, Map<LayerKey, Layer>>();

/** A layer's details. Each one is calculated once per model, then reused. */
export function getLayer(model: CountryModel, key: LayerKey): Layer {
  let layers = cache.get(model);
  if (!layers) cache.set(model, (layers = new Map()));
  let layer = layers.get(key);
  if (!layer) layers.set(key, (layer = buildLayer(model, key)));
  return layer;
}

/* --------------------------------------------------------------- color bars */

/** Where a value sits on its layer's bar, 0 to 100, left to right. */
export function barPos(layer: Layer, raw: number): number {
  const { lo, hi } = layer.all;
  return hi === lo ? 50 : clamp01((orient(layer, raw) - lo) / (hi - lo)) * 100;
}

/**
 * The bar's five colors as a CSS background. A color's width is the range of
 * values it covers, not how many states it has, and a state's marker always sits
 * on that state's map color.
 * Colors change at the SD breaks. Any beyond the min or max aren't shown.
 */
export function barColors(layer: Layer): string {
  if (layer.all.hi === layer.all.lo) return onLand(layer.ramp[2]);

  let start = 0;
  const stops: string[] = [];
  layer.ramp.forEach((color, i) => {
    const end = i === layer.ramp.length - 1 ? 100 : barPos(layer, orient(layer, layer.breaks[i]));
    if (end > start) stops.push(`${onLand(color)} ${start}% ${end}%`);
    start = end;
  });
  return `linear-gradient(90deg,${stops.join(',')})`;
}
