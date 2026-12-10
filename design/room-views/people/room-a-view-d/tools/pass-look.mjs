// For looking: through a visit, who of the people at their stations is nearer the camera than the walker, drawing by
// drawing, and whether their drawn boxes meet on the stage.
// Usage: node tools/pass-look.mjs <root> <view> <phone> <crew id> [kind]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 500, height: 800}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const said = await page.evaluate(([who, what]) => {
  const d = window.director, r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  if (!d.stepTo(who, what, 0)) return null;
  const v = d.visits.get(who), people = Object.entries(window.built.people).map(([pid, p]) => ({pid, name: window.built.crew[pid].name, Z: r2(p.slot.Z), figure: p.boxes().figure?.map(r1) ?? null}));
  const rows = [];
  v.visit.frames.forEach((f, n) => {
    const e = f.entry;
    if (!e || !e.inFrame) return;
    d.stepTo(who, what, n);
    const w = d.walkers().find(q => q.id === who), box = w?.box ?? null;
    const meets = people.filter(p => p.figure && box && box[0] < p.figure[2] && box[2] > p.figure[0] && box[1] < p.figure[3] && box[3] > p.figure[1]).map(p => `${p.name}${p.Z < e.drawnDepth ? ' (nearer)' : ' (farther)'}`);
    rows.push({n, part: f.part, depth: r2(e.drawnDepth), meets});
  });
  d.cancel(who, {atOnce: true});
  return {people, rows};
}, [id, kind]);
console.log(JSON.stringify(said.people));
for (const r of said.rows) console.log(`${r.n + 1}\t${r.part}\t${r.depth}\t${r.meets.join(', ')}`);
await browser.close();
server.close();
