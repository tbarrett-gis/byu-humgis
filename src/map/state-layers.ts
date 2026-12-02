/* The states, country border and state names, drawn over the basemap. */

import type { FeatureCollection } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { regionColor, type Layer } from '../lib/layers';
import type { CountryModel } from '../types';
import { FILL_OPACITY, MAP_COLORS, NO_DATA } from './colors';
import { LABEL_FADE } from './basemap';

export const STATES = 'regions';
export const STATES_FILL = 'regions-fill';
const STATES_LINE = 'regions-line';
const STATES_SELECTED = 'regions-selected';
const OUTLINE = 'outline';
const LABELS = 'state-labels';

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Add empty sources and their layers. Run once, after the basemap loads. */
export function addStateLayers(map: MapLibreMap) {
  // Lines go under the basemap's labels.
  const before = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;

  map.addSource(STATES, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: STATES_FILL, type: 'fill', source: STATES,
    paint: {
      // Colors are worked out in layers.ts, not in a MapLibre expression, so the
      // map and the drawer can never disagree about a state's color group.
      'fill-color': ['coalesce', ['get', '__color'], NO_DATA],
      'fill-opacity': FILL_OPACITY, // replaced by showSelection()
    },
  }, 'terrain');
  map.addLayer({
    id: STATES_LINE, type: 'line', source: STATES,
    paint: { 'line-color': MAP_COLORS.ink, 'line-width': 0.6, 'line-opacity': 0.5 },
  }, before);

  map.addSource(OUTLINE, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'outline-line', type: 'line', source: OUTLINE, layout: { 'line-join': 'round' },
    paint: { 'line-color': MAP_COLORS.ink, 'line-width': 1.5 },
  }, before);

  // Its own layer on top, so neighboring states can't cover part of it.
  map.addLayer({
    id: STATES_SELECTED, type: 'line', source: STATES, filter: ['==', ['id'], -1],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': MAP_COLORS.navy, 'line-width': 2.5 },
  }, before);

  // One name per state. Small states' names appear as you zoom in.
  map.addSource(LABELS, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'state-names', type: 'symbol', source: LABELS,
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-max-width': 7,
      'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 8, 13], 'text-padding': 1,
    },
    paint: {
      'text-color': '#141414', 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': 1,
      'text-opacity': LABEL_FADE,
    },
  });
}

/** Draw a country's border and state names. */
export function showCountry(map: MapLibreMap, model: CountryModel) {
  map.getSource<GeoJSONSource>(OUTLINE)?.setData(model.data.outline);
  map.getSource<GeoJSONSource>(LABELS)?.setData(model.data.labels);
}

/** Color the states for one layer. */
export function showLayer(map: MapLibreMap, model: CountryModel, layer: Layer) {
  map.getSource<GeoJSONSource>(STATES)?.setData({
    type: 'FeatureCollection',
    features: model.regions.map((r) => ({
      ...r, properties: { ...r.properties, __color: regionColor(layer, r.id) },
    })),
  });
}

/** The other states fade, and the selected one gets a thick border. */
export function showSelection(map: MapLibreMap, selectedId: number | null) {
  const id = selectedId ?? -1;
  const selected: ExpressionSpecification = ['==', ['id'], id];
  const hovered: ExpressionSpecification = ['boolean', ['feature-state', 'hover'], false];

  map.setPaintProperty(STATES_FILL, 'fill-opacity', selectedId == null
    ? ['case', hovered, 0.85, FILL_OPACITY]
    : ['case', selected, 0.8, hovered, 0.45, 0.28]);
  map.setPaintProperty(STATES_LINE, 'line-opacity', selectedId == null ? 0.5 : 0.3);
  map.setFilter(STATES_SELECTED, selected);
}
