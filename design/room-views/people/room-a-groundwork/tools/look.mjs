// Room A groundwork: pictures of a pose for the builder's own eyes. Each person alone and large on a plain ground at
// each of their views, and on the neutral stage at a phone's stage size.
// Usage: node look.mjs <out dir> [solo|stage|both] [ids] [views] [phones]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [out, what = 'both', idsArg = 'c3,c1', viewsArg = '', phonesArg = '390x844'] = process.argv.slice(2);
const SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']};
mkdirSync(out, {recursive: true});
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 900, height: 900}, deviceScaleFactor: 1});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/look.html`);
await page.waitForFunction(() => window.look);
for (const id of idsArg.split(',')) for (const view of (viewsArg ? viewsArg.split(',') : SEEN[id])) {
  if (!SEEN[id].includes(view)) continue;
  if (what !== 'stage' && what !== 'open') {
    const unit = 3.4, W = 760, H = 760;
    await page.evaluate(([v, who, u, w, h]) => window.look.solo(v, who, {feet: [w * 0.5, h - 130], unit: u}), [view, id, unit, W, H]);
    await page.waitForTimeout(120);
    await page.screenshot({path: `${out}/solo-${id}-${view}.png`, clip: {x: 0, y: 0, width: W, height: H}});
  }
  if (what !== 'solo') for (const phone of phonesArg.split(',')) {
    const open = what === 'open', size = await page.evaluate(([v, who, p, o]) => window.look.stage(v, who, p, {open: o}), [view, id, phone, open]);
    await page.waitForTimeout(120);
    await page.screenshot({path: `${out}/stage-${id}-${view}-${phone}.png`, clip: {x: 0, y: 0, width: size.width + (open ? 240 : 0), height: size.height + (open ? 160 : 0)}});
  }
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
