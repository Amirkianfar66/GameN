// Room A, views B to E: pictures of a view's composed stage on each phone, for looking at.
// Usage: node tools/look.mjs <root folder> <out dir> <view> [scale] [query, e.g. fronts=0] [script to run in the page]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, scaleArg = '2', query = '', script = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [];
for (const phone of ['390x844', '402x742', '430x932']) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: Number(scaleArg)});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${phone}: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) problems.push(`${phone}: ${r.status()} ${r.url()}`); });
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}${query ? `&${query}` : ''}`);
  try { await page.waitForFunction(() => window.lookReady, null, {timeout: 20000}); } catch (e) { problems.push(`${phone}: the page did not come up`); await page.close(); break; }
  const error = await page.evaluate(() => window.lookError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); break; }
  if (script) { const said = await page.evaluate(script); if (said !== undefined) console.log(phone, JSON.stringify(said)); }
  await page.waitForTimeout(200);
  await page.locator('#stage').screenshot({path: `${out}/view-${view}-${phone}.png`});
  await page.close();
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 3000)}` : 'no errors');
