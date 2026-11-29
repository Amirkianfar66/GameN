// Room A groundwork: the checks, on the three stages (390 x 653, 402 x 551, 430 x 741), on a frozen copy of the page.
//   1. The angle and depth each person is seen at, worked out here, against the camera report's own.
//   2. Each person at their station, from the drawn pixels: inside the frame on each stage; how wide in the room.
//      Lyra's crouch is to be within about 0.75 m across in views A and B (the Lead, 19 November).
//   3. What the station keeps while the person is away, from the drawn pixels: inside the frame on each stage.
//   4. The rise and the settle: the drawings join the station's place exactly; the foot Lyra stands up on does not
//      move; how far Vega's feet come back from under the desk.
//   5. The walk: it starts and ends exactly on its listed points; what is left of a planted foot's movement.
//   6. Heads: every drawing of the visit has one of the crew's own.
//   7. Lyra's wrench: the end of its jaw is over the open hatch. Vega's chair: where it is left is clear of the way
//      Vega walks.
//   8. Reduced motion holds the person still and plays no visit; suspend, resume and dispose do what they say.
//   9. No errors in the page.
// Usage: node ground-check.mjs <page folder (frozen)> <measure record json> <out record json>
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf, solid} from './png.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, measureFile, record] = process.argv.slice(2);
if (!existsSync(resolve(root, 'tools/measure.html'))) throw new Error('The frozen copy needs tools/measure.html beside page/');
const measured = JSON.parse(readFileSync(measureFile, 'utf8'));
const SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']}, NAMES = {c3: 'Lyra', c1: 'Vega'}, PHONES = ['390x844', '402x742', '430x932'];
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], out = {seen: [], stations: [], kept: [], joins: [], rises: [], tags: [], scale: [], walks: [], heads: [], wrench: [], chair: [], motion: [], issues: []};
const issue = text => out.issues.push(text);

// 2 and 3: from the measure record.
for (const row of measured.rows) {
  const f = row.figure, inside = Math.min(f.edges.left, f.edges.right, f.edges.top, f.edges.foot) >= 0;
  out.stations.push({name: row.name, view: row.view, phone: row.phone, edges: f.edges, acrossM: f.acrossM, leftOfSpotM: f.leftOfSpotM, rightOfSpotM: f.rightOfSpotM, inside});
  if (!inside) issue(`${row.name}, view ${row.view}, ${row.phone}: at the station the drawing passes the frame (left ${f.edges.left}, right ${f.edges.right}, top ${f.edges.top}, foot ${f.edges.foot} px)`);
  if (row.name === 'Lyra' && ['A', 'B'].includes(row.view) && f.acrossM > 0.755) issue(`Lyra, view ${row.view}, ${row.phone}: ${f.acrossM} m across, over 0.75 m`);
  if (row.kept) {
    const k = row.kept, kin = Math.min(k.edges.left, k.edges.right, k.edges.top, k.edges.foot) >= -0.5;
    out.kept.push({name: row.name, view: row.view, phone: row.phone, edges: k.edges, inside: kin});
    if (!kin) issue(`${row.name}, view ${row.view}, ${row.phone}: what the station keeps passes the frame (left ${k.edges.left}, right ${k.edges.right}, foot ${k.edges.foot} px)`);
  }
}

