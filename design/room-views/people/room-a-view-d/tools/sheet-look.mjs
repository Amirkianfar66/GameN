// Room A, views B to E: renders a sketch sheet as the Lead will, at the three phone sizes, and reports what the page
// says of itself. The sheet's folder is served over a local address, and once more opened as a file.
// Usage: node tools/sheet-look.mjs <sheet.html> <out folder> [device pixels to a CSS pixel]
import http from 'node:http';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');

const [sheet, out, density = '1'] = process.argv.slice(2);
const root = path.dirname(path.resolve(sheet)), name = path.basename(sheet);
const TYPES = {'.html': 'text/html; charset=utf-8', '.png': 'image/png', '.avif': 'image/avif'};
const server = http.createServer(async (req, res) => {
  try {
    const file = path.join(root, path.basename(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    res.writeHead(200, {'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'});
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('no'); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/${name}`;
const browser = await chromium.launch();
const report = [];
async function look(label, url, [w, h]) {
  const context = await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: Number(density)});
  const page = await context.newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url, {waitUntil: 'load'});
  await page.waitForFunction(() => [...document.images].every(i => i.complete), null, {timeout: 15000});
  await page.waitForTimeout(400);
  const seen = await page.evaluate(() => {
    const text = id => document.getElementById(id)?.textContent ?? null, stage = document.getElementById('stage').getBoundingClientRect();
    return {
      window: [innerWidth, innerHeight], wide: document.documentElement.scrollWidth, tall: document.documentElement.scrollHeight,
      stage: [stage.width, stage.height, Math.round(stage.left)],
      pictures: [...document.images].map(i => [i.src.startsWith('data:') ? 'people' : i.src.split('/').pop(), i.naturalWidth, i.naturalHeight]),
      size: text('size'), plateSeen: text('plateSeen'), check: text('check'), avif: text('avif'), whole: text('whole'),
      edges: [...document.querySelectorAll('#edges tr')].map(tr => [...tr.children].map(td => td.textContent)),
      close: [...document.querySelectorAll('#close figure')].map(f => { const r = f.querySelector('.stage').getBoundingClientRect(); return [f.querySelector('figcaption').textContent, Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.right)]; }),
    };
  });
  await page.screenshot({path: path.join(out, `${label}.png`), fullPage: true});
  await page.locator('#stage').screenshot({path: path.join(out, `${label}-stage.png`)});
  report.push({label, url: url.startsWith('file:') ? 'opened as a file' : 'served', ...seen, errors});
  await context.close();
}
for (const [label, size] of [['402x742', [402, 742]], ['390x844', [390, 844]], ['430x932', [430, 932]]]) await look(label, base, size);
await look('file-390x844', pathToFileURL(path.resolve(sheet)).href, [390, 844]);
await look('wide-1200', base, [1200, 900]);
await browser.close();
server.close();
await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
for (const r of report) console.log(JSON.stringify(r));
