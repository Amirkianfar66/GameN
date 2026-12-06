// Room A, views B to E: what a walker's skeleton says of the drawing's lowest and highest point, against the drawn
// pixels of the same drawings (the records of tools/walker-pixels.mjs). Nothing is drawn here: the skeleton alone.
// Usage: node tools/drawn-calibrate.mjs <root folder> <view> <pixels records folder> [out json]
import {createRequire} from 'node:module';
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, records, out = ''] = process.argv.slice(2);
const files = readdirSync(records).filter(f => /^walker-pixels-\d+x\d+-c\d+\.json$/.test(f));
const server = await serve(resolve(root));
const browser = await chromium.launch();
const r1 = n => Math.round(n * 10) / 10;
const all = [];
for (const file of files) {
  const rec = JSON.parse(readFileSync(join(records, file), 'utf8'));
  const page = await browser.newPage({viewport: {width: 700, height: 1100}});
  await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${rec.phone}` : `${server.url}tools/look.html?view=${view}&phone=${rec.phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const said = await page.evaluate(async ([who, what]) => {
    const {skeleton} = await import('/page/people/room-b-people/turn.mjs');
    const d = window.director;
    d.cancelAll({atOnce: true});
    if (!d.stepTo(who, what, 0)) return null;
    const v = d.visits.get(who), rad = a => (a * Math.PI) / 180;
    return v.visit.frames.map((f, n) => {
      if (!f.entry || !f.entry.inFrame) return null;
      const e = f.entry, sk = skeleton(e.v.pose, e.v.view), at = v.w.placeOf(e);
      const feet = ['N', 'F'].map(side => {
        const a = sk[`a${side}`], foot = sk[`foot${side}`] ?? {};
        const kind = foot.view ?? (Math.abs(sk.cam.s) < 0.4 ? 'back' : 'side'), dir = foot.dir ?? (sk.cam.s >= 0 ? -1 : 1), t = rad(foot.angle ?? 0);
        const corners = kind === 'back' ? [[-8.6, 16.4], [8.6, 16.4]] : [[19.8 * dir, 16.8], [-8.6 * dir, 16.8]];
        return {a, type: foot.type ?? null, kind, angle: foot.angle ?? 0, low: Math.max(...corners.map(([x, y]) => a[1] + x * Math.sin(t) + y * Math.cos(t)))};
      });
      const joints = ['kN', 'kF', 'pelvis', 'wN', 'wF', 'eN', 'eF'].map(j => sk[j]).filter(Boolean);
      return {n, part: f.part, key: e.key, seen: e.seen, feet: at.feet, unit: at.unit, head: sk.head ?? sk.headC, headC: sk.headC ?? null, neck: sk.neck, headKind: e.v.pose.head?.kind ?? null, headView: e.v.pose.head?.view ?? null,
        bootLow: Math.max(...feet.map(q => q.low)), jointLow: Math.max(...joints.map(q => q[1])), ankles: feet.map(q => q.a[1]), angles: feet.map(q => q.angle), kinds: feet.map(q => q.kind)};
    });
  }, [rec.id, rec.kind]);
  await page.close();
  if (!said) { console.log(file, 'no visit'); continue; }
  for (const row of rec.rows) {
    const g = said[row.drawing];
    if (!g || !row.drawn) continue;
    const y = v => g.feet[1] + g.unit * (v - 233);
    all.push({phone: rec.phone, id: rec.id, n: row.drawing, part: row.part, unit: g.unit, seen: g.seen, headKind: `${g.headKind}/${g.headView}`,
      drawnLow: row.drawn[3], bootLow: y(g.bootLow), jointLow: y(g.jointLow), lowErrUnits: (row.drawn[3] - y(g.bootLow)) / g.unit,
      drawnTop: row.drawn[1], headY: y(g.head[1]), topUnits: (row.drawn[1] - y(g.head[1])) / g.unit, neckTopUnits: (row.drawn[1] - y(g.neck[1])) / g.unit, kinds: g.kinds.join('+'), angles: g.angles.map(r1).join('/')});
  }
}
await browser.close();
server.close();
const by = (rows, key) => rows.reduce((m, r) => { (m[key(r)] ??= []).push(r); return m; }, {});
const span = list => `${r1(Math.min(...list))} to ${r1(Math.max(...list))}`;
console.log(`${all.length} drawings`);
for (const [k, rows] of Object.entries(by(all, r => `${r.id} ${r.part}`))) {
  console.log(`${k}: ${rows.length} drawings; the drawn foot against the boots' lowest corner, units: ${span(rows.map(r => r.lowErrUnits))}; px: ${span(rows.map(r => r.drawnLow - r.bootLow))}`);
}
for (const [k, rows] of Object.entries(by(all, r => `${r.id} ${r.headKind} ${r.part === 'rise' || r.part === 'settle' ? 'rise' : 'walk'}`))) {
  console.log(`${k}: ${rows.length}; drawn top against the head's point, units: ${span(rows.map(r => r.topUnits))}; against the neck: ${span(rows.map(r => r.neckTopUnits))}`);
}
if (out) writeFileSync(out, `${JSON.stringify(all)}\n`);
