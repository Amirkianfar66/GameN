// Pictures of the page's stage, for my own eyes: the page is opened as the artifact viewer wraps it, set to each
// state of a list, and the phone is captured.
// A state: {name, set: {phone, motion, pct, capsule, squares}, step: [crew id, index] or null, whole: true for the
// whole page, wait: ms}.
// Usage: node five-look.mjs <page folder> <out dir> <states.mjs> [scale] [viewport width]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, statesArg, scaleArg = '1', widthArg = '1100'] = process.argv.slice(2);
const {default: states} = await import(pathToFileURL(resolve(statesArg)).href);
mkdirSync(out, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: Number(widthArg), height: 1100}, deviceScaleFactor: Number(scaleArg)});
const problems = [];
page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('requestfailed', r => problems.push(`failed: ${r.url()}`));
page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()}: ${r.url()}`); });
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && !document.getElementById('loading').offsetParent, null, {timeout: 60000});
const record = [];
for (const state of states) {
  const info = await page.evaluate(async s => {
    const api = globalThis.roomB;
    if (api.step) api.stepOut();
    if (s.set) await api.set(s.set);
    await api.built.ready;
    let at = null;
    if (s.step) { api.stepTo(s.step[0], s.step[1]); const st = api.step; at = st && {index: st.index, count: st.count, part: st.part, seen: st.entry?.seen, depth: st.entry?.drawnDepth, inFrame: Boolean(st.entry)}; }
    const v = s.step ? api.director.visits.get(s.step[0]) : null;
    return {at, standing: v?.standing ?? null, issues: api.overlay.measure().issues, tags: api.overlay.measure().tags, walkerTags: api.overlay.measure().walkerTags, chips: api.overlay.measure().chips.map(c => c.id)};
  }, state);
  await page.waitForTimeout(state.wait ?? 120);
  if (state.whole) await page.screenshot({path: `${out}/${state.name}.png`, fullPage: true});
  else if (state.crop) { const box = await page.locator('#stage').boundingBox(); await page.screenshot({path: `${out}/${state.name}.png`, clip: {x: box.x + state.crop[0], y: box.y + state.crop[1], width: state.crop[2], height: state.crop[3]}}); }
  else await page.locator(state.clip ?? '#phone').screenshot({path: `${out}/${state.name}.png`});
  record.push({name: state.name, ...info});
}
await browser.close();
server.close();
writeFileSync(`${out}/record.json`, JSON.stringify({record, problems}, null, 1));
for (const r of record) console.log(r.name, r.at ? JSON.stringify(r.at) : '', r.standing ? JSON.stringify(r.standing) : '', r.issues.length ? `ISSUES: ${r.issues.join('; ')}` : '', `chips: ${r.chips.join(',')}`);
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
