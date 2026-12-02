/* Moving the map. */

import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { LngLatBounds, type Map as MapLibreMap } from 'maplibre-gl';

type Area = Polygon | MultiPolygon;

function boundsOf(shape: Feature<Area> | FeatureCollection<Area>): LngLatBounds {
  const bounds = new LngLatBounds();
  for (const { geometry } of shape.type === 'FeatureCollection' ? shape.features : [shape]) {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    for (const [lng, lat] of polygons.flat(2)) bounds.extend([lng, lat]);
  }
  return bounds;
}

/**
 * Move the camera to fit a shape.
 *
 * Deliberately `easeTo` and not `fitBounds` or `flyTo`. MapLibre's flight curve
 * zooms OUT to show both the start and the destination, and the basemap's
 * world-view tiles (zooms 2-4) are very large. `easeTo` goes straight from one
 * zoom to the other, so it only loads tiles it will show.
 */
export function fitTo(
  map: MapLibreMap, shape: Feature<Area> | FeatureCollection<Area>,
  { maxZoom = 20, duration = 900 } = {},
) {
  const bounds = boundsOf(shape);
  if (bounds.isEmpty()) return;

  const padding = window.innerWidth > 860 ? 40 : 24;
  const camera = map.cameraForBounds(bounds, { padding });
  if (!camera) {
    map.fitBounds(bounds, { padding, maxZoom, duration: 0 });
    return;
  }
  map.easeTo({
    center: camera.center,
    zoom: Math.min(camera.zoom ?? maxZoom, maxZoom),
    duration,
    essential: true, // still animates for users who prefer reduced motion off
  });
}
