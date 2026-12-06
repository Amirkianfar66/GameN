// Room A, views B to E: is a visitor's head ever covered? For every drawing of every visit, on the three stages: the
// visitor's own head, captured alone, against everything the stage draws over the visitor (whoever at a station is
// nearer, the pieces that stand on the deck, what a station keeps), captured alone. From the pixels:
//   covered: how many of the head's pixels have something drawn over them (stage px, squared);
//   gap: how far the nearest covering pixel is from the head's own pixels (stage px), up to 60.
// The Lead's rule (19 November): the visitor's face must stay clear on all three stages; nothing covers the face.
// With moves, points of each named visitor's walk are moved first (no file is changed: the walker is made from the
// walk as it is then): "<index>,<dx>,<dz>" for each point, with ";" between them.
// Usage: node tools/face-clear.mjs <root> <out json> <view> [ids, or "all"] [kind] [moves]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, record, view, idsArg = 'all', kind = 'stocked', movesArg = ''] = process.argv.slice(2);
const moves = movesArg ? movesArg.split(';').map(m => m.split(',').map(Number)) : [];
let movedPoints = null;
const PHONES = ['390x844', '402x742', '430x932'], DPR = 2, REACH = 60, r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], rows = [];
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: DPR});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${phone}: ${m.text()}`); });
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.lookError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); continue; }
  await page.evaluate(() => {
    const rule = document.createElement('style');
    rule.id = 'face-rule';
    document.head.append(rule);
    document.body.style.background = 'transparent';
    document.getElementById('stage').style.background = 'transparent';
    window.faceShow = (id, what) => {
      const world = document.getElementById('world'), w = window.director.visits.get(id).w, all = [...world.children], at = all.indexOf(w.figure);
      all.forEach((el, i) => { el.style.visibility = what === 'head' ? (el === w.figure ? 'visible' : 'hidden') : what === 'over' ? (i > at ? 'visible' : 'hidden') : ''; });
      // Inside a container that holds several layers (the shadows), nothing is over anyone.
      rule.textContent = what === 'head' ? '[data-rb-walker] [data-rb-part]:not([data-rb-part="head"]) { visibility: hidden !important; } [data-rb-walker] [data-rb-over] { visibility: hidden !important; }' : '';
    };
  });
  const size = await page.evaluate(() => { const s = document.getElementById('stage'); return [s.offsetWidth, s.offsetHeight]; });
  const clip = {x: 0, y: 0, width: size[0], height: size[1]};
  const ids = idsArg === 'all' ? await page.evaluate(() => Object.keys(window.built.walks)) : idsArg.split(',');
  for (const id of ids) {
    if (moves.length) movedPoints = await page.evaluate(([who, list]) => { const walk = window.built.walks[who]; for (const [i, dx, dz] of list) walk.points[i] = [Math.round((walk.points[i][0] + dx) * 1000) / 1000, Math.round((walk.points[i][1] + dz) * 1000) / 1000]; return walk.points.map(p => p.slice()); }, [id, moves]);
    const count = await page.evaluate(([who, k]) => window.director.stepTo(who, k, 0).count, [id, kind]);
    const row = {id, phone, stage: size, frames: count, shown: 0, covered: [], least: null, leastBy: {}};
    for (let i = 0; i < count; i += 1) {
      const at = await page.evaluate(([who, k, n]) => { const s = window.director.stepTo(who, k, n), v = window.director.visits.get(who), f = v.visit.frames[n]; return {part: s.part, key: s.entry?.key ?? null, inFrame: Boolean(s.entry && s.entry.inFrame), label: f.label ?? null, under: v.standing?.under ?? null}; }, [id, kind, i]);
      if (!at.inFrame) continue;
      row.shown += 1;
      await page.evaluate(who => window.faceShow(who, 'head'), id);
      const head = pixels(await page.screenshot({omitBackground: true, clip}));
      await page.evaluate(who => window.faceShow(who, 'over'), id);
      const over = pixels(await page.screenshot({omitBackground: true, clip}));
      const w = head.width, h = head.height, H = head.data, C = over.data;
      let covered = 0, x0 = w, y0 = h, x1 = -1, y1 = -1, any = 0;
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
        const k = (y * w + x) * 4 + 3;
        if (H[k] < 128) continue;
        any += 1;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (C[k] >= 128) covered += 1;
      }
      if (!any) continue;
      // The nearest covering pixel to the head's own pixels: looked for round the head's box, then measured to the head.
      let gap = null;
      if (!covered) {
        const R = REACH * DPR, near = [];
        for (let y = Math.max(0, y0 - R); y <= Math.min(h - 1, y1 + R); y += 1) for (let x = Math.max(0, x0 - R); x <= Math.min(w - 1, x1 + R); x += 1) if (C[(y * w + x) * 4 + 3] >= 128) near.push([x, y]);
        if (near.length) {
          // The head's outline pixels only (a head pixel with a clear neighbour), to keep this quick.
          const edge = [];
          for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
            if (H[(y * w + x) * 4 + 3] < 128) continue;
            const clear = x === 0 || y === 0 || x === w - 1 || y === h - 1 || H[(y * w + x - 1) * 4 + 3] < 128 || H[(y * w + x + 1) * 4 + 3] < 128 || H[((y - 1) * w + x) * 4 + 3] < 128 || H[((y + 1) * w + x) * 4 + 3] < 128;
            if (clear) edge.push([x, y]);
          }
          let best = Infinity;
          for (const [cx, cy] of near) { for (const [ex, ey] of edge) { const d = (cx - ex) * (cx - ex) + (cy - ey) * (cy - ey); if (d < best) best = d; } }
          gap = Math.sqrt(best) / DPR;
        }
      }
      const item = {i, part: at.part, key: at.key, label: at.label, under: at.under, headBox: [x0, y0, x1 + 1, y1 + 1].map(v => r1(v / DPR)), coveredPx: r1(covered / (DPR * DPR)), headPx: r1(any / (DPR * DPR)), gap: gap === null ? null : r1(gap)};
      if (covered) row.covered.push(item);
      if (!covered && gap !== null && (row.least === null || gap < row.least.gap)) row.least = item;
      // The same, for each part of the visit (the walk there, the stay at the unit, the walk back, getting up and settling).
      if (!covered && gap !== null && (!row.leastBy[at.part] || gap < row.leastBy[at.part].gap)) row.leastBy[at.part] = {gap: item.gap, i, label: at.label};
      if (covered && (row.worst === undefined || item.coveredPx > row.worst.coveredPx)) row.worst = item;
    }
    await page.evaluate(who => { window.faceShow(who, 'all'); window.director.cancel(who, {atOnce: true}); }, id);
    rows.push(row);
    console.log(`${id} ${phone}: ${row.shown} drawings in the frame; head covered in ${row.covered.length}${row.worst ? ` (most ${row.worst.coveredPx} of ${row.worst.headPx} px at ${row.worst.part} ${row.worst.i + 1}${row.worst.label ? ` "${row.worst.label}"` : ''})` : ''}; nearest clear gap ${row.least ? `${row.least.gap} px at ${row.least.part} ${row.least.i + 1}` : 'over 60 px'}; by part ${Object.entries(row.leastBy).map(([part, l]) => `${part} ${l.gap}`).join(', ') || 'none within 60 px'}`);
  }
  await page.close();
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify({what: `Room A view ${view}: a visitor's head against everything drawn over the visitor, every drawing of every visit, from the pixels (stage px)`, view, kind, reachPx: REACH, ...(moves.length ? {moved: moves, points: movedPoints} : {}), rows, problems: [...new Set(problems)]}, null, 1));
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
