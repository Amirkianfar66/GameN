// Room A, views B to E: drawings of one person's visit on the page's own stage, with the name tags and the chip as
// the page shows them, side by side, for looking at.
// Usage: node tools/page-steps.mjs <root> <out png> <view> <phone> <crew id> <frame,frame,...> [text % (100)] [scale (1)] [unit: stocked | empty] [crop x0,y0,x1,y1 in stage px]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, dirname, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, phone, id, framesArg, pct = '100', scaleArg = '1', unit = 'stocked', cropArg = ''] = process.argv.slice(2);
const dir = join(dirname(resolve(out)), 'tmp-steps');
mkdirSync(dir, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(([p, u]) => globalThis.roomA.set({pct: Number(p), unit: u}), [pct, unit]);
const files = [], notes = [];
for (const k of framesArg.split(',').map(Number)) {
  const said = await page.evaluate(([who, index]) => {
    const A = globalThis.roomA;
    A.stepTo(who, index);
    const v = A.director.visits.get(who), f = v.visit.frames[A.step.index], m = A.overlay.measure(), tag = m.walkerTags.find(t => t.id === who) ?? null, r = n => Math.round(n * 10) / 10;
    return {index: A.step.index, count: A.step.count, part: f.part, key: f.entry?.key ?? null, standing: v.standing, tag: tag ? {where: tag.where, side: tag.side, hidden: tag.hidden, held: tag.held, kept: tag.kept, box: tag.box ? tag.box.map(r) : null} : null, issues: m.issues};
  }, [id, k]);
  await page.waitForTimeout(250);
  const file = join(dir, `s-${k}.png`), box = await page.locator('#stage').boundingBox();
  const clip = cropArg ? (() => { const [x0, y0, x1, y1] = cropArg.split(',').map(Number); return {x: box.x + x0, y: box.y + y0, width: x1 - x0, height: y1 - y0}; })() : box;
  await page.screenshot({path: file, clip});
  files.push(file);
  notes.push(`${said.index} ${said.part}${said.key ? ` ${said.key}` : ''}${said.standing?.feetHidden ? ' feet hidden' : ''} | tag ${said.tag ? `${said.tag.hidden ? 'not shown' : said.tag.where}${said.tag.held ? ' (held)' : ''}${said.tag.kept ? ` (kept: ${said.tag.kept})` : ''} ${said.tag.box ? said.tag.box.join(', ') : ''}` : 'the station\'s own'}${Object.keys(said.issues ?? {}).length ? ` | issues ${JSON.stringify(said.issues).slice(0, 200)}` : ''}`);
}
await page.evaluate(() => globalThis.roomA.stepOut());
await browser.close();
server.close();
if (files.length) {
  const py = `import sys\nfrom PIL import Image\nims=[Image.open(f) for f in sys.argv[2:]]\nw=sum(i.width for i in ims)+6*(len(ims)-1)\nsheet=Image.new('RGB',(w,max(i.height for i in ims)),(24,24,24))\nx=0\nfor i in ims:\n    sheet.paste(i,(x,0)); x+=i.width+6\nsheet.save(sys.argv[1]); print(sys.argv[1], sheet.size)\n`;
  writeFileSync(join(dir, 'tile.py'), py);
  console.log(execFileSync('python3', ['-I', join(dir, 'tile.py'), resolve(out), ...files]).toString().trim());
}
for (const n of notes) console.log(' ', n);
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
