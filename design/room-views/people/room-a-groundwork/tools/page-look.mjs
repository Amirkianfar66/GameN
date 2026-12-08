// Room A groundwork: the built page as the artifact viewer wraps it, at a desktop and a phone width: pictures of it,
// what overflows sideways, and any error. With "drive", the live stage is driven through its controls.
// Usage: node page-look.mjs <page folder> <html file name> <out dir> [drive]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, out, drive = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root), {wrap: html});
const browser = await chromium.launch();
const problems = [];
for (const [name, width, height] of [['desktop', 1180, 900], ['phone', 390, 844]]) {
  for (const scheme of name === 'desktop' ? ['light', 'dark'] : ['light']) {
    const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: 1, colorScheme: scheme});
    page.on('pageerror', e => problems.push(`${name}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`${name}: ${m.text()}`); });
    page.on('requestfailed', r => problems.push(`${name}: failed ${r.url()}`));
    page.on('response', r => { if (r.status() >= 400) problems.push(`${name}: ${r.status()} ${r.url()}`); });
    await page.goto(server.url, {waitUntil: 'networkidle'});
    await page.waitForFunction(() => window.groundPage && window.groundPage.stage);
    const info = await page.evaluate(() => ({scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, height: document.documentElement.scrollHeight, imgs: [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src')), wide: [...document.querySelectorAll('.wrap *')].filter(el => { const r = el.getBoundingClientRect(); return r.right > document.documentElement.clientWidth + 1 && !el.closest('.scroll, .scroller, #fit'); }).slice(0, 8).map(el => `${el.tagName}.${el.className}`)}));
    // lazy pictures: scroll through so they load
    for (let y = 0; y < info.height; y += 700) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(60); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    const broken = await page.evaluate(() => [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src')));
    console.log(`${name} ${scheme}: page ${info.clientW} wide, content ${info.scrollW} wide, ${info.height} tall; sideways overflow: ${info.scrollW > info.clientW ? 'YES' : 'no'}; wider than the page: ${info.wide.join(', ') || 'none'}; pictures not loaded: ${broken.join(', ') || 'none'}`);
    await page.screenshot({path: `${out}/${name}-${scheme}-full.png`, fullPage: true});
    if (drive && scheme === 'light') {
      const say = async label => { const t = await page.evaluate(() => `${document.getElementById('now').textContent} | ${document.getElementById('detail').textContent}`); console.log(`  ${label}: ${t.slice(0, 210)}`); };
      await page.locator('#live-box').scrollIntoViewIfNeeded();
      await say('start');
      await page.click('[data-phone="402x742"]'); await page.waitForTimeout(200); await say('402');
      await page.screenshot({path: `${out}/${name}-live-lyra-A-402.png`});
      await page.click('#guides'); await page.click('[data-view="B"]'); await page.waitForTimeout(200); await say('view B, guides');
      await page.click('#away'); await page.waitForTimeout(150); await say('away');
      await page.click('#away'); await page.click('[data-person="c1"]'); await page.waitForTimeout(250); await say('Vega');
      await page.click('[data-view="D"]'); await page.waitForTimeout(250); await say('Vega D');
      await page.click('#visit'); await page.waitForTimeout(900); await say('visit, 0.9 s in');
      await page.screenshot({path: `${out}/${name}-live-vega-D-visit.png`});
      await page.waitForFunction(() => !window.groundPage.state.visiting, null, {timeout: 20000}); await say('visit over');
      await page.click('#reduced'); await page.waitForTimeout(200);
      const dis = await page.evaluate(() => ({visit: document.getElementById('visit').disabled, work: document.getElementById('work').disabled, hint: !document.getElementById('visit-hint').hidden}));
      console.log(`  reduced: visit button disabled ${dis.visit}, work button disabled ${dis.work}, hint shown ${dis.hint}`);
      await page.click('#reduced');
      const fitBox = await page.evaluate(() => { const f = document.getElementById('fit').getBoundingClientRect(); return [Math.round(f.width), Math.round(f.height)]; });
      console.log(`  the stage is shown ${fitBox.join(' x ')} px`);
    }
    await page.close();
  }
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