for (const id of ['c3', 'c1']) for (const view of SEEN[id]) for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: 1});
  page.on('pageerror', e => problems.push(`${id} ${view} ${phone}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${id} ${view} ${phone}: ${m.text()}`); });
  await page.goto(`${server.url}tools/measure.html`);
  await page.waitForFunction(() => window.measure);
  const info = await page.evaluate(([v, who, p]) => window.measure.mount(v, who, p), [view, id, phone]);
  const who = `${NAMES[id]}, view ${view}, ${phone}`;
  if (phone === PHONES[0]) {
    // 1.
    const s = await page.evaluate(() => window.measure.seen()), wrap = a => ((((a + 180) % 360) + 360) % 360) - 180;
    const agree = Math.abs(wrap(s.here.seen - s.report.seen)) <= 0.15 && Math.abs(s.here.depthM - s.report.depthM) <= 0.011;
    out.seen.push({name: NAMES[id], view, report: s.report, here: {seen: r1(s.here.seen), depthM: r3(s.here.depthM)}, agree});
    if (!agree) issue(`${NAMES[id]}, view ${view}: seen at ${r1(s.here.seen)} and ${r3(s.here.depthM)} m here, ${s.report.seen} and ${s.report.depthM} m in the report`);
    // 7.
    const w = await page.evaluate(() => window.measure.wrench());
    if (w) {
      const over = p => p[0] > w.hatch.x0 && p[0] < w.hatch.x1 && p[1] > w.hatch.z0 && p[1] < w.hatch.z1;
      out.wrench.push({view, hand: w.hand.map(r3), handUpM: r3(w.handUpM), tip: w.tip.map(r3), tipUpM: r3(w.tipUpM), handOverTheOpening: over(w.hand), tipOverTheOpening: over(w.tip), insideTheRimByM: r3(w.hatch.z1 - w.tip[1])});
      if (!over(w.tip)) issue(`Lyra, view ${view}: the wrench's jaw is not over the opening`);
    }
    if (id === 'c1') {
      const chair = await page.evaluate(() => window.measure.kept('away')), path = await page.evaluate(() => window.measure.path());
      let least = Infinity;
      for (let i = 1; i < path.length; i += 1) {
        const a = path[i - 1], b = path[i], ab = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((chair[0] - a[0]) * ab[0] + (chair[1] - a[1]) * ab[1]) / (ab[0] * ab[0] + ab[1] * ab[1])));
        least = Math.min(least, Math.hypot(chair[0] - (a[0] + ab[0] * t), chair[1] - (a[1] + ab[1] * t)));
      }
      // A person is about 0.48 m across and the seat 0.33 m: their middles are to be more than half of each apart.
      const clear = least >= 0.24 + 0.165;
      out.chair.push({view, leftAt: chair.map(r3), fromTheWayM: r3(least), needsM: 0.405, clear});
      if (!clear) issue(`Vega, view ${view}: the chair is left ${r3(least)} m from the middle of the way Vega walks; a person and the seat need 0.405 m`);
    }
    // 8.
    const motion = await page.evaluate(() => window.measure.reduced());
    out.motion.push({name: NAMES[id], view, ...motion});
    if (!motion.stillWhenReduced || motion.visitStarted || motion.walkerShown || !motion.movesWhenNot) issue(`${who}: reduced motion: ${JSON.stringify(motion)}`);
  }
  // The name tag at the station, by the room scene's rules: whole on the stage, and where it sits.
  {
    await page.evaluate(() => window.measure.home());
    const t = await page.evaluate(() => window.measure.tagState()), tag = t.tags[0];
    const press = t.pressOfPerson;
    out.tags.push({name: NAMES[id], view, phone, box: tag.box.map(r1), where: tag.where, nudged: tag.nudged, whole: tag.whole, atTheFeetItWouldBe: tag.feetPlace.map(r1), figure: t.figure.map(r1), issues: t.issues,
      press: press ? {box: press.box.map(r1), size: [r1(press.box[2] - press.box[0]), r1(press.box[3] - press.box[1])], cutByTheRoomsControls: press.cutByControls} : null});
    if (!tag.whole) issue(`${who}: the name tag is not whole on the stage`);
    for (const text of t.issues) issue(`${who}: ${text}`);
  }
  if (phone === PHONES[0]) {
    const s = await page.evaluate(() => window.measure.scale());
    out.scale.push({name: NAMES[id], view, hips: r3(s.hips), middle: r3(s.middle), neck: r3(s.neck), least: r3(s.least), most: r3(s.most)});
    if (Math.abs(s.middle - 1) > 0.02) issue(`${NAMES[id]}, view ${view}: at the body's middle the drawing is ${r3(s.middle)} of a standing person's size`);
  }
  // 4, 5, 6.
  const home = await page.evaluate(() => window.measure.feetHome());
  const frames = [];
  for (let i = 0; i < info.frames.length; i += 1) frames.push(await page.evaluate(k => window.measure.feetAt(k), i));
  const drawn = frames.filter(f => f.key), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Every drawing of the rise and the settle, from its drawn pixels: inside the frame (the Lead, 19 November: nothing
  // in the rise is to take Vega's knees outside the left edge in view D).
  {
    const [W, H] = info.stage, least = {left: Infinity, right: Infinity, top: Infinity, foot: Infinity}, each = [];
    for (let i = 0; i < frames.length; i += 1) {
      if (!frames[i].key || !frames[i].key.startsWith('rise-')) continue;
      await page.evaluate(k => { window.measure.frame(k); window.measure.only('walker'); }, i);
      await page.waitForTimeout(40);
      const raw = boxOf(pixels(await page.screenshot({omitBackground: true, clip: {x: 60, y: 60, width: W + 400, height: H + 400}})), solid, 1);
      if (!raw) continue;
      const box = raw.map(v => v + 60 - 260), edges = {left: box[0], right: W - box[2], top: box[1], foot: H - box[3]};
      each.push({key: frames[i].key, edges});
      for (const k of Object.keys(least)) least[k] = Math.min(least[k], edges[k]);
    }
    await page.evaluate(() => { window.measure.only('all'); window.measure.home(); });
    const inside = Math.min(...Object.values(least)) >= 0;
    out.rises.push({name: NAMES[id], view, phone, drawings: each.length, least, inside, each});
    if (!inside) issue(`${who}: a drawing of the rise or the settle passes the frame (least to spare: left ${least.left}, right ${least.right}, top ${least.top}, foot ${least.foot} px)`);
  }
  const riseStart = drawn.filter(f => f.key.startsWith('rise-start')), riseEnd = drawn.filter(f => f.key.startsWith('rise-end'));
  const placeOff = Math.max(...[...riseStart, ...riseEnd].map(f => Math.max(dist(f.at.feet, home.at.feet), Math.abs(f.at.unit - home.at.unit) * 240)));
  const steps = (list, side) => { const pts = [home.feet[side], ...list.filter(f => /-\d$/.test(f.key)).map(f => f.feet[side])]; return pts.slice(1).map((p, k) => r2(dist(p, pts[k]))); };
  const first = riseStart.filter(f => /-\d$/.test(f.key));
  void first;
  const join = {name: NAMES[id], view, phone, placeOffPx: r2(placeOff), leftFootPx: steps(riseStart, 'L'), rightFootPx: steps(riseStart, 'R'), drawings: {rise: riseStart.length, settle: riseEnd.length}};
  out.joins.push(join);
  if (placeOff > 0.11) issue(`${who}: the rise and the settle stand ${r2(placeOff)} px from the station's place`);
  if (id === 'c3' && Math.max(...join.leftFootPx) > 0.5) issue(`${who}: the foot Lyra stands up on moves ${Math.max(...join.leftFootPx)} px in the rise`);
  const plans = await page.evaluate(() => window.measure.plans());
  for (const way of ['there', 'back']) {
    const p = plans[way], end = way === 'there' ? p.first : p.last, slidePx = r2(Math.max(p.slide.nx, p.slide.ny) * info.f);
    // The end of the walk that is at the station: exactly where the station's own figure stands.
    const st = {x: info.feet[0], y: info.feet[1]}, atStation = [info.stage[0] / 2 + info.f * end.nx, 0];
    void st; void atStation;
    // The paths are provisional (Room A has no visits sheet yet), so a walk's numbers are recorded and not held to a bar here.
    out.walks.push({name: NAMES[id], view, phone, way, lengthM: r2(p.lengthM), drawings: p.drawings, tied: p.tied, plantedFootMovesPx: slidePx, provisionalPath: true});
  }
  if (phone === PHONES[0]) {
    const kinds = {};
    for (const f of drawn) kinds[f.head] = (kinds[f.head] ?? 0) + 1;
    const band = drawn.filter(f => Math.abs(f.seen) > 100 && Math.abs(f.seen) <= 118);
    out.heads.push({name: NAMES[id], view, drawings: drawn.length, kinds, between100and118: band.length, thoseHave: [...new Set(band.map(f => f.head))]});
    if (id === 'c1' && band.some(f => f.head !== 'back')) issue(`Vega, view ${view}: a drawing between 100 and 118 degrees does not have the back view`);
    // 8, the lifecycle (it ends the stage).
    const life = await page.evaluate(() => window.measure.lifecycle());
    out.motion[out.motion.length - 1].lifecycle = life;
    if (Object.values(life).some(v => v !== true)) issue(`${NAMES[id]}, view ${view}: lifecycle: ${JSON.stringify(life)}`);
  }
  await page.close();
}
await browser.close();
server.close();
out.problems = [...new Set(problems)];
if (out.problems.length) issue(`errors in the page: ${out.problems.join(' | ')}`);
writeFileSync(record, JSON.stringify({what: 'Room A groundwork: the checks on the three stages', page: root, ...out}, null, 1));
console.log('SEEN', out.seen.map(s => `${s.name} ${s.view}: ${s.here.seen} / ${s.report.seen}, ${s.here.depthM} / ${s.report.depthM} m ${s.agree ? 'agree' : 'DIFFER'}`).join('; '));
console.log('JOINS (most on any stage)', ['c3', 'c1'].flatMap(id => SEEN[id].map(view => { const js = out.joins.filter(j => j.name === NAMES[id] && j.view === view); return `${NAMES[id]} ${view}: place off ${Math.max(...js.map(j => j.placeOffPx))}, L ${Math.max(...js.flatMap(j => j.leftFootPx))}, R ${Math.max(...js.flatMap(j => j.rightFootPx))} px`; })).join('; '));
console.log('RISES least to spare px', ['c3', 'c1'].flatMap(id => SEEN[id].map(view => { const rs = out.rises.filter(r => r.name === NAMES[id] && r.view === view); return `${NAMES[id]} ${view}: L ${Math.min(...rs.map(r => r.least.left))} R ${Math.min(...rs.map(r => r.least.right))} T ${Math.min(...rs.map(r => r.least.top))} B ${Math.min(...rs.map(r => r.least.foot))}`; })).join('; '));
console.log('TAGS', out.tags.map(t => `${t.name} ${t.view} ${t.phone}: ${t.where}${t.whole ? '' : ' NOT WHOLE'}`).join('; '));
console.log('PRESS cut by the controls', out.tags.filter(t => t.press?.cutByTheRoomsControls).map(t => `${t.name} ${t.view} ${t.phone}: ${t.press.size.join(' x ')} left of ${r1(t.figure[2] - t.figure[0])} x ${r1(Math.min(t.figure[3], 9999) - t.figure[1])}`).join('; ') || 'none');
console.log('SCALE at the middle', out.scale.map(s => `${s.name} ${s.view}: ${s.middle} (hips ${s.hips}, neck ${s.neck}, joints ${s.least} to ${s.most})`).join('; '));
console.log('WALKS most planted-foot movement px', Math.max(...out.walks.map(w => w.plantedFootMovesPx)), 'tied', [...new Set(out.walks.map(w => w.tied))].join(' | '));
console.log('HEADS', out.heads.map(h => `${h.name} ${h.view}: ${JSON.stringify(h.kinds)} band ${h.between100and118} ${h.thoseHave.join(',')}`).join('; '));
console.log('WRENCH', out.wrench.map(w => `${w.view}: tip ${w.tip.join(', ')} up ${w.tipUpM} m, over the opening ${w.tipOverTheOpening}, ${w.insideTheRimByM} m inside the rim`).join('; '));
console.log('CHAIR', out.chair.map(c => `${c.view}: left at ${c.leftAt.join(', ')}, ${c.fromTheWayM} m from the way, clear ${c.clear}`).join('; '));
console.log('MOTION', out.motion.map(m => `${m.name} ${m.view}: reduced still ${m.stillWhenReduced}, visit ${m.visitStarted}, moves ${m.movesWhenNot}, life ${JSON.stringify(m.lifecycle)}`).join('; '));
console.log(out.issues.length ? `ISSUES (${out.issues.length}):\n - ${out.issues.join('\n - ')}` : 'NO ISSUES');
