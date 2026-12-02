/* The welcome page's globe: land as evenly spaced dots, with the atlas's
   countries in BYU blue. When the tour starts it grows and moves to where the
   map's globe will be, hands over its spin, and fades out. */

import { useEffect, useRef } from 'react';
import dots from '../data/globe-dots.json';
import { GLOBE_LAT, GLOBE_SPIN, globeDiameter, globeSpin, mapGlobe } from '../lib/globe';
import { REDUCED_MOTION } from '../lib/route';
import type { Stage } from '../state/atlas';
import type { CountryModel } from '../types';

const RADIUS = 0.46; // of the canvas width
const LAND = '0, 46, 93'; // BYU navy, as RGB
const ATLAS = '#0047BA'; // BYU blue
const RAD = Math.PI / 180;

/** Ray casting on the country's own shapes. Fine at this scale, and unlike d3 it
    doesn't care which way the polygons wind. */
function inside([x, y]: number[], model: CountryModel): boolean {
  return model.regions.some(({ geometry }) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polygons.some((rings) => {
      let hit = false;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i], [xj, yj] = ring[j];
          if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
        }
      }
      return hit;
    });
  });
}

/** Land dots, plus extra dots filling each atlas country so even small ones show. */
function buildDots(models: CountryModel[]) {
  const all = (dots as [number, number][]).map(([lng, lat]) => ({ lng, lat, atlas: false }));
  for (const model of models) {
    for (const d of all) if (!d.atlas && inside([d.lng, d.lat], model)) d.atlas = true;
    // A finer grid inside the country, at about the same spacing as the land dots.
    const lngs = model.regions.flatMap((r) => (r.geometry.type === 'Polygon' ? [r.geometry.coordinates] : r.geometry.coordinates).flat(2).map((p) => p[0]));
    const lats = model.regions.flatMap((r) => (r.geometry.type === 'Polygon' ? [r.geometry.coordinates] : r.geometry.coordinates).flat(2).map((p) => p[1]));
    for (let lat = Math.min(...lats); lat <= Math.max(...lats); lat += 1.1) {
      for (let lng = Math.min(...lngs); lng <= Math.max(...lngs); lng += 1.1) {
        if (inside([lng, lat], model)) all.push({ lng, lat, atlas: true });
      }
    }
  }
  return all.map((d) => ({ ...d, sinLat: Math.sin(d.lat * RAD), cosLat: Math.cos(d.lat * RAD) }));
}

interface Props {
  stage: Stage;
  models: CountryModel[];
}

export function DotGlobe({ stage, models }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useRef<ReturnType<typeof buildDots> | null>(null);

  // Draw and spin.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    points.current ??= buildDots(models);
    const list = points.current;
    const sin0 = Math.sin(GLOBE_LAT * RAD), cos0 = Math.cos(GLOBE_LAT * RAD);
    const xs = new Float32Array(list.length), ys = new Float32Array(list.length), zs = new Float32Array(list.length);

    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const size = el.clientWidth;
      if (el.width !== Math.round(size * ratio)) {
        el.width = el.height = Math.round(size * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const c = size / 2, r = size * RADIUS, lng0 = globeSpin.lng * RAD;

      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fillStyle = '#F4F7FB';
      ctx.fill();
      ctx.strokeStyle = '#D5DEE8';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Project every dot: x, y, and depth (> 0 faces us).
      for (let i = 0; i < list.length; i++) {
        const d = list[i];
        const dl = d.lng * RAD - lng0;
        const cosDl = Math.cos(dl);
        xs[i] = c + r * d.cosLat * Math.sin(dl);
        ys[i] = c - r * (cos0 * d.sinLat - sin0 * d.cosLat * cosDl);
        zs[i] = sin0 * d.sinLat + cos0 * d.cosLat * cosDl;
      }

      const dot = Math.max(1.4, size / 330);
      for (let i = 0; i < list.length; i++) {
        if (zs[i] <= 0) continue;
        const s = dot * (0.6 + 0.4 * zs[i]) * (list[i].atlas ? 1.35 : 1);
        ctx.fillStyle = list[i].atlas ? ATLAS : `rgba(${LAND}, ${0.18 + 0.42 * zs[i]})`;
        ctx.fillRect(xs[i] - s / 2, ys[i] - s / 2, s, s);
      }
    };

    if (REDUCED_MOTION) {
      draw();
      return;
    }
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      globeSpin.lng -= ((now - last) / 1000) * GLOBE_SPIN;
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [models]);

  // The tour: grow and move onto the map's globe.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (stage === 'home') {
      el.style.transform = '';
      return;
    }
    if (stage !== 'leaving') return;
    const map = document.getElementById('mapwrap')?.getBoundingClientRect();
    if (!map) return;
    // Where the map's globe really is. Before the map loads, an estimate.
    const target = mapGlobe.measure?.() ??
      { x: map.left + map.width / 2, y: map.top + map.height / 2, diameter: globeDiameter(map.height) };
    const from = el.getBoundingClientRect();
    const scale = target.diameter / (from.width * RADIUS * 2);
    const dx = target.x - (from.left + from.width / 2);
    const dy = target.y - (from.top + from.height / 2);
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
  }, [stage]);

  return <canvas ref={canvas} className="dot-globe" aria-hidden="true" />;
}
