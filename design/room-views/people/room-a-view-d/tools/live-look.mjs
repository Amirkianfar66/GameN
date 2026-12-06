// For looking: a visit played live on the page (not stepped), sampled as it goes: who has which tag, which station
// tags are hidden, and any page error.
// Usage: node tools/live-look.mjs <root> <view> <phone> <crew id> [text %]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, pct = '100'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(([p, ph]) => globalThis.roomA.set({phone: ph, motion: 'live', pct: Number(p), unit: 'stocked'}), [pct, phone]);
await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
const buttons = await page.evaluate(() => [...document.querySelectorAll('#play-group button, #play-group [role="button"]')].map(b => b.textContent.trim()));
console.log('visit buttons:', buttons.join(' | '));
const said = await page.evaluate(async who => {
  const A = globalThis.roomA, seen = [];
  const plan = A.director.start(who, 'stocked');
  if (!plan) return {none: true};
  const until = performance.now() + plan.ms + 1500;
  let last = '';
  while (performance.now() < until) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    const v = A.director.visits.get(who), m = A.overlay.measure(), t = m.walkerTags.find(q => q.id === who);
    const tagEl = document.querySelector(`#overlay .tag.walker[data-rb-tag="${who}"]`), chipEl = document.querySelector(`#overlay .tag.ooc[data-rb-chip="${who}"]`);
    const stationEl = document.querySelector(`#overlay .tag[data-rb-station-tag="${who}"]`);
    const line = `${v ? `${v.part} ${v.frame}` : 'no visit'} | own: ${stationEl && getComputedStyle(stationEl).display !== 'none' ? 'station tag' : tagEl && getComputedStyle(tagEl).display !== 'none' ? `walker tag (${t?.where})` : chipEl ? 'chip' : 'nothing'} | hidden station tags: ${m.tags.filter(q => q.hidden).map(q => A.built.crew[q.id].name).join(',') || '-'} | issues ${m.issues.length}`;
    if (line !== last) seen.push(line);
    last = line;
  }
  return {seen, ms: plan.ms, left: A.director.visits.size, readout: document.getElementById('readout')?.textContent.slice(0, 200)};
}, id);
if (said.none) console.log('no visit');
else { console.log(`${said.ms} ms; visits left at the end: ${said.left}`); for (const line of said.seen) console.log(line); }
console.log(errors.length ? `PAGE ERRORS: ${errors.join(' | ')}` : 'no page errors');
await browser.close();
server.close();
