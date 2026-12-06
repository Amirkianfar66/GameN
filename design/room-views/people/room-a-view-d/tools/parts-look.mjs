// Room A, views B to E: one person's drawing at their station, part by part: each part's own box on the stage, from
// the drawn pixels. For the margins that are about the body alone (Vega without the chair).
// Usage: node tools/parts-look.mjs <root> <view> <crew id> [phone ...]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf, solid} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, id, ...asked] = process.argv.slice(2);
const PHONES = asked.length ? asked : ['390x844', '402x742', '430x932'], DPR = 3, r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: DPR});
  await page.goto(`${server.url}tools/measure.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.measureReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.measureError);
  if (error) { console.log(phone, error); await page.close(); continue; }
  const info = await page.evaluate(who => {
    window.measureA.only(who, 'figure');
    const fig = document.querySelector('[data-rb-layer="figure"]');
    const person = window.measureA.people[who];
    const layers = [...document.querySelectorAll('[data-rb-layer]')].filter(el => getComputedStyle(el).visibility !== 'hidden').map(el => el.dataset.rbLayer);
    const parts = [...new Set([...document.querySelectorAll('[data-rb-part]')].filter(el => getComputedStyle(el).visibility !== 'hidden').map(el => el.dataset.rbPart))];
    return {stage: window.measureA.stage, feet: person.feet, layers, parts};
  }, id);
  const rule = async css => { await page.evaluate(text => { let el = document.getElementById('parts-rule'); if (!el) { el = document.createElement('style'); el.id = 'parts-rule'; document.head.append(el); } el.textContent = text; }, css); await page.waitForTimeout(60); };
  const box = async () => { const b = boxOf(pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: 1000, height: 1300}})), solid, DPR); return b ? b.map(v => r1(v - 260)) : null; };
  console.log(phone, 'stage', info.stage.join(' x '), 'feet', info.feet.map(r1).join(', '), 'layers', info.layers.join(' '), '| parts:', info.parts.join(' '));
  const [W, H] = info.stage;
  for (const part of info.parts) {
    await rule(`[data-rb-part]:not([data-rb-part="${part}"]) { visibility: hidden !important; }`);
    const b = await box();
    console.log(`   ${part.padEnd(12)} ${b ? b.join(', ').padEnd(30) : 'nothing drawn'.padEnd(30)} ${b ? `left ${r1(b[0])} right ${r1(W - b[2])} top ${r1(b[1])} foot ${r1(H - b[3])}` : ''}`);
  }
  await rule('');
  await page.close();
}
await browser.close();
server.close();
