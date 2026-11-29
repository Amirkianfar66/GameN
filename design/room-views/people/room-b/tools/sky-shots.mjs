// The skylight's sky on the page's own stage, held at chosen moments of the voyage: captures of the stage (or its
// top part), with what the page says is passing then. For my own eyes and for the page's pictures.
// Usage: node sky-shots.mjs <page folder> <out dir> <view> <phone> <clock | seconds,...> [crop x,y,w,h] [scale]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, view, phone, pick, cropArg = '', scaleArg = '2'] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()}: ${r.url()}`); });
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: 100, capsule: 'stocked'}), [view, phone]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
const info = await page.evaluate(() => { const sky = globalThis.roomB.built.sky; return sky ? {box: sky.box, moments: sky.moments, animations: sky.el.firstChild.getAnimations({subtree: true}).length, options: [...document.getElementById('sky-at').options].map(o => o.textContent)} : null; });
console.log(JSON.stringify(info));
const crop = cropArg ? cropArg.split(',').map(Number) : null, record = [];
for (const at of pick.split(',')) {
  await page.evaluate(v => { const sel = document.getElementById('sky-at'); sel.value = v; sel.dispatchEvent(new Event('change')); }, at);
  await page.waitForTimeout(150);
  const playing = await page.evaluate(() => globalThis.roomB.built.sky.el.firstChild.getAnimations({subtree: true}).filter(a => a.playState === 'running').length);
  const box = await page.locator('#stage').boundingBox();
  const clip = crop ? {x: box.x + crop[0], y: box.y + crop[1], width: crop[2], height: crop[3]} : box;
  const file = `${out}/sky-${view}-${phone}-${at}.png`;
  await page.screenshot({path: file, clip});
  record.push({at, file, playing});
  console.log(at, 'running animations', playing);
}
writeFileSync(`${out}/sky-${view}-${phone}.json`, JSON.stringify({view, phone, info, record, problems}, null, 1));
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
