// Globus uchun quruqlik nuqtalarini yaratadi: node scripts/make-land.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';

const topo = JSON.parse(readFileSync('node_modules/world-atlas/land-110m.json', 'utf8'));
const land = feature(topo, topo.objects.land);
const points = [];
for (let lat = -58; lat <= 82; lat += 1.7) {
  const step = 1.7 / Math.max(Math.cos((lat * Math.PI) / 180), 0.15);
  for (let lon = -180; lon < 180; lon += step) {
    if (geoContains(land, [lon, lat])) points.push([+lon.toFixed(1), +lat.toFixed(1)]);
  }
}
writeFileSync('public/assets/land.json', JSON.stringify(points));
console.log(points.length, 'points');
