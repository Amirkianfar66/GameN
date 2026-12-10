// Looks at the four fixed rooms' owner page as published pages are served (wrapped in a document skeleton), from a local server:
// each room on each phone at 100% and 200% text (the phone element at 1:1, the ambient layer held still), the page's top at 402 px
// wide, any script error, and whether anything overflows the page's width. For checking only. Usage: node captureOwnerF.cjs <pub
// folder> <out folder> [only room code]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [, , PUB, OUT, ONLY] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const page0 = fs.readFileSync(path.join(PUB, 'owner-fixed-rooms.html'), 'utf8');
const wrapped = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + page0 + '</body></html>';
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/' || u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(wrapped); }
  const f = path.join(PUB, u); if (!f.startsWith(PUB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
server.listen(0, async () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 1400 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push('pageerror: ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await pg.goto(url, { waitUntil: 'networkidle' });
    const rooms = await pg.evaluate(() => window.fixedRooms.data.order);
    const report = {};
    for (const room of rooms.filter(r => !ONLY || r === ONLY)) for (const phone of ['402x742', '390x844', '430x932']) for (const pct of [100, 200]) {
      await pg.evaluate(p => window.fixedRooms.set(p), { room, phone, pct, motion: 'still', show: 'all' });
      await pg.waitForTimeout(250);
      await pg.evaluate(() => Promise.all([...document.querySelectorAll('#stage img')].map(i => i.decode().catch(() => null))));
      const el = await pg.$('#phone'); const f = path.join(OUT, `${room}-${phone}-${pct}.png`); await el.screenshot({ path: f });
      report[`${room}-${phone}-${pct}`] = await pg.evaluate(() => ({ readout: document.getElementById('readout').textContent, imgs: document.querySelectorAll('#stage img').length, svgs: document.querySelectorAll('#stage svg.amb').length, pieces: document.querySelectorAll('#stage .piece').length, broken: [...document.querySelectorAll('#stage img')].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')) }));
    }
    // the page's top and notes at the owner's phone width, and overflow at four widths
    for (const W of [390, 402, 430, 1100]) {
      const c2 = await browser.newContext({ viewport: { width: W, height: 900 }, deviceScaleFactor: 1 }); const p2 = await c2.newPage();
      p2.on('pageerror', e => errors.push(`pageerror@${W}: ` + e.message));
      await p2.goto(url, { waitUntil: 'networkidle' }); await p2.evaluate(() => window.fixedRooms.set({ motion: 'still' })); await p2.waitForTimeout(300);
      report[`overflow-${W}`] = await p2.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));
      if (W === 402) { await p2.screenshot({ path: path.join(OUT, `page-402-top.png`) }); await p2.evaluate(() => document.getElementById('notes').scrollIntoView()); await p2.screenshot({ path: path.join(OUT, `page-402-notes.png`) });
        await p2.evaluate(() => { document.getElementById('team').open = true; document.getElementById('team').scrollIntoView(); }); await p2.screenshot({ path: path.join(OUT, `page-402-team.png`) }); }
      await c2.close();
    }
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ errors, report }, null, 1));
    console.log('errors', errors.length ? errors : 'none'); for (const [k, v] of Object.entries(report)) console.log(k, JSON.stringify(v).slice(0, 260));
  } finally { await browser.close(); server.close(); }
});
