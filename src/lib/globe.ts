/* Shared by the welcome page's dot globe and the map's globe, so the dot globe
   can hand its spin to the map without a jump. */

/** Degrees per second. Both globes turn west to east. */
export const GLOBE_SPIN = 4;
/** The latitude both globes are centered on. */
export const GLOBE_LAT = 8;
/** Longitude the dot globe starts at, a little east of Africa. */
const GLOBE_START_LNG = 45;

/** The dot globe's current center longitude, read by the map when it takes over. */
export const globeSpin = { lng: GLOBE_START_LNG };

/**
 * The map's globe as drawn on screen, measured by MapView, so the dot globe can
 * land on it exactly. MapLibre draws the globe in perspective, so it's smaller
 * than globeDiameter() predicts.
 */
export const mapGlobe: { measure: (() => { x: number; y: number; diameter: number } | null) | null } = {
  measure: null,
};

/** The map's zoom for a whole globe about 80% of the map's height. */
export function globeZoom(mapHeight: number): number {
  const zoom = Math.log2((0.8 * Math.max(mapHeight, 300) * Math.PI) / 512);
  return Math.min(Math.max(zoom, 0.5), 2.5);
}

/** How wide that globe is, in pixels. MapLibre's globe is about 512 * 2^zoom / π. */
export function globeDiameter(mapHeight: number): number {
  return (512 * 2 ** globeZoom(mapHeight)) / Math.PI;
}
