// Room A, views B to E: the page's stage with one drawing of a visit on it, as a picture to look at.
// Usage: node tools/page-shot.mjs <root folder> <view> <phone> <crew id> <out folder> <drawing> [<drawing> ...] [--pct=200]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), pct = Number((args.find(a => a.startsWith('--pct=')) ?? '--pct=100').slice(6));
const [root, view, phone, id, out, ...frames] = args.filter(a => !a.startsWith('--'));
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}, deviceScaleFactor: 2});
await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(p => globalThis.roomA.set({motion: 'live', pct: p, unit: 'stocked'}), pct);
for (const n of frames.map(Number)) {
  const tag = await page.evaluate(([who, n]) => { const A = globalThis.roomA; A.stepTo(who, n); const t = A.overlay.measure().walkerTags.find(q => q.id === who); return t ? {where: t.where, box: t.box} : null; }, [id, n]);
  await page.waitForTimeout(150);
  await page.locator('#stage').screenshot({path: join(out, `${phone}-${id}-${n}-${pct}.png`)});
  console.log(n, JSON.stringify(tag));
}
await browser.close();
server.close();
