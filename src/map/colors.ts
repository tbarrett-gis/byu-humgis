/* Map and bar colors. */

export const MAP_COLORS = {
  land: '#F3F3F1', water: '#CBD8E1', river: '#B9CAD6', border: '#A9B2BB',
  ink: '#2B3947', navy: '#002E5D', halo: '#FFFFFF',
};

// Two ramps, because the site shows two different KINDS of number.
//
// RAMP_INDEX is diverging orange -> blue and encodes a value judgement: one end
// is unhealthy, the other healthy. Orange and blue are the one hue pair that
// stays distinguishable under every common form of color vision deficiency,
// which the green-to-blue ramps common in this genre are not.
//
// RAMP_CONTEXT is a single-hue sequential wood brown and encodes magnitude
// only. Population is not "good" at one end and "bad" at the other, so painting
// it on a diverging health ramp would assert something false. Single-hue ramps
// are inherently CVD-safe, and the browns sit far enough from the index ramp's
// orange to stay legible beside it in the sidebar.
export const RAMP_INDEX = ['#A5401A', '#E08A4C', '#BDB9B0', '#6C9FD3', '#1F5F9A'];
export const RAMP_CONTEXT = ['#D6C3AA', '#B89870', '#936F47', '#6A4A2B', '#432B16'];
export const NO_DATA = '#FFFFFF';
export const FILL_OPACITY = 0.75; // states are 25% transparent so terrain shows through

/** A state color as it looks on the map: partly transparent over the land. */
export function onLand(hex: string): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const land = rgb(MAP_COLORS.land);
  return `rgb(${rgb(hex).map((v, i) => Math.round(v * FILL_OPACITY + land[i] * (1 - FILL_OPACITY))).join(',')})`;
}
