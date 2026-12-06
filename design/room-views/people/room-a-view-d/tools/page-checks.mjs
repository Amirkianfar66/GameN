// Room A, views B to E: runs the page's own checks (page/checks.mjs, as Room B's page has them) on a view at each
// phone and writes the results. Usage: node tools/page-checks.mjs <root> <out json> <view> [phone ...]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, ...asked] = process.argv.slice(2);
const PHONES = asked.length ? asked : ['390x844', '402x742', '430x932'];
const server = await serve(resolve(root));
const browser = await chromium.launch();
const all = {view, phones: {}}, problems = [];
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${phone}: ${m.text()}`); });
  await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  const started = Date.now();
  const result = await page.evaluate(() => globalThis.roomA.checks());
  all.phones[phone] = result;
  const r = result ?? {};
  console.log(`${phone}: ${r.ok ? 'all within the brief' : 'NOT all within the brief'} in ${Math.round((Date.now() - started) / 1000)} s | worst ${JSON.stringify(r.worst)}`);
  for (const p of r.people ?? []) console.log(`   ${JSON.stringify(p).slice(0, 420)}`);
  for (const [pct, t] of Object.entries(r.tags ?? {})) console.log(`   tags at ${pct}%: ${t.drawings} drawings; issues ${JSON.stringify(t.issues).slice(0, 500)}`);
  for (const [pct, g] of Object.entries(r.guard ?? {})) console.log(`   guard at ${pct}%: ${JSON.stringify(g).slice(0, 500)}`);
  await page.close();
}
await browser.close();
server.close();
all.problems = [...new Set(problems)];
writeFileSync(out, JSON.stringify(all, null, 1));
console.log(problems.length ? `PROBLEMS: ${all.problems.join(' | ').slice(0, 2000)}` : 'no errors');
