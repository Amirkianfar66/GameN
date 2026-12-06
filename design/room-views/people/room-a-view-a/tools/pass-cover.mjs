// Room A, views B to E: does a visitor who walks nearer the camera than a person at a station cover that person?
// For every drawing of every visit, on the three stages: where the visitor is drawn over a person at their station
// and their boxes meet, the visitor's drawing, captured alone, against that person's drawing, captured alone. From
// the pixels (stage px, squared): how much of the person's head (the box the page has for their face, or for their
// head where no face shows) and of their whole figure has the visitor drawn over it.
// Usage: node tools/pass-cover.mjs <root> <out json> <view> [ids, or "all"] [kind]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, record, view, idsArg = 'all', kind = 'stocked'] = process.argv.slice(2);
const PHONES = ['390x844', '402x742', '430x932'], DPR = 2, r1 = n => Math.round(n * 10) / 10, r3 = n => Math.round(n * 1000) / 1000;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], rows = [];
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: DPR});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${phone}: ${m.text()}`); });
  await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.lookError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); continue; }
  await page.evaluate(() => {
    document.body.style.background = 'transparent';
    document.getElementById('stage').style.background = 'transparent';
    window.passShow = el => { for (const child of document.getElementById('world').children) child.style.visibility = el === null ? '' : child === el ? 'visible' : 'hidden'; };
  });
  const size = await page.evaluate(() => { const s = document.getElementById('stage'); return [s.offsetWidth, s.offsetHeight]; });
  const clip = {x: 0, y: 0, width: size[0], height: size[1]};
  const ids = idsArg === 'all' ? await page.evaluate(() => Object.keys(window.built.walks)) : idsArg.split(',');
  // Each person at a station, alone: the people are held still on this page, so once is enough.
  const alone = {};
  for (const pid of await page.evaluate(() => Object.keys(window.built.people))) {
    const said = await page.evaluate(who => { const p = window.built.people[who], b = p.boxes(); window.passShow(p.handle.figure); return {name: window.built.crew[who].name, head: b.face ?? b.head ?? null, kind: b.face ? 'face' : 'head', figure: b.figure ?? null}; }, pid);
    alone[pid] = {...said, px: pixels(await page.screenshot({omitBackground: true, clip}))};
    await page.evaluate(() => window.passShow(null));
  }
  for (const id of ids) {
    const count = await page.evaluate(([who, k]) => window.director.stepTo(who, k, 0).count, [id, kind]);
    const row = {id, name: await page.evaluate(who => window.built.crew[who].name, id), phone, stage: size, frames: count, shown: 0, over: {}};
    for (let i = 0; i < count; i += 1) {
      const at = await page.evaluate(([who, k, n]) => {
        const s = window.director.stepTo(who, k, n);
        if (!s.entry || !s.entry.inFrame) return null;
        const world = [...document.getElementById('world').children], v = window.director.visits.get(who), w = window.director.walkers().find(q => q.id === who), mine = world.indexOf(v.w.figure), box = w?.box ?? null;
        const over = Object.entries(window.built.people).filter(([pid, p]) => {
          if (pid === who || !box) return false;
          const f = p.boxes().figure, there = world.indexOf(p.handle.figure);
          return Boolean(f) && there >= 0 && there < mine && getComputedStyle(p.handle.figure).display !== 'none' && box[0] < f[2] && box[2] > f[0] && box[1] < f[3] && box[3] > f[1];
        }).map(([pid]) => pid);
        if (over.length) window.passShow(v.w.figure);
        return {part: s.part, over};
      }, [id, kind, i]);
      if (!at) continue;
      row.shown += 1;
      if (!at.over.length) continue;
      const W = pixels(await page.screenshot({omitBackground: true, clip}));
      await page.evaluate(() => window.passShow(null));
      for (const pid of at.over) {
        const P = alone[pid], w = W.width, inBox = (b, x, y) => b && x >= b[0] * DPR && x < b[2] * DPR && y >= b[1] * DPR && y < b[3] * DPR;
        let head = 0, headCovered = 0, figure = 0, figureCovered = 0;
        for (let y = 0; y < W.height; y += 1) for (let x = 0; x < w; x += 1) {
          const k = (y * w + x) * 4 + 3;
          if (P.px.data[k] < 128) continue;
          const c = W.data[k] >= 128;
          figure += 1; if (c) figureCovered += 1;
          if (inBox(P.head, x, y)) { head += 1; if (c) headCovered += 1; }
        }
        const item = {drawing: i, part: at.part, headPx: r1(head / (DPR * DPR)), headCoveredPx: r1(headCovered / (DPR * DPR)), headShare: head ? r3(headCovered / head) : 0, figureShare: figure ? r3(figureCovered / figure) : 0};
        (row.over[pid] ??= {name: P.name, headIs: P.kind, drawings: []}).drawings.push(item);
      }
    }
    await page.evaluate(who => { window.passShow(null); window.director.cancel(who, {atOnce: true}); }, id);
    for (const o of Object.values(row.over)) {
      const any = o.drawings.filter(d => d.figureShare > 0), heads = o.drawings.filter(d => d.headCoveredPx > 0);
      o.figureCoveredIn = any.length; o.figureMost = any.reduce((m, d) => (!m || d.figureShare > m.figureShare ? d : m), null);
      o.headCoveredIn = heads.length; o.headMost = heads.reduce((m, d) => (!m || d.headShare > m.headShare ? d : m), null);
      console.log(`${row.name} ${phone}: drawn over ${o.name} in ${o.drawings.length} drawings where their boxes meet; covers part of ${o.name}'s figure in ${o.figureCoveredIn}${o.figureMost ? ` (most ${Math.round(o.figureMost.figureShare * 100)}% at drawing ${o.figureMost.drawing + 1})` : ''}; part of the ${o.headIs} in ${o.headCoveredIn}${o.headMost ? ` (most ${Math.round(o.headMost.headShare * 1000) / 10}% at drawing ${o.headMost.drawing + 1})` : ''}`);
    }
    if (!Object.keys(row.over).length) console.log(`${row.name} ${phone}: drawn over nobody at a station`);
    rows.push(row);
  }
  await page.close();
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify({what: `Room A view ${view}: a visitor drawn over a person at their station, every drawing of every ${kind} visit, from the pixels (stage px, squared; drawings numbered from 0)`, view, kind, rows, problems: [...new Set(problems)]}, null, 1));
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
