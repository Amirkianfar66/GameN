// The turned heads of the owner's choice (18 November), as a record for the page: how many drawings have them, in
// which views, that no walk's head flips, where to step to on the page to see them, and the pictures of the drawings
// at each edge of the band.
// Usage: node heads-record.mjs <head-bands before json> <edges shots.json> <page views, e.g. A,D> <record json>
import {readFileSync, writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {planWalk, kindFor, FACE_UNTIL, SIDE_UNTIL, HEAD_RUN} from '../module/room-b-views/walker.mjs';
import {planVisit} from '../module/room-b-views/visit-plan.mjs';
import {ROOM_B_CREW, ROOM_VIEWS} from '../module/room-b-views/views.mjs';

const [beforeFile, shotsFile, viewsArg, record] = process.argv.slice(2);
const before = JSON.parse(readFileSync(beforeFile, 'utf8')), shots = JSON.parse(readFileSync(shotsFile, 'utf8'));
const kindOf = d => (d.pose.head.kind === 'turned' ? 'turned' : d.pose.head.view === 'back' ? 'back' : 'face');
const out = {band: [FACE_UNTIL, SIDE_UNTIL], run: HEAD_RUN, changed: 0, shown: {}, steadied: [], flips: 0, walks: 0, steps: [], shots: []};
for (const row of before.rows) {
  const plan = planWalk(row.view, row.id, row.way), was = [], who = ROOM_B_CREW[row.id].name;
  for (const r of row.runs) for (let k = r.from; k <= r.to; k += 1) was[k] = r.kind;
  out.walks += 1;
  // Against the heads before the owner's choice (a count for my own eyes: a path that has changed since is not comparable).
  plan.drawings.forEach((d, k) => { if (was[k] !== kindOf(d)) out.changed += 1; });
  // The turned heads of the owner's choice that show: Atlas's and Lyra's, from the walks as they are now.
  if (row.id === 'c3' || row.id === 'c4') plan.drawings.forEach(d => { if (d.head === 'side' && d.inFrame) { out.shown[who] ??= {}; out.shown[who][row.view] = (out.shown[who][row.view] ?? 0) + 1; } });
  // The drawings given their neighbours' head so that no head flips: where the head by the angle alone is another.
  const raw = plan.drawings.map(d => kindFor(row.id, d.seen));
  for (let k = 0; k < raw.length; k += 1) {
    if (raw[k] === plan.drawings[k].head) continue;
    let end = k;
    while (end + 1 < raw.length && raw[end + 1] !== plan.drawings[end + 1].head && raw[end + 1] === raw[k] && plan.drawings[end + 1].head === plan.drawings[k].head) end += 1;
    const angles = plan.drawings.slice(k, end + 1).map(d => Math.round(Math.abs(d.seen)));
    out.steadied.push({view: row.view, who, way: row.way, from: k + 1, to: end + 1, seen: [Math.min(...angles), Math.max(...angles)], byAngle: raw[k], has: plan.drawings[k].head, shown: plan.drawings.slice(k, end + 1).some(d => d.inFrame)});
    k = end;
  }
  // A flip: a head shown for fewer than HEAD_RUN drawings between two others, against the way the walker turns.
  const rank = {face: 0, side: 1, back: 2}, runs = [];
  plan.drawings.forEach((d, k) => { const last = runs[runs.length - 1]; if (last && last.kind === d.head) last.to = k; else runs.push({kind: d.head, from: k, to: k}); });
  out.flips += runs.filter((r, i) => i > 0 && i < runs.length - 1 && r.to - r.from + 1 < HEAD_RUN && (rank[runs[i - 1].kind] - rank[r.kind]) * (rank[runs[i + 1].kind] - rank[r.kind]) > 0).length;
}
// Where the page's stepper shows them, in the views on the page: the drawings of a visit, counted from 1.
for (const view of viewsArg.split(',')) {
  for (const id of ['c3', 'c4']) {
    if (!VISITS.views[view].walks[id]) continue;
    const walker = {view, id, plans: {there: planWalk(view, id, 'there'), back: planWalk(view, id, 'back')}}, station = ROOM_VIEWS[view].stations?.[id] ?? null;
    const visit = planVisit(walker, station, 'stocked');
    const at = visit.frames.map((f, i) => ({i: i + 1, part: f.part, head: f.entry?.head ?? null, seen: f.entry ? Math.round(Math.abs(f.entry.seen)) : null, shown: Boolean(f.entry?.inFrame)})).filter(f => f.head === 'side' && f.shown && (f.part === 'there' || f.part === 'back'));
    if (!at.length) continue;
    const runs = [];
    for (const f of at) { const last = runs[runs.length - 1]; if (last && last.to === f.i - 1) { last.to = f.i; last.until = f.seen; } else runs.push({from: f.i, to: f.i, since: f.seen, until: f.seen, part: f.part}); }
    out.steps.push({view, who: ROOM_B_CREW[id].name, of: visit.frames.length, runs});
  }
}
out.shots = shots.record.map(r => ({file: `shots/${r.name}.webp`, who: r.name.split('-')[0], view: r.view, way: r.way, drawing: r.k + 1, seen: Math.round(Math.abs(r.seen)), width: Math.round(r.width), height: Math.round(r.height), head: planWalk(r.view, r.id, r.way).drawings[r.k].head}));
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(JSON.stringify({changed: out.changed, shown: out.shown, steadied: out.steadied, flips: out.flips, walks: out.walks, steps: out.steps}, null, 1));
console.log(out.shots.map(s => `${s.file} ${s.seen}° ${s.head} ${s.width}x${s.height}`).join('\n'));
