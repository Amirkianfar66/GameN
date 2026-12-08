// Room A groundwork: writes the measured boxes of the drawn people (page/measured-a.mjs) from a measure record: each
// person's figure and head at the station, from the feet's point, in drawing units (x to the picture's right, y
// down). The three stages' measures are averaged; how far they differ is printed.
// Usage: node make-measured-a.mjs <measure json> <out .mjs>
import {readFileSync, writeFileSync} from 'node:fs';
const [file, out] = process.argv.slice(2), measure = JSON.parse(readFileSync(file, 'utf8'));
const table = {};
let spread = 0;
for (const r of measure.rows) ((table[r.view] ??= {})[r.id] ??= []).push(r.units);
for (const view of Object.keys(table)) for (const id of Object.keys(table[view])) {
  const list = table[view][id], mean = key => list[0][key].map((_, i) => Math.round((list.reduce((s, u) => s + u[key][i], 0) / list.length) * 10) / 10);
  for (const key of ['figure', 'head']) for (let i = 0; i < 4; i += 1) spread = Math.max(spread, Math.max(...list.map(u => u[key][i])) - Math.min(...list.map(u => u[key][i])));
  table[view][id] = {figure: mean('figure'), head: mean('head')};
}
writeFileSync(out, `// Written by tools/make-measured-a.mjs from the measure of the drawn people: do not edit by hand.
// Each person at their station, in the held pose: the figure's box and the head's, from the feet's point, in drawing
// units (x to the picture's right, y down), as measured from the drawn pixels on the three stages (they differ by at
// most ${spread.toFixed(1)} units). The tags' layout keeps clear of these.
// Room A groundwork: nothing here is in the repository.
export const MEASURED_A = Object.freeze(${JSON.stringify(table)});
`);
console.log(`measured ${Object.entries(table).map(([v, t]) => `${v}: ${Object.keys(t).join(' ')}`).join('; ')}; the stages differ by at most ${spread.toFixed(1)} units`);
