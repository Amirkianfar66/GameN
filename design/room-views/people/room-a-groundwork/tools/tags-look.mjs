// Room A groundwork: where each tag sits, on each stage, for the builder's own eyes; with pictures of chosen ones.
// Usage: node tags-look.mjs <root> <out dir> [id-view-phone,...]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, picsArg = ''] = process.argv.slice(2), pics = picsArg ? picsArg.split(',') : [];
const SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']}, NAMES = {c3: 'Lyra', c1: 'Vega'}, PHONES = ['390x844', '402x742', '430x932'];
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: 2});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/measure.html`);
await page.waitForFunction(() => window.measure);
const r1 = n => Math.round(n * 10) / 10;
for (const id of ['c3', 'c1']) for (const view of SEEN[id]) for (const phone of PHONES) {
  const info = await page.evaluate(([v, who, p]) => { const i = window.measure.mount(v, who, p); window.measure.stage.el.style.overflow = 'hidden'; window.measure.home(); return {...i, tags: window.measure.stage.tagState()}; }, [view, id, phone]);
  const t = info.tags.tags[0];
  console.log(`${NAMES[id]} ${view} ${phone}: tag ${t.box.map(r1).join(', ')} ${t.where}${t.nudged ? ` (${t.nudged.map(r1).join(', ')})` : ''}, whole ${t.whole}; at the feet it would be at ${t.feetPlace.map(r1).join(', ')}; figure ${info.tags.figure.map(r1).join(', ')}; issues: ${info.tags.issues.join('; ') || 'none'}`);
  if (pics.includes(`${id}-${view}-${phone}`)) { await page.waitForTimeout(100); await page.screenshot({path: `${out}/tags-${id}-${view}-${phone}.png`, clip: {x: 260, y: 260, width: info.stage[0], height: info.stage[1]}}); }
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
