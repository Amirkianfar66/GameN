// Room A groundwork: the built page on a phone, with real taps. For each phone size:
//   - every control of the live stage is topmost under its own centre and at least 44 px each way;
//   - the order on the page is the stage, the Show buttons, the readout;
//   - when "Get up, go and come back" is tapped the stage is brought into sight, and the visit's first drawing is shown
//     only once it is;
//   - nothing runs while the stage is out of sight, also after the person is changed there.
// Taps are Playwright's touch taps, which fail if something else lies on top.
// Usage: node page-taps.mjs <page folder> <html file name> <out dir>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, out] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root), {wrap: html});
const browser = await chromium.launch();
const problems = [], rows = [], fails = [];
const PRESS = 44;
for (const [width, height] of [[390, 844], [402, 742], [430, 932]]) {
  const context = await browser.newContext({viewport: {width, height}, deviceScaleFactor: 1, hasTouch: true, isMobile: true});
  // Counts the page's animation frames, to see that nothing runs out of sight.
  await context.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__frames = 0; window.requestAnimationFrame = fn => raf(t => { window.__frames += 1; fn(t); }); });
  const page = await context.newPage();
  const name = `${width}x${height}`;
  page.on('pageerror', e => problems.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${name}: ${m.text()}`); });
  await page.goto(server.url, {waitUntil: 'networkidle'});
  await page.waitForFunction(() => window.groundPage && window.groundPage.stage);
  // 1. every control of the live stage: topmost under its centre, and its size
  const controls = await page.evaluate(() => {
    const label = n => n ? `${n.tagName.toLowerCase()}${n.id ? `#${n.id}` : ''}${n.dataset?.person ? `[person ${n.dataset.person}]` : ''}${n.dataset?.view ? `[view ${n.dataset.view}]` : ''}${n.dataset?.phone ? `[stage ${n.dataset.phone}]` : ''}` : 'nothing';
    const list = [...document.querySelectorAll('#live-box button, #live-box label.check')].filter(el => el.getClientRects().length && !el.hidden);
    return list.map(el => {
      el.scrollIntoView({block: 'center', inline: 'nearest'});
      const b = el.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return {what: label(el.matches('label') ? el.querySelector('input') : el), text: el.textContent.trim().slice(0, 40), size: [Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10], onTop: Boolean(top && (top === el || el.contains(top))), under: top && !(top === el || el.contains(top)) ? label(top) : null, disabled: Boolean(el.disabled)};
    });
  });
  const covered = controls.filter(c => !c.onTop), small = controls.filter(c => c.size[1] < PRESS || c.size[0] < PRESS);
  if (covered.length) fails.push(`${name}: ${covered.length} controls covered`);
  if (small.length) fails.push(`${name}: ${small.length} controls under ${PRESS} px`);
  // 2. the order on the page
  const order = await page.evaluate(() => {
    const y = sel => { const b = document.querySelector(sel).getBoundingClientRect(); return [Math.round(b.top + window.scrollY), Math.round(b.height)]; };
    return {fit: y('#fit'), show: y('#show-group'), readout: y('.readout')};
  });
  const inOrder = order.fit[0] < order.show[0] && order.show[0] < order.readout[0] && order.show[0] - (order.fit[0] + order.fit[1]) <= 16;
  if (!inOrder) fails.push(`${name}: the order is not stage, Show buttons, readout`);
  // 3. nothing runs out of sight: at the foot of the page, and after the person is changed there (a script click, so the page is not moved)
  const framesIn = async ms => { await page.evaluate(() => { window.__frames = 0; }); await page.waitForTimeout(ms); return page.evaluate(() => window.__frames); };
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#fit').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const inSightFrames = await framesIn(500);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(400);
  const outOfSightFrames = await framesIn(500);
  await page.evaluate(() => document.querySelector('[data-person="c1"]').click());
  await page.waitForTimeout(400);
  const afterChangeFrames = await framesIn(500);
  if (outOfSightFrames > 0 || afterChangeFrames > 0) fails.push(`${name}: frames run out of sight (${outOfSightFrames}, after a change ${afterChangeFrames})`);
  if (inSightFrames === 0) fails.push(`${name}: nothing runs in sight`);
  // 4. real taps: Vega, view D, each stage size, then a visit; the stage in sight at the visit's first drawing
  const visits = [];
  const sight = () => page.evaluate(() => { const f = document.getElementById('fit').getBoundingClientRect(), vh = window.innerHeight; const seen = Math.max(0, Math.min(f.bottom, vh) - Math.max(f.top, 0)); const s = document.getElementById('show-group').getBoundingClientRect(); return {stageShown: [Math.round(f.width), Math.round(f.height)], inSight: Math.round((seen / f.height) * 100), top: Math.round(f.top), cutAtTop: Math.round(Math.max(0, -f.top)), cutAtBottom: Math.round(Math.max(0, f.bottom - vh)), showButtonsInSight: s.top >= 0 && s.bottom <= vh, showCut: Math.round(Math.max(0, s.bottom - vh))}; });
  await page.tap('[data-person="c1"]');
  await page.tap('[data-view="D"]');
  for (const phone of ['390x844', '402x742', '430x932']) {
    await page.tap(`[data-phone="${phone}"]`);
    await page.waitForTimeout(250);
    const before = await sight();
    const t0 = Date.now();
    await page.tap('#visit');
    await page.waitForFunction(() => /drawing 1 of|drawing 2 of/.test(document.getElementById('now').textContent), null, {timeout: 5000});
    const first = await sight(), waited = Date.now() - t0;
    if (phone === '402x742') await page.screenshot({path: `${out}/taps-${name}-visit.png`});
    await page.waitForFunction(() => !window.groundPage.state.visiting, null, {timeout: 30000});
    const after = await sight();
    visits.push({stage: phone, whenTapped: before, atTheFirstDrawing: first, msToTheFirstDrawing: waited, atTheEnd: after});
    if (first.inSight < 99) fails.push(`${name}, stage ${phone}: ${first.inSight}% of the stage in sight at the visit's first drawing`);
  }
  // 5. a visit from "What the station keeps": the station is shown at home first
  await page.tap('#away');
  await page.waitForTimeout(150);
  await page.tap('#visit');
  await page.waitForFunction(() => /drawing \d+ of/.test(document.getElementById('now').textContent), null, {timeout: 5000});
  const awayPressed = await page.evaluate(() => document.getElementById('away').getAttribute('aria-pressed'));
  await page.waitForFunction(() => !window.groundPage.state.visiting, null, {timeout: 30000});
  const endCaption = await page.evaluate(() => document.getElementById('now').textContent);
  if (awayPressed !== 'false') fails.push(`${name}: a visit from the kept view leaves it pressed`);
  // 6. the person changed while the stage is coming into sight: no visit starts on the new stage
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => { document.getElementById('visit').click(); document.querySelector('[data-person="c3"]').click(); });
  await page.waitForTimeout(1900);
  const stray = await page.evaluate(() => ({visiting: window.groundPage.state.visiting, caption: document.getElementById('now').textContent, visitDisabled: document.getElementById('visit').disabled}));
  if (stray.visiting || stray.visitDisabled || /drawing/.test(stray.caption)) fails.push(`${name}: a visit ran or stuck after the person was changed (${JSON.stringify(stray)})`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  if (overflow) fails.push(`${name}: sideways overflow`);
  rows.push({phone: name, controls: controls.length, covered, small, leastControl: [Math.min(...controls.map(c => c.size[0])), Math.min(...controls.map(c => c.size[1]))], order, inOrder, frames: {inSight: inSightFrames, outOfSight: outOfSightFrames, outOfSightAfterAChange: afterChangeFrames, overMs: 500}, visits, fromTheKeptView: {awayPressed, endCaption}, changedMeanwhile: stray, sidewaysOverflow: overflow});
  console.log(`${name}: ${controls.length} controls; covered ${covered.length}; under ${PRESS} px ${small.length}${small.length ? ` (${small.map(c => `${c.what} ${c.size.join(' x ')}`).join('; ')})` : ''}; least ${Math.min(...controls.map(c => c.size[0]))} x ${Math.min(...controls.map(c => c.size[1]))}; sideways overflow ${overflow ? 'YES' : 'no'}`);
  console.log(`  on the page: stage at ${order.fit[0]} (${order.fit[1]} tall), Show buttons at ${order.show[0]} (${order.show[1]} tall), readout at ${order.readout[0]} (${order.readout[1]} tall); in order ${inOrder}`);
  console.log(`  frames in 500 ms: in sight ${inSightFrames}, out of sight ${outOfSightFrames}, out of sight after the person is changed ${afterChangeFrames}`);
  for (const v of visits) console.log(`  stage ${v.stage}: shown ${v.whenTapped.stageShown.join(' x ')}; when tapped ${v.whenTapped.inSight}% in sight; at the first drawing ${v.atTheFirstDrawing.inSight}% (top at ${v.atTheFirstDrawing.top}, cut ${v.atTheFirstDrawing.cutAtTop} top, ${v.atTheFirstDrawing.cutAtBottom} bottom; Show buttons ${v.atTheFirstDrawing.showButtonsInSight ? 'in sight' : `cut by ${v.atTheFirstDrawing.showCut} px`}), ${v.msToTheFirstDrawing} ms after the tap`);
  console.log(`  from the kept view: away pressed ${awayPressed}; at the end "${endCaption}"; person changed meanwhile: ${JSON.stringify(stray)}`);
  await context.close();
}
await browser.close();
server.close();
const all = [...new Set(problems)];
writeFileSync(`${out}/taps.json`, JSON.stringify({what: 'Room A groundwork: the built page on three phone sizes, with real taps', pressBar: PRESS, rows, fails, problems: all}, null, 1));
console.log(fails.length ? `FAILS: ${fails.join(' | ')}` : 'all hold');
console.log(all.length ? `PROBLEMS: ${all.join(' | ')}` : 'no errors');
process.exitCode = fails.length || all.length ? 1 : 0;
