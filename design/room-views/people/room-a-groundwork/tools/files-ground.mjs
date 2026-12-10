// Room A groundwork: the files the page needs, as a map of published path to source path: the page's own modules and
// everything they import (followed from ground-app.mjs), the pictures the built page uses, and the records.
// Usage: node files-ground.mjs <page folder> <out json>
import {readFileSync, writeFileSync, realpathSync, existsSync, statSync} from 'node:fs';
import {join, dirname, relative, resolve} from 'node:path';
const [pageDir, out] = process.argv.slice(2), root = resolve(pageDir);
const seen = new Map();
function follow(pub) {
  if (seen.has(pub)) return;
  const file = join(root, pub);
  if (!existsSync(file)) throw new Error(`Missing: ${pub}`);
  seen.set(pub, realpathSync(file));
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]/g)) {
    const spec = m[1] ?? m[2], next = relative(root, resolve(dirname(file), spec));
    if (next.startsWith('..')) throw new Error(`${pub} imports outside the page: ${spec}`);
    follow(next);
  }
}
follow('ground-app.mjs');
const html = readFileSync(join(root, 'room-a-groundwork.html'), 'utf8');
const pics = [...new Set([...html.matchAll(/src="(shots\/[^"]+)"/g)].map(m => m[1]))];
for (const p of pics) seen.set(p, realpathSync(join(root, p)));
for (const r of ['records/measure.json', 'records/check.json', 'records/lights-check.json']) seen.set(r, realpathSync(join(root, r)));
const files = Object.fromEntries([...seen].sort((a, b) => a[0].localeCompare(b[0])));
writeFileSync(out, JSON.stringify(files, null, 1));
let bytes = 0;
for (const f of Object.values(files)) bytes += statSync(f).size;
console.log(`${Object.keys(files).length} files, ${(bytes / 1048576).toFixed(2)} MB; modules ${Object.keys(files).filter(f => f.endsWith('.mjs')).length}, pictures ${pics.length}`);
console.log(Object.keys(files).filter(f => f.endsWith('.mjs')).join('\n'));
