/* =============================================================================
   BASEMAP: OpenFreeMap vector tiles, plus open terrain shading

   Starts from OpenFreeMap's positron style, so its tile and font addresses stay
   up to date. Keeps only water, rivers and country borders, then adds terrain
   and English names for countries and seas. State names come from our own data.
   ============================================================================= */

import type {
  ExpressionSpecification, FilterSpecification, LayerSpecification, TransformStyleFunction,
} from 'maplibre-gl';
import { MAP_COLORS } from './colors';

export const BASEMAP_URL = 'https://tiles.openfreemap.org/styles/positron';

/** All map names are hidden on the whole-globe view, where they'd be cramped,
    and fade in between zooms 2.3 and 2.7. */
export const LABEL_FADE: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 2.3, 0, 2.7, 1];

function placeLabel(
  id: string, sourceLayer: string, filter: FilterSpecification, color: string, size: number,
): LayerSpecification {
  const name: ExpressionSpecification =
    ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  return {
    id, type: 'symbol', source: 'openmaptiles', 'source-layer': sourceLayer, filter,
    layout: {
      'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8,
    },
    paint: {
      'text-color': color, 'text-halo-color': MAP_COLORS.halo, 'text-halo-width': 1.5,
      'text-opacity': LABEL_FADE,
    },
  };
}

/** MapLibre transformStyle callback: (previous style, downloaded style) -> style. */
export const buildBasemap: TransformStyleFunction = (_previous, next) => {
  /** Keep one of the downloaded layers, with some paint changes. */
  const pick = (id: string, paint: object): LayerSpecification[] =>
    next.layers.filter((l) => l.id === id)
      .map((l) => ({ ...l, paint: { ...l.paint, ...paint } }) as LayerSpecification);

  return {
    ...next,
    sources: {
      openmaptiles: next.sources.openmaptiles,
      terrain: {
        // These are 256px tiles. Calling them 512 loads about a quarter as many,
        // and soft shading doesn't need the extra detail.
        type: 'raster-dem', encoding: 'terrarium', tileSize: 512, maxzoom: 9,
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        attribution: 'Terrain: GMTED2010 and SRTM data courtesy of the U.S. Geological Survey; ' +
                     'ETOPO1 data from U.S. NOAA',
      },
    },
    layers: [
      ...pick('background', { 'background-color': MAP_COLORS.land }),
      ...pick('waterway', { 'line-color': MAP_COLORS.river }),
      // The states are inserted here, under the terrain (see addStateLayers).
      // MapLibre has no Multiply blend mode for these layers. Black shadows with
      // no highlights look much the same: they only darken what is beneath them.
      {
        id: 'terrain', type: 'hillshade', source: 'terrain',
        paint: {
          'hillshade-exaggeration': 0.5, 'hillshade-shadow-color': 'rgba(0,0,0,0.6)',
          'hillshade-highlight-color': 'rgba(0,0,0,0)', 'hillshade-accent-color': 'rgba(0,0,0,0.2)',
        },
      },
      // Water covers the terrain so the sea floor isn't shaded.
      ...pick('water', { 'fill-color': MAP_COLORS.water }),
      ...pick('boundary_2', { 'line-color': MAP_COLORS.border }),
      // Nigeria is named in the sidebar, and its label would cover the states.
      placeLabel('country-names', 'place',
        ['all', ['==', ['get', 'class'], 'country'], ['!=', ['get', 'iso_a2'], 'NG']], '#5A6672', 12),
      placeLabel('sea-names', 'water_name',
        ['match', ['get', 'class'], ['ocean', 'sea', 'bay'], true, false], '#4D6B80', 11),
    ],
  };
};
