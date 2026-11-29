// Room A view A: the checks, on the three stages (390 x 653, 402 x 551, 430 x 741), on a frozen copy of the page.
//   1. Each person at their station, from the drawn pixels (the measure record): inside the frame on each stage.
//   2. The fits to the painted picture (RA-A-4): Lyra's wrench on the pipe's collar; Echo's wrists on their places at
//      the cabinet and no hand past painting x 500; the visitor's hand at the food unit's handle and tray.
//   3. The faces' skin on the lamp's side keeps its own colour (the Lead's condition of 19 November).
//   4. The page's own checks, as Room B's page has them: a planted foot does not move between drawings; the walks
//      start and end on their listed points and join the station; the name tags at 100% and 200% text.
//   5. Who is in front of whom: a visitor at the food unit is behind the hatch's lid in every drawing there. A
//      walker's name tag, at both text sizes: at the feet, over the head (the feet hidden), the accepted place, or
//      not shown; and never more than 30 px from its person (the Lead's ruling of 19 November). And the guard
//      against flicker (the Lead, 19 November, 15:15): through the stocked and the empty visit, read drawing by
//      drawing from what the page shows, a walker's tag is never on, and never off, for less than half a second.
//      And sticky sides (the Lead, 15:51): a tag changes side (at the feet, over the head) only for a place that
//      holds half a second. Read from the tag's own box against its person's, drawing by drawing: no side is held
//      for less than half a second (a side that goes on from the station's own tag, within 1 px of it, has been
//      held since before the walk); and on one side the tag never moves more than 30 px beside its person from one
//      drawing to the next. Recorded as well: each change of side, and how far the tag is from the station's own tag
//      where a walk starts and ends.
//      And one move, not two (the Lead, 16:11): a move of more than 100 px on the stage, whether the tag passes from
//      the station's own to the walker's or changes side, is followed by at least a second (12 drawings) on that
//      side, or the tag goes on into the station's own tag with no move (30 px or less).
//   6. What Mira keeps on the belt is in every drawing of Mira's visit but the two with the checklist in the hands.
//   7. Held (reduced motion): nobody moves and no visit plays. Suspend and resume do what they say. Dispose empties the stage.
//   8. The page at a phone's width: no sideways scroll, the stage first, every control at least 44 px.
//   9. No errors in the page, no file missing.
// Usage: node check-a.mjs <frozen root> <page html under page/> <measure record json> <out record json>
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, measureFile, record] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const measured = JSON.parse(readFileSync(measureFile, 'utf8'));
const PHONES = ['390x844', '402x742', '430x932'], STAGE = {'390x844': '390 × 653', '402x742': '402 × 551', '430x932': '430 × 741'};
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
const scripts = Object.fromEntries(['jaw', 'echo-hands', 'unit-hands'].map(name => [name, readFileSync(join(here, `${name}.js`), 'utf8')]));
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], out = {page: html, root, stations: [], fits: {lyra: [], echo: [], unit: []}, skin: [], frames: [], tags: [], hiding: [], walkerTags: [], guard: null, sides: null, placeBlinks: [], tagSizes: null, carried: [], motion: [], phoneLayout: null, issues: []};
/** Half a second of a visit, in drawings: a visit is 12 drawings a second. */
const HOLD = 6;
const issue = text => out.issues.push(text);
const watch = (page, where) => {
  page.on('pageerror', e => problems.push(`${where}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${where}: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) problems.push(`${where}: ${r.status()} ${r.url().replace(server.url, '')}`); });
};

// 1 and 3: from the measure record.
for (const row of measured.rows) {
  const e = row.figure.edges, inside = Math.min(e.left, e.right, e.top, e.foot) >= 0;
  out.stations.push({name: row.name, phone: row.phone, box: row.figure.box, edges: e, inside});
  if (!inside) issue(`${row.name}, ${STAGE[row.phone]}: at the station the drawing passes the frame (left ${e.left}, right ${e.right}, top ${e.top}, foot ${e.foot} px)`);
  if (row.skin) {
    const lit = row.skin.lit, far = row.skin.far, ok = lit && Math.abs(lit.hueOffDeg) <= 3 && Math.abs(lit.lightnessOff) <= 0.02 && lit.shareHueMoved12 <= 0.02;
    out.skin.push({name: row.name, phone: row.phone, own: row.skin.own, lampSide: row.skin.lampSide, lit, far, ok});
    if (!ok) issue(`${row.name}, ${STAGE[row.phone]}: the face's skin on the lamp's side is not its own colour (${lit ? `${lit.colour}, hue ${lit.hueOffDeg}°, lightness ${lit.lightnessOff}` : 'none found'} against ${row.skin.own})`);
  }
}

// 2: the fits, on the stage alone.
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: 1});
  watch(page, `stage ${phone}`);
  await page.goto(`${server.url}tools/look-a.html?phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.lookError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); continue; }
  const jaw = await page.evaluate(scripts.jaw), off = jaw.heldAt && jaw.target ? Math.hypot(jaw.heldAt.painting[0] - jaw.target[0], jaw.heldAt.painting[1] - jaw.target[1]) : null;
  out.fits.lyra.push({phone, target: jaw.target, jaw: jaw.heldAt, offPx: off === null ? null : r2(off), wrist: jaw.wrist, reach: jaw.reach});
  if (off === null || off > 0.5) issue(`Lyra, ${STAGE[phone]}: the wrench's jaw is ${off === null ? 'not held' : `${r2(off)} px`} from the collar's bolt`);
  const echo = await page.evaluate(scripts['echo-hands']);
  out.fits.echo.push({phone, wrists: echo.wrists, boxes: echo.boxes, far: echo.far});
  for (const [moment, w] of Object.entries(echo.wrists)) if (w.off > 0.5) issue(`Echo, ${STAGE[phone]}: the wrist (${moment}) is ${w.off} px from its place`);
  if (echo.far.right.x > 500 || (echo.boxes.cables && echo.boxes.cables[2] > 500)) issue(`Echo, ${STAGE[phone]}: a hand passes painting x 500`);
  const unit = await page.evaluate(scripts['unit-hands']);
  out.fits.unit.push({phone, target: unit.target, visitors: unit.visitors});
  for (const [id, v] of Object.entries(unit.visitors)) {
    if (v.atTray.off > 1) issue(`${id}, ${STAGE[phone]}: the hand is ${v.atTray.off} px from the tray's point`);
    const g = v.grip.box, t = unit.target.handleShut;
    if (!g || t[0] < g[0] || t[0] > g[2] || t[1] < g[1] || t[1] > g[3]) issue(`${id}, ${STAGE[phone]}: the handle's point is not inside the hand's box at the grip`);
  }
  await page.close();
}

