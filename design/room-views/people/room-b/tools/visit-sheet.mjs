// A contact sheet of one visit on the page's own stage: every Nth drawing (or a list of them), cropped to a part of
// the stage, with the drawing's number, part and beat. For my own eyes.
// Usage: node visit-sheet.mjs <page folder> <out dir> <view> <crew id> <every N | a,b,c> [crop x,y,w,h] [kind] [phone] [scale]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, view, id, pick = '4', cropArg = '', kind = 'stocked', phone = '390x844', scaleArg = '2'] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p, k]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: 100, capsule: k === 'empty' ? 'empty' : 'stocked'}), [view, phone, kind]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
const count = await page.evaluate(([who]) => { globalThis.roomB.stepTo(who, 0); return globalThis.roomB.step.count; }, [id]);
const list = pick.includes(',') ? pick.split(',').map(Number) : Array.from({length: Math.ceil(count / Number(pick))}, (_, i) => i * Number(pick));
const crop = cropArg ? cropArg.split(',').map(Number) : null, record = [];
for (const k of list) {
  const info = await page.evaluate(([who, n]) => { const api = globalThis.roomB; api.stepTo(who, n); const st = api.step, v = api.director.visits.get(who); return {index: st.index, count: st.count, part: st.part, label: v?.label ?? null, seen: st.entry ? Math.round(st.entry.seen) : null, behind: v?.standing?.behind ?? [], under: v?.standing?.under ?? null, capsule: api.built.capsule ? api.built.capsule.parts.shown : null, issues: api.overlay.measure().issues}; }, [id, k]);
  await page.waitForTimeout(90);
  const box = await page.locator('#stage').boundingBox();
  const clip = crop ? {x: box.x + crop[0], y: box.y + crop[1], width: crop[2], height: crop[3]} : box;
  await page.screenshot({path: `${out}/${view}-${id}-${String(k).padStart(3, '0')}.png`, clip});
  record.push({k, ...info});
  console.log(String(k).padStart(3), info.part.padEnd(6), String(info.seen).padStart(5), (info.label ?? '').padEnd(28), info.capsule ? `open ${info.capsule.open.toFixed(2)} portion ${info.capsule.portion} wrapper ${info.capsule.wrapper}` : '', info.behind.length ? `behind ${info.behind.join(', ')}` : '', info.under ? `under ${info.under}` : '', info.issues.length ? `ISSUES ${info.issues.join('; ')}` : '');
}
writeFileSync(`${out}/${view}-${id}-record.json`, JSON.stringify({view, id, kind, phone, count, list, record, problems}, null, 1));
await browser.close();
server.close();
console.log(`${count} drawings in the visit`, problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
