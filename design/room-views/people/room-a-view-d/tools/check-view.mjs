// Room A, views B to E: the checks, on the three stages (390 x 653, 402 x 551, 430 x 741), on a frozen copy of the
// page. They are view A's (tools/check-a.mjs), for any view; what a view's painting gives them is in view-fits.mjs.
//   1. Each person at their station, from the drawn pixels (the measure record): inside the frame on each stage, but
//      for what a ruling leaves cut (Vega's chair foot at 402 x 551: the Lead, 19 November). Vega's own body keeps
//      its room at the stage's foot there (the Lead: hold the 2 px), and the knees stay inside the left edge.
//   2. The fits to the painted picture: Lyra's wrench on the pipe's collar; Echo's wrists on their places at the
//      cabinet, and Echo's arms inside the frame through the whole of the work; Vega's wrists over the painted desk
//      top, at the same place of the painting on every stage; the visitor's hand at the food unit's handle and tray.
//   3. The faces' skin on the lamp's side keeps its own colour (the Lead's condition of 19 November).
//   4. The page's own checks, as Room B's page has them: a planted foot does not move between drawings; the walks
//      start and end on their listed points and join the station; the name tags at 100% and 200% text.
//   5. Who is in front of whom: a visitor at the food unit is behind the hatch's lid in every drawing there. A
//      walker's name tag, at both text sizes: at the feet, over the head (the feet hidden), the accepted place, or
//      not shown; and never more than 30 px from its person. The guard against flicker: a walker's tag is never on,
//      and never off, for less than half a second. Sticky sides: no side is held for less than half a second. One
//      move, not two: a move of more than 100 px is followed by at least a second on that side. (A move, on one
//      side, is what the tag moves both on the stage and beside its person: at the feet, beside the lowest drawn
//      pixel; over the head, beside the top of the tags' box.)
//      The rulings of 30 November 2026: a person who is up from the station (from the rise's first drawing to the
//      settle's last) has the walker's tag and never the station's; another person's station tag is off in every
//      drawing with the walker's head under it, never off for under half a second, and never back on for under
//      half a second between two hides; a tag at the feet has its top 2 px below the lowest drawn pixel as the
//      page works it out; and where the feet are too low for a tag it is not at the feet.
//   6. What a person keeps on them is in every drawing of their visit (views that have such a person).
//   7. Held (reduced motion): nobody moves and no visit plays. Suspend and resume do what they say. Dispose empties the stage.
//   8. The page at a phone's width: no sideways scroll, the stage first, every control at least 44 px.
//   9. The workstation's monitors: held, every mark is still with its lines whole; live, they run.
//  10. No errors in the page, no file missing.
// Usage: node tools/check-view.mjs <frozen root> <page html under page/, with its ?view=> <view> <measure record json> <out record json>
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {VIEW_FITS} from './view-fits.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, view, measureFile, record] = process.argv.slice(2);
const FIT = VIEW_FITS[view];
if (!FIT) throw new Error(`No fits listed for view ${view}`);
const here = dirname(fileURLToPath(import.meta.url));
const measured = JSON.parse(readFileSync(measureFile, 'utf8'));
const PHONES = ['390x844', '402x742', '430x932'], STAGE = {'390x844': '390 × 653', '402x742': '402 × 551', '430x932': '430 × 741'};
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
const scripts = Object.fromEntries(['jaw', 'echo-hands-views', 'unit-hands-views', 'vega-wrists'].map(name => [name, readFileSync(join(here, `${name}.js`), 'utf8')]));
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], out = {page: html, view, root, picture: FIT.picture, stations: [], vegaBody: [], fits: {lyra: [], echo: [], vega: [], unit: []}, monitors: [], skin: [], frames: [], tags: [], hiding: [], walkerTags: [], tagRules: [], guard: null, sides: null, placeBlinks: [], tagSizes: null, carried: [], motion: [], phoneLayout: null, issues: []};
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
  // Ruled: Vega's chair foot is left cut by the stage's foot at 402 x 551 (the Lead, 19 November). Nothing else may pass.
  const ruled = !inside && row.name === 'Vega' && row.phone === '402x742' && Math.min(e.left, e.right, e.top) >= 0;
  out.stations.push({name: row.name, phone: row.phone, box: row.figure.box, edges: e, inside, ruledCut: ruled, slotBox: row.slotBox ?? null});
  if (!inside && !ruled) issue(`${row.name}, ${STAGE[row.phone]}: at the station the drawing passes the frame (left ${e.left}, right ${e.right}, top ${e.top}, foot ${e.foot} px)`);
  // A person on a chair: the body alone is whole on every stage. At 402 x 551 it keeps at least 2 px at the stage's
  // foot (the Lead, 19 November: hold the 2 px bottom margin), and the knees stay inside the left edge.
  if (row.body) {
    const q = row.body.edges, whole = Math.min(q.left, q.right, q.top, q.foot) >= 0;
    out.vegaBody.push({name: row.name, phone: row.phone, box: row.body.box, edges: q, whole});
    if (!whole) issue(`${row.name}, ${STAGE[row.phone]}: the body alone passes the frame (left ${q.left}, right ${q.right}, top ${q.top}, foot ${q.foot} px)`);
    if (row.phone === '402x742' && q.foot < 2) issue(`${row.name}, ${STAGE[row.phone]}: the body keeps only ${q.foot} px at the stage's foot (hold 2 px)`);
  }
  if (row.skin) {
    const lit = row.skin.lit, far = row.skin.far, ok = lit && Math.abs(lit.hueOffDeg) <= 3 && Math.abs(lit.lightnessOff) <= 0.02 && lit.shareHueMoved12 <= 0.02;
    out.skin.push({name: row.name, phone: row.phone, own: row.skin.own, lampSide: row.skin.lampSide, lit, far, ok});
    if (!ok) issue(`${row.name}, ${STAGE[row.phone]}: the face's skin on the lamp's side is not its own colour (${lit ? `${lit.colour}, hue ${lit.hueOffDeg}°, lightness ${lit.lightnessOff}` : 'none found'} against ${row.skin.own})`);
  }
}

