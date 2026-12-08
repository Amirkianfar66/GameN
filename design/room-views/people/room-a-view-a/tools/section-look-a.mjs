// Room A view A: pictures of one part of the built page, at a desktop's and a phone's width, and of the stage with
// its readout on one stepped drawing. For looking at before a report. Read only.
// Usage: node section-look-a.mjs <root> <html under page/> <out dir> <from selector> <to selector> [phone] [pct] [who] [drawing]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, out, from, to, phone = '', pct = '100', who = '', drawing = '1'] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [];
for (const width of [1200, 390]) {
  const page = await browser.newPage({viewport: {width, height: 900}, deviceScaleFactor: 1, hasTouch: width < 600});
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => Boolean(globalThis.roomA?.built) && document.getElementById('loading').hidden, null, {timeout: 30000});
  const clip = await page.evaluate(([a, b]) => { const top = document.querySelector(a).getBoundingClientRect().top + scrollY, foot = document.querySelector(b).getBoundingClientRect().top + scrollY; return {x: 0, y: Math.max(0, top - 12), width: document.documentElement.clientWidth, height: foot - top + 12, wide: document.documentElement.scrollWidth}; }, [from, to]);
  console.log(`${width}: the part is ${Math.round(clip.height)} px high; the page is ${clip.wide} px wide`);
  await page.screenshot({path: `${out}/part-${width}.png`, fullPage: true, clip: {x: clip.x, y: clip.y, width: clip.width, height: clip.height}});
  if (phone && who) {
    await page.evaluate(p => globalThis.roomA.set({phone: p}), phone);
    await page.waitForFunction(p => globalThis.roomA.built?.phone === p && document.getElementById('loading').hidden, phone, {timeout: 30000});
    const said = await page.evaluate(async ([pctN, id, n]) => { const A = globalThis.roomA; await A.set({pct: pctN}); A.stepTo(id, n - 1); await new Promise(r => setTimeout(r, 300)); return {now: document.getElementById('now').textContent, detail: document.getElementById('detail').textContent}; }, [Number(pct), who, Number(drawing)]);
    console.log(JSON.stringify(said));
    await page.locator(width < 600 ? '#phone-wrap' : '.live').screenshot({path: `${out}/step-${width}.png`});
  }
  await page.close();
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
