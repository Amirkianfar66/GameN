// For looking: a visit's drawings by part and beat, with the head each has and the angle it is seen at.
// Usage: node tools/frames-look.mjs <root> <view> <phone> <crew id> [kind]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 900}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const rows = await page.evaluate(([who, what]) => {
  const d = window.director;
  if (!d.stepTo(who, what, 0)) return null;
  const v = d.visits.get(who), r1 = n => Math.round(n * 10) / 10;
  const out = v.visit.frames.map((f, n) => { const e = f.entry, h = e?.v?.pose?.head ?? null; return {n, part: f.part, label: f.label ?? '', key: e?.key ?? '-', inFrame: Boolean(e && e.inFrame), seen: e ? r1(e.seen) : null, depth: e ? r1(e.depth * 100) / 100 : null, head: h ? `${h.kind}/${h.view ?? '-'}${h.flip ? '/flip' : ''}` : '-', headKind: e?.head ?? null}; });
  d.cancel(who, {atOnce: true});
  return {out, ms: v.visit.ms, length: v.w.plans.there.length};
}, [id, kind]);
if (!rows) { console.log('no visit'); process.exit(1); }
console.log(`${rows.out.length} drawings, ${Math.round(rows.ms)} ms; the walk is ${Math.round(rows.length * 100) / 100} m`);
let last = '';
for (const r of rows.out) { const line = `${r.part} ${r.label} ${r.inFrame ? 'in' : 'out'} head ${r.head}`; if (line !== last) console.log(`${String(r.n).padStart(3)} ${line} | seen ${r.seen} depth ${r.depth} ${r.key}`); last = line; }
await browser.close();
server.close();
