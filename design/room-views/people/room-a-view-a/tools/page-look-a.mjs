// Room A view A: looks at the page itself (page/dev.html or the built page) in a browser: a picture of the whole
// page, and of the stage after an in-page script. Usage: node page-look-a.mjs <root> <html under page/> <out dir> [width] [height] [script]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, out, width = '1200', height = '900', script = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: Number(width), height: Number(height)}, deviceScaleFactor: 1, hasTouch: Number(width) < 600});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
await page.goto(`${server.url}page/${html}`);
await page.waitForFunction(() => globalThis.roomA && globalThis.roomA.built && !document.getElementById('loading') ? false : Boolean(globalThis.roomA?.built) && document.getElementById('loading').hidden, null, {timeout: 30000}).catch(() => problems.push('the page did not come up'));
if (script) { const said = await page.evaluate(script).catch(e => { problems.push(String(e)); }); if (said !== undefined) console.log(JSON.stringify(said)); }
await page.waitForTimeout(400);
// The page's pictures load as they come near the screen: go down the page once, so the whole page's picture has them.
await page.evaluate(async () => { const high = document.documentElement.scrollHeight; for (let y = 0; y < high; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); await new Promise(r => setTimeout(r, 200)); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
const pictures = await page.evaluate(() => [...document.images].filter(i => !i.closest('#world')).map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, shown: [i.clientWidth, i.clientHeight], natural: [i.naturalWidth, i.naturalHeight]})));
console.log(JSON.stringify({pictures: pictures.length, broken: pictures.filter(q => !q.ok).map(q => q.src), sizes: pictures.map(q => `${q.src.split('/').pop()} ${q.shown.join('x')} of ${q.natural.join('x')}`)}));
await page.screenshot({path: `${out}/page-${width}.png`, fullPage: true});
await page.locator('#phone').screenshot({path: `${out}/phone-${width}.png`});
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 3000)}` : 'no errors');
