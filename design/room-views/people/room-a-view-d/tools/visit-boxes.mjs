// Room A, views B to E: where a visitor's drawings stand on each stage through a whole visit, from the plan (the
// box the name tags use): the least room to each edge in each part of the visit, and what the walker is behind.
// Usage: node tools/visit-boxes.mjs <root> <view> <crew id, or "all"> <kind> [record json, or "-"] [phone ...]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, idArg, kind, recordFile = '-', ...asked] = process.argv.slice(2);
const record = {what: `Room A view ${view}: the least room each visitor's drawings keep to the stage's edges through a visit, by part (stage px; from the plan, the box the name tags use)`, view, kind, rows: []};
const PHONES = asked.length ? asked : ['390x844', '402x742', '430x932'], r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}});
  const problems = [];
  page.on('pageerror', e => problems.push(e.message));
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.lookError);
  if (error) { console.log(phone, error); await page.close(); continue; }
  const ids = idArg === 'all' ? await page.evaluate(() => Object.keys(window.built.walks)) : [idArg];
  for (const id of ids) {
  const said = await page.evaluate(([who, what]) => {
    const built = window.built, r = window.director.stepTo(who, what, 0);
    if (!r) return null;
    const v = window.director.visits.get(who), [W, H] = [built.P.W, built.P.SH];
    const rows = v.visit.frames.map((f, i) => {
      if (!f.entry) return {i, part: f.part, at: 'station'};
      if (!f.entry.inFrame) return {i, part: f.part, at: 'out of frame'};
      const where = built.where(v.w, f.entry), b = where.box;
      return {i, part: f.part, key: f.entry.key, box: b, edges: [b[0], W - b[2], b[1], H - b[3]], behind: where.behind, under: where.under, feetHidden: where.feetHidden, feet: where.feet, depth: where.depth};
    });
    window.director.cancel(who, {atOnce: true});
    return {stage: [W, H], rows};
  }, [id, kind]);
  if (!said) { console.log(phone, id, 'no visit'); continue; }
  console.log(`${phone} ${id} stage ${said.stage.join(' x ')}: ${said.rows.length} drawings`);
  const row = {phone, id, stage: said.stage, drawings: said.rows.length, parts: []};
  record.rows.push(row);
  const parts = [];
  for (const row of said.rows) { const last = parts[parts.length - 1]; if (last && last.part === row.part) last.rows.push(row); else parts.push({part: row.part, rows: [row]}); }
  for (const p of parts) {
    const drawn = p.rows.filter(r => r.box);
    if (!drawn.length) { console.log(`   ${p.part.padEnd(7)} ${p.rows[0].i}-${p.rows[p.rows.length - 1].i}: ${p.rows[0].at}`); continue; }
    const edge = k => { const q = drawn.reduce((a, b) => (b.edges[k] < a.edges[k] ? b : a)); return {px: r1(q.edges[k]), drawing: q.i + 1}; };
    row.parts.push({part: p.part, from: p.rows[0].i + 1, to: p.rows[p.rows.length - 1].i + 1, least: {left: edge(0), right: edge(1), top: edge(2), foot: edge(3)}, pastAnEdge: drawn.filter(q => Math.min(...q.edges) < 0).length, depthM: [r1(Math.min(...drawn.map(q => q.depth))), r1(Math.max(...drawn.map(q => q.depth)))]});
    const least = k => { const row = drawn.reduce((a, b) => (b.edges[k] < a.edges[k] ? b : a)); return `${r1(row.edges[k])} (drawing ${row.i})`; };
    const behind = [...new Set(drawn.flatMap(r => r.behind))], under = [...new Set(drawn.map(r => r.under).filter(Boolean))], hidden = drawn.filter(r => r.feetHidden).length;
    console.log(`   ${p.part.padEnd(7)} ${p.rows[0].i}-${p.rows[p.rows.length - 1].i}: least left ${least(0)}, right ${least(1)}, top ${least(2)}, foot ${least(3)}${behind.length ? ` | behind ${behind.join(', ')}` : ''}${under.length ? ` | under ${under.join(', ')}` : ''}${hidden ? ` | feet hidden in ${hidden}` : ''} | depth ${r1(Math.min(...drawn.map(r => r.depth)))} to ${r1(Math.max(...drawn.map(r => r.depth)))} m`);
  }
  }
  if (problems.length) console.log('   PROBLEMS', problems.join(' | ').slice(0, 400));
  await page.close();
}
await browser.close();
server.close();
if (recordFile !== '-') writeFileSync(recordFile, JSON.stringify(record, null, 1));
