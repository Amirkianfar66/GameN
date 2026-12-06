// Room A, views B to E: the files a view's page needs, and the hash of its code: every module the page's own code
// imports (followed from view-app.mjs), the room scene's stylesheet, and the view's room data files, in the order of
// their paths. The pictures are not in the hash: each is named with its own sha256 in the view's room.json.
// Usage: node tools/files-view.mjs <page folder> <view> [out json]
import {readFileSync, writeFileSync, realpathSync, existsSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, dirname, relative, resolve} from 'node:path';
const [pageDir, view, out] = process.argv.slice(2), root = resolve(pageDir);
const seen = new Map();
function follow(pub) {
  if (seen.has(pub)) return;
  const file = join(root, pub);
  if (!existsSync(file)) throw new Error(`Missing: ${pub}`);
  seen.set(pub, realpathSync(file));
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]|new URL\('(\.[^']+\.(?:css|mjs))', import\.meta\.url\)/g)) {
    const spec = m[1] ?? m[2] ?? m[3], next = relative(root, resolve(dirname(file), spec));
    if (next.startsWith('..')) throw new Error(`${pub} reaches outside the page: ${spec}`);
    if (next.endsWith('.mjs')) follow(next); else if (existsSync(join(root, next))) seen.set(next, realpathSync(join(root, next)));
  }
}
follow('view-app.mjs');
const base = `rooms/${view}/`, index = JSON.parse(readFileSync(join(root, base, 'room.json'), 'utf8'));
const add = file => { const pub = `${base}${file}`; if (!existsSync(join(root, pub))) throw new Error(`Missing: ${pub}`); seen.set(pub, realpathSync(join(root, pub))); };
add('room.json');
for (const d of Object.values(index.data)) add(d.file);
const pictures = [index.plate.file, ...Object.values(index.layers).map(l => l.file), ...(index.fronts ?? []).map(f => f.file)];
for (const file of pictures) add(file);
const code = [...seen.keys()].filter(p => p.endsWith('.mjs') || p.endsWith('.json') || p.endsWith('.css')).sort();
const hash = createHash('sha256');
for (const pub of code) { hash.update(`${pub}\n`); hash.update(readFileSync(seen.get(pub))); }
const files = Object.fromEntries([...seen].sort((a, b) => a[0].localeCompare(b[0])));
if (out) writeFileSync(out, JSON.stringify(files, null, 1));
let bytes = 0;
for (const f of Object.values(files)) bytes += statSync(f).size;
console.log(JSON.stringify({view, files: Object.keys(files).length, megabytes: Math.round((bytes / 1048576) * 100) / 100, modules: code.filter(f => f.endsWith('.mjs')).length, roomData: Object.keys(index.data).length + 1, pictures: pictures.length, codeHash: hash.digest('hex')}));
