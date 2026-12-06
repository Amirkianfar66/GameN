// Room A: a walker's drawn head against the skeleton's head point, drawing by drawing (drawing units; x as the
// stage has it, so a minus is to the stage's left of the head's point). For choosing the head's box the name tags use.
// Usage: node tools/head-calibrate.mjs <root folder> <view> <phone> <crew ids, comma separated> <out json or -> [every nth drawing]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, idsArg, out = '-', everyArg = '2'] = process.argv.slice(2);
const DPR = 2, PAD = 80, every = Number(everyArg), r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 700, height: 1100}, deviceScaleFactor: DPR});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const stage = await page.evaluate(pad => {
  const s = document.getElementById('stage');
  document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
  Object.assign(s.style, {overflow: 'visible', contain: 'none', background: 'transparent', margin: `${pad}px`});
  const rule = document.createElement('style');
  rule.textContent = '[data-rb-walker] [data-rb-part]:not([data-rb-part="head"]) { visibility: hidden !important; } [data-rb-walker] [data-rb-over] { visibility: hidden !important; }';
  document.head.append(rule);
  const b = s.getBoundingClientRect();
  return {x: b.left, y: b.top, W: window.built.P.W, H: window.built.P.SH};
}, PAD);
const rows = [];
for (const id of idsArg.split(',')) {
  const count = await page.evaluate(who => { const d = window.director; d.cancelAll({atOnce: true}); return d.stepTo(who, 'stocked', 0) ? d.visits.get(who).visit.frames.length : 0; }, id);
  for (let n = 0; n < count; n += every) {
    const said = await page.evaluate(async ([who, n]) => {
      const {skeleton} = await import('/page/people/room-b-people/turn.mjs');
      const d = window.director;
      d.cancelAll({atOnce: true});
      const r = d.stepTo(who, 'stocked', n);
      const v = d.visits.get(who), f = v.visit.frames[r.index];
      if (!f.entry || !f.entry.inFrame) return null;
      const world = document.getElementById('world'), keep = v.w.figure;
      const walk = el => { for (const child of el.children) { if (child === keep) { child.style.visibility = 'visible'; continue; } if (child.contains(keep)) { walk(child); continue; } child.style.visibility = 'hidden'; } };
      walk(world);
      // The mask that hides a walker behind nearer furniture is taken off: the whole head is measured.
      for (const g of keep.querySelectorAll('[mask]')) g.removeAttribute('mask');
      const e = f.entry, sk = skeleton(e.v.pose, e.v.view), at = v.w.placeOf(e), h = e.v.pose.head ?? {};
      return {part: f.part, key: e.key, kind: `${h.kind ?? '-'}/${h.view ?? '-'}${sk.headFlip ? '/flip' : ''}`, head: sk.head, neck: sk.neck, tilt: sk.tilt ?? null, feet: at.feet, unit: at.unit, seen: e.seen};
    }, [id, n]);
    if (!said) continue;
    await page.waitForTimeout(120);
    const png = await page.screenshot({omitBackground: true, clip: {x: stage.x - PAD, y: stage.y - PAD, width: stage.W + 2 * PAD, height: stage.H + 2 * PAD}});
    const b = boxOf(pixels(png), (d, i) => d[i + 3] > 8, DPR);
    if (!b) continue;
    const px = b.map(v => v - PAD), hx = said.feet[0] + said.unit * (62 - said.head[0]), hy = said.feet[1] + said.unit * (said.head[1] - 233), nx = said.feet[0] + said.unit * (62 - said.neck[0]), ny = said.feet[1] + said.unit * (said.neck[1] - 233);
    rows.push({id, n, part: said.part, kind: said.kind, seen: r1(said.seen), unit: said.unit,
      fromHead: [(px[0] - hx) / said.unit, (px[1] - hy) / said.unit, (px[2] - hx) / said.unit, (px[3] - hy) / said.unit].map(r1),
      fromNeck: [(px[0] - nx) / said.unit, (px[1] - ny) / said.unit, (px[2] - nx) / said.unit, (px[3] - ny) / said.unit].map(r1)});
  }
}
await browser.close();
server.close();
const groups = {};
for (const r of rows) (groups[`${r.id} ${r.kind}`] ??= []).push(r);
for (const [k, list] of Object.entries(groups)) {
  const span = (key, i) => `${Math.min(...list.map(r => r[key][i]))} to ${Math.max(...list.map(r => r[key][i]))}`;
  console.log(`${k}: ${list.length} drawings; from the head's point: left ${span('fromHead', 0)}, top ${span('fromHead', 1)}, right ${span('fromHead', 2)}, foot ${span('fromHead', 3)}`);
  console.log(`      from the neck: left ${span('fromNeck', 0)}, top ${span('fromNeck', 1)}, right ${span('fromNeck', 2)}, foot ${span('fromNeck', 3)}`);
}
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
if (out !== '-') writeFileSync(out, `${JSON.stringify(rows)}\n`);
