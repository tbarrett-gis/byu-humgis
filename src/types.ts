/* Types shared across the site. */

import type {
  Feature, FeatureCollection, MultiLineString, MultiPolygon, Point, Polygon,
} from 'geojson';

/* ------------------------------------------- src/config, as written by hand */

export interface RawIndicator {
  category?: string;
  field: string;
  label: string;
  unit?: string;
  direction?: 'direct' | 'inverse';
  domain?: [number, number] | 'data';
  weight?: number;
}

interface RawCountry {
  id: string;
  /** Set to false to work on a country without showing it. */
  enabled?: boolean;
  label: string;
  nameField: string;
  unitSingular: string;
  unitPlural: string;
  center: [number, number];
  zoom: number;
  categoryWeights: Record<string, number>;
  indicators: RawIndicator[];
  planned: Record<string, string[]>;
  context: RawIndicator[];
}

interface ScoringConfig {
  minIndicatorsPerCategory: number;
  finalNormalization: 'none' | 'minmax-within-country';
}

export interface Category {
  id: string;
  label: string;
  description: string;
}

export interface RawConfig {
  scoring: ScoringConfig;
  categories: Category[];
  countries: RawCountry[];
}

export type FlagLevel = 'error' | 'suggestion';

export interface DataFlag {
  level: FlagLevel;
  fields: string[];
  title: string;
  detail: string;
}

/* ------------------------------------------------ config with defaults set */

export interface Indicator {
  field: string;
  label: string;
  unit: string;
  /** True when a lower value is healthier. */
  invert: boolean;
  /** Null for context variables, which are never scored. */
  category: string | null;
  domain: [number, number] | 'data';
  weight: number;
  context: boolean;
}

/** An indicator that has data, with its real domain worked out. */
export interface ReadyIndicator extends Indicator {
  resolvedDomain: [number, number];
}

export interface Country extends Omit<RawCountry, 'indicators' | 'context' | 'enabled'> {
  indicators: Indicator[];
  context: Indicator[];
}

export interface Schema {
  scoring: ScoringConfig;
  categories: Category[];
  countries: Country[];
}

/* --------------------------------------------------------------------- data */

export type RegionProps = Record<string, string | number | null>;

/** A state as the data file supplies it. */
type SourceRegion = Feature<Polygon | MultiPolygon, RegionProps>;

/** A state with the id the map and scores use: its position in the list. */
export type Region = SourceRegion & { id: number };

export interface CountryData {
  states: FeatureCollection<Polygon | MultiPolygon, RegionProps>;
  outline: Feature<MultiLineString>;
  labels: FeatureCollection<Point, { name: string }>;
}

/* ------------------------------------------------------------------- scores */

export interface RegionScore {
  composite: number | null;
  /** Category id -> 0-100 score, or null for "Not Enough Data". */
  categories: Record<string, number | null>;
}

/** The lowest and highest overall scores before any rescaling. */
export interface RawRange {
  min: number;
  max: number;
  applied: boolean;
}

/** One country, fully scored. Everything on the page is drawn from this. */
export interface CountryModel {
  schema: Schema;
  country: Country;
  data: CountryData;
  regions: Region[];
  /** Only the variables that have data. */
  indicators: ReadyIndicator[];
  context: ReadyIndicator[];
  /** Labels of configured variables with no data. */
  missing: string[];
  scoredCategories: Category[];
  scores: RegionScore[];
  rawRange: RawRange | null;
}

/** What can be mapped: the overall index, a category or a variable. */
export type LayerKey = 'composite' | `cat:${string}` | `ind:${string}`;
