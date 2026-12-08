// Room A, views B to E: a part of the look page's stage, larger, as a picture to look at.
// Usage: node tools/stage-shot.mjs <root folder> <view> <phone> <out png> <x0,y0,x1,y1 in stage px> [times larger] [crew id kind drawing]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, out, cropArg, zoomArg = '3', id, kind = 'stocked', frame] = process.argv.slice(2);
const crop = cropArg.split(',').map(Number), zoom = Number(zoomArg);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 900}, deviceScaleFactor: zoom});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const error = await page.evaluate(() => window.lookError);
if (error) { console.log('PROBLEM', error); process.exit(1); }
if (id) await page.evaluate(([who, what, n]) => window.director.stepTo(who, what, Number(n)), [id, kind, frame]);
await page.waitForTimeout(400);
const box = await page.locator('#stage').boundingBox();
await page.screenshot({path: out, clip: {x: box.x + crop[0], y: box.y + crop[1], width: crop[2] - crop[0], height: crop[3] - crop[1]}});
console.log(errors.length ? `PROBLEMS: ${errors.join(' | ')}` : 'no errors');
await browser.close();
server.close();
