// Kept: the accepted people module is on this page byte for byte. Every file of the accepted module's three folders
// (crew-drawing, scene-drawing, room-b-people) is compared with this page's copy, and the accepted tag layout with
// the room page's own file.
// Usage: node kept-files.mjs <accepted module folder> <this module folder> <accepted tag-layout.mjs> <this tag-layout.mjs> <record json>
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';

const [accepted, mine, tagAccepted, tagMine, record] = process.argv.slice(2);
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const walk = dir => readdirSync(dir).flatMap(name => { const p = join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rows = [];
for (const folder of ['crew-drawing', 'scene-drawing', 'room-b-people']) {
  const a = walk(join(accepted, folder)).map(f => relative(accepted, f)).sort(), b = walk(join(mine, folder)).map(f => relative(mine, f)).sort();
  for (const file of new Set([...a, ...b])) {
    const inA = a.includes(file), inB = b.includes(file);
    rows.push({file, accepted: inA ? sha(join(accepted, file)) : null, mine: inB ? sha(join(mine, file)) : null});
  }
}
rows.push({file: 'tag-layout.mjs', accepted: sha(tagAccepted), mine: sha(tagMine)});
for (const row of rows) row.same = row.accepted !== null && row.accepted === row.mine;
const all = createHash('sha256').update(rows.map(r => `${r.file}:${r.mine}`).join('\n')).digest('hex');
const out = {what: 'the accepted people module and tag layout against this page\'s copies, file by file (sha256)', files: rows.length, same: rows.filter(r => r.same).length, all, rows};
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(`${out.same} of ${out.files} files the same; all together ${all.slice(0, 16)}`, out.same === out.files ? '' : `DIFFERENT: ${rows.filter(r => !r.same).map(r => r.file).join(', ')}`);
if (out.same !== out.files) process.exitCode = 1;
