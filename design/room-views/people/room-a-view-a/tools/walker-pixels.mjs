// Room A, views B to E: a walker's drawn pixels against the box the name tags use, for chosen drawings of a visit.
// The walker's figure is shown alone on nothing, with the stage's own cut taken off, so pixels past the stage's
// edges are seen too. Edges are in the stage's px: a minus is past the edge.
// With a move, one point of the walk is moved first (no file is changed): the walker is made from the walk as it is then.
// With a pictures folder, each chosen drawing is also saved there as it was captured.
// Each drawing also has the lowest drawn pixel as the name tags are given it (worked out from the drawing's skeleton:
// the Lead's ruling of 30 November 2026, a tag at the feet goes by the drawn feet), against the pixels' own foot where
// the feet are in sight; and how much of the drawing is on the stage (a walker who comes in by the stage's side).
// For such a walker each drawing also has the edges of the part that is on the stage: how far the pixels between the
// stage's two sides go past its top and foot, and how far the pixels between its top and foot go past its sides.
// (A drawing half out by the right side may reach under the stage's foot only in the half that is not on the stage.)
// The rulings of 30 November 2026, later that day: the tags go by the lowest drawn pixel of the stride around a
// drawing (never above the drawing's own, which is what is held against the pixels here), by the head's highest
// pixel over the stride (the top of the tags' box), and by the whole drawing's outline as the view shows it, measured
// on one stage (tools/measure-outlines.mjs). Each drawing's outline is held against its pixels here, on this stage:
// how far a drawn pixel lies outside it at the most, and how much wider it is than the pixels.
// Usage: node tools/walker-pixels.mjs <root folder> <view> <crew id> <kind> <phone> <out json or -> <drawings: all, or 3,5,7> [move: <index>,<dx>,<dz> or -] [pictures folder]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, id, kind, phone, out, framesArg = 'all', moveArg = '-', shots = ''] = process.argv.slice(2);
const move = moveArg === '-' ? null : moveArg.split(',').map(Number);
if (shots) mkdirSync(shots, {recursive: true});
const DPR = 2, PAD = 80, r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 700, height: 1100}, deviceScaleFactor: DPR});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
// View A keeps its own look page (its stage is stage-a.mjs); the other views share one.
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const stage = await page.evaluate(pad => {
  const s = document.getElementById('stage');
  document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
  Object.assign(s.style, {overflow: 'visible', contain: 'none', background: 'transparent', margin: `${pad}px`});
  const b = s.getBoundingClientRect();
  return {x: b.left, y: b.top, W: window.built.P.W, H: window.built.P.SH};
}, PAD);
const plan = await page.evaluate(([who, what, move]) => {
  const walk = window.built.walks[who];
  if (move) walk.points[move[0]] = [walk.points[move[0]][0] + move[1], walk.points[move[0]][1] + move[2]];
  const r = window.director.stepTo(who, what, 0);
  if (!r) return null;
  const v = window.director.visits.get(who);
  return {points: walk.points.map(p => p.slice()), frames: v.visit.frames.map((f, n) => ({n, part: f.part, shown: Boolean(f.entry && f.entry.inFrame)}))};
}, [id, kind, move]);
if (!plan) { console.log('no visit'); process.exit(1); }
const frames = framesArg === 'all' ? plan.frames.filter(f => f.shown).map(f => f.n) : framesArg.split(',').map(Number);
const rows = [];
for (const n of frames) {
  const said = await page.evaluate(([who, what, n]) => {
    const d = window.director, built = window.built;
    d.cancelAll({atOnce: true});
    const r = d.stepTo(who, what, n);
    if (!r) return null;
    const v = d.visits.get(who), f = v.visit.frames[r.index];
    // The walker's figure alone.
    const world = document.getElementById('world'), keep = v.w.figure;
    const walk = el => { for (const child of el.children) { if (child === keep) { child.style.visibility = 'visible'; continue; } if (child.contains(keep)) { walk(child); continue; } child.style.visibility = 'hidden'; } };
    walk(world);
    const where = f.entry && f.entry.inFrame ? built.where(v.w, f.entry) : null, forTags = d.walkers().find(q => q.id === who) ?? null;
    const num = v => (Number.isFinite(v) ? v : null);
    return {index: r.index, part: r.part, key: f.entry?.key ?? null, inFrame: Boolean(f.entry && f.entry.inFrame), box: forTags?.box ?? (where ? where.box : null), feetHidden: where ? Boolean(where.feetHidden) : null,
      low: forTags ? num(forTags.lowOwn ?? forTags.low) : null, lowOfTheStride: forTags ? num(forTags.low) : null, feetOn: forTags ? forTags.feetOn !== false : null, bothBootsOn: forTags ? !forTags.feetX : null, rows: forTags?.rows ?? null, shown: getComputedStyle(keep).display !== 'none'};
  }, [id, kind, n]);
  if (!said) { problems.push(`no visit for ${id}`); break; }
  await page.waitForTimeout(150);
  const png = await page.screenshot({omitBackground: true, clip: {x: stage.x - PAD, y: stage.y - PAD, width: stage.W + 2 * PAD, height: stage.H + 2 * PAD}});
  if (shots) writeFileSync(join(shots, `${phone}-${id}-${n}.png`), png);
  const im = pixels(png), b = boxOf(im, (d, i) => d[i + 3] > 8, DPR), drawn = b ? b.map(v => r1(v - PAD)) : null;
  // The part between the stage's sides (for its top and foot), and the part between its top and foot (for its sides).
  const within = (x0, y0, x1, y1) => { const sub = {width: im.width, height: im.height, data: im.data}; return boxOf(sub, (d, i) => { const k = i / 4, x = (k % im.width) / DPR - PAD, y = Math.floor(k / im.width) / DPR - PAD; return d[i + 3] > 8 && x >= x0 && x < x1 && y >= y0 && y < y1; }, DPR); };
  const cols = within(0, -PAD, stage.W, stage.H + PAD), rowsIn = within(-PAD, 0, stage.W + PAD, stage.H);
  const onStageEdges = cols && rowsIn ? {top: r1(cols[1] - PAD), foot: r1(stage.H - (cols[3] - PAD)), left: r1(rowsIn[0] - PAD), right: r1(stage.W - (rowsIn[2] - PAD))} : null;
  const edges = box => box ? {left: r1(box[0]), right: r1(stage.W - box[2]), top: r1(box[1]), foot: r1(stage.H - box[3])} : null;
  const onStage = drawn ? {wide: r1(Math.max(0, Math.min(stage.W, drawn[2]) - Math.max(0, drawn[0]))), high: r1(Math.max(0, Math.min(stage.H, drawn[3]) - Math.max(0, drawn[1])))} : {wide: 0, high: 0};
  // The outline against the pixels: each row of pixels against the outline's rows it lies in (stage px).
  let outline = null;
  if (said.rows && drawn) {
    let miss = 0, missAt = null, area = 0, hull = 0;
    for (let y = 0; y < im.height; y += 1) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 < 0) continue;
      const top = y / DPR - PAD, left = x0 / DPR - PAD, right = (x1 + 1) / DPR - PAD;
      hull += (right - left) / DPR;
      // The outline's rows this row of pixels lies in (a row of pixels on the line between two takes either).
      const mine = said.rows.filter(q => q[1] <= top + 0.5 / DPR + 1e-6 && q[3] >= top + 0.5 / DPR - 1e-6);
      const by = mine.length ? Math.max(Math.min(...mine.map(q => q[0])) - left, right - Math.max(...mine.map(q => q[2])), 0) : right - left;
      if (by > miss) { miss = by; missAt = [r1((left + right) / 2), r1(top)]; }
    }
    for (const q of said.rows) area += (q[2] - q[0]) * (q[3] - q[1]);
    outline = {rows: said.rows.length, missPx: r1(miss), missAt, area: r1(area), pixelsHull: r1(hull)};
  }
  rows.push({drawing: said.index, part: said.part, key: said.key, tagsBox: said.box && said.box.map(r1), drawn, tagsBoxEdges: edges(said.box), drawnEdges: edges(drawn), drawnInsideTheBox: said.box && drawn ? {left: r1(drawn[0] - said.box[0]), right: r1(said.box[2] - drawn[2]), top: r1(drawn[1] - said.box[1]), foot: r1(said.box[3] - drawn[3])} : null,
    feetHidden: said.feetHidden, tagsLow: said.low === null ? null : r1(said.low), tagsLowOfTheStride: said.lowOfTheStride === null ? null : r1(said.lowOfTheStride), feetOn: said.feetOn, bothBootsOn: said.bothBootsOn,
    // (Against the pixels' own foot only where both boots are on the stage and in sight: at the frame's edge the page's low is that of the boot on the stage alone.)
    tagsLowUnderTheDrawnFoot: said.low !== null && drawn && !said.feetHidden && said.bothBootsOn ? r1(said.low - drawn[3]) : null, outline, onStage, onStageEdges});
}
await browser.close();
server.close();
const parts = {};
for (const r of rows) {
  if (!r.drawnEdges) continue;
  const p = parts[r.part] ??= {drawings: 0, pastTheFoot: [], pastASide: [], least: {}};
  p.drawings += 1;
  if (r.drawnEdges.foot < 0) p.pastTheFoot.push(r.drawing);
  if (r.drawnEdges.left < 0 || r.drawnEdges.right < 0) p.pastASide.push(r.drawing);
  for (const edge of ['left', 'right', 'top', 'foot']) if (!p.least[edge] || r.drawnEdges[edge] < p.least[edge].px) p.least[edge] = {px: r.drawnEdges[edge], drawing: r.drawing};
}
const off = rows.filter(r => r.drawnInsideTheBox).reduce((worst, r) => Math.min(worst, ...Object.values(r.drawnInsideTheBox)), Infinity);
if (framesArg !== 'all') for (const r of rows) console.log(`${phone} ${id} drawing ${r.drawing} (${r.part}): the tags' box ${JSON.stringify(r.tagsBoxEdges)}; the drawn pixels ${JSON.stringify(r.drawnEdges)}; the pixels are inside the box by ${JSON.stringify(r.drawnInsideTheBox)}`);
console.log(`${phone} ${id}${move ? `, point ${move[0]} moved ${move[1]} m east, ${move[2]} m north` : ''}: ${rows.length} drawings measured; the drawn pixels reach past the tags' box by ${r1(-off)} px at the most`);
for (const [part, p] of Object.entries(parts)) console.log(`   ${part.padEnd(7)} ${p.drawings} drawings: least left ${p.least.left.px} (drawing ${p.least.left.drawing}), right ${p.least.right.px} (${p.least.right.drawing}), top ${p.least.top.px} (${p.least.top.drawing}), foot ${p.least.foot.px} (${p.least.foot.drawing}); past the foot in ${p.pastTheFoot.length}${p.pastTheFoot.length ? ` (${p.pastTheFoot.join(', ')})` : ''}; past a side in ${p.pastASide.length}`);
// The tags' lowest drawn pixel against the pixels' own, where the feet are in sight: it must never be above them.
const lows = rows.filter(r => r.tagsLowUnderTheDrawnFoot !== null), tagsLow = lows.length ? {drawings: lows.length, least: lows.reduce((m, r) => (!m || r.tagsLowUnderTheDrawnFoot < m.px ? {px: r.tagsLowUnderTheDrawnFoot, drawing: r.drawing} : m), null), most: lows.reduce((m, r) => (!m || r.tagsLowUnderTheDrawnFoot > m.px ? {px: r.tagsLowUnderTheDrawnFoot, drawing: r.drawing} : m), null)} : null;
if (tagsLow) console.log(`   the tags' lowest drawn pixel is ${tagsLow.least.px} to ${tagsLow.most.px} px under the pixels' own foot, in ${tagsLow.drawings} drawings with the feet in sight`);
// The measured outline against the pixels on this stage.
const lined = rows.filter(r => r.outline), outlines = lined.length ? {drawings: lined.length, notMeasured: rows.filter(r => r.drawn && !r.outline).length, mostMissPx: Math.max(...lined.map(r => r.outline.missPx)), mostMissAt: lined.reduce((m, r) => (!m || r.outline.missPx > m.outline.missPx ? r : m), null).drawing, missOver1px: lined.filter(r => r.outline.missPx > 1).map(r => r.drawing), areaOverThePixelsHull: Number((lined.reduce((n, r) => n + r.outline.area, 0) / Math.max(1, lined.reduce((n, r) => n + r.outline.pixelsHull, 0))).toFixed(2))} : null;
if (outlines) console.log(`   the measured outline: ${outlines.drawings} drawings (${outlines.notMeasured} with none); a drawn pixel lies outside it by ${outlines.mostMissPx} px at the most (drawing ${outlines.mostMissAt}); by more than 1 px in ${outlines.missOver1px.length}${outlines.missOver1px.length ? ` (${outlines.missOver1px.slice(0, 12).join(', ')})` : ''}; its area is ${outlines.areaOverThePixelsHull} times the pixels' own rows'`);
const slivers = rows.filter(r => r.onStage.wide < 1 || r.onStage.high < 1).map(r => r.drawing);
// Of the part on the stage: the drawings whose pixels between the stage's sides go past its foot, or its top.
const cutOnStage = {foot: rows.filter(r => r.onStageEdges && r.onStageEdges.foot < 0).map(r => ({drawing: r.drawing, px: r.onStageEdges.foot, wide: r.onStage.wide})), top: rows.filter(r => r.onStageEdges && r.onStageEdges.top < 0).map(r => ({drawing: r.drawing, px: r.onStageEdges.top}))};
if (cutOnStage.foot.length) console.log(`   of the part on the stage, the pixels go past the stage's foot in ${cutOnStage.foot.length} drawing${cutOnStage.foot.length === 1 ? '' : 's'}: ${cutOnStage.foot.map(q => `${q.drawing} by ${-q.px} px (${q.wide} px of the drawing's width is on the stage)`).join(', ')}`);
if (slivers.length) console.log(`   nothing of the drawing is on the stage in ${slivers.length} drawing${slivers.length === 1 ? '' : 's'} (${slivers.join(', ')})`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
if (out && out !== '-') writeFileSync(out, JSON.stringify({what: `Room A view ${view}: ${id}'s drawn pixels against the box the name tags use, on the ${phone} phone (stage px; a minus is past the edge; the pixels are those more than 3% there, captured at ${DPR} device pixels to a CSS pixel)`, view, id, kind, phone, stage: [stage.W, stage.H], move, points: plan.points, parts, tagsLow, outlines, nothingOnTheStage: slivers, cutOnStage, rows, problems}, null, 1));
