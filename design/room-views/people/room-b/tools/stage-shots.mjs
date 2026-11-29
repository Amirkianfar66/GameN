// Pictures of the dev stage: a view on a phone's stage, with the people at their stations and, if asked, one
// drawing of a walk. Each shot of the spec: {name, view, phone, away: [slot ids], walker: {id, way, k}, crop}.
// Usage: node stage-shots.mjs <page folder> <out dir> <spec.mjs> [scale]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, specArg, scaleArg = '2'] = process.argv.slice(2);
const {default: shots} = await import(pathToFileURL(resolve(specArg)).href);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 460, height: 780}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(String(e)));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}dev.html`);
await page.waitForFunction(() => window.roomBReady, null, {timeout: 60000});
const record = [];
let at = null;
for (const shot of shots) {
  const key = `${shot.view}|${shot.phone}`;
  if (key !== at) { await page.evaluate(s => window.roomB.set({view: s.view, phone: s.phone}), shot); at = key; }
  const info = await page.evaluate(s => {
    const api = window.roomB;
    for (const id of Object.keys(api.built.people)) api.away(id, (s.away ?? []).includes(id));
    for (const w of api.built.walkers.values()) w.hide();
    return s.walker ? api.show(s.walker.id, s.walker.way, s.walker.k) : null;
  }, shot);
  await page.waitForTimeout(60);
  const stage = page.locator('#stage'), box = await stage.boundingBox();
  const clip = shot.crop ? {x: box.x + shot.crop[0], y: box.y + shot.crop[1], width: shot.crop[2], height: shot.crop[3]} : box;
  await page.screenshot({path: `${out}/${shot.name}.png`, clip});
  record.push({...shot, info});
}
await browser.close();
server.close();
writeFileSync(`${out}/shots.json`, JSON.stringify({record, problems}, null, 1));
console.log(`${record.length} shots`, problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