// 2: the fits, on the stage alone.
const edgeAt = x => { const [[x0, y0], [x1, y1]] = FIT.deskNearEdge; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); };
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}, deviceScaleFactor: 1});
  watch(page, `stage ${phone}`);
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.lookError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); continue; }
  if (FIT.people.lyra) {
    const jaw = await page.evaluate(scripts.jaw), off = jaw.heldAt && jaw.target ? Math.hypot(jaw.heldAt.painting[0] - jaw.target[0], jaw.heldAt.painting[1] - jaw.target[1]) : null;
    out.fits.lyra.push({phone, target: jaw.target, jaw: jaw.heldAt, offPx: off === null ? null : r2(off), wrist: jaw.wrist, reach: jaw.reach});
    if (off === null || off > 0.5) issue(`Lyra, ${STAGE[phone]}: the wrench's jaw is ${off === null ? 'not held' : `${r2(off)} px`} from the collar`);
  }
  if (FIT.people.echo) {
    const echo = await page.evaluate(scripts['echo-hands-views']);
    out.fits.echo.push({phone, wrists: echo.wrists, boxes: echo.boxes, least: echo.least});
    for (const [moment, w] of Object.entries(echo.wrists)) if (w.off > 0.5) issue(`Echo, ${STAGE[phone]}: the wrist (${moment}) is ${w.off} px from its place`);
    for (const [side, l] of Object.entries(echo.least)) if (l.px < 0) issue(`Echo, ${STAGE[phone]}: an arm passes the stage's ${side} edge by ${-l.px} px (${l.part}, at ${l.t} ms of the work)`);
  }
  if (FIT.people.vega) {
    const vega = await page.evaluate(scripts['vega-wrists']);
    const over = Object.fromEntries(Object.entries(vega.wrists).map(([hand, w]) => [hand, r1(edgeAt(w.painting[0]) - w.painting[1])]));
    out.fits.vega.push({phone, wrists: vega.wrists, aboveNearEdgePx: over, knees: vega.knees, ankles: vega.ankles});
    for (const [hand, px] of Object.entries(over)) if (px < 2) issue(`Vega, ${STAGE[phone]}: the ${hand} wrist is ${px} px above the desk top's near edge: not on the top`);
  }
  const unit = await page.evaluate(scripts['unit-hands-views']);
  out.fits.unit.push({phone, target: unit.target, visitors: unit.visitors});
  for (const [id, v] of Object.entries(unit.visitors)) {
    if (v.atTray.off > 1) issue(`${id}, ${STAGE[phone]}: the hand is ${v.atTray.off} px from the tray's point`);
    const g = v.grip.box, t = unit.target.handleShut;
    if (!g || t[0] < g[0] || t[0] > g[2] || t[1] < g[1] || t[1] > g[3]) issue(`${id}, ${STAGE[phone]}: the handle's point is not inside the hand's box at the grip`);
  }
  await page.close();
}
// Vega's wrists are at the same place of the painting on every stage.
if (out.fits.vega.length > 1) for (const hand of ['left', 'right']) {
  const pts = out.fits.vega.map(f => f.wrists[hand].painting), spread = Math.max(...pts.map(p => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1])));
  out.fits.vegaSpreadPx = {...(out.fits.vegaSpreadPx ?? {}), [hand]: r2(spread)};
  if (spread > 0.5) issue(`Vega: the ${hand} wrist is not at one place of the painting on the three stages (${r2(spread)} px apart)`);
}

