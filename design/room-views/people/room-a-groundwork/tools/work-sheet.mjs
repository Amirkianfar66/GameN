// Room A groundwork: a person's work at chosen moments, as pictures, large: for looking at what moves.
// Usage: node work-sheet.mjs <out dir> <id> <view> <phone> <scale> <crop x,y,w,h in stage px> <t ms>[,<t ms>...]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [out, id, view, phone, scaleArg, cropArg, timesArg] = process.argv.slice(2);
const scale = Number(scaleArg), crop = cropArg.split(',').map(Number), times = timesArg.split(',').map(Number);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: scale});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/measure.html`);
await page.waitForFunction(() => window.measure);
await page.evaluate(([v, who, p]) => { window.measure.mount(v, who, p); window.measure.stage.el.style.overflow = 'hidden'; }, [view, id, phone]);
const files = [];
for (const t of times) {
  await page.evaluate(ms => window.measure.at(ms), t);
  await page.waitForTimeout(60);
  const file = `${out}/t-${String(t).padStart(5, '0')}.png`;
  await page.screenshot({path: file, clip: {x: 260 + crop[0], y: 260 + crop[1], width: crop[2], height: crop[3]}});
  files.push(file);
}
await browser.close();
server.close();
console.log(files.join(' '));
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
