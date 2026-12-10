// The people of Rooms A and B: checks the files this folder keeps and names, and lays a set out as its tools expect it.
//
// manifest.json lists, for each set, every file of its working layout: where the file is (`to`), where its bytes come
// from (`from`), its size and its sha256. A file comes from one of three places:
//   here:<path>   kept in this folder;
//   repo:<path>   the same bytes are already in the repository (the game's crew drawing, the room views' plates,
//                 bands, masks and data), so the file is named there and not copied;
//   git:<path>    the same bytes are in a commit that is not in this checkout (`commit`, with the file's git `blob`
//                 id): three files of the room scene in PR #284, at commit 5f1b1c83. Fetching that PR brings it:
//                 git fetch origin pull/284/head
//
// Usage, from anywhere in a checkout:
//   node design/room-views/people/assemble.mjs --check
//       Every file named in the manifest is where it is said to be and has the sha256 it is said to have, and this
//       folder holds no file the manifest does not list. Files in a commit that has not been fetched are counted and
//       named, and are not a failure.
//   node design/room-views/people/assemble.mjs <folder> [set ...]
//       Lays the named sets (all of them, if none is named) out in <folder>, one folder a set, checks every file it
//       writes, and makes each set's own link (page/people -> ../module). It writes into an empty or new folder only.
// It needs Node 22 and, for the three files in PR #284, git. It draws nothing and calls nothing outside.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../..');
const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const args = process.argv.slice(2);

/** A file's bytes from where the manifest says they are, or null with the reason. */
function take(entry) {
  const [kind, path] = [entry.from.slice(0, entry.from.indexOf(':')), entry.from.slice(entry.from.indexOf(':') + 1)];
  if (kind === 'here' || kind === 'repo') {
    const file = kind === 'here' ? join(here, path) : join(root, path);
    return existsSync(file) ? {data: readFileSync(file)} : {missing: `${kind === 'here' ? 'design/room-views/people/' : ''}${path} is not there`};
  }
  if (kind === 'git') {
    try { return {data: execFileSync('git', ['-C', root, 'cat-file', 'blob', entry.blob], {stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024})}; }
    catch { return {unfetched: `${path} at ${entry.commit.slice(0, 8)}`}; }
  }
  return {missing: `${entry.from}: not a place this tool knows`};
}

function filesUnder(folder) {
  return readdirSync(folder, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? filesUnder(join(folder, e.name)) : [join(folder, e.name)]));
}

if (args[0] === '--check') {
  const problems = [], unfetched = new Set(), listed = new Set(['README.md', 'manifest.json', 'assemble.mjs']);
  let checked = 0, kept = 0, named = 0;
  const seen = new Map();
  for (const [name, set] of Object.entries(manifest.sets)) {
    for (const entry of set.files) {
      if (entry.from.startsWith('here:')) listed.add(entry.from.slice(5));
      const key = `${entry.from}|${entry.sha256}`;
      if (seen.has(key)) continue;
      seen.set(key, true);
      const got = take(entry);
      if (got.unfetched) { unfetched.add(got.unfetched); continue; }
      if (got.missing) { problems.push(`${name}: ${got.missing}`); continue; }
      if (got.data.length !== entry.bytes || sha256(got.data) !== entry.sha256) problems.push(`${name}: ${entry.from} is not the file the manifest names (sha256 ${sha256(got.data).slice(0, 12)}…, not ${entry.sha256.slice(0, 12)}…)`);
      checked += 1;
      if (entry.from.startsWith('here:')) kept += 1; else named += 1;
    }
  }
  for (const file of filesUnder(here)) { const rel = relative(here, file).split('\\').join('/'); if (!listed.has(rel)) problems.push(`${rel} is in this folder and not in the manifest`); }
  for (const rel of listed) if (!existsSync(join(here, rel))) problems.push(`${rel} is in the manifest and not in this folder`);
  console.log(`${checked} files checked: ${kept} kept here, ${named} named elsewhere in the checkout`);
  if (unfetched.size) console.log(`${unfetched.size} not checked, in a commit this checkout has not fetched (git fetch origin pull/284/head): ${[...unfetched].join('; ')}`);
  console.log(problems.length ? `PROBLEMS (${problems.length}):\n - ${problems.join('\n - ')}` : 'every file checked is the one the manifest names, and the folder holds nothing else');
  process.exit(problems.length ? 1 : 0);
}

if (!args.length) { console.log('Usage: node assemble.mjs --check | node assemble.mjs <folder> [set ...]'); process.exit(2); }
const out = resolve(args[0]), names = args.slice(1).length ? args.slice(1) : Object.keys(manifest.sets);
for (const name of names) if (!manifest.sets[name]) { console.log(`No set is called ${name}: there are ${Object.keys(manifest.sets).join(', ')}`); process.exit(2); }
let failed = 0;
for (const name of names) {
  const set = manifest.sets[name], base = join(out, name);
  if (existsSync(base) && readdirSync(base).length) { console.log(`${base} is there already and not empty: choose a new folder`); process.exit(2); }
  let written = 0;
  const problems = [];
  for (const entry of set.files) {
    const got = take(entry);
    if (!got.data) { problems.push(got.unfetched ? `${got.unfetched} is in a commit this checkout has not fetched: git fetch origin pull/284/head` : got.missing); continue; }
    if (got.data.length !== entry.bytes || sha256(got.data) !== entry.sha256) { problems.push(`${entry.from} is not the file the manifest names`); continue; }
    const file = join(base, entry.to);
    mkdirSync(dirname(file), {recursive: true});
    writeFileSync(file, got.data);
    written += 1;
  }
  for (const [link, target] of Object.entries(set.links ?? {})) { mkdirSync(dirname(join(base, link)), {recursive: true}); symlinkSync(target, join(base, link)); }
  console.log(`${name}: ${written} of ${set.files.length} files laid out in ${base}${problems.length ? `\n PROBLEMS (${problems.length}):\n - ${[...new Set(problems)].join('\n - ')}` : ', each with the sha256 the manifest names'}`);
  failed += problems.length;
}
process.exit(failed ? 1 : 0);
