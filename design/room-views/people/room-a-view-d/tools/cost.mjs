// Room A, views B to E: what a visit costs to draw, as ratios on this machine against the people at their stations. It is
// Room B's measure (five-cost.mjs) on Room A's page: the page's own stage at 390 by 653 and three times the pixels,
// the browser's frame limit off, so a frame takes as long as its drawing takes. Every row runs the same 180 frames of
// the same 3 seconds (a frame is a sixtieth of a second of the scene's time; whoever walks changes every fifth frame,
// twelve times a second). This machine draws without a phone's graphics chip: read the ratios, not the milliseconds.
// They say nothing of a phone's speed. Run it with nothing else running.
// Also: how long a walk's drawings take to make against one frame of the stage, and how much markup a visit holds.
// Usage: node tools/cost.mjs <frozen root> <html under page/, with its ?view=> <view> [runs] [record json]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

/**
 * The rows. who: whose visit plays from the scene's start (null: nobody's). from: the scene's time the 3 s begin at,
 * ms, or 'reach': when the visitor reaches the food unit. own: the walker on a layer of its own. short: the row's
 * name in the own-layer comparison. pairOf: the row this one repeats with the walker in the stage's one layer.
 */
export const VIEW_ROWS = {
  D: [
    {key: 'stations', label: 'The three at their stations, live, and the two monitors', who: null, from: 0, own: true},
    {key: 'vega', label: '… and Vega’s visit from its start: Vega gets up from the chair and walks past, close to the camera', short: 'Vega’s visit from its start', who: 'c1', from: 0, own: true},
    {key: 'echo', label: '… and Echo’s visit from its start: Echo turns from the cabinet and walks to the food unit', short: 'Echo’s visit from its start', who: 'c9', from: 0, own: true},
    {key: 'lyra', label: '… and Lyra’s visit from its start: Lyra gets up from the hatch and walks to the food unit', short: 'Lyra’s visit from its start', who: 'c3', from: 0, own: true},
    {key: 'at', label: '… and Echo at the food unit: the hatch opens, a portion is taken and eaten', short: 'Echo at the food unit', who: 'c9', from: 'reach', own: true},
    {key: 'mira', label: '… and Mira’s visit from where Mira comes into the frame: Mira walks in by the right edge, close to the camera', short: 'Mira coming in', who: 'c8', from: 750, own: true},
    {key: 'vegaOne', pairOf: 'vega', who: 'c1', from: 0, own: false},
    {key: 'atOne', pairOf: 'at', who: 'c9', from: 'reach', own: false},
  ],
};

const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(process.argv[2]), html = process.argv[3], view = process.argv[4], runs = Number(process.argv[5] ?? 3), record = process.argv[6] ?? null;
const ROWS = VIEW_ROWS[view];
if (!ROWS) throw new Error(`No rows listed for view ${view}`);
const server = await serve(root);
const browser = await chromium.launch({args: ['--disable-frame-rate-limit', '--disable-gpu-vsync']});
const problems = [];
const open = async () => {
  const page = await browser.newPage({viewport: {width: 1100, height: 1000}, deviceScaleFactor: 3});
  page.on('pageerror', e => problems.push(e.message));
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.evaluate(() => globalThis.roomA.set({phone: '390x844', motion: 'live', pct: 100, unit: 'stocked'}));
  await page.waitForFunction(() => globalThis.roomA.built?.phone === '390x844' && document.getElementById('loading').hidden, null, {timeout: 60000});
  return page;
};
const means = ROWS.map(() => []), notes = {};
for (let run = 0; run < runs; run += 1) {
  const order = ROWS.map((_, i) => (i + run) % ROWS.length);
  for (const index of order) {
    const {key, who, from, own} = ROWS[index];
    const page = await open();
    // The stage alone on the screen, at its own size: the rest of the page is put out of the picture.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('header, .controls, section:not(.live), footer')) el.style.display = 'none';
      document.querySelectorAll('.bar').forEach(el => { el.style.display = 'none'; });
    });
    const result = await page.evaluate(set => new Promise(done => {
      const api = globalThis.roomA;
      api.manual({own: set.own});
      const made = {};
      if (set.who) {
        api.director.start(set.who, 'stocked', {at: 0});
        // What the visit will hold: every drawing it shows in these 3 s is made as play makes it, when first needed.
        made.frames = api.director.visits.get(set.who).visit.frames.length;
      }
      const times = [], walker = set.who ? api.built.walker(set.who) : null;
      const from = set.from === 'reach' ? api.director.visits.get(set.who).visit.reachMs : set.from;
      made.fromMs = from;
      let n = 0, last = performance.now(), most = 0;
      // 40 frames run in before the 180 that count.
      const step = now => {
        times.push(now - last);
        last = now;
        api.moment(from + (n - 40) * (1000 / 60));
        if (walker) most = Math.max(most, walker.made());
        n += 1;
        if (n < 220) requestAnimationFrame(step);
        else {
          const kept = times.slice(40);
          done({mean: kept.reduce((a, b) => a + b, 0) / kept.length, worst: Math.max(...kept), drawingsHeld: most, ...made});
        }
      };
      requestAnimationFrame(step);
    }), {who, from, own});
    means[index].push(result.mean);
    notes[key] = {drawingsHeld: result.drawingsHeld, frames: result.frames ?? 0, fromMs: Math.round(result.fromMs ?? 0)};
    await page.close();
  }
}

