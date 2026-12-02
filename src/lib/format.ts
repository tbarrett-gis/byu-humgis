/* Number formatting. */

import { hasValue } from './scoring';

export function fmt(v: number | null | undefined, unit = ''): string {
  if (!hasValue(v)) return '—';
  const rounded = Math.abs(v) >= 1000 ? Math.round(v) : Math.round(v * 10) / 10;
  return rounded.toLocaleString('en-US') + unit;
}

/** Like fmt(), but shortens large numbers: 11.1M, 730K. */
export function fmtShort(v: number | null | undefined, unit = ''): string {
  if (hasValue(v) && v >= 1e6) return fmt(v / 1e6) + 'M' + unit;
  if (hasValue(v) && v >= 1e4) return Math.round(v / 1e3) + 'K' + unit;
  return fmt(v, unit);
}

/** Adds a plus sign to positive numbers. */
export function signed(v: number): string {
  return (v > 0 ? '+' : '') + fmt(v);
}

/** "states" -> "States", for names inside titles. */
export function titleCase(text: string): string {
  return text.replace(/\b\w/g, (c) => c.toUpperCase());
}
