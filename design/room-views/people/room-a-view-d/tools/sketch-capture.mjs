// Room A, views B to E: captures of a view's people for a review file that is sent as text.
// The stage is built as the page builds it (stage-views.mjs), at one phone (the 430 phone has the widest slice of the
// painting). Each layer the people's code draws (a floor shadow, a figure, the part of a figure drawn again in front)
// is then captured alone, on nothing, at a whole number of device pixels to a CSS pixel. The room's own pictures are not captured: the list
// this writes names each one in its place in the stage's order, so the review file's builder can cut the captures
// where a painted piece lies over them.
// Usage: node tools/sketch-capture.mjs <root folder> <out dir> <view> [phone] [device pixels to a CSS pixel] [query for the look page]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, PHONE = '430x932', scaleArg = '2', query = ''] = process.argv.slice(2);
const SCALE = Number(scaleArg);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 900}, deviceScaleFactor: SCALE});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
await page.goto(`${server.url}tools/look.html?view=${view}&phone=${PHONE}${query ? `&${query}` : ''}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 20000});
const error = await page.evaluate(() => window.lookError);
if (error) { console.log('PROBLEM', error); process.exit(1); }
// The stage's own order, far to near, with each element marked so it can be shown alone.
const order = await page.evaluate(() => {
  const {P, people, sequence} = window.built, world = document.getElementById('world'), list = [];
  document.body.style.background = 'transparent';
  document.documentElement.style.background = 'transparent';
  document.getElementById('stage').style.background = 'transparent';
  const nameOf = el => { for (const [id, person] of Object.entries(people)) { const h = person.handle; if (el === h.figure) return ['figure', person.slot.name]; if (el === h.shadow) return ['shadow', person.slot.name]; if (el === h.front) return ['front', person.slot.name]; if (el === person.kept) return ['kept', person.slot.name]; } return null; };
  let n = 0;
  const walk = el => {
    for (const child of el.children) {
      if (child.dataset.raShadows !== undefined) { walk(child); continue; }
      const mark = `c${(n += 1)}`;
      child.dataset.capture = mark;
      if (child.tagName === 'IMG') list.push({mark, kind: child === world.firstElementChild ? 'plate' : 'room', file: child.dataset.raRoom, front: child.dataset.raFront ?? null, under: child.dataset.raUnder !== undefined});
      else { const named = nameOf(child); list.push({mark, kind: named ? named[0] : 'other', who: named ? named[1] : null, shown: getComputedStyle(child).display !== 'none'}); }
    }
  };
  walk(world);
  return {stage: [P.W, P.SH], slice: P.slice, k: P.k, plate: P.plate, list, people: Object.fromEntries(Object.values(people).map(p => [p.slot.name, {feet: p.slot.feet, u: p.slot.u, Z: p.slot.Z}]))};
});
for (const item of order.list) {
  if (item.kind === 'plate' || item.kind === 'room' || item.kind === 'other' || item.kind === 'kept' || !item.shown) continue;
  await page.evaluate(mark => { for (const el of document.querySelectorAll('[data-capture]')) el.style.visibility = el.dataset.capture === mark ? 'visible' : 'hidden'; }, item.mark);
  item.capture = `${item.kind}-${item.who}.png`;
  await page.locator('#stage').screenshot({path: join(out, item.capture), omitBackground: true});
}
await page.evaluate(() => { for (const el of document.querySelectorAll('[data-capture]')) el.style.visibility = 'visible'; document.getElementById('stage').style.background = '#000'; });
await page.locator('#stage').screenshot({path: join(out, 'whole.png')});
writeFileSync(join(out, 'order.json'), JSON.stringify({view, phone: PHONE, scale: SCALE, ...order}, null, 1));
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : `captured ${order.list.filter(i => i.capture).length} layers of view ${view}; ${order.list.length} things on the stage`);
