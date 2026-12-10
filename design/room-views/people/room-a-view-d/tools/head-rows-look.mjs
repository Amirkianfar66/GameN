// Room A, views B to E: a walker's head rows against a box on the stage, for chosen drawings. For looking.
// Usage: node tools/head-rows-look.mjs <root folder> <view> <phone> <crew id> <box: x0,y0,x1,y1> <drawings: 3,5,7>
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, boxArg, framesArg] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(ph => globalThis.roomA.set({phone: ph, motion: 'live', pct: 100, unit: 'stocked'}), phone);
await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
const said = await page.evaluate(([who, box, frames]) => {
  const A = globalThis.roomA, r1 = n => Math.round(n * 10) / 10, out = [];
  for (const n of frames) {
    A.stepTo(who, n);
    const w = A.director.walkers().find(q => q.id === who), v = A.director.visits.get(who), f = v.visit.frames[n], h = f.entry?.v?.pose?.head ?? {};
    const rows = (w?.headRows ?? []).map(r => r.map(r1));
    const over = rows.map(r => (r[0] < box[2] && box[0] < r[2] && r[1] < box[3] && box[1] < r[3] ? [r1(Math.min(r[2], box[2]) - Math.max(r[0], box[0])), r1(Math.min(r[3], box[3]) - Math.max(r[1], box[1]))] : null));
    out.push({n, part: f.part, key: f.entry?.key, kind: `${h.kind}/${h.view ?? '-'}/tilt ${h.tilt ?? '-'}`, seen: f.entry ? r1(f.entry.seen) : null, unit: w?.box ? r1((w.box[2] - w.box[0]) / 80 * 100) / 100 : null, head: w?.head?.map(r1), over: over.map((o, i) => (o ? `row ${i} ${JSON.stringify(rows[i])} by ${o.join(' x ')}` : null)).filter(Boolean)});
  }
  A.stepOut();
  return out;
}, [id, boxArg.split(',').map(Number), framesArg.split(',').map(Number)]);
for (const r of said) console.log(JSON.stringify(r));
await browser.close();
server.close();
