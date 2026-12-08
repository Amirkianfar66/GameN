// Room A groundwork: the page's pictures, taken from a frozen copy of the page.
//   stage-<id>-<view>-<phone>.png   each person at their station on each stage, whole stage
//   solo-<id>-<view>.png            each pose alone and large, on a plain ground
//   board-<gesture>.png             the board's own gesture for the place, as the game draws it (a reference)
//   rise-<id>-<view>.png            the drawings of getting up and of settling, and the station as it is left
//   away.png                        each station as it is left, side by side
// Usage: node page-shots.mjs <frozen root> <out dir>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf, solid} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out] = process.argv.slice(2);
const SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']}, PHONES = ['390x844', '402x742', '430x932'];
mkdirSync(out, {recursive: true});
mkdirSync(join(out, 'tmp'), {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], list = {stages: [], tags: [], solos: [], boards: [], rises: [], away: null};
const watch = page => { page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); }); };
const tile = (file, per, files) => execFileSync('python3', ['-I', resolve(import.meta.dirname, 'tile.py'), file, String(per), ...files]);

// The stages, at twice the size.
{
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: 2});
  watch(page);
  await page.goto(`${server.url}tools/measure.html`);
  await page.waitForFunction(() => window.measure);
  for (const id of ['c3', 'c1']) for (const view of SEEN[id]) for (const phone of PHONES) {
    const info = await page.evaluate(([v, who, p]) => { const i = window.measure.mount(v, who, p); window.measure.stage.el.style.overflow = 'hidden'; window.measure.home(); window.measure.stage.tags(false); return i; }, [view, id, phone]);
    await page.waitForTimeout(90);
    const file = `stage-${id}-${view}-${phone}.png`;
    await page.screenshot({path: join(out, file), clip: {x: 260, y: 260, width: info.stage[0], height: info.stage[1]}});
    list.stages.push({id, view, phone, file, stage: info.stage});
    // With the name tag and the room's controls: every person-view on the 402 x 551 stage, and Vega's view D on all three.
    if (phone === '402x742' || (id === 'c1' && view === 'D')) {
      await page.evaluate(() => window.measure.stage.tags(true));
      await page.waitForTimeout(90);
      const tagged = `tags-${id}-${view}-${phone}.png`;
      await page.screenshot({path: join(out, tagged), clip: {x: 260, y: 260, width: info.stage[0], height: info.stage[1]}});
      list.tags.push({id, view, phone, file: tagged, stage: info.stage});
    }
  }
  await page.close();
}
// Getting up and settling: the drawings round the two joins, cut round the person, at 390 x 653; and each station as
// it is left.
{
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: 1.5});
  watch(page);
  await page.goto(`${server.url}tools/measure.html`);
  await page.waitForFunction(() => window.measure);
  const CROPS = {'c3-A': [0, 330, 230, 323], 'c3-B': [200, 290, 190, 240], 'c3-D': [90, 290, 200, 240], 'c1-B': [100, 270, 240, 250], 'c1-C': [190, 270, 200, 250], 'c1-D': [0, 290, 260, 363]};
  const STRIPS = ['c3-A', 'c3-B', 'c1-B', 'c1-D'], awayFiles = [];
  for (const id of ['c3', 'c1']) for (const view of SEEN[id]) {
    const info = await page.evaluate(([v, who, p]) => { const i = window.measure.mount(v, who, p); window.measure.stage.el.style.overflow = 'hidden'; window.measure.stage.tags(false); return i; }, [view, id, '390x844']);
    const crop = CROPS[`${id}-${view}`], clip = {x: 260 + crop[0], y: 260 + crop[1], width: crop[2], height: crop[3]};
    if (STRIPS.includes(`${id}-${view}`)) {
      const frames = info.frames.map((f, i) => ({...f, i})), of = part => frames.filter(f => f.part === part);
      const rise = of('rise'), settle = of('settle'), there = of('there'), back = of('back');
      const rows = {leave: [frames[2], ...rise, there[0], there[1]], return: [back[back.length - 2], back[back.length - 1], ...settle, frames[frames.length - 1]]};
      for (const [name, pick] of Object.entries(rows)) {
        const files = [];
        for (const f of pick) {
          await page.evaluate(i => window.measure.frame(i), f.i);
          await page.waitForTimeout(70);
          const file = join(out, 'tmp', `r-${id}-${view}-${String(f.i).padStart(3, '0')}.png`);
          await page.screenshot({path: file, clip});
          files.push(file);
        }
        tile(join(out, `${name}-${id}-${view}.png`), pick.length, files);
        list.rises.push({id, view, row: name, file: `${name}-${id}-${view}.png`, frames: pick.map(f => ({i: f.i, part: f.part, key: f.key})), tile: [crop[2], crop[3]], drawings: {rise: rise.length, settle: settle.length, turnsOut: rise.filter(f => /-t\d$/.test(f.key)).length, turnsBack: settle.filter(f => /-t\d$/.test(f.key)).length}});
      }
    }
    await page.evaluate(() => window.measure.away());
    await page.waitForTimeout(70);
    const away = join(out, 'tmp', `a-${id}-${view}.png`);
    await page.screenshot({path: away, clip: {x: 260 + crop[0], y: 260 + crop[1] + Math.max(0, crop[3] - 240), width: Math.min(crop[2], 190), height: Math.min(crop[3], 240)}});
    awayFiles.push(away);
  }
  tile(join(out, 'away.png'), 6, awayFiles);
  list.away = {file: 'away.png', order: ['c3', 'c1'].flatMap(id => SEEN[id].map(view => ({id, view})))};
  await page.close();
}
// Each pose alone, and the board's own gestures.
{
  const page = await browser.newPage({viewport: {width: 900, height: 900}, deviceScaleFactor: 1});
  watch(page);
  await page.goto(`${server.url}tools/look.html`);
  await page.waitForFunction(() => window.look);
  await page.evaluate(() => { document.body.style.background = '#56425F'; });
  for (const id of ['c3', 'c1']) for (const view of SEEN[id]) {
    const unit = id === 'c3' ? 2.9 : 2.25, W = 520, H = id === 'c3' ? 520 : 600;
    await page.evaluate(([v, who, u, w, h]) => window.look.solo(v, who, {feet: [w * 0.5, h - (who === 'c3' ? 90 : 120)], unit: u}), [view, id, unit, W, H]);
    await page.waitForTimeout(120);
    const file = `solo-${id}-${view}.png`;
    await page.screenshot({path: join(out, file), clip: {x: 0, y: 0, width: W, height: H}});
    list.solos.push({id, view, file, size: [W, H]});
  }
  for (const [gesture, id, mirror, W, H, feet] of [['crouchHatch', 'c3', true, 620, 520, [330, 430]], ['consoleBack', 'c1', false, 520, 600, [260, 470]]]) {
    const unit = id === 'c3' ? 2.9 : 2.25;
    await page.evaluate(([g, who, m, f, u]) => window.look.board(g, who, {feet: f, unit: u, mirror: m}), [gesture, id, mirror, feet, unit]);
    await page.waitForTimeout(150);
    const file = `board-${gesture}.png`;
    await page.screenshot({path: join(out, file), clip: {x: 0, y: 0, width: W, height: H}});
    // How wide the board's gesture is, from its drawn pixels (239.7 drawing units are 1.72 m).
    await page.evaluate(() => { document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; });
    const box = boxOf(pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: 900, height: 900}})), solid, 1);
    await page.evaluate(() => { document.body.style.background = '#56425F'; });
    list.boards.push({gesture, id, file, size: [W, H], acrossM: Math.round(((box[2] - box[0]) / unit / (239.7 / 1.72)) * 100) / 100, tallM: Math.round(((box[3] - box[1]) / unit / (239.7 / 1.72)) * 100) / 100});
  }
  await page.close();
}
await browser.close();
server.close();
writeFileSync(join(out, 'shots.json'), JSON.stringify({what: 'Room A groundwork: the page\'s pictures', ...list, problems: [...new Set(problems)]}, null, 1));
console.log(`${list.stages.length} stages, ${list.solos.length} solos, ${list.boards.length} board gestures, ${list.rises.length} rise strips`);
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
