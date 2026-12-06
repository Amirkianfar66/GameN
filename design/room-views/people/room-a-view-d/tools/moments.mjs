// Room A, views B to E: one person's work at chosen moments on the composed stage, side by side, for looking at.
// Usage: node tools/moments.mjs <root> <out png> <view> <crew id> <phone> <scale> <ms,ms,... or "still"> <crop x0,y0,x1,y1 in stage px>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, dirname, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, id, phone, scaleArg, timesArg, cropArg] = process.argv.slice(2);
const scale = Number(scaleArg), times = timesArg.split(','), dir = join(dirname(resolve(out)), 'tmp-moments');
const [x0, y0, x1, y1] = cropArg.split(',').map(Number), clip = {x: x0, y: y0, width: x1 - x0, height: y1 - y0};
mkdirSync(dir, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: scale});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const error = await page.evaluate(() => window.lookError);
if (error) problems.push(error);
const files = [];
if (!error) for (const t of times) {
  await page.evaluate(([who, when]) => { const h = window.built.people[who].handle; if (when === 'still') h.hold(); else h.at(Number(when)); }, [id, t]);
  await page.waitForTimeout(200);
  const file = join(dir, `m-${t}.png`);
  await page.screenshot({path: file, clip});
  files.push(file);
}
await browser.close();
server.close();
if (files.length) {
  const py = `import sys\nfrom PIL import Image\nims=[Image.open(f) for f in sys.argv[2:]]\nw=sum(i.width for i in ims)+6*(len(ims)-1)\nsheet=Image.new('RGB',(w,max(i.height for i in ims)),(24,24,24))\nx=0\nfor i in ims:\n    sheet.paste(i,(x,0)); x+=i.width+6\nsheet.save(sys.argv[1]); print(sheet.size)`;
  writeFileSync(join(dir, 'tile.py'), py);
  console.log(execFileSync('python3', ['-I', join(dir, 'tile.py'), resolve(out), ...files]).toString().trim());
}
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
