// Full-page pictures of a built page, served as the artifact viewer wraps a page, in both themes at a desktop and a
// phone width; reports errors, failed loads and sideways scroll.
// Usage: node shot-page.mjs <page folder> <page.html> <out dir> [expected title]
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, pageFile, out, title = null] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: pageFile});
const browser = await chromium.launch();
let ok = true;
const say = (good, text) => { ok = ok && good; console.log(good ? 'ok  ' : 'FAIL', text); };
for (const [name, width, height, scheme] of [['desktop-light', 1280, 900, 'light'], ['phone-dark', 390, 844, 'dark'], ['phone-light', 400, 860, 'light'], ['desktop-dark', 1100, 900, 'dark']]) {
  const page = await browser.newPage({viewport: {width, height}, colorScheme: scheme, deviceScaleFactor: 1});
  const errors = [], failed = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => failed.push(r.url()));
  page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  await page.goto(server.url);
  await page.evaluate(() => { for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager'; });
  await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete), null, {timeout: 60000});
  // A picture far down a long page is decoded only when it is painted: decode them all before the capture.
  await page.evaluate(() => Promise.all([...document.querySelectorAll('img')].map(img => { img.decoding = 'sync'; return img.decode().catch(() => {}); })));
  await page.waitForTimeout(500);
  const facts = await page.evaluate(() => ({scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, title: document.title, svgs: document.querySelectorAll('svg').length, images: [...document.querySelectorAll('img')].every(i => i.complete && i.naturalWidth > 0)}));
  say(facts.scrollWidth <= facts.clientWidth, `${name}: no sideways scroll (${facts.scrollWidth} in ${facts.clientWidth})`);
  if (title) say(facts.title === title, `${name}: title "${facts.title}"`);
  say(facts.images, `${name}: every picture loaded; ${facts.svgs} drawings`);
  say(errors.length === 0 && failed.length === 0, `${name}: no errors, nothing failed to load${errors.length || failed.length ? `: ${[...errors, ...failed].join(' | ')}` : ''}`);
  await page.screenshot({path: `${out}/page-${name}.png`, fullPage: true});
  await page.close();
}
await browser.close();
server.close();
console.log(ok ? 'ALL OK' : 'SOME FAILED');
process.exitCode = ok ? 0 : 1;
