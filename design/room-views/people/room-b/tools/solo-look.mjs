// A view's people at their stations, each alone and large on a plain ground, side by side: for looking at a pose.
// Usage: node solo-look.mjs <view> <out dir> <crew id>[,<crew id>...] [unit]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [view, out, idsArg, unitArg = '2.2'] = process.argv.slice(2);
const ids = idsArg.split(','), unit = Number(unitArg), W = Math.round(200 * unit), H = Math.round(275 * unit);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: W, height: H}, deviceScaleFactor: 1});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/measure.html`);
await page.waitForFunction(() => window.measure);
await page.evaluate(() => { document.body.style.background = '#5A4064'; });
for (const id of ids) {
  await page.evaluate(([v, who, u, w, h]) => window.measure.solo(v, who, 'figure', {feet: [w * 0.5, h - 14 * u], unit: u}, [w, h]), [view, id, unit, W, H]);
  await page.waitForTimeout(150);
  await page.screenshot({path: `${out}/solo-${id}.png`, clip: {x: 0, y: 0, width: W, height: H}});
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
