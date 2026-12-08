// For looking: through each visit of a view, drawing by drawing, what the name tags go by, worked out from the
// skeleton as the page does (module/room-a-views/drawn.mjs): the lowest drawn pixel below the feet's point and the
// head's top above it (drawing units), the drawing's size on the stage, the feet's point, and each boot's reach
// across the stage. For designing the tag's even move (the Lead, 30 November 2026).
// Usage: node tools/stride-look.mjs <root> <view> <phone> <out json> [kind]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, out, kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 500, height: 800}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const said = await page.evaluate(async what => {
  const {drawnOf} = await import('/page/people/room-a-views/drawn.mjs');
  const {skeleton} = await import('/page/people/room-b-people/turn.mjs');
  const d = window.director, r2 = v => Math.round(v * 100) / 100, outp = {stage: [window.built.P.W, window.built.P.SH], walkers: {}};
  for (const who of Object.keys(window.built.walks)) {
    if (!d.stepTo(who, what, 0)) continue;
    const v = d.visits.get(who), rows = [];
    v.visit.frames.forEach((f, n) => {
      const e = f.entry;
      if (!e) { rows.push({n, part: f.part, entry: false}); return; }
      const at = v.w.placeOf(e), dr = drawnOf(who, e, window.built.heads), sk = skeleton(e.v.pose, e.v.view);
      rows.push({n, part: f.part, kind: e.kind ?? null, key: e.key ?? null, inFrame: Boolean(e.inFrame), unit: r2(at.unit), feet: at.feet.map(r2), low: r2(dr.low), headTop: r2(dr.head[1]), headBottom: r2(dr.head[3]), drop: r2(dr.drop),
        ankles: ['N', 'F'].map(s => [r2(at.feet[0] + at.unit * (62 - sk[`a${s}`][0])), r2(at.feet[1] + at.unit * (sk[`a${s}`][1] - 233))]), keys: n === 3 ? Object.keys(sk) : undefined, phase: e.phase ?? e.t ?? null});
    });
    d.cancel(who, {atOnce: true});
    outp.walkers[who] = {name: window.built.crew[who].name, rows};
  }
  return outp;
}, kind);
writeFileSync(out, JSON.stringify(said));
for (const [id, w] of Object.entries(said.walkers)) { const e = w.rows.filter(r => r.entry !== false); console.log(`${w.name}: ${w.rows.length} drawings, ${e.length} with the walker's own drawing, ${e.filter(r => r.inFrame).length} in the frame`); }
await browser.close();
server.close();
