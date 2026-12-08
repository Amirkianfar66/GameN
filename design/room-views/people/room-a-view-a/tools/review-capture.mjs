// Room A, views B to E: captures for a view's review file, which is sent as text.
// The stage is built as the page builds it (stage-views.mjs) on one phone, with nobody moving. A list of moments is
// then put on the stage one at a time: the room at rest, or one drawing of one person's visit. For each moment, and
// for each choice of what is on the stage (everything; everything but one person; the monitors alone; the food
// unit's code parts alone), the layers that code draws are captured on nothing, in the stage's own order:
//   - the stage's order is cut into runs at each of the room's own pictures (the plate, the desk, the pieces that
//     stand on the deck, the parts drawn again in front of a person);
//   - each run is captured as one picture, with only the chosen layers showing;
//   - each of the room's pictures is captured once, alone, for its outline as the stage draws it.
// The room's pictures themselves are in no capture. tools/review-compose.py puts the runs together, cutting them
// where a painted piece lies over them.
// Usage: node tools/review-capture.mjs <root folder> <out dir> <view> <plan json> [phone] [device pixels to a CSS pixel]
// The plan: {moments: [{name, visit?: {id, kind, frame}, choices: ['all', 'but:<crew id>' (all but that person), 'monitors', 'unit',
// 'base:<crew id>' (the monitors and the people at their stations, but that person: what a still of that person's visit is laid over)]}]}
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, planFile, PHONE = '390x844', scaleArg = '1'] = process.argv.slice(2);
const SCALE = Number(scaleArg), plan = JSON.parse(readFileSync(planFile, 'utf8'));
mkdirSync(out, {recursive: true});
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 900}, deviceScaleFactor: SCALE});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
// (View A keeps its own look page; the other views share one.)
await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${PHONE}` : `${server.url}tools/look.html?view=${view}&phone=${PHONE}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 20000});
const error = await page.evaluate(() => window.lookError);
if (error) { console.log('PROBLEM', error); process.exit(1); }
await page.evaluate(() => {
  document.body.style.background = 'transparent';
  document.documentElement.style.background = 'transparent';
  document.getElementById('stage').style.background = 'transparent';
  /** Marks everything on the stage in its order, far to near, and says what each thing is. */
  window.capList = () => {
    const {people, walkers, capsule, monitors} = window.built, world = document.getElementById('world'), list = [];
    const what = el => {
      for (const person of Object.values(people)) { const h = person.handle; if (el === h.figure || el === h.shadow || el === h.front) return {of: 'person', id: person.id}; if (el === person.kept) return {of: 'kept', id: person.id}; }
      for (const [id, w] of walkers) if (el === w.figure || el === w.shadow) return {of: 'walker', id};
      if (capsule && el === capsule.parts.el) return {of: 'unit'};
      if (monitors && el === monitors.el) return {of: 'monitors'};
      return {of: 'other'};
    };
    let n = 0;
    const walk = el => {
      for (const child of el.children) {
        if (child.dataset.raShadows !== undefined) { walk(child); continue; }
        const mark = `k${(n += 1)}`;
        child.dataset.cap = mark;
        if (child.tagName === 'IMG') list.push({mark, room: child.dataset.raRoom, plate: child === world.firstElementChild});
        else list.push({mark, ...what(child), shown: getComputedStyle(child).display !== 'none'});
      }
    };
    walk(world);
    return list;
  };
  window.capShow = marks => { const on = new Set(marks); for (const el of document.querySelectorAll('[data-cap]')) el.style.visibility = on.has(el.dataset.cap) ? 'visible' : 'hidden'; };
});
const info = await page.evaluate(() => { const {P, people, crew} = window.built; return {stage: [P.W, P.SH], slice: P.slice, k: P.k, plate: P.plate, people: Object.fromEntries(Object.values(people).map(p => [p.id, {name: p.slot.name, feet: p.slot.feet, u: p.slot.u, Z: p.slot.Z}])), crew: Object.fromEntries(Object.entries(crew).map(([id, c]) => [id, c.name]))}; });
const stageEl = page.locator('#stage');
const pieces = new Map(), record = {view, phone: PHONE, scale: SCALE, ...info, pieces: {}, moments: []};
let shots = 0;
for (const moment of plan.moments) {
  const said = await page.evaluate(m => {
    const d = window.director;
    d.cancelAll({atOnce: true});
    if (!m.visit) return {};
    const r = d.stepTo(m.visit.id, m.visit.kind, m.visit.frame);
    if (!r) return {missing: true};
    const v = d.visits.get(m.visit.id), f = v.visit.frames[r.index];
    return {index: r.index, count: r.count, part: r.part, key: f.entry?.key ?? null, label: f.label ?? null, standing: v.standing, capsule: f.capsule ?? null};
  }, moment);
  if (said.missing) { problems.push(`${moment.name}: no such visit`); continue; }
  await page.waitForTimeout(200);
  const list = await page.evaluate(() => window.capList());
  // The room's own pictures, each alone, once: the plate is not needed.
  for (const item of list) {
    if (!item.room || item.plate || pieces.has(item.room)) continue;
    await page.evaluate(mark => window.capShow([mark]), item.mark);
    const file = `piece-${pieces.size + 1}.png`;
    await stageEl.screenshot({path: join(out, file), omitBackground: true});
    shots += 1;
    pieces.set(item.room, file);
    record.pieces[item.room] = file;
  }
  const row = {name: moment.name, visit: moment.visit ?? null, said, choices: {}};
  for (const choice of moment.choices) {
    const keep = item => {
      if (item.room || !item.shown) return false;
      if (choice === 'all') return true;
      if (choice === 'monitors') return item.of === 'monitors';
      if (choice === 'unit') return item.of === 'unit';
      if (choice.startsWith('but:')) return !((item.of === 'person' || item.of === 'kept' || item.of === 'walker') && item.id === choice.slice(4));
      if (choice.startsWith('base:')) return item.of === 'monitors' || (item.of === 'person' && item.id !== choice.slice(5));
      throw new Error(`No such choice: ${choice}`);
    };
    // Runs of chosen layers between the room's pictures.
    const steps = [];
    let run = [];
    const flush = () => { if (run.length) steps.push({run}); run = []; };
    for (const item of list) {
      if (item.plate) continue;
      if (item.room) { flush(); steps.push({piece: pieces.get(item.room), room: item.room}); continue; }
      if (keep(item)) run.push(item.mark);
    }
    flush();
    // A piece with no run under it cuts nothing.
    while (steps.length && steps[0].piece) steps.shift();
    let n = 0;
    for (const step of steps) {
      if (!step.run) continue;
      await page.evaluate(marks => window.capShow(marks), step.run);
      step.file = `${moment.name}.${choice.replace(/[^a-z0-9]+/gi, '-')}.${(n += 1)}.png`;
      await stageEl.screenshot({path: join(out, step.file), omitBackground: true});
      shots += 1;
      delete step.run;
    }
    row.choices[choice] = steps;
  }
  // The moment as the stage shows it, for looking at.
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-cap]')) el.style.visibility = 'visible'; document.getElementById('stage').style.background = '#000'; });
  await stageEl.screenshot({path: join(out, `${moment.name}.whole.png`)});
  await page.evaluate(() => { document.getElementById('stage').style.background = 'transparent'; });
  record.moments.push(row);
}
writeFileSync(join(out, 'captures.json'), JSON.stringify(record, null, 1));
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : `${record.moments.length} moments of view ${view} on ${PHONE}: ${shots} captures, ${pieces.size} room pictures`);
