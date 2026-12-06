// Room A, views B to E: a walker's tag plan and the station tags' hides, drawing by drawing, as text. For looking.
// Usage: node tools/tag-plan-look.mjs <root folder> <view> <phone> <crew id> [text %]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, pct = '100'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(view === 'A' ? `${server.url}page/dev.html` : `${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(([p, ph]) => globalThis.roomA.set({phone: ph, motion: 'live', pct: Number(p), unit: 'stocked'}), [pct, phone]);
await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
const said = await page.evaluate(who => {
  const A = globalThis.roomA, r1 = n => Math.round(n * 10) / 10;
  A.stepTo(who, 0);
  const frames = A.director.visits.get(who).visit.frames, rows = [];
  for (let n = 0; n < frames.length; n += 1) {
    A.stepTo(who, n);
    const m = A.overlay.measure(), t = m.walkerTags.find(q => q.id === who) ?? null, w = A.director.walkers().find(q => q.id === who) ?? null;
    rows.push({n, part: frames[n].part, tag: t ? (t.hidden ? `not shown (${t.why})` : `${t.where} [${t.box.map(r1).join(', ')}]${t.kept ? ` kept:${t.kept}` : ''}`) : '-', low: w?.low != null ? r1(w.low) : null, box: w?.box ? w.box.map(r1) : null, feetHidden: t?.feetHidden ?? null, feetLow: t?.feetLow ?? null,
      stations: m.tags.map(q => `${A.built.crew[q.id].name}${q.hidden ? ' HIDDEN' : ''}`).join(' '), issues: m.issues});
  }
  const m = A.overlay.measure();
  A.stepOut();
  return {rows, stage: [A.built.P.W, A.built.P.SH], hides: (m.hides ?? []).map(h => ({tag: A.built.crew[h.tag].name, under: h.under.map((u, i) => (u ? i : null)).filter(v => v !== null), hidden: h.hidden.map((u, i) => (u ? i : null)).filter(v => v !== null)})), stationTags: A.overlay.measure().tags.map(q => ({name: A.built.crew[q.id].name, box: q.box.map(r1)}))};
}, id);
console.log(`stage ${said.stage.join(' x ')}`);
for (const r of said.rows) console.log(`${String(r.n).padStart(3)} ${r.part.padEnd(6)} ${r.tag.padEnd(58)} low ${r.low ?? '-'}${r.feetHidden ? ' feet hidden' : ''}${r.feetLow ? ' feet low' : ''} | ${r.stations}${r.issues.length ? ` | ISSUES ${r.issues.join('; ')}` : ''}`);
console.log(JSON.stringify(said.hides));
console.log(JSON.stringify(said.stationTags));
await browser.close();
server.close();
