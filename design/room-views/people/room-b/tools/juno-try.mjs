// Tries of Juno's head line in view C, side by side, for my own eyes: each is drawn by serving the station's file
// with its head line swapped. Usage: node juno-try.mjs <page folder> <out png> "<head line>" ["<head line>" ...]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, ...lines] = process.argv.slice(2);
const FILE = '/people/room-b-views/stations-c.mjs';
const browser = await chromium.launch();
const shots = [];
for (const line of lines) {
  const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html', swap: {[FILE]: text => { const m = text.match(/^ {2}head: \{kind: 'traced', view: 'down', tilt: 6, from: \[-5, -21\]\},$/m); if (!m) throw new Error('the head line was not found'); return text.replace(m[0], `  ${line}`); }}});
  const page = await browser.newPage({viewport: {width: 800, height: 1500}, deviceScaleFactor: 3});
  page.on('pageerror', e => console.log(`pageerror: ${e.message}`));
  await page.goto(server.url);
  await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.evaluate(() => globalThis.roomB.set({view: 'C', phone: '390x844', motion: 'held', pct: 100, capsule: 'stocked'}));
  await page.waitForFunction(() => globalThis.roomB.built && globalThis.roomB.built.view === 'C' && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.waitForTimeout(300);
  const box = await page.locator('#stage').boundingBox();
  shots.push(await page.screenshot({clip: {x: box.x, y: box.y + 340, width: 170, height: 190}}));
  await page.close();
  server.close();
}
const sheet = await browser.newPage({viewport: {width: 180 * lines.length, height: 200}, deviceScaleFactor: 3});
await sheet.setContent(`<body style="margin:0;background:#141414;display:flex;gap:10px">${shots.map(s => `<img src="data:image/png;base64,${s.toString('base64')}" width="170" height="190">`).join('')}</body>`);
await sheet.screenshot({path: out});
await browser.close();
console.log(out);
