// The Lead's second condition on the foot-hold (18 November): the drawn feet, not the listed path, decide what a
// walker is in front of or behind, and the offset must never put a walker into furniture or over a piece they pass
// behind. For every drawing of every walk of a view that is in the frame:
//   - how near the drawn feet come to a piece's footprint, against how near the listed point comes;
//   - whether the drawn feet and the listed point agree on what hides the walker (which pieces are nearer than them
//     where their box is). Where they do not, the record says by how much: the width of the strip of the walker's
//     box that the piece covers in the one case and not in the other (the box is wider than the figure);
//   - and what kind of difference it is (hidingRuns): the drawings in a row in which the two differ about a piece.
//     Where they agree before the run and after it, and the walker is behind the piece on one side of the run and
//     not on the other, the walker goes behind the piece (or comes out from behind it) that many drawings earlier or
//     later than on the listed path: a shift. Where the walker is the same before and after, one of the two readings
//     has the piece hide the walker for those drawings alone: if it is the drawn one, that is a flicker.
// A piece that is in the room but not in the view's picture (its layers' own list of stations) hides nobody there.
// Usage: node furniture-check.mjs <view> <geo json> <record json> [occlusion json]
import {readFileSync, writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {furnitureOf} from '../module/room-b-views/furniture.mjs';

const [view, geoFile, record, occlusionFile = null] = process.argv.slice(2);
const occlusion = occlusionFile ? JSON.parse(readFileSync(occlusionFile, 'utf8')) : null;
const painted = occlusion ? [...new Set([...(occlusion.bands ?? []), ...(occlusion.capsuleBands ?? [])].flatMap(b => b.stations ?? []))] : null;
const cam = cameraOf(view), furn = furnitureOf(JSON.parse(readFileSync(geoFile, 'utf8')), cam, {painted}), st = cam.stage('390x844');
const U = 139.36, r2 = n => Math.round(n * 100) / 100;
// The pieces whose nearer part overlaps a walker's box (on the stage of focal length 1) by more than a sliver.
const hides = (at, unit, depth) => {
  const box = [at.nx - 40 * unit, at.ny - 243 * unit, at.nx + 40 * unit, at.ny + 3 * unit];
  return furn.nearer(depth).map(({outline, label}) => {
    const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
    const w = Math.min(box[2], Math.max(...xs)) - Math.max(box[0], Math.min(...xs)), h = Math.min(box[3], Math.max(...ys)) - Math.max(box[1], Math.min(...ys));
    return {label, w: w * st.f, h: h * st.f};
  }).filter(s => s.w > 2 && s.h > 2).sort((a, b) => (a.label < b.label ? -1 : 1));
};
const rows = [];
console.log(`view ${view}: ${furn.solids.map(s => `${s.label} (${r2(s.depth[0])} to ${r2(s.depth[1])} m${s.painted ? '' : ', not in this view\'s picture'})`).join(', ')}`);
for (const id of Object.keys(VISITS.views[view].walks)) {
  for (const way of ['there', 'back']) {
    const plan = planWalk(view, id, way);
    let least = {metres: Infinity}, leastListed = {metres: Infinity}, differ = 0, behind = new Set(), into = 0, shown = 0, farthest = 0;
    const detail = [], strips = [], seen = [];
    plan.drawings.forEach((d, k) => {
      if (!d.inFrame) { seen.push(null); return; }
      shown += 1;
      // How much of the walker's box is inside the frame (across), and how far the drawn feet are from the listed point.
      const half = 40 * d.at.unit, left = Math.max(-0.7002, d.at.nx - half), right = Math.min(0.7002, d.at.nx + half);
      detail.push({k, m: r2(d.m), showing: r2(Math.max(0, right - left) / (2 * half)), offPx: [r2((d.at.nx - d.true.nx) * st.f), r2((d.at.ny - d.true.ny) * st.f)], offM: r2(Math.hypot(d.drawnPoint[0] - d.point[0], d.drawnPoint[1] - d.point[1]))});
      const c = furn.clearance(d.drawnPoint), cl = furn.clearance(d.point);
      if (c.metres < least.metres) least = {...c, k, m: r2(d.m)};
      if (cl.metres < leastListed.metres) leastListed = {...cl, k};
      if (c.metres < 0.1) into += 1;
      farthest = Math.max(farthest, Math.hypot(d.drawnPoint[0] - d.point[0], d.drawnPoint[1] - d.point[1]));
      const drawn = hides(d.at, d.at.unit, d.drawnDepth), listed = hides(d.true, d.true.unit, d.depth);
      seen.push({drawn: drawn.map(s => s.label), listed: listed.map(s => s.label)});
      drawn.forEach(s => behind.add(s.label));
      if (drawn.map(s => s.label).join('|') !== listed.map(s => s.label).join('|')) {
        differ += 1;
        // The pieces one of the two is behind and the other is not, with the strip of the box each covers.
        for (const [side, mine, other] of [['drawn', drawn, listed], ['listed', listed, drawn]]) for (const s of mine) if (!other.some(q => q.label === s.label)) strips.push({drawing: k + 1, m: r2(d.m), piece: s.label, behindAs: side, widthPx: r2(s.w), heightPx: r2(s.h), boxWidthPx: r2(80 * d.at.unit * st.f)});
      }
    });
    // The runs: for each piece, the drawings in a row in which the drawn feet and the listed point differ about it.
    const runs = [];
    for (const piece of new Set(strips.map(q => q.piece))) {
      const has = (k, side) => (seen[k] ? seen[k][side].includes(piece) : null);
      for (let k = 0; k < seen.length; k += 1) {
        if (!seen[k] || has(k, 'drawn') === has(k, 'listed')) continue;
        let end = k;
        while (end + 1 < seen.length && seen[end + 1] && has(end + 1, 'drawn') !== has(end + 1, 'listed')) end += 1;
        // Before and after the run the two agree (or the walker is out of the frame, or the walk has ended).
        const before = k > 0 ? has(k - 1, 'drawn') : null, after = end + 1 < seen.length ? has(end + 1, 'drawn') : null;
        const drawnBehind = has(k, 'drawn');
        let kind;
        if (before === null || after === null) kind = 'at an end of what shows';
        else if (before !== after) kind = drawnBehind === after ? 'early' : 'late';
        else kind = drawnBehind !== before ? 'drawn alone' : 'listed alone';
        runs.push({piece, from: k + 1, to: end + 1, drawings: end - k + 1, kind, change: before !== null && after !== null && before !== after ? (after ? 'goes behind' : 'comes out from behind') : null, drawnBehind});
        k = end;
      }
    }
    const row = {view, id, who: plan.name, way, shown, offPathM: r2(farthest), nearest: {piece: least.label, metres: r2(least.metres), drawing: least.k}, nearestListed: {piece: leastListed.label, metres: r2(leastListed.metres)}, under10cm: into, behind: [...behind], hidingDiffers: differ, hidingStrips: strips, hidingRuns: runs, detail};
    rows.push(row);
    console.log(`${view} ${plan.name.padEnd(6)} ${way.padEnd(5)} ${String(shown).padStart(2)} in the frame; drawn feet at most ${row.offPathM} m off the path; nearest piece ${least.label} at ${row.nearest.metres} m (listed path: ${row.nearestListed.metres} m); under 0.1 m in ${into}; behind: ${row.behind.join(', ') || 'nothing'}; drawings where drawn and listed disagree on what hides them: ${differ}${runs.length ? ` (${runs.map(q => `${q.piece}, drawing${q.drawings > 1 ? `s ${q.from} to ${q.to}` : ` ${q.from}`}: ${q.change ? `${q.change} it ${q.drawings} drawing${q.drawings > 1 ? 's' : ''} ${q.kind}` : q.kind}`).join('; ')})` : ''}`);
  }
}
writeFileSync(record, JSON.stringify({what: `view ${view}: walkers against the furniture, by the drawn feet`, unitsPerMetre: U, rows}, null, 1));
