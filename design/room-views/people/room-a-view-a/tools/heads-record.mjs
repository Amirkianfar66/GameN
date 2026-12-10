// Room A, views B to E: the head each visitor's drawings have, through a visit, while they are in the frame: by kind,
// with how many drawings have it and the angles it is seen at (the Lead: approved heads only).
// The kinds a walk may have: the approved face (traced, front), the same face with its eyes down (traced, down: the
// crew's own drawing of it, at the food unit while the hands work, as in Room B's accepted views), the crew's own
// back of the head (traced, back), and a turned head for the people the owner chose one for (Lyra and Atlas). A
// drawing of getting up or settling has the station's own head, which was accepted with the station: it is listed
// apart. Any other kind is a problem; and so is the face with its eyes down anywhere but at the food unit.
// Usage: node tools/heads-record.mjs <root folder> <view> <out json or -> [kind]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, out = '-', kind = 'stocked'] = process.argv.slice(2);
const TURNED = new Set(['c3', 'c4']);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 900}});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=390x844` : `${server.url}tools/look.html?view=${view}&phone=390x844`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const said = await page.evaluate(what => {
  const d = window.director, out = {};
  for (const who of Object.keys(window.built.walks)) {
    if (!d.stepTo(who, what, 0)) continue;
    const v = d.visits.get(who);
    out[who] = {name: window.built.crew[who].name, rows: v.visit.frames.map((f, n) => { const e = f.entry, h = e?.v?.pose?.head ?? null; return e && e.inFrame ? {n, part: f.part, rise: e.kind === 'rise', seen: e.seen, head: `${h?.kind ?? '-'}/${h?.view ?? '-'}`, flip: Boolean(h?.flip)} : null; }).filter(Boolean)};
    d.cancel(who, {atOnce: true});
  }
  return out;
}, kind);
await browser.close();
server.close();
const r1 = n => Math.round(n * 10) / 10, walkers = {};
for (const [id, w] of Object.entries(said)) {
  const kinds = {}, seen = {}, round = {}, station = {}, drawings = {}, parts = {};
  for (const row of w.rows) {
    if (row.rise) { station[row.head] = (station[row.head] ?? 0) + 1; continue; }
    kinds[row.head] = (kinds[row.head] ?? 0) + 1;
    // Which drawings have it (numbered from 1), and in which parts of the visit.
    (drawings[row.head] ??= []).push(row.n + 1);
    (parts[row.head] ??= {})[row.part] = ((parts[row.head] ?? {})[row.part] ?? 0) + 1;
    seen[row.head] = seen[row.head] ? [Math.min(seen[row.head][0], r1(row.seen)), Math.max(seen[row.head][1], r1(row.seen))] : [r1(row.seen), r1(row.seen)];
    // How far round the person the camera is, whichever side: the least and the most.
    const a = r1(Math.abs(row.seen));
    round[row.head] = round[row.head] ? [Math.min(round[row.head][0], a), Math.max(round[row.head][1], a)] : [a, a];
    if (!(row.head === 'traced/front' || row.head === 'traced/back' || (row.head === 'traced/down' && row.part === 'at') || (row.head === 'turned/-' && TURNED.has(id)))) problems.push(`${w.name}, drawing ${row.n + 1}: a head of kind ${row.head}${row.head === 'traced/down' ? ' away from the food unit' : ''}`);
  }
  walkers[id] = {name: w.name, drawings: w.rows.length, kinds, seen, round, at: drawings, parts, gettingUpOrSettling: station};
  console.log(`${w.name}: ${w.rows.length} drawings in the frame; ${Object.entries(kinds).map(([k, n]) => `${k} ${n} (seen ${seen[k][0]} to ${seen[k][1]})`).join(', ')}${Object.keys(station).length ? `; getting up or settling: ${Object.entries(station).map(([k, n]) => `${k} ${n}`).join(', ')}` : ''}`);
}
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'every head is the approved face (its eyes down only at the food unit), the crew\'s back of the head, or a turned head the owner chose');
if (out !== '-') writeFileSync(out, JSON.stringify({what: `Room A view ${view}: the head each visitor's drawings have while in the frame, through the ${kind} visit (traced/front: the approved face; traced/down: the same face with its eyes down, at the food unit; traced/back: the crew's back of the head; turned: a turned head the owner chose; seen: the angle round the person, degrees; at: the drawings that have it, numbered from 1)`, view, kind, walkers, problems: [...new Set(problems)]}, null, 1));
