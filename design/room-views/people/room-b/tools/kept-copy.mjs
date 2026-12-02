// Kept: the two pieces of the accepted module that the views' own code had to copy (the room's light on a person,
// and the figure's shape as a lamp sees it: the accepted draw.mjs keeps both to itself) still give the accepted
// drawing. The accepted three are drawn through the views' code (station.mjs, with lighting.mjs) from the accepted
// module's own poses, and compared with the accepted module's own drawing, part by part.
// Usage: node kept-copy.mjs <module folder> <record json>
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [moduleArg, record] = process.argv.slice(2);
const at = file => import(pathToFileURL(resolve(moduleArg, file)).href);
const {drawPerson} = await at('room-b-people/draw.mjs'), {PEOPLE} = await at('room-b-people/poses.mjs'), {drawStation} = await at('room-b-views/station.mjs');
const hash = text => createHash('sha256').update(text ?? '').digest('hex').slice(0, 12);
const rows = [];
for (const id of ['c1', 'c3', 'c7']) {
  const a = drawPerson(id, {prefix: `k-${id}`, live: true}), b = drawStation(PEOPLE[id], {prefix: `k-${id}`, live: true});
  for (const part of ['figure', 'shadow', 'front']) {
    if (!a[part] && !b[part]) continue;
    for (const piece of ['defs', 'body']) rows.push({id, name: a.name, part, piece, accepted: hash(a[part]?.[piece]), copy: hash(b[part]?.[piece]), same: (a[part]?.[piece] ?? null) === (b[part]?.[piece] ?? null)});
  }
}
const out = {what: 'the accepted three drawn through the views\' own code against the accepted module\'s own drawing, part by part', checked: rows.length, same: rows.filter(r => r.same).length, rows};
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(`${out.same} of ${out.checked} parts the same`, out.same === out.checked ? '' : `DIFFERENT: ${rows.filter(r => !r.same).map(r => `${r.name} ${r.part} ${r.piece}`).join(', ')}`);
if (out.same !== out.checked) process.exitCode = 1;
