// Room A, views B to E: one part of a review file, as a picture to look at.
// Usage: node tools/sheet-part.mjs <review.html> <css selector> <out png> [window width] [device pixels to a CSS pixel]
import {createRequire} from 'node:module';
import {dirname, basename, resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [file, selector, out, wide = '390', dpr = '2'] = process.argv.slice(2);
const server = await serve(resolve(dirname(file)));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: Number(wide), height: 844}, deviceScaleFactor: Number(dpr)});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(server.url + basename(file));
await page.waitForFunction(() => /arrived whole|damaged/.test(document.getElementById('whole')?.textContent ?? ''), null, {timeout: 20000});
await page.waitForTimeout(400);
await page.locator(selector).screenshot({path: out});
console.log(errors.length ? `PROBLEMS: ${errors.join(' | ')}` : 'no errors');
await browser.close();
server.close();
