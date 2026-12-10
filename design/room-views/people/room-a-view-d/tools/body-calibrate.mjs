// For calibrating the walker's outline that the name tags go by (drawn.mjs, the Lead's rule (e) of 30 November 2026):
// each drawing of each visit of a view, the figure captured alone with nothing hiding it, as rows 8 drawing units
// high about the feet's point (the farthest left and right a drawn pixel reaches in each row: stage orientation, x to
// the stage's right, y down), beside the drawing's skeleton joints in the same frame.
// With --no-head the head is left out (the head has its own measured outline: tools/measure-heads.mjs).
// Usage: node tools/body-calibrate.mjs <root> <view> <phone> <out json> [every nth drawing] [--no-head]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), noHead = args.includes('--no-head');
const [root, view, phone, out, everyArg = '1'] = args.filter(a => a !== '--no-head');
const DPR = 2, PAD = 200, ROW = 8, every = Number(everyArg), r1 = n => Math.round(n * 10) / 10;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 900, height: 1300}, deviceScaleFactor: DPR});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
const stage = await page.evaluate(([pad, noHead]) => {
  const s = document.getElementById('stage');
  document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
  Object.assign(s.style, {overflow: 'visible', contain: 'none', background: 'transparent', margin: `${pad}px`});
  if (noHead) { const rule = document.createElement('style'); rule.textContent = '[data-rb-walker] [data-rb-part="head"] { visibility: hidden !important; }'; document.head.append(rule); }
  const b = s.getBoundingClientRect();
  return {x: b.left, y: b.top, W: window.built.P.W, H: window.built.P.SH, ids: Object.keys(window.built.walks)};
}, [PAD, noHead]);
const walkers = {};
for (const id of stage.ids) {
  const count = await page.evaluate(who => { const d = window.director; d.cancelAll({atOnce: true}); return d.stepTo(who, 'stocked', 0) ? d.visits.get(who).visit.frames.length : 0; }, id);
  const rows = [];
  for (let n = 0; n < count; n += every) {
    const said = await page.evaluate(async ([who, n]) => {
      const {skeleton} = await import('/page/people/room-b-people/turn.mjs');
      const d = window.director;
      d.cancelAll({atOnce: true});
      const r = d.stepTo(who, 'stocked', n), v = d.visits.get(who), f = v.visit.frames[r.index];
      if (!f.entry || !f.entry.inFrame) return null;
      const world = document.getElementById('world'), keep = v.w.figure;
      const walk = el => { for (const child of el.children) { if (child === keep) { child.style.visibility = 'visible'; continue; } if (child.contains(keep)) { walk(child); continue; } child.style.visibility = 'hidden'; } };
      walk(world);
      // What hides a walker behind nearer furniture is taken off: the whole drawing is measured.
      for (const g of keep.querySelectorAll('[mask]')) g.removeAttribute('mask');
      keep.style.mask = 'none'; keep.style.webkitMask = 'none'; keep.style.clipPath = 'none';
      const e = f.entry, sk = skeleton(e.v.pose, e.v.view), at = v.w.placeOf(e), J = {};
      // Joints in the stage's orientation, drawing units from the feet's point (the figure is mirrored about its anchor, x 62; the feet's point is y 233).
      for (const k of ['pelvis', 'neck', 'head', 'sN', 'sF', 'eN', 'eF', 'wN', 'wF', 'hipN', 'hipF', 'kN', 'kF', 'aN', 'aF']) J[k] = [Math.round((62 - sk[k][0]) * 100) / 100, Math.round((sk[k][1] - 233) * 100) / 100];
      const h = e.v.pose.head ?? {};
      return {part: f.part, kind: e.kind ?? null, key: e.key, feet: at.feet, unit: at.unit, J, footN: sk.footN, footF: sk.footF, camS: sk.cam.s, headKind: h.kind === 'turned' ? 'turned' : (h.view ?? 'front'), headFlip: Boolean(sk.headFlip), headTurn: sk.headTurn ?? null, props: Object.keys(e.props ?? {}), parts: [...keep.querySelectorAll('[data-rb-part]')].map(el => el.dataset.rbPart), order: e.v.pose.order};
    }, [id, n]);
    if (!said) continue;
    await page.waitForTimeout(60);
    const im = pixels(await page.screenshot({omitBackground: true, clip: {x: stage.x - PAD, y: stage.y - PAD, width: stage.W + 2 * PAD, height: stage.H + 2 * PAD}}));
    const fx = said.feet[0] + PAD, fy = said.feet[1] + PAD, u = said.unit, bands = new Map();
    for (let y = 0; y < im.height; y += 1) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 < 0) continue;
      const yu = (y / DPR - fy) / u, k = Math.floor(yu / ROW), left = (x0 / DPR - fx) / u, right = ((x1 + 1) / DPR - fx) / u, b = bands.get(k);
      bands.set(k, b ? [Math.min(b[0], left), Math.max(b[1], right)] : [left, right]);
    }
    rows.push({n, ...said, rows: [...bands].sort((a, b) => a[0] - b[0]).map(([k, [l, r]]) => [k, r1(l), r1(r)])});
  }
  walkers[id] = {name: await page.evaluate(who => window.built.crew[who].name, id), rows};
  console.log(`${walkers[id].name}: ${rows.length} drawings`);
}
await browser.close();
server.close();
writeFileSync(out, JSON.stringify({view, phone, row: ROW, walkers, problems}));
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ').slice(0, 600)}` : 'no errors');
