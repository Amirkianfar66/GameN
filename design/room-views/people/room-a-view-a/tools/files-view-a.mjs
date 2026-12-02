// Room A view A: the files the page needs, as a map of published path to source path: the page's own modules and
// everything they import (followed from view-a-app.mjs), the room's files the stage reads, the pictures the built
// page uses, and the records. It also prints the hash of the page's code: every module and every room data file, in
// the order of their published paths (the pictures, the records and the page's own text are not in it).
// Usage: node files-view-a.mjs <page folder> <page html> <out json>
import {readFileSync, writeFileSync, realpathSync, existsSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, dirname, relative, resolve} from 'node:path';
const [pageDir, htmlName, out] = process.argv.slice(2), root = resolve(pageDir);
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
follow('view-a-app.mjs');
// The room's files: the Rooms builder's four, the layers' index, the plate and every lifted layer the index names.
const layers = JSON.parse(readFileSync(join(root, 'rooms/A/layers.json'), 'utf8'));
const room = ['scene.json', 'occlusion.json', 'geo-A.json', 'marks-A.json', 'layers.json', layers.plate.file, ...Object.values(layers.layers).map(l => l.file)];
for (const file of room) { const pub = `rooms/A/${file}`; if (!existsSync(join(root, pub))) throw new Error(`Missing: ${pub}`); seen.set(pub, realpathSync(join(root, pub))); }
const code = [...seen.keys()].filter(p => p.endsWith('.mjs') || p.endsWith('.json')).sort();
const hash = createHash('sha256');
for (const pub of code) { hash.update(`${pub}\n`); hash.update(readFileSync(seen.get(pub))); }
const codeHash = hash.digest('hex');
if (htmlName) {
  const html = readFileSync(join(root, htmlName), 'utf8');
  const pics = [...new Set([...html.matchAll(/src="(shots\/[^"]+)"/g)].map(m => m[1]))];
  for (const p of pics) { if (!existsSync(join(root, p))) throw new Error(`Missing: ${p}`); seen.set(p, realpathSync(join(root, p))); }
  for (const r of ['records/measure.json', 'records/check.json', 'records/face.json', 'records/cost.json']) if (existsSync(join(root, r))) seen.set(r, realpathSync(join(root, r)));
}
const files = Object.fromEntries([...seen].sort((a, b) => a[0].localeCompare(b[0])));
if (out) writeFileSync(out, JSON.stringify(files, null, 1));
let bytes = 0;
for (const f of Object.values(files)) bytes += statSync(f).size;
console.log(JSON.stringify({files: Object.keys(files).length, megabytes: Math.round((bytes / 1048576) * 100) / 100, modules: Object.keys(files).filter(f => f.endsWith('.mjs')).length, roomFiles: room.length, pictures: Object.keys(files).filter(f => f.startsWith('shots/')).length, codeHash}));
