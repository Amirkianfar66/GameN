// What a visit costs to draw in a view, as ratios on this machine against the people at their stations: the page's
// own stage at a phone's size, 390 by 653 at three times the pixels, with the browser's frame limit off, so a frame
// takes as long as its drawing takes. Every row runs the same 180 frames of the same 3 seconds (a frame is a sixtieth
// of a second of the scene's time; whoever walks changes every fifth frame, twelve times a second), as the groundwork's
// measure did. This machine draws without a phone's graphics chip: read the ratios, not the milliseconds. They say
// nothing of a phone's speed.
// Also: how long a walk's drawings take to make against one frame of the stage, and how much markup a visit holds.
// Usage: node five-cost.mjs <page folder> <view> [runs] [record json]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

/**
 * Each view's rows. who: whose visit plays from the scene's start (null: nobody's). from: the scene's time the 3 s
 * begin at, ms, or 'reach': when the visitor reaches the capsule. sky: false leaves the skylight's sky out. own: the walker on a layer of its own. short: the row's name in the own-layer comparison. pairOf: the
 * row this one repeats with the walker in the stage's one layer.
 */
/** Where in the voyage's loop the sky starts in a row that does not say (s). */
export const SKY_FROM = 100;
export const VARIANTS = {
  A: [
    {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
    {key: 'home', label: 'The three at their stations, live, the sky with the home world in the glass', who: null, from: 0, own: true, skyFrom: 0},
    {key: 'noSky', label: 'The three at their stations, live, the skylight without its sky', who: null, from: 0, own: true, sky: false},
    {key: 'juno', label: '… and Juno’s visit from its start: Juno stands up from the stool and walks to the right edge', short: 'Juno’s visit from its start', who: 'c7', from: 0, own: true},
    {key: 'lyra', label: '… and Lyra’s visit from its start: she stops work, turns and walks out close to the camera', short: 'Lyra’s visit from its start', who: 'c3', from: 0, own: true},
    {key: 'vega', label: '… and Vega’s visit from its start: she leaves her bench and crosses the foreground', short: 'Vega’s visit from its start', who: 'c1', from: 0, own: true},
    {key: 'away', label: '… and Lyra away at the capsule: out of the frame, nothing of her drawn', who: 'c3', from: 3400, own: true},
    {key: 'awayHome', label: '… and Lyra away at the capsule, the sky with the home world in the glass', who: 'c3', from: 3400, own: true, skyFrom: 0},
    {key: 'awayNoSky', label: '… and Lyra away at the capsule, the skylight without its sky', who: 'c3', from: 3400, own: true, sky: false},
    {key: 'lyraOne', pairOf: 'lyra', who: 'c3', from: 0, own: false},
    {key: 'vegaOne', pairOf: 'vega', who: 'c1', from: 0, own: false},
  ],
  B: [
    {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
    {key: 'home', label: 'The three at their stations, live, the sky with the home world in the glass', who: null, from: 0, own: true, skyFrom: 0},
    {key: 'noSky', label: 'The three at their stations, live, the skylight without its sky', who: null, from: 0, own: true, sky: false},
    {key: 'vega', label: '… and Vega’s visit from its start: she leaves her bench and walks to the capsule', short: 'Vega’s visit from its start', who: 'c1', from: 0, own: true},
    {key: 'atlas', label: '… and Atlas’s visit from its start: he walks round the near end of his bench, close to the camera', short: 'Atlas’s visit from its start', who: 'c4', from: 0, own: true},
    {key: 'lyra', label: '… and Lyra’s visit from its start: she walks in by the right edge', short: 'Lyra’s visit from its start', who: 'c3', from: 0, own: true},
    {key: 'at', label: '… and Vega at the capsule: the hatch opens, a portion is taken and eaten', short: 'Vega at the capsule', who: 'c1', from: 'reach', own: true},
    {key: 'vegaOne', pairOf: 'vega', who: 'c1', from: 0, own: false},
    {key: 'atOne', pairOf: 'at', who: 'c1', from: 'reach', own: false},
  ],
  C: [
    {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
    {key: 'home', label: 'The three at their stations, live, the sky with the home world in the glass', who: null, from: 0, own: true, skyFrom: 0},
    {key: 'noSky', label: 'The three at their stations, live, the skylight without its sky', who: null, from: 0, own: true, sky: false},
    {key: 'juno', label: '… and Juno’s visit from its start: Juno stands up behind the cart and walks to the capsule', short: 'Juno’s visit from its start', who: 'c7', from: 0, own: true},
    {key: 'atlas', label: '… and Atlas’s visit from its start: he walks round his bench to the capsule', short: 'Atlas’s visit from its start', who: 'c4', from: 0, own: true},
    {key: 'mira', label: '… and Mira’s visit from its start: she leaves her console and walks to the capsule', short: 'Mira’s visit from its start', who: 'c8', from: 0, own: true},
    {key: 'at', label: '… and Mira at the capsule: the hatch opens, a portion is taken and eaten', short: 'Mira at the capsule', who: 'c8', from: 'reach', own: true},
    {key: 'junoOne', pairOf: 'juno', who: 'c7', from: 0, own: false},
    {key: 'atOne', pairOf: 'at', who: 'c8', from: 'reach', own: false},
  ],
  D: [
    {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
    {key: 'home', label: 'The three at their stations, live, the sky with the home world in the glass', who: null, from: 0, own: true, skyFrom: 0},
    {key: 'noSky', label: 'The three at their stations, live, the skylight without its sky', who: null, from: 0, own: true, sky: false},
    {key: 'lyra', label: '… and Lyra’s visit from its start: she stops work, turns and walks across the room', short: 'Lyra’s visit from its start', who: 'c3', from: 0, own: true},
    {key: 'vega', label: '… and Vega’s visit from its start: she leaves her bench and walks past Mira', short: 'Vega’s visit from its start', who: 'c1', from: 0, own: true},
    {key: 'juno', label: '… and Juno passing close to the camera (the figure is about two fifths of the frame’s width)', short: 'Juno passing close', who: 'c7', from: 1200, own: true},
    {key: 'away', label: '… and Lyra away at the capsule: out of the frame, nothing of her drawn', who: 'c3', from: 3600, own: true},
    {key: 'awayHome', label: '… and Lyra away at the capsule, the sky with the home world in the glass', who: 'c3', from: 3600, own: true, skyFrom: 0},
    {key: 'awayNoSky', label: '… and Lyra away at the capsule, the skylight without its sky', who: 'c3', from: 3600, own: true, sky: false},
    {key: 'lyraOne', pairOf: 'lyra', who: 'c3', from: 0, own: false},
    {key: 'junoOne', pairOf: 'juno', who: 'c7', from: 1200, own: false},
  ],
  E: [
    {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
    {key: 'home', label: 'The three at their stations, live, the sky with the home world in the glass', who: null, from: 0, own: true, skyFrom: 0},
    {key: 'noSky', label: 'The three at their stations, live, the skylight without its sky', who: null, from: 0, own: true, sky: false},
    {key: 'lyra', label: '… and Lyra’s visit from its start: she stops work, turns and walks across the foreground', short: 'Lyra’s visit from its start', who: 'c3', from: 0, own: true},
    {key: 'juno', label: '… and Juno’s visit from its start: Juno stands up from the stool and walks to the right edge', short: 'Juno’s visit from its start', who: 'c7', from: 0, own: true},
    {key: 'atlas', label: '… and Atlas’s visit from its start: he walks round his bench to the right edge', short: 'Atlas’s visit from its start', who: 'c4', from: 0, own: true},
    {key: 'away', label: '… and Lyra away at the capsule: out of the frame, nothing of her drawn', who: 'c3', from: 3400, own: true},
    {key: 'awayHome', label: '… and Lyra away at the capsule, the sky with the home world in the glass', who: 'c3', from: 3400, own: true, skyFrom: 0},
    {key: 'awayNoSky', label: '… and Lyra away at the capsule, the skylight without its sky', who: 'c3', from: 3400, own: true, sky: false},
    {key: 'lyraOne', pairOf: 'lyra', who: 'c3', from: 0, own: false},
    {key: 'atlasOne', pairOf: 'atlas', who: 'c4', from: 0, own: false},
  ],
};

/** The wall screen's own cost: the same row with the screen's diagram on, and with the screen dark. */
const SCREEN_ROWS = [
  {key: 'stations', label: 'The three at their stations, live', who: null, from: 0, own: true},
  {key: 'noScreen', label: 'The three at their stations, live, the wall screen dark', who: null, from: 0, own: true, screen: false},
];

if (process.argv[1] && process.argv[1].endsWith('five-cost.mjs')) {
  const {chromium} = createRequire(import.meta.url)('playwright');
  const root = resolve(process.argv[2]), view = process.argv[3], runs = Number(process.argv[4] ?? 3), record = process.argv[5] ?? null;
  // ROWS=screen: the wall screen alone, on against dark (two rows), for the views whose picture shows it.
  const variants = process.env.ROWS === 'screen' ? SCREEN_ROWS : VARIANTS[view];
  if (!variants) throw new Error(`No rows are listed for view ${view}`);
  const server = await serve(root, {wrap: 'room-b-five-views.html'});
  const browser = await chromium.launch({args: ['--disable-frame-rate-limit', '--disable-gpu-vsync']});
  const open = async () => {
    const page = await browser.newPage({viewport: {width: 1100, height: 1000}, deviceScaleFactor: 3});
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.evaluate(v => globalThis.roomB.set({view: v, phone: '390x844', motion: 'live', pct: 100, capsule: 'stocked'}), view);
    await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
    return page;
  };
  const means = variants.map(() => []), notes = {};
  for (let run = 0; run < runs; run += 1) {
    const order = variants.map((_, i) => (i + run) % variants.length);
    for (const index of order) {
      const {key, who, from, own} = variants[index];
      const page = await open();
      // The stage alone on the screen, at its own size: the rest of the page is put out of the picture.
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('header, .controls, section:not(.live), footer')) el.style.display = 'none';
        document.querySelectorAll('.bar').forEach(el => { el.style.display = 'none'; });
      });
      const result = await page.evaluate(set => new Promise(done => {
        const api = globalThis.roomB;
        api.manual({own: set.own});
        // A row may leave the skylight's sky out, to say what the sky costs. Otherwise the sky runs on from the same
        // moment of the voyage in every row (SKY_FROM s: stars, dust, and the teal world and the double star passing),
        // or from the row's own (skyFrom: 0 is the home world at rest in the glass).
        if (set.sky === false && api.built.sky) for (const part of api.built.sky.parts ?? [api.built.sky]) part.el.style.display = 'none';
        else api.skyFrom(set.skyFrom ?? set.skyDefault);
        // A row may leave the wall screen dark, to say what its diagram costs.
        if (set.screen === false) { if (!api.built.screen) throw new Error('This view has no wall screen'); api.built.screen.el.style.display = 'none'; }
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
      }), {who, from, own, sky: variants[index].sky, skyFrom: variants[index].skyFrom, skyDefault: SKY_FROM, screen: variants[index].screen});
      means[index].push(result.mean);
      notes[key] = {drawingsHeld: result.drawingsHeld, frames: result.frames ?? 0, fromMs: result.fromMs ?? 0};
      await page.close();
    }
  }

  // Making the drawings: one walk drawing against one person mounted at a station, and the markup a visit holds.
  const page = await open();
  const making = await page.evaluate(async () => {
    const api = globalThis.roomB, out = {};
    const {mountStation} = await import('./people/room-b-views/station.mjs');
    const {mountRoomBPerson} = await import('./people/room-b-people/mount.mjs');
    const {drawEntry} = await import('./people/room-b-views/walker.mjs');
    const median = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
    // A person at a station, mounted as this view mounts them: the unit the makings are held against.
    const spec = api.built.spec, slot = api.built.P.people[0];
    const mountOne = id => (spec.accepted ? mountRoomBPerson({id, feet: slot.feet, unit: slot.u}) : mountStation({who: spec.stations[id], feet: slot.feet, unit: slot.u}));
    const mounts = [];
    for (let i = 0; i < 9; i += 1) for (const id of Object.keys(api.built.people)) { const t = performance.now(); const h = mountOne(id); mounts.push(performance.now() - t); h.dispose(); }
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
  for (const [index, variant] of variants.entries()) {
    const m = median(means[index]);
    rows.push({...variant, ms: r2(m), ratio: r2(m / base), lowest: r2(Math.min(...means[index]) / base), highest: r2(Math.max(...means[index]) / base), runs: means[index].map(r2), ...notes[variant.key]});
    console.log((variant.label ?? `${variant.pairOf}, the walker in the stage's one layer`).padEnd(100), `${m.toFixed(2).padStart(6)} ms a frame  ${(m / base).toFixed(2)} times the first  (runs: ${means[index].map(v => v.toFixed(1)).join(', ')})`);
  }
  const frameMs = base;
  const makings = {stationRatio: 1, people: Object.fromEntries(Object.entries(making.people).map(([id, p]) => [id, {...p, eachAgainstStation: r2(p.eachMs / making.stationMs), eachAgainstFrame: r2(p.eachMs / frameMs), totalAgainstFrame: r2(p.totalMs / frameMs), eachKb: Math.round(p.kb / p.drawings), kbAgainstStations: r2(p.kb / making.stationsKb)}])), stationsKb: making.stationsKb, stationAgainstFrame: r2(making.stationMs / frameMs)};
  const mostHeld = Math.max(...rows.map(r => r.drawingsHeld ?? 0));
  makings.mostHeld = mostHeld;
  for (const p of Object.values(makings.people)) p.heldAgainstStations = r2((mostHeld * p.eachKb) / making.stationsKb);
  for (const p of Object.values(makings.people)) console.log(`${p.name.padEnd(5)} ${p.drawings} of ${p.all} drawings in the frame; one takes ${p.eachAgainstStation} of mounting a person at a station, ${p.eachAgainstFrame} of a frame of the stage; all of them ${p.totalAgainstFrame} frames; a drawing ${p.eachKb} KB; at most ${mostHeld} held at once: ${p.heldAgainstStations} times the people at their stations (${making.stationsKb} KB)`);
  if (record) writeFileSync(record, JSON.stringify({skyFrom: SKY_FROM, what: `view ${view} on the page's stage at 390 by 653 and three times the pixels, the frame limit off, 180 frames of the same 3 seconds, the median of the runs`, view, runs, rows, makings}, null, 1));
}
