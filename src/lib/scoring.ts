/* =============================================================================
   SCORING: pure functions, with no page or map code and no changes to their
   inputs. That keeps the scoring easy to check, test and swap for other models.
   ============================================================================= */

import type {
  Category, Country, CountryData, CountryModel, Indicator, RawConfig, RawIndicator, RawRange,
  ReadyIndicator, Region, RegionProps, RegionScore, Schema,
} from '../types';

/* ------------------------------------------------------------------ helpers */

type Maybe = number | null | undefined;

export function hasValue(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function clamp01(v: number): number {
  return Math.min(Math.max(v, 0), 1);
}

/** A region's supplied number for one column, unchanged, or null. */
export function numberOf(props: RegionProps, field: string): number | null {
  const v = props[field];
  return hasValue(v) ? v : null;
}

/**
 * Normalize a raw value to a 0-1 "goodness" score, where 1 is always healthier.
 * Min-max over `domain`, then flipped when a lower raw value is the better one.
 * Missing values return null, so they're dropped rather than counted as zero.
 */
function goodness(raw: Maybe, [min, max]: [number, number], invert: boolean): number | null {
  if (!hasValue(raw)) return null;
  const n = clamp01(max === min ? 0.5 : (raw - min) / (max - min));
  return invert ? 1 - n : n;
}

export function meanOf(values: Maybe[]): number | null {
  const v = values.filter(hasValue);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Weighted mean; null when nothing usable is present. */
function weightedMean(entries: { value: Maybe; weight: number }[]): number | null {
  let num = 0, den = 0;
  for (const { value, weight } of entries) {
    if (!hasValue(value) || !(weight > 0)) continue;
    num += value * weight;
    den += weight;
  }
  return den > 0 ? num / den : null;
}

/** Standard deviation of every region (divides by n, because this isn't a sample of them). */
export function stdDev(values: number[]): number {
  const m = meanOf(values) ?? 0;
  return Math.sqrt(meanOf(values.map((v) => (v - m) * (v - m))) ?? 0);
}

export function medianOf(values: number[]): number {
  const s = [...values].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * The four breaks between the five map colors: -1.5, -0.5, +0.5 and +1.5 standard
 * deviations from the mean. If every value is the same, all are near average.
 */
export function sdBreaks(values: number[]): number[] {
  const m = meanOf(values) ?? 0, sd = stdDev(values) || 1;
  return [-1.5, -0.5, 0.5, 1.5].map((z) => m + z * sd);
}

/** Share of `values` strictly below `v`, as 0-100. The site's "healthier than X%". */
export function percentileOf(v: number | null, values: number[]): number | null {
  if (v == null || !values.length) return null;
  return Math.round((values.filter((x) => x < v).length / values.length) * 100);
}

/* -------------------------------------------------------------------- config */

/**
 * Check src/config/indicators.ts and fill in its defaults. Mistakes such as an
 * unknown category stop the site with a clear message, rather than quietly
 * producing a half-built index.
 */
export function resolveConfig(raw: RawConfig): Schema {
  const problems: string[] = [];
  raw.categories.forEach((c, i) => {
    if (!c.id || !c.label) problems.push(`Category #${i} needs both an id and a label.`);
  });
  const known = new Set(raw.categories.map((c) => c.id));

  const countries = raw.countries.filter((c) => c.enabled !== false).map((c): Country => {
    const prepare = (ind: RawIndicator, context: boolean): Indicator => {
      if (!ind.field) problems.push(`${c.id}: an indicator has no "field".`);
      if (!context && !known.has(ind.category ?? '')) {
        problems.push(`${c.id} / ${ind.label || ind.field}: unknown category "${ind.category}".`);
      }
      return {
        field: ind.field,
        label: ind.label || ind.field,
        unit: ind.unit ?? '',
        invert: ind.direction === 'inverse',
        category: context ? null : ind.category ?? null,
        domain: ind.domain ?? [0, 100],
        weight: ind.weight ?? 1,
        context,
      };
    };
    return {
      ...c,
      indicators: c.indicators.map((i) => prepare(i, false)),
      context: c.context.map((i) => prepare(i, true)),
    };
  });

  if (!countries.length) problems.push('No countries are enabled.');
  if (problems.length) throw new Error('src/config/indicators.ts: ' + problems.join(' '));
  return { scoring: raw.scoring, categories: raw.categories, countries };
}

/* ------------------------------------------------------------------- scoring */

/** Work out an indicator's domain from the data. Null if it has no data. */
function readyIndicator(ind: Indicator, regions: Region[]): ReadyIndicator | null {
  const values = regions.map((r) => numberOf(r.properties, ind.field)).filter(hasValue);
  if (!values.length) return null;
  return {
    ...ind,
    resolvedDomain: ind.domain === 'data' ? [Math.min(...values), Math.max(...values)] : ind.domain,
  };
}

/** A category's variables that have data. */
export function categoryIndicators(indicators: ReadyIndicator[], catId: string): ReadyIndicator[] {
  return indicators.filter((i) => i.category === catId);
}

/**
 * Score one region. A category score is the weighted mean of its variables. The
 * overall score is the weighted mean of the CATEGORY scores, not of all variables
 * pooled. Unscored categories are null and excluded. Scores keep full precision
 * and are rounded only for display.
 */
function scoreRegion(
  schema: Schema, country: Country, indicators: ReadyIndicator[], scored: Category[], props: RegionProps,
): RegionScore {
  const categories: RegionScore['categories'] = {};
  for (const cat of schema.categories) {
    const mean = !scored.includes(cat) ? null : weightedMean(
      categoryIndicators(indicators, cat.id).map((ind) => ({
        value: goodness(numberOf(props, ind.field), ind.resolvedDomain, ind.invert),
        weight: ind.weight,
      })),
    );
    categories[cat.id] = mean == null ? null : mean * 100;
  }
  return {
    categories,
    composite: weightedMean(schema.categories.map((cat) => ({
      value: categories[cat.id],
      weight: country.categoryWeights[cat.id] ?? 1,
    }))),
  };
}

/**
 * Optional last step, for the OVERALL score only, once every region is scored.
 *
 * 'minmax-within-country' stretches overall scores so the lowest region is 0 and
 * the highest is 100. Those are positions, not verdicts: 0 means "lowest here",
 * not "no health", and scores can't be compared between countries. Ranks don't
 * change. Category scores are deliberately NOT rescaled, so they still show how
 * a place is doing and not only how it compares.
 *
 * Also returns the original range, so the page can say what was rescaled.
 */
function normalizeComposites(
  scores: RegionScore[], mode: Schema['scoring']['finalNormalization'],
): { scores: RegionScore[]; rawRange: RawRange | null } {
  const values = scores.map((s) => s.composite).filter(hasValue);
  if (!values.length) return { scores, rawRange: null };

  const min = Math.min(...values), max = Math.max(...values);
  if (mode !== 'minmax-within-country') return { scores, rawRange: { min, max, applied: false } };
  return {
    rawRange: { min, max, applied: true },
    scores: scores.map((s) => ({
      ...s,
      composite: s.composite == null ? null
        : (max === min ? 0.5 : (s.composite - min) / (max - min)) * 100,
    })),
  };
}

/** Score a whole country. */
export function buildCountryModel(schema: Schema, country: Country, data: CountryData): CountryModel {
  const regions: Region[] = data.states.features.map((f, id) => ({ ...f, id }));
  const missing: string[] = [];
  const ready = (list: Indicator[]) => list.flatMap((ind) => {
    const result = readyIndicator(ind, regions);
    if (!result) missing.push(ind.label);
    return result ?? [];
  });
  const indicators = ready(country.indicators);
  const context = ready(country.context);

  const scoredCategories = schema.categories.filter((cat) =>
    categoryIndicators(indicators, cat.id).length >= (schema.scoring.minIndicatorsPerCategory || 1));
  if (!scoredCategories.length) {
    throw new Error(`${country.label}: no category has enough variables to be scored.`);
  }

  const { scores, rawRange } = normalizeComposites(
    regions.map((r) => scoreRegion(schema, country, indicators, scoredCategories, r.properties)),
    schema.scoring.finalNormalization,
  );
  return {
    schema, country, data, regions, indicators, context, missing, scoredCategories, scores, rawRange,
  };
}

export function regionName(country: Country, props: RegionProps): string {
  return String(props[country.nameField] || 'Unnamed region');
}
