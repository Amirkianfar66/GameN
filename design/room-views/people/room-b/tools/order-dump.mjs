// The stage's layer order, far to near, in every view on both phones: each child of the stage's world, named by
// what it is. For comparing two copies of the page (which layers moved, and in which views).
// Usage: node order-dump.mjs <page folder> <out json> [views]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, viewsArg = 'A,B,C,D,E'] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
const orders = {};
for (const view of viewsArg.split(',')) {
  for (const phone of ['390x844', '430x932']) {
    await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), [view, phone]);
    await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
    orders[`${view} ${phone}`] = await page.evaluate(() => {
      const band = document.querySelector('#stage img[src*="band-"]');
      const world = band.parentElement;
      return [...world.children].map(el => {
        const marks = [...el.attributes].filter(a => a.name.startsWith('data-rb')).map(a => (a.value ? `${a.name}=${a.value.replace(/-\d+(-shape)?$/, '')}` : a.name));
        const src = el.tagName === 'IMG' ? (el.getAttribute('src') ?? '').replace(/^.*\//, '') : '';
        return [el.tagName.toLowerCase(), src, ...marks].filter(Boolean).join(' ');
      });
    });
  }
}
await browser.close();
server.close();
writeFileSync(out, JSON.stringify({orders, problems}, null, 1));
console.log(Object.keys(orders).length, 'orders', problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
