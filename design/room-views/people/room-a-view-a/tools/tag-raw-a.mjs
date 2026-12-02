// Room A view A: a walker's tag, drawing by drawing, as the page shows it: where it is, or that it is not shown and
// why (no place within reach, or the guard against flicker), with the visit's part. For looking at the runs: the
// stocked and the empty visit, both text sizes. Read only.
// Usage: node tag-raw-a.mjs <root> <html under page/> <out json> [phones, comma separated]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, record, phonesArg] = process.argv.slice(2);
const PHONES = phonesArg ? phonesArg.split(',') : ['390x844', '402x742', '430x932'];
const server = await serve(resolve(root));
const browser = await chromium.launch();
const out = [];
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}, deviceScaleFactor: 1});
  page.on('pageerror', e => console.log('page error', e.message));
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  await page.evaluate(p => globalThis.roomA.set({phone: p}), phone);
  await page.waitForFunction(p => globalThis.roomA.built?.phone === p && document.getElementById('loading').hidden, phone, {timeout: 30000});
  const rows = await page.evaluate(async () => {
    const A = globalThis.roomA, rows = [], r1 = n => (n === null || n === undefined ? null : Math.round(n * 10) / 10);
    for (const pct of [100, 200]) {
      await A.set({pct});
      const stations = A.overlay.measure().tags.map(t => ({id: t.id, box: t.box.map(r1), nudged: t.nudged}));
      for (const kind of ['stocked', 'empty']) for (const id of Object.keys(A.built.walks)) {
        const first = A.director.stepTo(id, kind, 0), v = A.director.visits.get(id), seq = [];
        for (let i = 0; i < first.count; i += 1) {
          A.director.stepTo(id, kind, i);
          const f = v.visit.frames[i], m = A.overlay.measure(), tag = m.walkerTags.find(t => t.id === id) ?? null;
          const w = A.director.walkers().find(q => q.id === id) ?? null;
          seq.push({n: i + 1, part: f.part, entry: Boolean(f.entry), walker: Boolean(w), box: w?.box ? w.box.map(r1) : null, feet: w?.feet ? w.feet.map(r1) : null, feetHidden: Boolean(w?.standing?.feetHidden),
            tag: tag ? {where: tag.where, side: tag.side ?? null, kept: tag.kept || null, why: tag.why ?? null, held: Boolean(tag.held), box: tag.box ? tag.box.map(r1) : null, far: r1(tag.far)} : null,
            station: m.tags.find(t => t.id === id)?.box.map(r1) ?? null});
        }
        A.director.cancel(id, {atOnce: true});
        rows.push({pct, kind, id, name: A.built.crew[id].name, stations, seq});
      }
    }
    await A.set({pct: 100});
    return rows;
  });
  out.push({phone, rows});
  await page.close();
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify(out));
for (const p of out) for (const r of p.rows) {
  const runs = [];
  for (const s of r.seq) {
    const key = !s.walker ? 'station' : s.tag && s.tag.box ? `${s.tag.side}${s.tag.kept ? ` (kept: ${s.tag.kept})` : ''}` : s.tag?.held ? 'guard' : 'no place';
    if (runs.length && runs[runs.length - 1].key === key) runs[runs.length - 1].to = s.n; else runs.push({key, from: s.n, to: s.n});
  }
  console.log(`${p.phone} ${r.pct}% ${r.kind} ${r.name}: ${runs.map(q => `${q.key} ${q.from}-${q.to} (${q.to - q.from + 1})`).join(', ')}`);
}
