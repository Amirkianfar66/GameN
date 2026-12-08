// The beats of a visit at the capsule in view B, by the page's own plan: runs of drawings with the same label.
// Usage: node b-labels.mjs <page folder> <crew id> [kind]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, id, kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}});
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([k]) => globalThis.roomB.set({view: 'B', phone: '390x844', motion: 'held', pct: 100, capsule: k === 'empty' ? 'empty' : 'stocked'}), [kind]);
await page.waitForFunction(() => globalThis.roomB.built && globalThis.roomB.built.view === 'B' && document.getElementById('loading').hidden, null, {timeout: 60000});
const runs = await page.evaluate(([who, k]) => {
  const api = globalThis.roomB;
  api.director.start(who, k, {at: 0});
  const frames = api.director.visits.get(who).visit.frames, out = [];
  frames.forEach((f, i) => { const name = `${f.part}${f.label ? `: ${f.label}` : ''}`, last = out[out.length - 1]; if (last && last.name === name) last.to = i; else out.push({name, from: i, to: i}); });
  return out;
}, [id, kind]);
for (const r of runs) console.log(String(r.from).padStart(3), String(r.to).padStart(3), r.name);
await browser.close();
server.close();
