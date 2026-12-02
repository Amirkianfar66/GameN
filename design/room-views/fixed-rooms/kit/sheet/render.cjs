// Renders the sheet's SVGs to PNG at 1024 x 1536 (deviceScaleFactor 1). Usage: node render.cjs <a.svg> [b.svg ...]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1536 }, deviceScaleFactor: 1 });
  for (const f of process.argv.slice(2)) { await p.goto('file://' + path.resolve(f)); await p.waitForTimeout(150); await p.screenshot({ path: f.replace(/\.svg$/, '.png'), clip: { x: 0, y: 0, width: 1024, height: 1536 } }); }
  await b.close(); })();
