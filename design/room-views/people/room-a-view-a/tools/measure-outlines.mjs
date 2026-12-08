// Room A: each walker's drawing as it shows in a view, measured from the drawn pixels and written to
// module/room-a-views/measured-outlines-<view>.mjs (the name tags go by it: a station's tag hides while a walker's
// drawing lies under a tenth or more of it, the Lead's ruling of 30 November 2026). One view at a time, and one file
// a view, as for the heads (tools/measure-heads.mjs).
// Every drawing of every visitor's visits in the view (stocked, brief and empty): the walker's figure alone, as the
// view shows it, so what stands nearer the camera has already been taken out of it. The shadow on the deck is
// another layer and is not counted. The outline is kept as rows 8 drawing units high from the feet's point, with the
// farthest left and right a drawn pixel reaches in each, rounded out to whole units. They are in drawing units. Each
// drawing is looked at on the three stages, and its outline is the farthest it reaches on any of them: what stands
// nearer the camera is painted at each stage's own size, so its edge does not fall on quite the same line of every
// stage's drawing.
// At the food unit there is one thing more. The visitor stands in one place while the arms work, and the plan
// numbers those drawings as it makes them: one stage may have a drawing another has not, so a drawing's number there
// does not name the same pose on every stage. So the whole of a visit's time at the unit has one outline, under the
// name "at-<the visit's kind>": the farthest any of its drawings reaches in each row, on any of the three stages.
// Usage: node tools/measure-outlines.mjs <root folder> <view> [--look: write nothing]
import {createRequire} from 'node:module';
import {writeFileSync, existsSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), look = args.includes('--look');
const [root, view] = args.filter(a => a !== '--look');
const DPR = 2, PAD = 200, ROW = 8, PHONES = ['390x844', '402x742', '430x932'];
/** The name an outline is kept under: the drawing's own, but for the time at the food unit, which has one for the visit's kind. */
const nameOf = key => key.replace(/^at-([a-z]+)-\d+$/, 'at-$1');
if (!/^[A-E]$/.test(view ?? '')) { console.log('one view, A to E'); process.exit(1); }
// A view's stage reads its file when the page loads: before the first measure there is an empty one.
const FILE = join(resolve(root), `module/room-a-views/measured-outlines-${view.toLowerCase()}.mjs`);
if (!existsSync(FILE) && !look) writeFileSync(FILE, 'export const OUTLINES_MEASURED = Object.freeze({});\n');
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], bands = {}, names = {}, counts = {};
for (const phone of PHONES) {
const first = phone === PHONES[0];
const page = await browser.newPage({viewport: {width: 900, height: 1300}, deviceScaleFactor: DPR});
page.on('pageerror', e => problems.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const stage = await page.evaluate(async pad => {
  const s = document.getElementById('stage');
  document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
  Object.assign(s.style, {overflow: 'visible', contain: 'none', background: 'transparent', margin: `${pad}px`});
  const b = s.getBoundingClientRect(), {KINDS} = await import('/page/people/room-b-views/visit-plan.mjs');
  return {x: b.left, y: b.top, W: window.built.P.W, H: window.built.P.SH, ids: Object.keys(window.built.walks), kinds: KINDS};
}, PAD);
const clip = {x: stage.x - PAD, y: stage.y - PAD, width: stage.W + 2 * PAD, height: stage.H + 2 * PAD};
for (const id of stage.ids) {
  const mine = (bands[id] ??= {}), done = new Set(), seen = new Set();
  for (const visit of stage.kinds) {
    const count = await page.evaluate(([who, k]) => { const d = window.director; d.cancelAll({atOnce: true}); return d.stepTo(who, k, 0) ? d.visits.get(who).visit.frames.length : 0; }, [id, visit]);
    for (let n = 0; n < count; n += 1) {
      const at = await page.evaluate(([who, k, n]) => {
        const d = window.director;
        d.cancelAll({atOnce: true});
        const r = d.stepTo(who, k, n), v = d.visits.get(who), f = v.visit.frames[r.index];
        if (!f.entry || !f.entry.inFrame) return null;
        // The walker's figure alone, as the view shows it: what hides it behind nearer furniture stays on.
        const world = document.getElementById('world'), keep = v.w.figure;
        const walk = el => { for (const child of el.children) { if (child === keep) { child.style.visibility = 'visible'; continue; } if (child.contains(keep)) { walk(child); continue; } child.style.visibility = 'hidden'; } };
        walk(world);
        const p = v.w.placeOf(f.entry);
        return {key: f.entry.key, part: f.part, feet: p.feet, unit: p.unit, name: window.built.crew[who].name};
      }, [id, visit, n]);
      if (!at) continue;
      names[id] = at.name;
      const unitTime = /^at-[a-z]+-\d+$/.test(at.key);
      if (unitTime !== (at.part === 'at')) problems.push(`${at.name} ${at.key}: a drawing of the part "${at.part}" with that name`);
      // A drawing looked at once on a stage is not looked at again there (a walk's drawings are the same in every kind of visit: the first stage checks that they are).
      if (done.has(first ? `${visit} ${at.key}` : at.key)) continue;
      done.add(first ? `${visit} ${at.key}` : at.key);
      const again = first && !unitTime && seen.has(at.key);
      seen.add(at.key);
      await page.waitForTimeout(60);
      const im = pixels(await page.screenshot({omitBackground: true, clip}));
      const fx = at.feet[0] + PAD, fy = at.feet[1] + PAD, u = at.unit, rowsNow = new Map();
      for (let y = 0; y < im.height; y += 1) {
        let x0 = -1, x1 = -1;
        for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { if (x0 < 0) x0 = x; x1 = x; }
        if (x0 < 0) continue;
        // The row of pixels reaches over these rows of the outline (its top and its foot may be in two of them).
        const y0 = (y / DPR - fy) / u, y1 = ((y + 1) / DPR - fy) / u, left = Math.floor((x0 / DPR - fx) / u), right = Math.ceil(((x1 + 1) / DPR - fx) / u);
        for (let k = Math.floor(y0 / ROW); k <= Math.floor((y1 - 1e-9) / ROW); k += 1) { const b = rowsNow.get(k); rowsNow.set(k, b ? [Math.min(b[0], left), Math.max(b[1], right)] : [left, right]); }
      }
      const name = nameOf(at.key), same = (p, q) => p.size === q.size && [...p].every(([k, b]) => q.has(k) && q.get(k)[0] === b[0] && q.get(k)[1] === b[1]);
      counts[`${id} ${name}`] = (counts[`${id} ${name}`] ?? 0) + 1;
      if (!mine[name]) mine[name] = rowsNow;
      else if (again) { if (!same(mine[name], rowsNow)) problems.push(`${at.name} ${at.key}: two kinds of visit draw it differently`); }
      else for (const [k, b] of rowsNow) { const q = mine[name].get(k); mine[name].set(k, q ? [Math.min(q[0], b[0]), Math.max(q[1], b[1])] : b); }
    }
  }
  console.log(`${phone} ${names[id]}: ${Object.keys(mine).length} outlines`);
}
await page.close();
}
await browser.close();
server.close();
// Whole numbers from -128 to 127: the first row's place, then left and right for each row down (a row with nothing
// drawn in it, between two others, has left and right alike).
const people = {};
for (const [id, mine] of Object.entries(bands)) {
  people[id] = {};
  let rowsIn = 0, empty = 0;
  for (const [name, rowsOf] of Object.entries(mine)) {
    const ks = [...rowsOf.keys()].sort((a, b) => a - b), list = ks.length ? [ks[0]] : [0];
    for (let k = ks[0]; ks.length && k <= ks[ks.length - 1]; k += 1) { const b = rowsOf.get(k) ?? [0, 0]; list.push(b[0], b[1]); }
    if (list.some(v => v < -128 || v > 127)) { problems.push(`${names[id]} ${name}: the outline reaches past what a row can hold`); continue; }
    people[id][name] = Buffer.from(Int8Array.from(list).buffer).toString('base64');
    rowsIn += ks.length;
    if (!ks.length) empty += 1;
  }
  const units = Object.keys(mine).filter(name => /^at-[a-z]+$/.test(name));
  console.log(`${names[id]}: ${Object.keys(people[id]).length} outlines, ${rowsIn} rows${empty ? `, ${empty} with nothing of the walker in sight` : ''}; at the food unit: ${units.map(name => `${name} from ${counts[`${id} ${name}`]} drawings`).join(', ')}`);
}
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].slice(0, 12).join(' | ')}` : 'no errors');
if (!look && !problems.length) {
  const head = `// Written by tools/measure-outlines.mjs from the measure of the drawn walkers: do not edit by hand.
// Each walker's drawing as view ${view} shows it (behind whatever stands nearer the camera; the deck's shadow is not
// counted), by the drawing's own name in the visit's plan: its outline as rows ${ROW} drawing units high from the
// feet's point, as the stage has it (x to the stage's right, y down). Each is whole numbers from -128 to 127 written
// as text (base64): the first row's place (rows from the feet's point; a minus is above it), then the farthest left
// and right a drawn pixel reaches in each row down, rounded out to whole units.
// Each is the farthest the drawing reaches on any of the three stages. The time at the food unit has one outline for
// a visit's kind ("at-stocked", "at-brief", "at-empty"): the farthest any of its drawings reaches in each row (a
// drawing's number there does not name the same pose on every stage).
// The name tags of view ${view} go by these: a station's tag hides while a walker's drawing lies under a tenth or
// more of it.
// Room A, views A to E: development files.
`;
  writeFileSync(FILE, `${head}export const OUTLINES_MEASURED = Object.freeze(${JSON.stringify({row: ROW, people})});\n`);
  console.log(`written: view ${view}, ${Object.keys(people).length} people`);
}