// 4 to 7: on the page itself.
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}, deviceScaleFactor: 1});
  watch(page, `page ${phone}`);
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  await page.evaluate(p => globalThis.roomA.set({phone: p}), phone);
  await page.waitForFunction(p => globalThis.roomA.built?.phone === p && document.getElementById('loading').hidden, phone, {timeout: 30000});
  // Held: nobody moves, no visit plays. Then live: they move.
  const motion = await page.evaluate(async () => {
    const A = globalThis.roomA, stage = document.getElementById('stage');
    const snap = () => [...stage.querySelectorAll('[data-rb-layer="figure"] [transform], [data-rb-layer="figure"] [d]')].map(el => (el.getAttribute('transform') ?? '') + (el.getAttribute('opacity') ?? '')).join('|');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await A.set({motion: 'held'});
    const a = snap();
    await wait(700);
    const still = snap() === a, refused = A.visit('c8', {seen: false}) === false, none = A.director.visits.size === 0;
    await A.set({motion: 'live'});
    await wait(900);
    const moves = snap() !== a;
    // Suspend and resume, as a host calls them.
    for (const p of Object.values(A.built.people)) p.handle.suspend();
    const b = snap();
    await wait(500);
    const frozen = snap() === b;
    for (const p of Object.values(A.built.people)) p.handle.resume();
    await wait(600);
    const again = snap() !== b;
    // A visit, suspended and resumed.
    A.visit('c9', {seen: false});
    await wait(700);
    A.director.suspend();
    const at = A.director.visits.get('c9')?.frame;
    await wait(500);
    const heldVisit = A.director.visits.get('c9')?.frame === at;
    A.director.resume();
    await wait(500);
    const went = (A.director.visits.get('c9')?.frame ?? -1) > at;
    A.director.cancelAll({atOnce: true});
    return {heldIsStill: still, heldRefusesVisit: refused && none, liveMoves: moves, suspendHolds: frozen, resumeMoves: again, visitSuspendHolds: heldVisit, visitResumes: went};
  });
  out.motion.push({phone, ...motion});
  for (const [key, ok] of Object.entries(motion)) if (!ok) issue(`${STAGE[phone]}: ${key} failed`);
  // The page's own checks.
  const result = await page.evaluate(() => globalThis.roomA.checks());
  out.frames.push({phone, ok: result.ok, worst: result.worst, guardPlan: result.guard, people: result.people.map(p => ({name: p.name, frames: p.frames, shown: p.shown, slideX: p.feet.slideX, slideY: p.feet.slideY, pairs: p.feet.pairs, ends: p.ends, joins: p.joins, behind: p.behind, under: p.under}))});
  for (const [pct, g] of Object.entries(result.guard ?? {})) for (const short of g.short) issue(`${STAGE[phone]}, ${pct}% text: the page's own check finds a walker's tag ${short}`);
  out.tags.push({phone, sizes: Object.fromEntries(Object.entries(result.tags).map(([pct, t]) => [pct, {drawings: t.drawings, issues: t.issues}]))});
  if (result.worst.slideX >= 2 || result.worst.slideY >= 2) issue(`${STAGE[phone]}: a planted foot moves ${result.worst.slideX} px across or ${result.worst.slideY} px down in a drawing (the brief: under 2)`);
  if (result.worst.end >= 0.5) issue(`${STAGE[phone]}: a walk's end is ${result.worst.end} px off its listed point`);
  if (result.worst.join >= 2) issue(`${STAGE[phone]}: leaving or coming back is ${result.worst.join} px off the station's feet`);
  for (const [pct, t] of Object.entries(result.tags)) {
    const found = Object.entries(t.issues);
    if (!found.length) continue;
    const words = found.map(([what]) => what.replace(/^c8: /, 'Mira’s ').replace(/^c9: /, 'Echo’s ').replace(/^c3: /, 'Lyra’s ')).join('; ');
    issue(`${STAGE[phone]}, name tags at ${pct}% text: ${words} (first at: ${found[0][1][0]})`);
  }
  // The brief's bar is 2 px. The Motion builder's own aim is 0.5 px once the walks' paths are final: recorded, not failed, while they are provisional.
  out.frames[out.frames.length - 1].aimHalfPx = result.worst.slideX < 0.5 && result.worst.slideY < 0.5;
  // Hiding and what is carried, drawing by drawing; and the walkers' tags at both text sizes: where each is (at the
  // feet, over the head, the accepted place, or not shown) and how far from its person.
  const walk = await page.evaluate(async () => {
    const A = globalThis.roomA, rows = [], r1 = n => Math.round(n * 10) / 10, sizes = {};
    for (const pct of [100, 200]) {
      await A.set({pct});
      sizes[pct] = Object.fromEntries(A.overlay.measure().tags.map(t => [A.built.crew[t.id].name, [r1(t.box[2] - t.box[0]), r1(t.box[3] - t.box[1])]]));
      for (const kind of ['stocked', 'empty']) for (const id of Object.keys(A.built.walks)) {
        const first = A.director.stepTo(id, kind, 0), v = A.director.visits.get(id);
        const row = {pct, kind, id, name: A.built.crew[id].name, frames: first.count, shown: 0, at: 0, atBehindLid: 0, feetHidden: 0, tag: {drawings: 0, feet: 0, head: 0, nudged: 0, accepted: 0, notShown: 0, noPlace: 0, guard: 0, kept: 0, noPlaceAt: [], guardAt: [], keptAt: [], far: 0, farAt: null, runs: [], sides: [], blinks: [], within: 0, withinAt: null, station: null, firstAt: null, lastAt: null, fromStation: null, toStation: null, keptHold: [], keptRest: [], longMoves: []}, carriedIn: 0, carriedMissing: [], inHand: []};
        // Where the tag is on the stage in each drawing it shows in (its top left corner), for the moves.
        const places = [];
        // The walk's plan, as the page holds it while the person walks.
        let planned = null;
        // The station's own tag, while the person is still at the station (the visit's first drawing).
        const own = A.overlay.measure().tags.find(t => t.id === id);
        row.tag.station = own ? own.box.map(r1) : null;
        const SH = A.built.P.SH;
        let before = null;
        const carried = A.built.spec.stations[id]?.carried ? Object.keys(A.built.spec.stations[id].carried.props) : null;
        for (let i = 0; i < first.count; i += 1) {
          const s = A.director.stepTo(id, kind, i), f = v.visit.frames[i];
          if (!s.entry) continue;
          row.shown += 1;
          const standing = A.director.visits.get(id).standing ?? {}, behind = standing.behind ?? [];
          if (f.part === 'at') { row.at += 1; if (behind.some(b => /hatch lid/.test(b))) row.atBehindLid += 1; }
          if (standing.feetHidden) row.feetHidden += 1;
          const tag = A.overlay.measure().walkerTags.find(t => t.id === id);
          if (tag) {
            row.tag.drawings += 1;
            planned ??= A.overlay.measure().guards.find(q => q.id === id) ?? null;
            if (row.tag.firstAt === null) row.tag.firstAt = i + 1;
            row.tag.lastAt = i + 1;
            // Read from the page itself, not from the plan: is the tag's own element there to be seen?
            const el = document.querySelector(`#overlay .tag.walker[data-rb-tag="${id}"]`), seen = Boolean(el) && getComputedStyle(el).display !== 'none';
            if (seen === tag.hidden) row.tag.mismatch = `drawing ${i + 1}`;
            const last = row.tag.runs[row.tag.runs.length - 1];
            if (last && last.on === seen && last.to === i) last.to = i + 1; else row.tag.runs.push({on: seen, from: i + 1, to: i + 1});
            if (tag.hidden) {
              row.tag.notShown += 1;
              if (tag.held) { row.tag.guard += 1; row.tag.guardAt.push(i + 1); } else { row.tag.noPlace += 1; row.tag.noPlaceAt.push(i + 1); }
            } else {
              if (/nudged/.test(tag.where)) row.tag.nudged += 1;
              if (/^head/.test(tag.where)) row.tag.head += 1; else if (/^feet/.test(tag.where)) row.tag.feet += 1; else row.tag.accepted += 1;
              if (tag.far > row.tag.far) { row.tag.far = r1(tag.far); row.tag.farAt = `${f.part} ${i + 1}`; }
              if (tag.kept) { row.tag.kept += 1; row.tag.keptAt.push(i + 1); (tag.kept === 'rest' ? row.tag.keptRest : row.tag.keptHold).push(i + 1); }
              // Which side of its person the tag is on (the tag's middle against the middle of the person's box on
              // the stage), and how far it moves beside them from one drawing to the next.
              const w = A.director.walkers().find(q => q.id === id), side = (tag.box[1] + tag.box[3]) / 2 > (Math.max(0, w.box[1]) + Math.min(SH, w.feet[1])) / 2 ? 'below' : 'above';
              const beside = [tag.box[0] - w.feet[0], tag.box[1] - w.feet[1]], lastSide = row.tag.sides[row.tag.sides.length - 1], next = lastSide && lastSide.to === i;
              const moved = next && before ? Math.hypot(beside[0] - before[0], beside[1] - before[1]) : null;
              if (next && lastSide.side === side) { lastSide.to = i + 1; if (moved > row.tag.within) { row.tag.within = r1(moved); row.tag.withinAt = i + 1; } }
              else row.tag.sides.push({side, from: i + 1, to: i + 1, jump: moved === null ? null : r1(moved)});
              before = beside;
              places.push({n: i + 1, at: [tag.box[0], tag.box[1]], side});
              // How far the walk's first and last tag are from the station's own.
              if (own && i + 1 === row.tag.firstAt) row.tag.fromStation = r1(Math.hypot(tag.box[0] - own.box[0], tag.box[1] - own.box[1]));
              if (own) row.tag.toStation = {at: i + 1, px: r1(Math.hypot(tag.box[0] - own.box[0], tag.box[1] - own.box[1]))};
            }
          }
          if (carried) {
            const has = carried.every(name => s.entry.props && s.entry.props[name] && s.entry.v.pose.order.includes(name));
            if (/^rise-(start|end)-0$/.test(s.entry.key ?? '')) row.inHand.push(s.entry.key);
            else if (has) row.carriedIn += 1; else row.carriedMissing.push(s.entry.key);
          }
        }
        // What the rule alone would do at the walk's two ends: how far its own first and last place are from the
        // station's tag (from the plan, which keeps the rule's own places beside its own).
        if (planned && own && row.tag.firstAt !== null) {
          const a = planned.ruledAt[row.tag.firstAt - 1], b = planned.ruledAt[row.tag.lastAt - 1];
          row.tag.ruleFromStation = a ? r1(Math.hypot(a[0] - own.box[0], a[1] - own.box[1])) : null;
          row.tag.ruleToStation = b ? r1(Math.hypot(b[0] - own.box[0], b[1] - own.box[1])) : null;
        }
        A.director.cancel(id, {atOnce: true});
        // There and back within half a second (6 drawings), the tag on all the while.
        row.tag.blinks = row.tag.sides.filter((q, k, all) => q.to - q.from + 1 < 6 && k > 0 && k < all.length - 1 && all[k - 1].to === q.from - 1 && all[k + 1].from === q.to + 1 && all[k - 1].side === all[k + 1].side)
          .map(q => ({side: q.side, from: q.from, to: q.to, n: q.to - q.from + 1, jump: q.jump}));
        // The walk's last tag against the station's: only where the tag is on in the walk's last drawing.
        row.tag.toStation = row.tag.toStation && row.tag.toStation.at === row.tag.lastAt ? row.tag.toStation.px : null;
        // A side held for less than half a second: not one that goes on from the station's own tag (within 30 px of
        // it) at the walk's start, or into it at the walk's end; and not a walk that is all one run.
        row.tag.shortSides = row.tag.sides.filter(q => q.to - q.from + 1 < 6 && row.tag.runs.length + row.tag.sides.length > 2
          && !(q.from === row.tag.firstAt && row.tag.fromStation !== null && row.tag.fromStation <= 1) && !(q.to === row.tag.lastAt && row.tag.toStation !== null && row.tag.toStation <= 1))
          .map(q => ({side: q.side, from: q.from, to: q.to, n: q.to - q.from + 1}));
        // One move, not two. Every move of more than 100 px on the stage: from the station's own tag to the walk's
        // first, and from one drawing to the next. After it, how many drawings the tag stays on that side: until it
        // changes side, is not shown, or the walk ends. Where the walk ends first and the tag goes on into the
        // station's own with no move (30 px or less), it has stayed.
        const arrivals = [];
        if (row.tag.fromStation !== null) arrivals.push({k: 0, px: row.tag.fromStation, kind: 'from the station'});
        for (let k = 1; k < places.length; k += 1) if (places[k].n === places[k - 1].n + 1) arrivals.push({k, px: Math.hypot(places[k].at[0] - places[k - 1].at[0], places[k].at[1] - places[k - 1].at[1]), kind: places[k].side === places[k - 1].side ? 'on one side' : 'change of side'});
        for (const a of arrivals) {
          if (!(a.px > 100)) continue;
          let rest = 1;
          while (a.k + rest < places.length && places[a.k + rest].n === places[a.k + rest - 1].n + 1 && places[a.k + rest].side === places[a.k].side) rest += 1;
          const last = places[a.k + rest - 1], toEnd = last.n === row.tag.lastAt, carried = toEnd && row.tag.toStation !== null && row.tag.toStation <= 30;
          row.tag.longMoves.push({at: places[a.k].n, px: r1(a.px), kind: a.kind, side: places[a.k].side, rest, carried, short: rest < 12 && !carried});
        }
        if (row.tag.toStation !== null && row.tag.toStation > 100) row.tag.longMoves.push({at: row.tag.lastAt + 1, px: row.tag.toStation, kind: 'to the station', side: null, rest: null, carried: true, short: false});
        rows.push(row);
      }
    }
    await A.set({pct: 100});
    return {rows, sizes};
  });
  out.tagSizes ??= walk.sizes;
  const at100 = walk.rows.filter(w => w.pct === 100 && w.kind === 'stocked');
  out.hiding.push({phone, visitors: at100.map(w => ({name: w.name, at: w.at, atBehindLid: w.atBehindLid, shown: w.shown, feetHidden: w.feetHidden}))});
  out.walkerTags.push({phone, rows: walk.rows.map(w => ({pct: w.pct, kind: w.kind, name: w.name, shown: w.shown, feetHidden: w.feetHidden, ...w.tag}))});
  for (const w of at100) {
    if (w.at !== w.atBehindLid) issue(`${w.name}, ${STAGE[phone]}: at the food unit the visitor is behind the lid in ${w.atBehindLid} of ${w.at} drawings`);
    if (w.carriedMissing.length) issue(`${w.name}, ${STAGE[phone]}: what is carried is missing from ${w.carriedMissing.length} drawings (${w.carriedMissing.slice(0, 3).join(', ')})`);
  }
  for (const w of walk.rows) {
    if (w.tag.far > 30.05) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text: a tag is ${w.tag.far} px from its person (${w.tag.farAt})`);
    if (w.tag.mismatch) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag on the page is not as the page's record says (${w.tag.mismatch})`);
    // The guard: no run of the tag on, or off, under half a second (a walk that is one run has nothing to mend).
    if (w.tag.runs.length > 1) for (const run of w.tag.runs) {
      const n = run.to - run.from + 1;
      if (n < HOLD) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag is ${run.on ? 'on' : 'off'} for only ${n} drawing${n === 1 ? '' : 's'} (${run.from} to ${run.to})`);
    }
    // Sticky sides: no side for less than half a second, and on one side no move over 30 px beside the person.
    for (const q of w.tag.shortSides) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag is ${q.side === 'below' ? 'at the feet' : 'over the head'} for only ${q.n} drawing${q.n === 1 ? '' : 's'} (${q.from} to ${q.to})`);
    for (const m of w.tag.longMoves) if (m.short) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: a move of ${m.px} px (${m.kind}, drawing ${m.at}) is followed by only ${m.rest} drawings on that side`);
    if (w.tag.within > 30.05) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: on one side the tag moves ${w.tag.within} px beside its person in one drawing (${w.tag.withinAt})`);
  }
  out.carried.push({phone, visitors: at100.filter(w => w.carriedIn || w.inHand.length).map(w => ({name: w.name, carriedIn: w.carriedIn, inHand: w.inHand, missing: w.carriedMissing}))});
  // Dispose empties the stage.
  const gone = await page.evaluate(() => { const A = globalThis.roomA; A.director.dispose(); A.overlay.dispose(); A.built.dispose(); return document.getElementById('world').childElementCount === 0 && document.getElementById('overlay').childElementCount === 0; });
  out.motion[out.motion.length - 1].disposeEmpties = gone;
  if (!gone) issue(`${STAGE[phone]}: dispose leaves something on the stage`);
  await page.close();
}

