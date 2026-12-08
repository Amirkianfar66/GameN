const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); const url = 'file://' + path.join(__dirname, 'page/fixed-rooms-plan.html');
  for (const [w, name, dark] of [[1120, 'desk', false], [402, 'phone', true]]) { const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' });
    await p.goto(url); await p.waitForTimeout(800); const sw = await p.evaluate(() => document.documentElement.scrollWidth); console.log(name, 'scrollWidth', sw, 'height', await p.evaluate(() => document.body.scrollHeight));
    await p.screenshot({ path: `look/page-${name}.png`, fullPage: true }); await p.close(); }
  await b.close(); })();