// 4 to 7: on the page itself.
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}, deviceScaleFactor: 1});
  watch(page, `page ${phone}`);
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  if (await page.evaluate(() => globalThis.roomA.built.view) !== view) throw new Error(`The page shows another view than ${view}`);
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
    const [first, second = first] = Object.keys(A.built.walks);
    const still = snap() === a, refused = A.visit(first, {seen: false}) === false, none = A.director.visits.size === 0;
    // The monitors: held, every mark is still, at its start (lines whole).
    const mon = A.built.monitors, anims = mon ? mon.el.getAnimations({subtree: true}) : [];
    const monHeld = anims.every(q => q.playState === 'paused' && q.currentTime === 0);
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
    A.visit(second, {seen: false});
    await wait(700);
    A.director.suspend();
    const at = A.director.visits.get(second)?.frame;
    await wait(500);
    const heldVisit = A.director.visits.get(second)?.frame === at;
    A.director.resume();
    await wait(500);
    const went = (A.director.visits.get(second)?.frame ?? -1) > at;
    const monLive = !mon || mon.el.getAnimations({subtree: true}).every(q => q.playState === 'running');
    A.director.cancelAll({atOnce: true});
    return {heldIsStill: still, heldRefusesVisit: refused && none, liveMoves: moves, suspendHolds: frozen, resumeMoves: again, visitSuspendHolds: heldVisit, visitResumes: went, ...(mon ? {monitorsHeldStill: monHeld, monitorsLiveRun: monLive} : {}), monitorMarks: anims.length};
  });
  out.motion.push({phone, ...motion});
  for (const [key, ok] of Object.entries(motion)) if (ok === false) issue(`${STAGE[phone]}: ${key} failed`);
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
    const NAMES = {c1: 'Vega', c8: 'Mira', c9: 'Echo', c4: 'Atlas', c3: 'Lyra'};
    const words = found.map(([what]) => what.replace(/^(c\d): /, (_, id) => `${NAMES[id] ?? id}’s `)).join('; ');
    issue(`${STAGE[phone]}, name tags at ${pct}% text: ${words} (first at: ${found[0][1][0]})`);
  }
  // The brief's bar is 2 px. The Motion builder's own aim is 0.5 px once the walks' paths are final: recorded, not failed, while they are provisional.
  out.frames[out.frames.length - 1].aimHalfPx = result.worst.slideX < 0.5 && result.worst.slideY < 0.5;
  // Hiding and what is carried, drawing by drawing; and the walkers' tags at both text sizes: where each is (at the
  // feet, over the head, the accepted place, or not shown) and how far from its person.
  const walk = await page.evaluate(async () => {
    const A = globalThis.roomA, rows = [], r1 = n => Math.round(n * 10) / 10, sizes = {};
    // How far ahead of a drawing the tags' even move looks (drawings): the stride each way and its carry.
    const AHEAD = await import('/page/director.mjs').then(m => m.TAG_STRIDE + m.TAG_EASE);
    for (const pct of [100, 200]) {
      await A.set({pct});
      sizes[pct] = Object.fromEntries(A.overlay.measure().tags.map(t => [A.built.crew[t.id].name, [r1(t.box[2] - t.box[0]), r1(t.box[3] - t.box[1])]]));
      for (const kind of ['stocked', 'empty']) for (const id of Object.keys(A.built.walks)) {
        const first = A.director.stepTo(id, kind, 0), v = A.director.visits.get(id);
        const row = {pct, kind, id, name: A.built.crew[id].name, frames: first.count, shown: 0, at: 0, atBehindLid: 0, feetHidden: 0, tag: {drawings: 0, feet: 0, head: 0, nudged: 0, accepted: 0, notShown: 0, noPlace: 0, guard: 0, kept: 0, noPlaceAt: [], guardAt: [], keptAt: [], whyAt: {}, far: 0, farAt: null, runs: [], sides: [], blinks: [], within: 0, withinAt: null, withinOver: [], station: null, firstAt: null, lastAt: null, fromStation: null, toStation: null, keptHold: [], keptRest: [], longMoves: []}, carriedIn: 0, carriedMissing: [], inHand: []};
        // The rulings of 30 November: (a) who has which tag in each drawing; (b) each station's tag on or off, read
        // from the page, and whether the walker's head is under it by the page's plan; (c) and (d) the tag at the feet.
        row.rules = {stationTagWhileUp: [], walkerTagWhileStopped: [], noTagOfOwn: [], outOfFrame: [], stations: {}, feetGap: {n: 0, least: null, most: null, off: []}, feetLow: 0, feetLowButAtFeet: [], stepOnStage: {px: 0, at: null}, besideThem: {px: 0, at: null},
          // The rulings of 30 November, later that day. The frame's edge: a chip and a tag at once; in the frame with
          // the chip (no tag yet, or none any more); with neither; out of the frame with no chip; a tag before the
          // feet are on the stage. The even move: the tag's top against the drawing's own lowest pixel, its largest
          // step against the feet's own point from one drawing to the next, and whether it has settled half a second
          // after its walker stops; over the head, the tag's bottom against the head's highest pixel over the stride
          // and against the drawing's own. A walker's tag in the place of a hidden station tag.
          ownChip: !A.built.people[id], chipAndTag: [], chipInFrame: [], neither: [], noChipOutOfFrame: [], tagBeforeFeet: [], tagBeforeHead: [], chipMid: [], noChipAtEdge: [], neitherGuard: [], neitherNoPlace: [], neitherOther: [], took: [], tookOf: [], takenGivenBack: [],
          feetOwn: {n: 0, least: null, most: null, over: []}, evenStep: {px: 0, at: null}, notSettled: [], settled: 0, ahead: {n: 0, most: 0, px: 0, at: null},
          headGap: {n: 0, least: null, most: null, off: []}, headOwn: {n: 0, least: null, most: null, over: []}, headStep: {px: 0, at: null},
          inPlaceOf: [], inPlaceOfShown: []};
        // Each drawing's feet and own low, to know when the walker has stood still for half a second; and the last tag at the feet, and over the head, against the feet's own point.
        const stood = [];
        // What the walker has in each drawing (the tag, the chip, why no tag), for the chip's rule when the walk is through.
        const seenAt = [];
        let lastFeet = null, lastHead = null;
        const hasStation = Boolean(A.built.people[id]);
        // Where the tag is on the stage in each drawing it shows in (its top left corner), for the moves.
        const places = [];
        // The walk's plan, as the page holds it while the person walks.
        let planned = null;
        // The station's own tag, while the person is still at the station (the visit's first drawing).
        const own = A.overlay.measure().tags.find(t => t.id === id);
        row.tag.station = own ? own.box.map(r1) : null;
        const SH = A.built.P.SH;
        let before = null;
        // Rule 9 (a place once taken stays taken): for each station tag, where the walker's tag last stood on its place.
        const stand = {};
        const carried = A.built.spec.stations[id]?.carried ? Object.keys(A.built.spec.stations[id].carried.props) : null;
        for (let i = 0; i < first.count; i += 1) {
          const s = A.director.stepTo(id, kind, i), f = v.visit.frames[i];
          {
            const m = A.overlay.measure(), R = row.rules, station = m.tags.some(t => t.id === id), walker = m.walkerTags.some(t => t.id === id), chip = m.chips.some(c => c.id === id), tagOn = m.walkerTags.some(t => t.id === id && !t.hidden);
            // (a) Up from the station (the walker's own layer has the person): the walker's tag, or a chip out of the frame; never the station's.
            if (hasStation && f.entry && station) R.stationTagWhileUp.push(i + 1);
            if (hasStation && !f.entry && (walker || !station)) R.walkerTagWhileStopped.push(i + 1);
            if (f.entry && !(f.entry.inFrame ? walker : chip)) R.noTagOfOwn.push(i + 1);
            // The frame's edge: the chip and the tag swap in the same drawing, and never show together.
            if (f.entry && tagOn && chip) R.chipAndTag.push(i + 1);
            if (f.entry && f.entry.inFrame && !tagOn && chip) R.chipInFrame.push(i + 1);
            { const tw = m.walkerTags.find(t => t.id === id) ?? null; seenAt.push(f.entry ? {out: !f.entry.inFrame, tag: tagOn, chip, why: tw && tw.hidden ? tw.why : null} : null); }
            if (f.entry && f.entry.inFrame && !tagOn && !chip) R.neither.push(i + 1);
            if ((f.entry ? !f.entry.inFrame : !hasStation) && !chip) R.noChipOutOfFrame.push(i + 1);
            // Out of the frame: the walker's own layer has the person, off the stage; or someone with no station here has not come in yet.
            if (f.entry ? !f.entry.inFrame : !hasStation) R.outOfFrame.push(i + 1);
            // (b) Every other person's station tag, as the page shows it.
            for (const t of m.tags) {
              if (t.id === id) continue;
              const el = document.querySelector(`#overlay .tag[data-rb-station-tag="${t.id}"]`), on = Boolean(el) && getComputedStyle(el).display !== 'none';
              const q = (R.stations[t.id] ??= {name: A.built.crew[t.id].name, runs: [], under: [], mismatch: [], why: {}}), last = q.runs[q.runs.length - 1];
              if (on === Boolean(t.hidden)) q.mismatch.push(i + 1);
              // Rule 9: where the walker's tag last stood on this tag's place while it was hidden, and whether the walker's
              // tag took the place in that run. When the tag is back, the walker's tag must have left: it may not still
              // be standing there (within 6 px of where it stood).
              {
                const tw = m.walkerTags.find(x => x.id === id), shown = Boolean(tw) && !tw.hidden, st = (stand[t.id] ??= {stood: null, taken: false});
                const meet = shown && t.box[0] < tw.box[2] + 2 && tw.box[0] < t.box[2] + 2 && t.box[1] < tw.box[3] + 2 && tw.box[1] < t.box[3] + 2;
                if (!on) { if (meet) st.stood = [tw.box[0], tw.box[1]]; if ((m.guards.find(g => g.id === id)?.took?.[i] ?? null) === t.id) st.taken = true; }
                else {
                  if (last && !last.on && last.to === i && st.taken && st.stood && shown && Math.hypot(tw.box[0] - st.stood[0], tw.box[1] - st.stood[1]) <= 6) R.takenGivenBack.push({of: q.name, at: i + 1});
                  st.stood = null; st.taken = false;
                }
              }
              if (last && last.on === on && last.to === i) last.to = i + 1; else q.runs.push({on, from: i + 1, to: i + 1});
              const plan = m.hides.find(h => h.walker === id && h.tag === t.id);
              if (plan && plan.under[i]) q.under.push(i + 1);
              if (plan && plan.under[i] && on) q.mismatch.push(i + 1);
              // Why it is off in this drawing, by the page: the walker's face, head or drawing under it, the walker's tag in its place, or the guard alone.
              if (!on) { const why = t.why ?? 'unknown'; (q.why[why] ??= []).push(i + 1); const run = q.runs[q.runs.length - 1]; (run.why ??= []).includes(why) || run.why.push(why); }
            }
          }
          if (!s.entry) continue;
          row.shown += 1;
          const standing = A.director.visits.get(id).standing ?? {}, behind = standing.behind ?? [];
          if (f.part === 'at') { row.at += 1; if (behind.some(b => /hatch lid/.test(b))) row.atBehindLid += 1; }
          if (standing.feetHidden) row.feetHidden += 1;
          const tag = A.overlay.measure().walkerTags.find(t => t.id === id);
          if (!tag || tag.hidden || !/^feet/.test(tag.where)) lastFeet = null;
          if (!tag || tag.hidden || !/^head/.test(tag.where)) lastHead = null;
          {
            // When the walker stops: each drawing's feet's point, its own lowest pixel and the low a tag at the feet
            // goes by. They are looked at when the walk is through (below).
            const wk = A.director.walkers().find(q => q.id === id);
            stood.push(wk && wk.box ? [wk.feet[0], wk.feet[1], wk.lowOwn, wk.low, i + 1] : null);
          }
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
              // Why it is not shown, as the page says it (the guard; the feet, or the head, not on the stage; no place).
              (row.tag.whyAt[tag.why] ??= []).push(i + 1);
            } else {
              {
                const R = row.rules, wk = A.director.walkers().find(q => q.id === id), span = (G, v) => { G.n += 1; G.least = G.least === null ? r1(v) : Math.min(G.least, r1(v)); G.most = G.most === null ? r1(v) : Math.max(G.most, r1(v)); };
                if (!tag.feetOn) R.tagBeforeFeet.push(i + 1);
                if (tag.side === 'above' && !tag.headOn) R.tagBeforeHead.push(i + 1);
                // A walker's tag in the place of a station's tag: only while that tag is hidden.
                if (tag.inPlaceOf.length) { R.inPlaceOf.push(i + 1); if (tag.inPlaceOf.some(q => { const el = document.querySelector(`#overlay .tag[data-rb-station-tag="${q}"]`); return Boolean(el) && getComputedStyle(el).display !== 'none'; })) R.inPlaceOfShown.push(i + 1); }
                if (tag.where === 'feet') {
                  // Never over a drawn pixel: at least the usual gap under this drawing's own lowest pixel.
                  const own = tag.box[1] - tag.lowOwn;
                  span(R.feetOwn, own);
                  if (own < 2 - 0.01) R.feetOwn.over.push(i + 1);
                  // The even move: how far the tag's top steps against the feet's own point from the drawing before.
                  const at = tag.box[1] - wk.feet[1];
                  if (lastFeet !== null && Math.abs(at - lastFeet) > R.evenStep.px) R.evenStep = {px: Math.round(Math.abs(at - lastFeet) * 100) / 100, at: i + 1};
                  lastFeet = at;
                } else lastFeet = null;
                if (tag.where === 'head') {
                  // Over the head: the usual gap above the head's highest drawn pixel over the stride, and never nearer than that to this drawing's own.
                  const gap = tag.headTop - tag.box[3], own = tag.headOwn - tag.box[3];
                  span(R.headGap, gap);
                  // (At the stage's top the tag cannot go higher: it is then as high as the stage lets it.)
                  if (Math.abs(gap - 2) > 0.01 && tag.box[1] > 4 + 0.01) R.headGap.off.push(i + 1);
                  span(R.headOwn, own);
                  if (own < 2 - 0.01 && tag.box[1] > 4 + 0.01) R.headOwn.over.push(i + 1);
                  const at = tag.box[3] - wk.feet[1];
                  if (lastHead !== null && Math.abs(at - lastHead) > R.headStep.px) R.headStep = {px: Math.round(Math.abs(at - lastHead) * 100) / 100, at: i + 1};
                  lastHead = at;
                } else lastHead = null;
              }
              if (/nudged/.test(tag.where)) row.tag.nudged += 1;
              // (c) and (d): at the feet the tag's top is the usual gap (2 px) below the lowest drawn pixel; where the feet are too low for a tag it is not at the feet.
              if (tag.feetLow) { row.rules.feetLow += 1; if (/^feet/.test(tag.where)) row.rules.feetLowButAtFeet.push(i + 1); }
              if (tag.where === 'feet' && tag.low !== null) {
                const gap = tag.box[1] - tag.low, G = row.rules.feetGap;
                G.n += 1; G.least = G.least === null ? r1(gap) : Math.min(G.least, r1(gap)); G.most = G.most === null ? r1(gap) : Math.max(G.most, r1(gap));
                if (Math.abs(gap - 2) > 0.01) G.off.push(i + 1);
              }
              if (/^head/.test(tag.where)) row.tag.head += 1; else if (/^feet/.test(tag.where)) row.tag.feet += 1; else row.tag.accepted += 1;
              if (tag.far > row.tag.far) { row.tag.far = r1(tag.far); row.tag.farAt = `${f.part} ${i + 1}`; }
              if (tag.kept) { row.tag.kept += 1; row.tag.keptAt.push(i + 1); (tag.kept === 'rest' ? row.tag.keptRest : row.tag.keptHold).push(i + 1); }
              // Which side of its person the tag is on (the tag's middle against the middle of the person's box on
              // the stage), and how far it moves beside them from one drawing to the next.
              const w = A.director.walkers().find(q => q.id === id), side = (tag.box[1] + tag.box[3]) / 2 > (Math.max(0, w.box[1]) + Math.min(SH, w.low ?? w.feet[1])) / 2 ? 'below' : 'above';
              // Beside its person: at the feet the tag goes by the drawn feet (the lowest drawn pixel: the ruling of
              // 30 November), over the head by the top of the box. On the stage itself it steps with the stride.
              const beside = [tag.box[0] - w.feet[0], tag.box[1] - (side === 'below' ? (w.low ?? w.feet[1]) : w.box[1])], lastSide = row.tag.sides[row.tag.sides.length - 1], next = lastSide && lastSide.to === i;
              // A move worth the name is one the tag makes both on the stage and beside its person: a tag held at the
              // stage's side while its person walks in has not moved, and a tag that steps with the drawn feet has
              // not left them. Both are also kept apart, for the record.
              const onStage = next && before ? Math.hypot(tag.box[0] - before.at[0], tag.box[1] - before.at[1]) : null, besideThem = next && before && before.side === side ? Math.hypot(beside[0] - before[0], beside[1] - before[1]) : null;
              const moved = besideThem !== null ? Math.min(besideThem, onStage) : onStage;
              if (besideThem !== null) { if (onStage > row.rules.stepOnStage.px) row.rules.stepOnStage = {px: r1(onStage), at: i + 1}; if (besideThem > row.rules.besideThem.px) row.rules.besideThem = {px: r1(besideThem), at: i + 1}; }
              beside.side = side; beside.at = [tag.box[0], tag.box[1]];
              if (next && lastSide.side === side) { lastSide.to = i + 1; if (moved > row.tag.within) { row.tag.within = r1(moved); row.tag.withinAt = i + 1; } if (moved > 30) row.tag.withinOver.push({at: i + 1, px: r1(moved)}); }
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
        // A walker in view has a tag (the Lead, 30 November 2026, 06:17 UTC). The chip shows only out of the frame, at
        // the frame's edge (the feet, or the head for a tag over it, not on the stage), and running on from those
        // drawings while the guard holds the tag back; never in the middle of a visit. A walker in view with no tag
        // has neither: for the guard, or for want of a place within reach. Those are counted, by which.
        {
          const R = row.rules, E = q => Boolean(q) && !q.tag && (q.out || q.why === 'the feet are not on the stage' || q.why === 'the head is not on the stage'), G = q => Boolean(q) && !q.out && !q.tag && q.why === 'the guard';
          seenAt.forEach((q, k) => {
            if (!q || q.tag) return;
            let a = k, b = k;
            while (a > 0 && G(seenAt[a - 1])) a -= 1;
            while (b < seenAt.length - 1 && G(seenAt[b + 1])) b += 1;
            const may = E(q) || (G(q) && ((a > 0 && E(seenAt[a - 1])) || (b < seenAt.length - 1 && E(seenAt[b + 1]))));
            if (q.chip && !may) R.chipMid.push(k + 1);
            if (!q.chip && may) R.noChipAtEdge.push(k + 1);
            if (!q.chip && !may) (q.why === 'the guard' ? R.neitherGuard : q.why === 'no place' ? R.neitherNoPlace : R.neitherOther).push(k + 1);
          });
          // And where the walker's tag took the place of a station tag for want of any other, by the page's plan.
          R.took = planned && planned.took ? planned.took.map((t, k) => (t ? k + 1 : null)).filter(Boolean) : [];
          // Each taking, with whose tag it was.
          R.tookOf = planned && planned.took ? planned.took.map((t, k) => (t ? {at: k + 1, of: A.built.crew[t].name} : null)).filter(Boolean) : [];
        }
        // When the walker stops (the Lead, 30 November 2026): has the walker stood still for half a second (the
        // feet's point and the drawing's own lowest pixel the same in a drawing and the six before it)? Then the low
        // a tag at the feet goes by is the standing feet's own: such a tag is 2 px under them. (Wherever the tag is:
        // at the food unit it is over the head, the feet being behind the lid.)
        // The tag's move is even, so it begins before the feet's own: the low goes by the stride around a drawing
        // (TAG_STRIDE drawings each way, carried over TAG_EASE each way). So in the last drawings before the walker
        // moves again, that many at the most, the low may already be on its way to the stride's. Those drawings are
        // counted apart (ahead): how many, the longest run of them, and the most the low is off the standing feet's.
        {
          const same = (p, q) => Boolean(p && q) && Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01 && Math.abs(p[2] - q[2]) < 0.01, R = row.rules;
          let run = 0;
          for (let j = 6; j < stood.length; j += 1) {
            const q = stood[j];
            if (!q || !stood.slice(j - 6, j).every(p => same(p, q))) { run = 0; continue; }
            const off = Math.abs(q[3] - q[2]);
            if (off <= 0.05) { R.settled += 1; run = 0; continue; }
            if (stood.slice(j + 1, j + 1 + AHEAD).some(p => !same(p, q))) {
              run += 1; R.ahead.n += 1; R.ahead.most = Math.max(R.ahead.most, run);
              if (off > R.ahead.px) { R.ahead.px = Math.round(off * 100) / 100; R.ahead.at = q[4]; }
            } else { R.notSettled.push(q[4]); run = 0; }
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
  // The rulings of 30 November 2026, walk by walk.
  out.tagRules.push({phone, rows: walk.rows.map(w => ({pct: w.pct, kind: w.kind, name: w.name, frames: w.frames, ...w.rules}))});
  for (const w of walk.rows) {
    const R = w.rules, who = `${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit`;
    if (R.stationTagWhileUp.length) issue(`${who}: the station's tag is there while the person is up (drawing ${R.stationTagWhileUp[0]}; ${R.stationTagWhileUp.length} drawings)`);
    if (R.walkerTagWhileStopped.length) issue(`${who}: the walker's tag, or no station tag, while the work only stops (drawing ${R.walkerTagWhileStopped[0]})`);
    if (R.noTagOfOwn.length) issue(`${who}: neither a walker's tag nor a chip in drawing ${R.noTagOfOwn[0]} (${R.noTagOfOwn.length} drawings)`);
    // The rulings of 30 November, later that day.
    if (R.chipAndTag.length) issue(`${who}: the chip and the tag show at once (drawing ${R.chipAndTag[0]}; ${R.chipAndTag.length} drawings)`);
    if (R.noChipOutOfFrame.length) issue(`${who}: out of the frame with no chip (drawing ${R.noChipOutOfFrame[0]}; ${R.noChipOutOfFrame.length} drawings)`);
    if (R.chipMid.length) issue(`${who}: the out-of-view chip shows in the middle of the visit (drawing ${R.chipMid[0]}; ${R.chipMid.length} drawings)`);
    if (R.takenGivenBack.length) issue(`${who}: a station tag's place, once taken, is given back while the walker's tag still stands there (${R.takenGivenBack.map(q => `${q.of}'s tag, drawing ${q.at}`).join('; ')})`);
    if (R.noChipAtEdge.length) issue(`${who}: at the frame's edge with neither the chip nor the tag (drawing ${R.noChipAtEdge[0]}; ${R.noChipAtEdge.length} drawings)`);
    if (R.neitherOther.length) issue(`${who}: in view with no tag and no reason the page gives (drawing ${R.neitherOther[0]}; ${R.neitherOther.length} drawings)`);
    if (R.tagBeforeFeet.length) issue(`${who}: the tag shows before the feet are drawn on the stage (drawing ${R.tagBeforeFeet[0]})`);
    if (R.tagBeforeHead.length) issue(`${who}: the tag shows over the head before half the head's width is on the stage (drawing ${R.tagBeforeHead[0]})`);
    if (R.feetOwn.over.length) issue(`${who}: a tag at the feet is nearer than 2 px to the drawing's own lowest pixel (drawing ${R.feetOwn.over[0]}; least ${R.feetOwn.least} px)`);
    if (R.headOwn.over.length) issue(`${who}: a tag over the head is nearer than 2 px to the head's highest drawn pixel (drawing ${R.headOwn.over[0]}; least ${R.headOwn.least} px)`);
    if (R.headGap.off.length) issue(`${who}: over the head the tag's bottom is not 2 px above the head's highest pixel over the stride (drawing ${R.headGap.off[0]}; ${R.headGap.least} to ${R.headGap.most} px)`);
    if (R.notSettled.length) issue(`${who}: half a second after the walker stops, a tag at the feet would not be 2 px under the standing feet (drawing ${R.notSettled[0]}; ${R.notSettled.length} drawings)`);
    if (R.inPlaceOfShown.length) issue(`${who}: the walker's tag is in the place of a station's tag that shows (drawing ${R.inPlaceOfShown[0]})`);
    if (R.feetLowButAtFeet.length) issue(`${who}: the tag is at the feet where the feet are too low for one (drawing ${R.feetLowButAtFeet[0]})`);
    if (R.feetGap.off.length) issue(`${who}: at the feet the tag's top is not 2 px below the lowest drawn pixel (drawing ${R.feetGap.off[0]}; ${R.feetGap.least} to ${R.feetGap.most} px)`);
    for (const q of Object.values(R.stations)) {
      if (q.mismatch.length) issue(`${who}: ${q.name}'s tag on the page is not as the plan says (drawing ${q.mismatch[0]})`);
      q.runs.forEach((run, k) => {
        const n = run.to - run.from + 1, inside = k > 0 && k < q.runs.length - 1;
        // Off for under half a second; or back on for under half a second between two hides. (Before the visit and after it the tag is on.)
        if (n < HOLD && (!run.on || inside)) issue(`${who}: ${q.name}'s tag is ${run.on ? 'on' : 'off'} for only ${n} drawing${n === 1 ? '' : 's'} (${run.from} to ${run.to})`);
      });
    }
  }
  for (const w of at100) {
    if (w.at !== w.atBehindLid) issue(`${w.name}, ${STAGE[phone]}: at the food unit the visitor is behind the lid in ${w.atBehindLid} of ${w.at} drawings`);
    if (w.carriedMissing.length) issue(`${w.name}, ${STAGE[phone]}: what is carried is missing from ${w.carriedMissing.length} drawings (${w.carriedMissing.slice(0, 3).join(', ')})`);
  }
  for (const w of walk.rows) {
    if (w.tag.far > (30 * w.pct) / 100 + 0.05) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text: a tag is ${w.tag.far} px from its person (${w.tag.farAt}); the reach is ${(30 * w.pct) / 100} px`);
    if (w.tag.mismatch) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag on the page is not as the page's record says (${w.tag.mismatch})`);
    // The guard: no run of the tag on, or off, under half a second (a walk that is one run has nothing to mend).
    // (A walker who comes in by the stage's side: a run with the tag off next to drawings out of the frame goes on
    // out of the frame, where there is no tag either. It is not a short run; it is counted, edge.)
    for (const run of w.tag.runs) run.edge = !run.on && (w.rules.outOfFrame.includes(run.from - 1) || w.rules.outOfFrame.includes(run.to + 1));
    if (w.tag.runs.length > 1) for (const run of w.tag.runs) {
      const n = run.to - run.from + 1;
      if (n < HOLD && !run.edge) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag is ${run.on ? 'on' : 'off'} for only ${n} drawing${n === 1 ? '' : 's'} (${run.from} to ${run.to})`);
    }
    // Sticky sides: no side for less than half a second, and on one side no move over 30 px beside the person.
    for (const q of w.tag.shortSides) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: the tag is ${q.side === 'below' ? 'at the feet' : 'over the head'} for only ${q.n} drawing${q.n === 1 ? '' : 's'} (${q.from} to ${q.to})`);
    for (const m of w.tag.longMoves) if (m.short) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: a move of ${m.px} px (${m.kind}, drawing ${m.at}) is followed by only ${m.rest} drawings on that side`);
    if (w.tag.within > (30 * w.pct) / 100 + 0.05) issue(`${w.name}, ${STAGE[phone]}, ${w.pct}% text, the ${w.kind} visit: on one side the tag moves ${w.tag.within} px, on the stage and beside its person, in one drawing (${w.tag.withinAt})`);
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
  const least = on => runs.filter(r => r.on === on && !r.edge).reduce((m, r) => (m === null || r.n < m.n ? r : m), null);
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
    // Every move of a tag on one side of more than 30 px in one drawing (the bar at 100% text; it grows with the text).
    movesOver30: all.filter(r => r.withinOver.length).map(r => ({name: r.name, phone: r.phone, pct: r.pct, kind: r.kind, moves: r.withinOver})),
    changes: changes.length, leastChange: changes.reduce((m, q) => (m === null || q.jump < m ? q.jump : m), null), mostChange: changes.reduce((m, q) => (m === null || q.jump > m ? q.jump : m), null),
    kept: all.filter(r => r.kept).map(r => ({phone: r.phone, pct: r.pct, kind: r.kind, name: r.name, kept: r.kept, keptAt: r.keptAt, keptHold: r.keptHold, keptRest: r.keptRest, sides: r.sides, fromStation: r.fromStation, toStation: r.toStation, ruleFromStation: r.ruleFromStation ?? null, ruleToStation: r.ruleToStation ?? null})),
    // One move, not two: every move of more than 100 px, the shortest stay after one (where the walk does not end
    // first with the tag going on into the station's own), and how many end that way.
    longMoves: {count: longMoves.length, short: longMoves.filter(m => m.short), carried: longMoves.filter(m => m.carried && m.rest !== null && m.rest < 12).length, toStation: longMoves.filter(m => m.kind === 'to the station').length, fromStation: longMoves.filter(m => m.kind === 'from the station').length,
      shortestRest: longMoves.filter(m => m.rest !== null && !m.carried).reduce((least, m) => (least === null || m.rest < least.rest ? m : least), null)},
    handovers: all.filter(r => r.kind === 'stocked' && ((r.fromStation ?? 0) > 30 || (r.toStation ?? 0) > 30)).map(r => ({phone: r.phone, pct: r.pct, name: r.name, fromStation: r.fromStation, toStation: r.toStation})),
  };
  out.guard = {holdMs: 500, holdDrawings: HOLD, walks: all.length, shortestOn: least(true), shortestOff: least(false), atTheFramesEdge: runs.filter(r => r.edge).map(r => ({who: r.who, from: r.from, to: r.to, n: r.n})), changedByGuard: all.filter(r => r.guard).map(r => ({phone: r.phone, pct: r.pct, kind: r.kind, name: r.name, guard: r.guard, guardAt: r.guardAt, noPlace: r.noPlace, noPlaceAt: r.noPlaceAt, runs: r.runs}))};
}
out.problems = [...new Set(problems)];
for (const p of out.problems) issue(`page error: ${p}`);
out.ok = out.issues.length === 0;
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(`stations inside the frame: ${out.stations.filter(s => s.inside).length} of ${out.stations.length}${out.stations.some(s => s.ruledCut) ? `; cut as ruled: ${out.stations.filter(s => s.ruledCut).map(s => `${s.name} at ${STAGE[s.phone]} (foot ${s.edges.foot} px)`).join(', ')}` : ''}`);
for (const v of out.vegaBody) console.log(`${v.name}'s body alone, ${v.phone}: left ${v.edges.left}, right ${v.edges.right}, top ${v.edges.top}, foot ${v.edges.foot} px`);
for (const f of out.fits.lyra) console.log(`Lyra ${f.phone}: jaw ${f.offPx} px from the collar`);
for (const f of out.fits.echo) console.log(`Echo ${f.phone}: wrists off ${Object.values(f.wrists).map(w => w.off).join(', ')} px; least room through the work: left ${f.least.left.px}, right ${f.least.right.px}, top ${f.least.top.px} px`);
for (const f of out.fits.vega) console.log(`Vega ${f.phone}: wrists at ${f.wrists.left.painting.join(', ')} and ${f.wrists.right.painting.join(', ')} of the painting, ${f.aboveNearEdgePx.left} and ${f.aboveNearEdgePx.right} px above the desk top's near edge`);
if (out.fits.vegaSpreadPx) console.log(`Vega: the wrists' places on the three stages are within ${Math.max(...Object.values(out.fits.vegaSpreadPx))} px of each other in the painting`);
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
{
  // The rulings of 30 November 2026, over every walk.
  const all = out.tagRules.flatMap(t => t.rows.map(r => ({phone: t.phone, ...r})));
  const hides = all.flatMap(r => Object.values(r.stations).flatMap(q => q.runs.filter(run => !run.on).map(run => ({of: q.name, n: run.to - run.from + 1, from: run.from, to: run.to, why: run.why ?? [], phone: r.phone, pct: r.pct, kind: r.kind, by: r.name, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`}))));
  const backs = all.flatMap(r => Object.values(r.stations).flatMap(q => q.runs.filter((run, k) => run.on && k > 0 && k < q.runs.length - 1).map(run => ({of: q.name, n: run.to - run.from + 1, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`}))));
  const gaps = all.filter(r => r.feetGap.n);
  out.rules30 = {walks: all.length, hides: hides.length, shortestHide: hides.reduce((m, h) => (m === null || h.n < m.n ? h : m), null), longestHide: hides.reduce((m, h) => (m === null || h.n > m.n ? h : m), null), shortestBack: backs.reduce((m, h) => (m === null || h.n < m.n ? h : m), null),
    stepOnStage: all.reduce((m, r) => (m === null || r.stepOnStage.px > m.px ? {px: r.stepOnStage.px, at: r.stepOnStage.at, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`} : m), null),
    besideThem: all.reduce((m, r) => (m === null || r.besideThem.px > m.px ? {px: r.besideThem.px, at: r.besideThem.at, who: `${r.name}, ${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`} : m), null),
    feetDrawings: gaps.reduce((n, r) => n + r.feetGap.n, 0), feetGapLeast: gaps.length ? Math.min(...gaps.map(r => r.feetGap.least)) : null, feetGapMost: gaps.length ? Math.max(...gaps.map(r => r.feetGap.most)) : null, feetLow: all.reduce((n, r) => n + r.feetLow, 0)};
  // The rulings of 30 November, later that day, over every walk and by walker.
  {
    const names = [...new Set(all.map(r => r.name))], most = (list, key) => list.reduce((m, r) => (r[key].px > m.px ? {px: r[key].px, at: r[key].at, who: `${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`} : m), {px: 0, at: null, who: null});
    const span = (list, key) => { const q = list.filter(r => r[key].n); return q.length ? {n: q.reduce((n, r) => n + r[key].n, 0), least: Math.min(...q.map(r => r[key].least)), most: Math.max(...q.map(r => r[key].most))} : {n: 0, least: null, most: null}; };
    // A hide is (e)'s where the walker's drawing is under the tag in it and never the face or the head; (b)'s where the face or head is.
    const kindOf = h => (h.why.includes('face') || h.why.includes('head') ? 'head' : h.why.includes('drawing') ? 'drawing' : h.why.includes('tag') ? 'tag' : 'guard');
    const runsOf = (list, kind) => { const q = list.filter(h => kindOf(h) === kind); return {count: q.length, shortest: q.length ? Math.min(...q.map(h => h.n)) : null, longest: q.length ? Math.max(...q.map(h => h.n)) : null}; };
    out.rules30.later = {
      byWalker: names.map(name => { const mine = all.filter(r => r.name === name); return {name, evenStep: most(mine, 'evenStep'), headStep: most(mine, 'headStep'), feetOwn: span(mine, 'feetOwn'), headOwn: span(mine, 'headOwn'), headGap: span(mine, 'headGap'), settled: mine.reduce((n, r) => n + r.settled, 0), notSettled: mine.reduce((n, r) => n + r.notSettled.length, 0), ahead: mine.reduce((m, r) => ({n: m.n + r.ahead.n, most: Math.max(m.most, r.ahead.most), ...(r.ahead.px > m.px ? {px: r.ahead.px, at: r.ahead.at, who: `${STAGE[r.phone]}, ${r.pct}%, ${r.kind}`} : {px: m.px, at: m.at, who: m.who})}), {n: 0, most: 0, px: 0, at: null, who: null})}; }),
      noTag: all.map(r => ({name: r.name, phone: r.phone, pct: r.pct, kind: r.kind, ownChip: r.ownChip, neither: r.neither.length, chipInFrame: r.chipInFrame.length, inPlaceOf: r.inPlaceOf.length, neitherAt: r.neither, chipAt: r.chipInFrame, inPlaceOfAt: r.inPlaceOf, guardAt: r.neitherGuard, noPlaceAt: r.neitherNoPlace, tookAt: r.took, inFrame: r.frames - r.outOfFrame.length})),
      hides: ['head', 'drawing', 'tag', 'guard'].map(kind => ({kind, all: runsOf(hides, kind), by: [100, 200].flatMap(pct => PHONES.map(phone => ({pct, phone, ...runsOf(hides.filter(h => h.pct === pct && h.phone === phone && h.kind === 'stocked'), kind)})))})),
      chipAndTag: all.reduce((n, r) => n + r.chipAndTag.length, 0), tagBeforeFeet: all.reduce((n, r) => n + r.tagBeforeFeet.length, 0), tagBeforeHead: all.reduce((n, r) => n + r.tagBeforeHead.length, 0),
      chipMid: all.reduce((n, r) => n + r.chipMid.length, 0), noChipAtEdge: all.reduce((n, r) => n + r.noChipAtEdge.length, 0), neitherGuard: all.reduce((n, r) => n + r.neitherGuard.length, 0), neitherNoPlace: all.reduce((n, r) => n + r.neitherNoPlace.length, 0), took: all.reduce((n, r) => n + r.took.length, 0), takenGivenBack: all.reduce((n, r) => n + r.takenGivenBack.length, 0),
    };
  }
  const R = out.rules30;
  console.log(`rulings of 30 November, ${R.walks} walks: a station's tag hides ${R.hides} times; shortest ${R.shortestHide ? `${R.shortestHide.n} drawings (${R.shortestHide.of}'s, ${R.shortestHide.who})` : 'none'}; longest ${R.longestHide ? `${R.longestHide.n} (${R.longestHide.of}'s, ${R.longestHide.who})` : 'none'}; shortest time back on between two hides ${R.shortestBack ? `${R.shortestBack.n} (${R.shortestBack.of}'s, ${R.shortestBack.who})` : 'none'}`);
  console.log(`      the largest step of a tag on the stage between two drawings, on one side: ${R.stepOnStage.px} px (${R.stepOnStage.who}, drawing ${R.stepOnStage.at}); the most it moves beside its person: ${R.besideThem.px} px (${R.besideThem.who}, drawing ${R.besideThem.at})`);
  console.log(`      a walker's tag at the feet in ${R.feetDrawings} drawings, its top ${R.feetGapLeast} to ${R.feetGapMost} px below the lowest drawn pixel of the stride as the page has it; the feet too low for a tag in ${R.feetLow} drawings`);
  const L = R.later, spans = list => { const o = []; for (const x of list) { if (o.length && x === o[o.length - 1][1] + 1) o[o.length - 1][1] = x; else o.push([x, x]); } return o.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', '); };
  console.log('rulings of 30 November, later that day:');
  for (const w of L.byWalker) console.log(`      ${w.name}: at the feet in ${w.feetOwn.n} drawings, ${w.feetOwn.least} to ${w.feetOwn.most} px under the drawing's own lowest pixel, the largest step against the feet's point ${w.evenStep.px} px (${w.evenStep.who}, drawing ${w.evenStep.at}); standing still for half a second in ${w.settled + w.notSettled + w.ahead.n} drawings, the low a tag at the feet goes by is the standing feet's own in ${w.settled}, and in ${w.ahead.n} it is already on its way to the next stride's (the last ${w.ahead.most} drawings before the feet move, at the most; off the standing feet's by ${w.ahead.px} px at the most${w.ahead.at ? `: ${w.ahead.who}, drawing ${w.ahead.at}` : ''}); over the head in ${w.headOwn.n}, ${w.headOwn.least} to ${w.headOwn.most} px above the head's own highest pixel (${w.headGap.least} to ${w.headGap.most} above the stride's)`);
  for (const q of L.noTag) if (q.kind === 'stocked' && (q.neither || q.chipInFrame || q.inPlaceOf)) console.log(`      ${q.name}, ${STAGE[q.phone]}, ${q.pct}%: in the frame with no tag of their own in ${q.neither + q.chipInFrame} drawings (${q.chipInFrame ? `at the frame's edge, with the chip ${spans(q.chipAt)}` : ''}${q.chipInFrame && q.neither ? '; ' : ''}${q.neither ? `in view with neither: the guard ${spans(q.guardAt) || 'none'}, no place ${spans(q.noPlaceAt) || 'none'}` : ''})${q.inPlaceOf ? `; in the place of a hidden station tag in ${q.inPlaceOf} (${spans(q.inPlaceOfAt)})${q.tookAt.length ? `, taken for want of any other in ${q.tookAt.length} (${spans(q.tookAt)})` : ''}` : ''}`);
  for (const h of L.hides) console.log(`      a station's tag hidden for the walker's ${h.kind === 'head' ? 'face or head (b)' : h.kind === 'drawing' ? 'drawing alone (e)' : h.kind === 'tag' ? 'tag alone' : 'guard alone'}: ${h.all.count} times over all the walks${h.all.count ? `, ${h.all.shortest} to ${h.all.longest} drawings` : ''}; the stocked visits: ${h.by.map(q => `${STAGE[q.phone]} ${q.pct}%: ${q.count}${q.count ? ` (${q.shortest}-${q.longest})` : ''}`).join(', ')}`);
  console.log(`      the chip and the tag at once in ${L.chipAndTag} drawings; a tag before the feet are on the stage in ${L.tagBeforeFeet}; a tag over the head before half the head's width is on the stage in ${L.tagBeforeHead}; the chip in the middle of a visit in ${L.chipMid}; at the frame's edge with neither in ${L.noChipAtEdge}; in view with neither, for the guard ${L.neitherGuard}, for want of a place ${L.neitherNoPlace}; a station tag's place taken for want of any other in ${L.took}; a taken place given back while the walker's tag stood there in ${L.takenGivenBack}`);
}
console.log(`guard: ${out.guard.walks} walks; shortest run on ${out.guard.shortestOn ? `${out.guard.shortestOn.n} drawings (${out.guard.shortestOn.who})` : 'none'}; shortest run off ${out.guard.shortestOff ? `${out.guard.shortestOff.n} drawings (${out.guard.shortestOff.who})` : 'none'}`);
if (out.guard.atTheFramesEdge.length) console.log(`      in the frame with the tag not yet on, or already off, next to drawings out of the frame (the chip shows then): ${out.guard.atTheFramesEdge.map(r => `${r.who}: ${r.from === r.to ? r.from : `${r.from}-${r.to}`}`).join(' | ')}`);
for (const c of out.carried) console.log(`carried ${c.phone}: ${c.visitors.map(v => `${v.name} in ${v.carriedIn}, in the hands in ${v.inHand.length}, missing ${v.missing.length}`).join('; ')}`);
for (const m of out.motion) console.log(`motion ${m.phone}: ${Object.entries(m).filter(([k]) => k !== 'phone').map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`phone layout: ${JSON.stringify(out.phoneLayout)}`);
// The record again, with what the summaries above worked out (the rulings of 30 November, over every walk).
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(out.issues.length ? `ISSUES (${out.issues.length}):\n - ${out.issues.join('\n - ')}` : 'no issues');