// 8: the page at a phone's width.
{
  const page = await browser.newPage({viewport: {width: 390, height: 844}, deviceScaleFactor: 1, hasTouch: true, isMobile: true});
  watch(page, 'phone layout');
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  const layout = await page.evaluate(() => {
    const top = id => document.getElementById(id).getBoundingClientRect().top + scrollY;
    const small = [...document.querySelectorAll('button, select, input[type="range"], label.check')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.height < 43.99 || r.width < 43.99); }).map(el => `${el.id || el.textContent.trim().slice(0, 20)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
    const order = ['phone-wrap', 'play-group', 'readout'].map(id => Math.round(top(id)));
    return {scrollWidth: document.documentElement.scrollWidth, innerWidth, stageThenVisitsThenReadout: order[0] < order[1] && order[1] < order[2], small, barsShown: [...document.querySelectorAll('.bar')].some(b => b.getBoundingClientRect().height > 0)};
  });
  out.phoneLayout = layout;
  if (layout.scrollWidth > layout.innerWidth) issue(`at 390 wide the page scrolls sideways (${layout.scrollWidth} px)`);
  if (!layout.stageThenVisitsThenReadout) issue('at 390 wide the stage, the visit buttons and the readout are not in that order');
  if (layout.small.length) issue(`at 390 wide a control is under 44 px: ${layout.small.join('; ')}`);
  await page.close();
}
await browser.close();
server.close();
// The guard, over every walk looked at: the shortest run with a tag on, and off.
{
  const all = out.walkerTags.flatMap(t => t.rows.map(r => ({phone: t.phone, ...r}))), runs = all.flatMap(r => r.runs.map(run => ({...run, n: run.to - run.from + 1, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`})));
  const least = on => runs.filter(r => r.on === on).reduce((m, r) => (m === null || r.n < m.n ? r : m), null);
  out.placeBlinks = all.filter(r => r.blinks.length).map(r => ({phone: r.phone, pct: r.pct, kind: r.kind, name: r.name, blinks: r.blinks}));
  // Sticky sides, over every walk: the shortest time on one side (that does not go on from, or into, the station's
  // own tag), the most the tag moves beside its person on one side, each change of side, what was kept on its side.
  const sideRuns = all.flatMap(r => r.sides.map(q => ({...q, n: q.to - q.from + 1, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`, atStation: (q.from === r.firstAt && r.fromStation !== null && r.fromStation <= 1) || (q.to === r.lastAt && r.toStation !== null && r.toStation <= 1)})));
  const longMoves = all.flatMap(r => r.longMoves.map(m => ({...m, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`})));
  const free = sideRuns.filter(q => !q.atStation), changes = sideRuns.filter(q => q.jump !== null);
  out.sides = {
    shortest: free.reduce((m, q) => (m === null || q.n < m.n ? q : m), null),
    shortestFromStation: sideRuns.filter(q => q.atStation).reduce((m, q) => (m === null || q.n < m.n ? q : m), null),
    mostWithin: all.reduce((m, r) => (m === null || r.within > m.px ? {px: r.within, at: r.withinAt, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`} : m), null),
    changes: changes.length, leastChange: changes.reduce((m, q) => (m === null || q.jump < m ? q.jump : m), null), mostChange: changes.reduce((m, q) => (m === null || q.jump > m ? q.jump : m), null),
    kept: all.filter(r => r.kept).map(r => ({phone: r.phone, pct: r.pct, kind: r.kind, name: r.name, kept: r.kept, keptAt: r.keptAt, keptHold: r.keptHold, keptRest: r.keptRest, sides: r.sides, fromStation: r.fromStation, toStation: r.toStation, ruleFromStation: r.ruleFromStation ?? null, ruleToStation: r.ruleToStation ?? null})),
    // One move, not two: every move of more than 100 px, the shortest stay after one (where the walk does not end
    // first with the tag going on into the station's own), and how many end that way.
    longMoves: {count: longMoves.length, short: longMoves.filter(m => m.short), carried: longMoves.filter(m => m.carried && m.rest !== null && m.rest < 12).length, toStation: longMoves.filter(m => m.kind === 'to the station').length, fromStation: longMoves.filter(m => m.kind === 'from the station').length,
      shortestRest: longMoves.filter(m => m.rest !== null && !m.carried).reduce((least, m) => (least === null || m.rest < least.rest ? m : least), null)},
    handovers: all.filter(r => r.kind === 'stocked' && ((r.fromStation ?? 0) > 30 || (r.toStation ?? 0) > 30)).map(r => ({phone: r.phone, pct: r.pct, name: r.name, fromStation: r.fromStation, toStation: r.toStation})),
  };
  out.guard = {holdMs: 500, holdDrawings: HOLD, walks: all.length, shortestOn: least(true), shortestOff: least(false), changedByGuard: all.filter(r => r.guard).map(r => ({phone: r.phone, pct: r.pct, kind: r.kind, name: r.name, guard: r.guard, guardAt: r.guardAt, noPlace: r.noPlace, noPlaceAt: r.noPlaceAt, runs: r.runs}))};
}
out.problems = [...new Set(problems)];
for (const p of out.problems) issue(`page error: ${p}`);
out.ok = out.issues.length === 0;
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(`stations inside the frame: ${out.stations.filter(s => s.inside).length} of ${out.stations.length}`);
for (const f of out.fits.lyra) console.log(`Lyra ${f.phone}: jaw ${f.offPx} px from the bolt`);
for (const f of out.fits.echo) console.log(`Echo ${f.phone}: wrists off ${Object.values(f.wrists).map(w => w.off).join(', ')} px; right hand to x ${f.far.right.x}`);
for (const f of out.fits.unit) console.log(`unit ${f.phone}: ${Object.entries(f.visitors).map(([id, v]) => `${id} tray ${v.atTray.off} px`).join('; ')}`);
for (const f of out.frames) console.log(`frames ${f.phone}: ${f.ok ? 'ok' : 'NOT OK'}${f.aimHalfPx ? '' : ' (over the 0.5 px aim)'}; planted foot ${f.worst.slideX} / ${f.worst.slideY} px; ends ${f.worst.end}; joins ${f.worst.join}; ${f.people.map(p => `${p.name} ${p.frames} (${p.shown} shown)`).join(', ')}`);
for (const t of out.tags) console.log(`tags ${t.phone}: ${Object.entries(t.sizes).map(([pct, s]) => `${pct}%: ${s.drawings} drawings, ${Object.keys(s.issues).length ? JSON.stringify(s.issues) : 'no issues'}`).join(' | ')}`);
for (const h of out.hiding) console.log(`hiding ${h.phone}: ${h.visitors.map(v => `${v.name} behind the lid ${v.atBehindLid}/${v.at}, feet hidden in ${v.feetHidden} of ${v.shown}`).join('; ')}`);
const spans = list => { const o = []; for (const x of list) { if (o.length && x === o[o.length - 1][1] + 1) o[o.length - 1][1] = x; else o.push([x, x]); } return o.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', '); };
for (const t of out.walkerTags) for (const r of t.rows) console.log(`walker tag ${t.phone} ${r.pct}% ${r.kind} ${r.name}: of ${r.drawings} drawings, at the feet ${r.feet}, over the head ${r.head}, the accepted place ${r.accepted}, nudged ${r.nudged}, no place ${r.noPlace}${r.noPlace ? ` (${spans(r.noPlaceAt)})` : ''}, held by the guard ${r.guard}${r.guard ? ` (${spans(r.guardAt)})` : ''}; farthest ${r.far} px${r.farAt ? ` (${r.farAt})` : ''}`);
console.log(out.placeBlinks.length ? `a tag that stays on changes side and is back within half a second: ${out.placeBlinks.map(b => `${b.name}, ${STAGE[b.phone]}, ${b.pct}%, ${b.kind}: ${b.blinks.map(k => `${k.side} ${k.from}-${k.to} (${k.jump} px)`).join(', ')}`).join(' | ')}` : 'no tag that stays on changes side and comes back within half a second');
console.log(`sides: shortest on one side ${out.sides.shortest ? `${out.sides.shortest.n} drawings (${out.sides.shortest.who}, ${out.sides.shortest.from}-${out.sides.shortest.to})` : 'none'}; shortest that goes on from a station's tag ${out.sides.shortestFromStation ? `${out.sides.shortestFromStation.n} (${out.sides.shortestFromStation.who})` : 'none'}; most moved on one side ${out.sides.mostWithin.px} px (${out.sides.mostWithin.who}, drawing ${out.sides.mostWithin.at}); ${out.sides.changes} changes of side, ${out.sides.leastChange} to ${out.sides.mostChange} px`);
console.log(out.sides.kept.length ? `kept on its side: ${out.sides.kept.map(k => `${k.name}, ${STAGE[k.phone]}, ${k.pct}%, ${k.kind}: ${k.keptHold.length ? `for half a second's hold ${spans(k.keptHold)}` : ''}${k.keptHold.length && k.keptRest.length ? '; ' : ''}${k.keptRest.length ? `for a second's rest ${spans(k.keptRest)}` : ''}`).join(' | ')}` : 'no tag is kept on its side against the rule');
console.log(`long moves (over 100 px): ${out.sides.longMoves.count}, of which ${out.sides.longMoves.fromStation} from a station's tag and ${out.sides.longMoves.toStation} to one; shortest stay after one ${out.sides.longMoves.shortestRest ? `${out.sides.longMoves.shortestRest.rest} drawings (${out.sides.longMoves.shortestRest.who}, drawing ${out.sides.longMoves.shortestRest.at})` : 'none'}; ${out.sides.longMoves.carried} go on into the station's own tag with no move before a second is up; ${out.sides.longMoves.short.length} too short`);
console.log(out.sides.handovers.length ? `station's tag to the walk's first / last tag, over 30 px: ${out.sides.handovers.map(h => `${h.name}, ${STAGE[h.phone]}, ${h.pct}%: ${h.fromStation} / ${h.toStation} px`).join(' | ')}` : 'no walk starts or ends more than 30 px from the station\'s tag');
console.log(`guard: ${out.guard.walks} walks; shortest run on ${out.guard.shortestOn ? `${out.guard.shortestOn.n} drawings (${out.guard.shortestOn.who})` : 'none'}; shortest run off ${out.guard.shortestOff ? `${out.guard.shortestOff.n} drawings (${out.guard.shortestOff.who})` : 'none'}`);
for (const c of out.carried) console.log(`carried ${c.phone}: ${c.visitors.map(v => `${v.name} in ${v.carriedIn}, in the hands in ${v.inHand.length}, missing ${v.missing.length}`).join('; ')}`);
for (const m of out.motion) console.log(`motion ${m.phone}: ${Object.entries(m).filter(([k]) => k !== 'phone').map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`phone layout: ${JSON.stringify(out.phoneLayout)}`);
console.log(out.issues.length ? `ISSUES (${out.issues.length}):\n - ${out.issues.join('\n - ')}` : 'no issues');
