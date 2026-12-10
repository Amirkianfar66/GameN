// Renders page/shots/*.svg to WebP at twice the phone's size (deviceScaleFactor 2), and today's pictures to small WebP.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
(async () => { const D = path.join(__dirname, 'page'), b = await chromium.launch(); const files = fs.readdirSync(path.join(D, 'shots')).filter(f => f.endsWith('.svg'));
  for (const f of files) { const svg = fs.readFileSync(path.join(D, 'shots', f), 'utf8'); const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
    const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 }); await p.goto('file://' + path.join(D, 'shots', f)); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(D, 'shots', f.replace(/\.svg$/, '.png')) }); await p.close(); }
  await b.close(); console.log(files.length, 'rendered'); })();
