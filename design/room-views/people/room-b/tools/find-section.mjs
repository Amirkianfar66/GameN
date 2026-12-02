// A picture of one section of the built page, as the artifact viewer wraps a page.
// Usage: node find-section.mjs <page folder> <page.html> <section id> <out png> [width] [scheme]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, pageFile, id, out, width = '1100', scheme = 'light'] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: pageFile});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: Number(width), height: 900}, colorScheme: scheme, deviceScaleFactor: 1});
await page.goto(server.url);
await page.evaluate(() => { for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager'; });
await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete), null, {timeout: 60000});
await page.waitForTimeout(400);
await page.locator(`#${id}`).screenshot({path: out});
await browser.close();
server.close();
