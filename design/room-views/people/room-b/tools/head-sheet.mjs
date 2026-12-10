// Pictures for the head sketch sheet: one drawing of a walk on a plain ground at a phone's scale, with today's head
// or the sketched one. Each shot of the spec: {name, view, id, way, k, head: 'today' | 'sketch', phone, pad}.
// With "list <view> <id> <way>" it prints the walk's drawings instead.
// Usage: node head-sheet.mjs <out dir> <spec.mjs> [scale]   |   node head-sheet.mjs list <view> <id> <way>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const problems = [];
const open = async scale => {
  const page = await browser.newPage({viewport: {width: 440, height: 760}, deviceScaleFactor: scale});
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  await page.goto(`${server.url}tools/head-sheet.html`);
  await page.waitForFunction(() => window.sheet);
  return page;
};
if (args[0] === 'list') {
  const page = await open(1), rows = await page.evaluate(([v, id, way]) => window.sheet.list(v, id, way), args.slice(1));
  for (const r of rows) console.log(`${String(r.k).padStart(2)} ${String(r.drawing).padEnd(5)} seen ${r.seen.toFixed(0).padStart(5)} depth ${r.depth.toFixed(2)} ${r.inFrame ? 'in' : 'out'}`);
} else {
  const [out, specArg, scaleArg = '3'] = args;
  const {default: shots} = await import(pathToFileURL(resolve(specArg)).href);
  mkdirSync(out, {recursive: true});
  const page = await open(Number(scaleArg)), record = [];
  for (const shot of shots) {
    const info = await page.evaluate(s => window.sheet.show(s), shot);
    await page.waitForTimeout(60);
    const stage = await page.locator('#solo').boundingBox(), pad = shot.pad ?? 6;
    const x0 = Math.max(0, info.box[0] - pad), y0 = Math.max(0, info.box[1] - pad), x1 = Math.min(stage.width, info.box[2] + pad), y1 = Math.min(stage.height, info.box[3] + pad);
    const clip = shot.whole ? stage : {x: stage.x + x0, y: stage.y + y0, width: x1 - x0, height: y1 - y0};
    await page.screenshot({path: `${out}/${shot.name}.png`, clip});
    record.push({...shot, seen: info.seen, depth: info.depth, unit: info.unit, width: clip.width, height: clip.height});
  }
  writeFileSync(`${out}/shots.json`, JSON.stringify({record, problems}, null, 1));
  console.log(`${record.length} shots`);
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
