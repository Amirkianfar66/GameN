const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => { const b = await chromium.launch(); const files = process.argv.slice(2);
  for (const f of files) { const svg = fs.readFileSync(f, 'utf8'); const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
    await p.goto('file://' + path.resolve(f)); await p.waitForTimeout(250); await p.screenshot({ path: f.replace(/\.svg$/, '.png') }); await p.close(); }
  await b.close(); })();
