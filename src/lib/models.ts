/* Loads the config and data, and scores each country once.
   To add a country, add its config and data files, then list its data here. */

import { CONFIG } from '../config/indicators';
import nigeriaExtras from '../data/nigeria/map-extras.json';
import nigeriaStates from '../data/nigeria/states.json';
import type { CountryData, CountryModel } from '../types';
import { buildCountryModel, resolveConfig } from './scoring';

// TypeScript can't tell exact GeoJSON types from a JSON file, so they're set here.
const DATA: Record<string, CountryData> = {
  nigeria: { states: nigeriaStates, ...nigeriaExtras } as unknown as CountryData,
};

/** Every enabled country, in config order. Throws if the config or data is wrong. */
export function loadModels(): CountryModel[] {
  const schema = resolveConfig(CONFIG);
  return schema.countries.map((country) => {
    const data = DATA[country.id];
    if (!data?.states.features.length) {
      throw new Error(`No data for ${country.label}. Add it to src/lib/models.ts.`);
    }
    return buildCountryModel(schema, country, data);
  });
}
