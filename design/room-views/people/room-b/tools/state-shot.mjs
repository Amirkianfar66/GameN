// A capture of the page's stage in a chosen state: view, phone, text size, and one drawing of one person's visit
// (the page's own stepper). For looking at a state a check has flagged.
// Usage: node state-shot.mjs <page folder> <out png> <view> <phone> <pct> [crew id] [drawing, from 1] [scale]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, view, phone, pct, id = '', nth = '1', scaleArg = '2'] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p, s]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: Number(s), capsule: 'stocked'}), [view, phone, pct]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
if (id) await page.evaluate(([who, n]) => globalThis.roomB.stepTo(who, n), [id, Number(nth) - 1]);
await page.waitForTimeout(150);
const issues = await page.evaluate(() => globalThis.roomB.overlay.measure().issues);
await page.locator('#stage').screenshot({path: out});
await browser.close();
server.close();
console.log(out, 'issues:', JSON.stringify(issues), problems.length ? problems.join('; ') : 'no errors');
