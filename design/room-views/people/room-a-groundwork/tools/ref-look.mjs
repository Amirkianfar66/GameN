// Room A groundwork: the board's own gestures for the two places, drawn as the game draws them, for comparison.
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [out] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 900, height: 900}, deviceScaleFactor: 1});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(`${server.url}tools/look.html`);
await page.waitForFunction(() => window.look);
for (const [gesture, id, mirror] of [['crouchHatch', 'c3', true], ['consoleBack', 'c1', false]]) {
  await page.evaluate(([g, who, m]) => window.look.board(g, who, {feet: [350, 510], unit: 3, mirror: m}), [gesture, id, mirror]);
  await page.waitForTimeout(150);
  await page.screenshot({path: `${out}/board-${gesture}-${id}.png`, clip: {x: 0, y: 0, width: 700, height: 620}});
}
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
