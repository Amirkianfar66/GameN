// Room A groundwork: the drawings of a visit as pictures, for looking at the rise, the settle and what stays behind.
// Usage: node visit-sheet.mjs <out dir> <id> <view> <phone> [which: rise|all|every-N] [crop: x,y,w,h]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [out, id, view, phone, which = 'rise', cropArg = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: 1});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/measure.html`);
await page.waitForFunction(() => window.measure);
const info = await page.evaluate(([v, who, p]) => { const i = window.measure.mount(v, who, p); window.measure.stage.el.style.overflow = 'hidden'; return i; }, [view, id, phone]);
const [W, H] = info.stage, crop = cropArg ? cropArg.split(',').map(Number) : [0, 0, W, H];
const pick = info.frames.map((f, i) => ({...f, i})).filter((f, k, all) => {
  if (which === 'all') return true;
  if (which.startsWith('every-')) return f.i % Number(which.slice(6)) === 0 || f.part === 'rise' || f.part === 'settle';
  // rise: the last frame at home, the rise, the first three of the walk; then the last three of the walk back, the settle, home
  const near = (part, n, fromEnd) => { const idx = all.filter(g => g.part === part).map(g => g.i); return (fromEnd ? idx.slice(-n) : idx.slice(0, n)).includes(f.i); };
  return f.part === 'rise' || f.part === 'settle' || near('there', 3, false) || near('back', 3, true) || (f.part === 'stop' && (f.i === 2 || f.i === all.length - 1));
});
const files = [], list = [];
for (const f of pick) {
  const got = await page.evaluate(i => window.measure.frame(i), f.i);
  await page.waitForTimeout(70);
  const file = `${out}/f-${String(f.i).padStart(3, '0')}-${got.part}.png`;
  await page.screenshot({path: file, clip: {x: 260 + crop[0], y: 260 + crop[1], width: crop[2], height: crop[3]}});
  files.push(file);
  list.push({i: f.i, part: got.part, key: got.key});
}
// The station as it is left.
await page.evaluate(() => window.measure.away());
await page.waitForTimeout(70);
await page.screenshot({path: `${out}/away.png`, clip: {x: 260 + crop[0], y: 260 + crop[1], width: crop[2], height: crop[3]}});
writeFileSync(`${out}/frames.json`, JSON.stringify({id, view, phone, frames: info.frames.length, shown: list}, null, 1));
await browser.close();
server.close();
console.log(`${info.frames.length} frames; shown ${list.map(l => `${l.i}:${l.part}${l.key ? `(${l.key})` : ''}`).join(' ')}`);
console.log(files.join(' '));
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
