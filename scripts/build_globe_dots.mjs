/* Build the land dots for the welcome page's globe.

       node scripts/build_globe_dots.mjs

   Spreads points evenly over the sphere (a Fibonacci lattice) and keeps the ones
   on land, using Natural Earth's 1:110m land (public domain, via world-atlas).
   Writes src/data/globe-dots.json. Only rerun this to change the spacing. */

import { readFileSync, writeFileSync } from 'node:fs';
import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';

const POINTS = 22000; // on the whole sphere; about 26% fall on land
const root = new URL('..', import.meta.url);
const topology = JSON.parse(readFileSync(new URL('node_modules/world-atlas/land-110m.json', root)));
const land = feature(topology, topology.objects.land);

const golden = Math.PI * (3 - Math.sqrt(5));
const dots = [];
for (let i = 0; i < POINTS; i++) {
  const y = 1 - (2 * (i + 0.5)) / POINTS;
  const lat = (Math.asin(y) * 180) / Math.PI;
  const lng = ((((i * golden * 180) / Math.PI) % 360) + 540) % 360 - 180;
  if (lat > -60 && geoContains(land, [lng, lat])) dots.push([+lng.toFixed(2), +lat.toFixed(2)]);
}

const out = new URL('src/data/globe-dots.json', root);
writeFileSync(out, JSON.stringify(dots) + '\n');
console.log(`src/data/globe-dots.json: ${dots.length} land dots`);
