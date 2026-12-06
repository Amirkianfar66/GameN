// Room A: each walker's drawn head against the skeleton's head point, measured from the drawn pixels and written to
// module/room-a-views/measured-heads-<view>.mjs (the name tags go by it). One view at a time, and one file a view: a
// view's tags go by that view's own drawings, so measuring a later view changes nothing for an earlier one.
// Every drawing of every visitor's visits in the view (stocked, brief and empty), on one stage: the head alone, with
// what hides a walker behind nearer furniture taken off. For each kind of head a walker shows:
//   rows:  the head's outline as rows 2 drawing units high, with the farthest left and right a drawn pixel of the
//          head reaches in each (hair included);
//   face:  the same for the face alone: where the face's skin shows, and what lies between its skin in a row (eyes,
//          brows, mouth, glasses). The skin is read from the same head drawn with no light on it, each of its shapes
//          classed as skin or not by its own colour (tools/plain-head.mjs). A head seen from behind shows no face;
//   area:  the least area the drawn head has in any of its drawings (drawing units, squared).
// The Lead's ruling of 30 November 2026: a station's tag hides when any pixel of a walker's face is under it, or 1% or
// more of the walker's head, hair included. The numbers are in drawing units, so one stage serves all three.
// Usage: node tools/measure-heads.mjs <root folder> <view> [phone] [every nth drawing] [--look: write nothing]
import {createRequire} from 'node:module';
import {writeFileSync, existsSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), look = args.includes('--look');
const [root, view, phone = '390x844', everyArg = '1'] = args.filter(a => a !== '--look');
const DPR = 2, PAD = 80, every = Number(everyArg);
if (!/^[A-E]$/.test(view ?? '')) { console.log('one view, A to E'); process.exit(1); }
// A view's stage reads its file when the page loads: before the first measure there is an empty one (the measure
// itself reads the drawn pixels and the skeleton, never this file).
const FILE = join(resolve(root), `module/room-a-views/measured-heads-${view.toLowerCase()}.mjs`);
if (!existsSync(FILE) && !look) writeFileSync(FILE, 'export const HEADS_MEASURED = Object.freeze({});\n');
/** A row's height, and where the rows start from (drawing units about the head's point, y down). */
const ROW = 2, FROM = -80, ROWS = 80;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], found = {}, counts = {};
const page = await browser.newPage({viewport: {width: 700, height: 1100}, deviceScaleFactor: DPR});
page.on('pageerror', e => problems.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const stage = await page.evaluate(async pad => {
  const s = document.getElementById('stage');
  document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
  Object.assign(s.style, {overflow: 'visible', contain: 'none', background: 'transparent', margin: `${pad}px`});
  const rule = document.createElement('style');
  rule.textContent = '[data-rb-walker] [data-rb-part]:not([data-rb-part="head"]) { visibility: hidden !important; } [data-rb-walker] [data-rb-over] { visibility: hidden !important; }';
  document.head.append(rule);
  const b = s.getBoundingClientRect(), {KINDS} = await import('/page/people/room-b-views/visit-plan.mjs');
  return {x: b.left, y: b.top, W: window.built.P.W, H: window.built.P.SH, ids: Object.keys(window.built.walks), kinds: KINDS};
}, PAD);
const clip = {x: stage.x - PAD, y: stage.y - PAD, width: stage.W + 2 * PAD, height: stage.H + 2 * PAD};
for (const id of stage.ids) {
  const done = new Set();
  for (const visit of stage.kinds) {
    const count = await page.evaluate(([who, k]) => { const d = window.director; d.cancelAll({atOnce: true}); return d.stepTo(who, k, 0) ? d.visits.get(who).visit.frames.length : 0; }, [id, visit]);
    for (let n = 0; n < count; n += every) {
      const said = await page.evaluate(async ([who, k, n]) => {
        const {headKindOf} = await import('/tools/plain-head.mjs');
        for (const el of document.querySelectorAll('[data-ra-plain-head]')) el.remove();
        const d = window.director;
        d.cancelAll({atOnce: true});
        const r = d.stepTo(who, k, n), v = d.visits.get(who), f = v.visit.frames[r.index];
        if (!f.entry || !f.entry.inFrame) return null;
        const world = document.getElementById('world'), keep = v.w.figure;
        const walk = el => { for (const child of el.children) { if (child === keep) { child.style.visibility = 'visible'; continue; } if (child.contains(keep)) { walk(child); continue; } child.style.visibility = 'hidden'; } };
        walk(world);
        for (const g of keep.querySelectorAll('[mask]')) g.removeAttribute('mask');
        const at = v.w.placeOf(f.entry), h = headKindOf(f.entry);
        return {key: f.entry.key, kind: h.kind, flip: h.flip, head: h.head, feet: at.feet, unit: at.unit};
      }, [id, visit, n]);
      if (!said || done.has(said.key)) continue;
      done.add(said.key);
      await page.waitForTimeout(60);
      const im = pixels(await page.screenshot({omitBackground: true, clip}));
      // The same head with no light on it, alone, its skin shapes in one flat colour: where that colour shows, the face's skin shows.
      let bare = null;
      if (said.kind !== 'back') {
        await page.evaluate(async ([who, k, n]) => {
          const {skinHead} = await import('/tools/plain-head.mjs');
          const v = window.director.visits.get(who), f = v.visit.frames[n];
          v.w.figure.style.visibility = 'hidden';
          v.w.figure.parentElement.append(skinHead(v.w, f.entry));
        }, [id, visit, n]);
        await page.waitForTimeout(60);
        bare = pixels(await page.screenshot({omitBackground: true, clip}));
        await page.evaluate(() => { for (const el of document.querySelectorAll('[data-ra-plain-head]')) el.remove(); });
      }
      const u = said.unit, hx = said.feet[0] + u * (62 - said.head[0]), hy = said.feet[1] + u * (said.head[1] - 233);
      const mine = ((found[id] ??= {})[said.kind] ??= {top: Infinity, bottom: -Infinity, rows: Array.from({length: ROWS}, () => null), face: Array.from({length: ROWS}, () => null), faceTop: Infinity, faceBottom: -Infinity, area: Infinity, facePx: Infinity});
      const into = (rows, y, x0, x1) => {
        // The row of pixels reaches over these rows of the outline (its top and its foot may be in two of them).
        const y0 = (y / DPR - PAD - hy) / u, y1 = ((y + 1) / DPR - PAD - hy) / u;
        let left = (x0 / DPR - PAD - hx) / u, right = ((x1 + 1) / DPR - PAD - hx) / u;
        if (said.flip) [left, right] = [-right, -left];
        if (y0 < FROM || y1 > FROM + ROW * ROWS) problems.push(`${id} ${said.key}: the head reaches past the rows`);
        for (let k = Math.max(0, Math.floor((y0 - FROM) / ROW)); k <= Math.min(ROWS - 1, Math.floor((y1 - FROM) / ROW)); k += 1) rows[k] = rows[k] ? [Math.min(rows[k][0], left), Math.max(rows[k][1], right)] : [left, right];
        return [y0, y1];
      };
      let px = 0;
      for (let y = 0; y < im.height; y += 1) {
        let x0 = -1, x1 = -1;
        for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { if (x0 < 0) x0 = x; x1 = x; px += 1; }
        if (x0 < 0) continue;
        const [y0, y1] = into(mine.rows, y, x0, x1);
        mine.top = Math.min(mine.top, y0);
        mine.bottom = Math.max(mine.bottom, y1);
      }
      if (!px) { problems.push(`${id} ${said.key}: no head drawn`); continue; }
      mine.area = Math.min(mine.area, px / (DPR * DPR) / (u * u));
      if (bare) {
        // Skin's flat colour is green (plain-head.mjs FLAT): a pixel half skin or more counts.
        const d = bare.data;
        let skin = 0;
        for (let y = 0; y < bare.height; y += 1) {
          let x0 = -1, x1 = -1;
          for (let x = 0; x < bare.width; x += 1) { const i = (y * bare.width + x) * 4; if (d[i + 3] >= 128 && d[i + 1] >= 128 && d[i] < 128 && d[i + 2] < 128) { if (x0 < 0) x0 = x; x1 = x; skin += 1; } }
          if (x0 < 0) continue;
          const [y0, y1] = into(mine.face, y, x0, x1);
          mine.faceTop = Math.min(mine.faceTop, y0);
          mine.faceBottom = Math.max(mine.faceBottom, y1);
        }
        mine.facePx = Math.min(mine.facePx, skin / (DPR * DPR));
      }
      counts[`${id} ${said.kind}`] = (counts[`${id} ${said.kind}`] ?? 0) + 1;
    }
  }
}
await browser.close();
server.close();
// Rows are kept from a first row's top (a whole number of rows from the head's point) as left and right, one pair a
// row, rounded out to half a unit. A face's rows are rounded out the same way: the face is never taken smaller.
const down = v => Math.floor(v * 2) / 2, up = v => Math.ceil(v * 2) / 2;
const packed = (rows, top, bottom) => {
  const first = rows.findIndex(Boolean), last = rows.length - 1 - [...rows].reverse().findIndex(Boolean);
  if (first < 0) return null;
  const list = [];
  // A row between two others with no pixel of its own (a gap in the hair) takes its neighbours' reach: the outline has no hole.
  for (let k = first; k <= last; k += 1) { if (rows[k]) list.push(down(rows[k][0]), up(rows[k][1])); else list.push(...list.slice(-2)); }
  return {from: FROM + first * ROW, top: down(top), bottom: up(bottom), rows: list};
};
const out = Object.fromEntries(Object.keys(found).sort().map(id => [id, Object.fromEntries(Object.keys(found[id]).sort().map(kind => {
  const f = found[id][kind], head = packed(f.rows, f.top, f.bottom), face = packed(f.face, f.faceTop, f.faceBottom);
  return [kind, {...head, area: Math.floor(f.area), face}];
}))]));
for (const [key, n] of Object.entries(counts)) {
  const [id, kind] = key.split(' '), h = out[id][kind], lefts = h.rows.filter((_, i) => i % 2 === 0), rights = h.rows.filter((_, i) => i % 2 === 1);
  console.log(`${key}: ${n} drawings, ${h.rows.length / 2} rows, top ${h.top}, foot ${h.bottom}, left ${Math.min(...lefts)}, right ${Math.max(...rights)}, area ${h.area}; face ${h.face ? `${h.face.rows.length / 2} rows, top ${h.face.top}, foot ${h.face.bottom}, the least skin ${Math.round(found[id][kind].facePx)} px` : 'none'}`);
}
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].slice(0, 12).join(' | ')}` : 'no errors');
if (!look && !problems.length) {
  const head = `// Written by tools/measure-heads.mjs from the measure of the drawn walkers: do not edit by hand.
// Each walker's head as it is drawn, by the kind of head, about the skeleton's head point, in drawing units, as the
// stage has it (x to the stage's right, y down), for a head that is not drawn the other way round (one that is, is
// the mirror of this). rows: the outline, hair included, as left and right, one pair a row, each row ${ROW} units
// high, the first row's top at "from"; top and bottom: the head's own. face: the same for the face alone (where the
// face's skin shows, and what lies between its skin in a row), or null for a head that shows no face. area: the
// least area the drawn head has (units, squared). From the drawn pixels of the visits' drawings in view ${view}: the
// farthest any of them reaches in each row, rounded out to half a unit.
// The name tags of view ${view} go by these: a station's tag hides when any pixel of a walker's face is under it, or
// 1% or more of the walker's head.
// Room A, views A to E: development files.
`;
  writeFileSync(FILE, `${head}export const HEADS_MEASURED = Object.freeze(${JSON.stringify({row: ROW, people: out})});\n`);
  console.log(`written: view ${view}, ${Object.keys(out).length} people`);
}