// Making the drawings: one walk drawing against one person mounted at a station, and the markup a visit holds.
const page = await open();
const making = await page.evaluate(async () => {
  const api = globalThis.roomA, out = {};
  const {mountStation} = await import('./people/room-b-views/station.mjs');
  const {drawEntry} = await import('./people/room-b-views/walker.mjs');
  const median = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
  // A person at a station, mounted as this view mounts them: the unit the makings are held against.
  const spec = api.built.spec, slot = api.built.P.people[0];
  const mounts = [];
  for (let i = 0; i < 9; i += 1) for (const id of Object.keys(api.built.people)) { const t = performance.now(); const h = mountStation({who: spec.stations[id], feet: slot.feet, unit: slot.u}); mounts.push(performance.now() - t); h.dispose(); }
  out.stationMs = median(mounts);
  out.people = {};
  for (const id of Object.keys(api.built.walks)) {
    const w = api.built.walker(id), entries = [...w.plans.there.drawings, ...w.plans.back.drawings].filter(e => e.inFrame), each = [];
    if (!entries.length) continue;
    let bytes = 0;
    for (const [i, e] of entries.entries()) { const t = performance.now(); const d = drawEntry(id, e, {prefix: `cost-${id}-${i}`, art: {ref: 'x'}}); each.push(performance.now() - t); bytes += d.figure.defs.length + d.figure.body.length + d.shadow.defs.length + d.shadow.body.length; }
    out.people[id] = {name: api.built.crew[id].name, drawings: entries.length, all: w.plans.there.drawings.length + w.plans.back.drawings.length, eachMs: median(each), totalMs: each.reduce((a, b) => a + b, 0), kb: Math.round(bytes / 1024)};
  }
  out.stationsKb = Math.round(Object.values(api.built.people).reduce((sum, p) => sum + [p.handle.figure, p.handle.shadow, p.handle.front].filter(Boolean).reduce((s, el) => s + el.innerHTML.length, 0), 0) / 1024);
  return out;
});
await page.close();
await browser.close();
server.close();

const median = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)], r2 = v => Math.round(v * 100) / 100;
const base = median(means[0]), rows = [];
for (const [index, variant] of ROWS.entries()) {
  const m = median(means[index]);
  rows.push({...variant, ratio: r2(m / base), lowest: r2(Math.min(...means[index]) / base), highest: r2(Math.max(...means[index]) / base), ...notes[variant.key]});
  console.log((variant.label ?? `${variant.pairOf}, the walker in the stage's one layer`).padEnd(112), `${(m / base).toFixed(2)} times the first  (across the runs: ${(Math.min(...means[index]) / base).toFixed(2)} to ${(Math.max(...means[index]) / base).toFixed(2)})`);
}
const makings = {people: Object.fromEntries(Object.entries(making.people).map(([id, p]) => [id, {name: p.name, drawings: p.drawings, all: p.all, eachAgainstStation: r2(p.eachMs / making.stationMs), eachAgainstFrame: r2(p.eachMs / base), totalAgainstFrame: r2(p.totalMs / base), eachKb: Math.round(p.kb / p.drawings), kbAgainstStations: r2(p.kb / making.stationsKb)}])), stationsKb: making.stationsKb, stationAgainstFrame: r2(making.stationMs / base)};
const mostHeld = Math.max(...rows.map(r => r.drawingsHeld ?? 0));
makings.mostHeld = mostHeld;
for (const p of Object.values(makings.people)) p.heldAgainstStations = r2((mostHeld * p.eachKb) / making.stationsKb);
for (const p of Object.values(makings.people)) console.log(`${p.name.padEnd(5)} ${p.drawings} of ${p.all} drawings in the frame; one takes ${p.eachAgainstStation} of mounting a person at a station, ${p.eachAgainstFrame} of a frame of the stage; a drawing ${p.eachKb} KB; at most ${mostHeld} held at once: ${p.heldAgainstStations} times the people at their stations (${making.stationsKb} KB)`);
// The record keeps ratios only: this machine's milliseconds say nothing of a phone.
if (record) writeFileSync(record, JSON.stringify({view, what: 'the view on the page’s stage at 390 by 653 and three times the pixels, the frame limit off, 180 frames of the same 3 seconds, the median of the runs; ratios on this machine only', page: html, runs, rows, makings, problems: [...new Set(problems)]}, null, 1));
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
