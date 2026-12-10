// Captures of a visit of any kind (stocked, brief, empty) on the page's own stage, by drawing number: the visit is
// started on a director with no clock, and the stage is drawn at each drawing's moment. For the page's pictures of
// view B and for my own eyes.
// Usage: node b-shots.mjs <page folder> <out dir> <view> <crew id> <kind> <a,b,c | every N> [crop x,y,w,h] [phone] [scale] [capsule state]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, view, id, kind, pick, cropArg = '', phone = '390x844', scaleArg = '2', capsuleArg = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
const state = capsuleArg || (kind === 'empty' ? 'empty' : 'stocked');
await page.evaluate(([v, p, s]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: 100, capsule: s}), [view, phone, state]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
const frames = await page.evaluate(([who, k]) => {
  const api = globalThis.roomB;
  api.manual({own: true});
  if (!who) return [];
  api.director.start(who, k, {at: 0});
  return api.director.visits.get(who).visit.frames.map(f => ({part: f.part, label: f.label ?? null, capsule: f.capsule ?? null, seen: f.entry ? Math.round(f.entry.seen) : null}));
}, [id === 'none' ? null : id, kind]);
const count = frames.length;
const list = !count ? [0] : pick.includes(',') || /^\d+$/.test(pick) && false ? pick.split(',').map(Number) : pick.startsWith('every') ? Array.from({length: Math.ceil(count / Number(pick.slice(5)))}, (_, i) => i * Number(pick.slice(5))) : pick.split(',').map(Number);
const crop = cropArg ? cropArg.split(',').map(Number) : null, record = [];
for (const k of list) {
  await page.evaluate(n => globalThis.roomB.moment(n * (1000 / 12) + 1), k);
  await page.waitForTimeout(80);
  const box = await page.locator('#stage').boundingBox();
  const clip = crop ? {x: box.x + crop[0], y: box.y + crop[1], width: crop[2], height: crop[3]} : box;
  const file = `${out}/${view}-${id}-${kind}-${String(k).padStart(3, '0')}.png`;
  await page.screenshot({path: file, clip});
  record.push({k, file, ...(frames[k] ?? {})});
  const f = frames[k] ?? {};
  console.log(String(k).padStart(3), (f.part ?? '').padEnd(6), String(f.seen ?? '').padStart(5), (f.label ?? '').padEnd(30), f.capsule ? `open ${f.capsule.open.toFixed(2)} portion ${f.capsule.portion} wrapper ${f.capsule.wrapper}` : '');
}
writeFileSync(`${out}/${view}-${id}-${kind}-record.json`, JSON.stringify({view, id, kind, phone, count, list, crop, scale: Number(scaleArg), record, problems}, null, 1));
await browser.close();
server.close();
console.log(`${count} drawings in the visit`, problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
