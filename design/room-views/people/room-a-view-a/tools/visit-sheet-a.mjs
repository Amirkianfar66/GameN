// Room A view A: drawings of one person's visit on the composed stage, side by side, for looking at.
// Usage: node visit-sheet-a.mjs <root> <out png> <crew id> <kind> <phone> <scale> <frame,frame,...> [crop x0,y0,x1,y1 in stage px]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, dirname, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, id, kind, phone, scaleArg, framesArg, cropArg = ''] = process.argv.slice(2);
const scale = Number(scaleArg), frames = framesArg.split(',').map(Number), dir = join(dirname(resolve(out)), 'tmp-sheet');
mkdirSync(dir, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: scale});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/look-a.html?phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const error = await page.evaluate(() => window.lookError);
if (error) problems.push(error);
const files = [], notes = [];
if (!error) for (const k of frames) {
  const said = await page.evaluate(([who, what, index]) => {
    const r = window.director.stepTo(who, what, index), v = window.director.visits.get(who), f = v.visit.frames[r.index];
    return {index: r.index, count: r.count, part: r.part, key: f.entry?.key ?? null, label: f.label ?? null, standing: v.standing};
  }, [id, kind, k]);
  await page.waitForTimeout(250);
  const file = join(dir, `f-${k}.png`), clip = cropArg ? (() => { const [x0, y0, x1, y1] = cropArg.split(',').map(Number); return {x: x0, y: y0, width: x1 - x0, height: y1 - y0}; })() : null;
  if (clip) await page.screenshot({path: file, clip}); else await page.locator('#stage').screenshot({path: file});
  files.push(file);
  notes.push(`${said.index} ${said.part}${said.key ? ` ${said.key}` : ''}${said.label ? ` "${said.label}"` : ''}${said.standing?.behind?.length ? ` behind ${said.standing.behind.join(', ')}` : ''}`);
}
await browser.close();
server.close();
if (files.length) {
  const py = `import sys\nfrom PIL import Image\nims=[Image.open(f) for f in sys.argv[2:]]\nw=sum(i.width for i in ims)+6*(len(ims)-1)\nsheet=Image.new('RGB',(w,max(i.height for i in ims)),(24,24,24))\nx=0\nfor i in ims:\n    sheet.paste(i,(x,0)); x+=i.width+6\nsheet.save(sys.argv[1]); print(sheet.size)`;
  writeFileSync(join(dir, 'tile.py'), py);
  console.log(execFileSync('python3', ['-I', join(dir, 'tile.py'), resolve(out), ...files]).toString().trim());
}
for (const n of notes) console.log(' ', n);
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
