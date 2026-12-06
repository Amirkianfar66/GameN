#!/usr/bin/env node
// The room people's reach (design/phone-ui/components/room-people, roomPeopleReach), measured and checked.
//
// Room B is drawn by this module today, so its reach is measured: preview/reach.mjs mounts the module in a browser
// (Desktop Chromium, headless) at 390 × 844, 402 × 742 and 430 × 932, with the scene's own frame for each, puts each of
// the nine characters at each place, samples the idle cycle and finds every painted pixel at 3 device pixels a CSS
// pixel. Each place's measured box, clipped to the plate, must lie inside its roomPeopleReach box.
//
// Room A is drawn by the module from 0.2.0, so its reach is measured the same way, with the places and frames of
// Room A's scene files (the scene's people at each phone: feet and unit, and the stage's slice of the plate), read from
// --room-a=<design/room-views/room-a of #335>. The bound it replaces, each place's layer square (300 units across,
// centred on the feet, 273 units above them) with 110 units below the feet, is still checked to hold in both rooms.
//
// It writes design/phone-ui/components/room-people/review/reach.json: the module file's sha256, what was measured,
// the table, Room A's inputs, and each check.
//   node design/tools/room-people-reach.mjs --room-a=<folder> [--propose]
// --propose prints the Room B boxes the measure supports (outward to whole pixels, then 2 px) and Room A's by the rule.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { paintedView } from '../phone-ui/components/room-scene/painted.mjs';
import { ROOM_VIEWS_RELEASE } from '../phone-ui/components/room-scene/room-views-room-b.mjs';
import { ROOM_PEOPLE_VERSION, roomPeopleReach } from '../phone-ui/components/room-people/room-people.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/room-people');
const VIEWS = ['A', 'B', 'C', 'D', 'E'];
const PLATE = [0, 0, 1024, 1536];
const sha256 = data => createHash('sha256').update(data).digest('hex');
const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const clip = b => [Math.max(PLATE[0], b[0]), Math.max(PLATE[1], b[1]), Math.min(PLATE[2], b[2]), Math.min(PLATE[3], b[3])];
const inside = (m, b) => m[0] >= b[0] && m[1] >= b[1] && m[2] <= b[2] && m[3] <= b[3];
const r2 = n => Math.round(n * 100) / 100;

/** The bound for a place not yet drawn: its layer square, and 110 units below the feet; whole pixels, outward. */
export const reachRule = (feet, unit) => clip([Math.floor(feet[0] - 150 * unit), Math.floor(feet[1] - 273 * unit), Math.ceil(feet[0] + 150 * unit), Math.ceil(feet[1] + 110 * unit)]);

// Room A's places, from the scene's own files: at each phone, the person's feet and unit on the stage, back on the plate.
const roomADir = arg('room-a');
if (!roomADir) { console.error('usage: node design/tools/room-people-reach.mjs --room-a=<design/room-views/room-a of #335> [--propose]'); process.exit(2); }
const SCENE_FILES = { A: 'view-a/data/scene.json', B: 'view-b/data/scene-B.json', C: 'view-c/data/scene-C.json', D: 'view-d/data/scene-D.json', E: 'view-e/data/scene-E.json' };
const roomA = { rule: 'measured as Room B is, with the places and frames of Room A\'s scene files; the bound it replaces (each place\'s layer square, 300 units across centred on the feet and 273 units above them, with 110 units below the feet) still holds', files: {}, views: {} };
const scenesA = {};
for (const view of VIEWS) {
  const file = join(roomADir, SCENE_FILES[view]), bytes = readFileSync(file), scene = JSON.parse(bytes);
  roomA.files[view] = { file: `design/room-views/room-a/${SCENE_FILES[view]}`, sha256: sha256(bytes), plate: scene.plate?.name ?? null };
  const places = {};
  for (const [size, phone] of Object.entries(scene.phones)) for (const p of phone.people) {
    const k = phone.k, { x0, y0 } = phone.slice;
    const entry = (places[p.id] ??= { name: p.name, pose: p.pose, at: {} });
    entry.at[size] = { feet: [r2(x0 + p.feet[0] * k), r2(y0 + p.feet[1] * k)], unit: Math.round(p.u * k * 1e4) / 1e4, sceneBox: [p.box[0], p.box[1], p.box[2], p.box[3]].map((v, i) => r2((i % 2 ? y0 : x0) + v * k)) };
    // The module's frame for this phone: the stage is the plate's slice from (x0, y0), k plate pixels a stage pixel.
    const s = ((scenesA[view] ??= {})[size] ??= { frame: { k: 1 / k, tx: -x0 / k, ty: -y0 / k }, places: {} });
    s.places[p.id] = { pose: p.pose, feet: entry.at[size].feet, unit: entry.at[size].unit };
  }
  for (const entry of Object.values(places)) {
    let box = null;
    for (const { feet, unit } of Object.values(entry.at)) { const b = reachRule(feet, unit); box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b; }
    entry.rule = box;
  }
  roomA.views[view] = places;
}

// Room B, measured in the browser.
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
// One page for each room, phone and view, a few side by side; each page is closed once its view is measured, so
// a page's memory never holds more than one view's drawing (Room A's 113 moments a view are many layers).
const PAGES_AT_ONCE = 3;
const PAGE = `<!doctype html><meta charset="utf-8"><title>reach</title><body style="margin:0"><div id="stage"></div><script type="module">
import { measureRoomPeopleReach } from '/design/phone-ui/components/room-people/preview/reach.mjs';
window.reachStart = (room, size, view, scenes) => measureRoomPeopleReach(document.getElementById('stage'), { room, sizes: [size], views: [view], scenes, onProgress: m => console.log('progress ' + room + ' ' + m) })
  .then(r => { window.reachResult = r; window.reachDone = true; }, e => { window.reachError = String(e && e.stack || e); });
window.reachReady = true;
</script>`;
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path === '/__reach.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(PAGE); return; }
  const file = join(REPO, path);
  if (!file.startsWith(REPO) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
const problems = [];
const runs = ['room-b', 'room-a'].flatMap(room => ['390x844', '402x742', '430x932'].flatMap(size => VIEWS.map(view => ({ room, size, view }))));
async function measureOne({ room, size, view }) {
  const page = await browser.newPage({ viewport: { width: 800, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); else if (m.text().startsWith('progress ') && /\s9\/9$/.test(m.text())) console.log(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/__reach.html`);
  await page.waitForFunction(() => window.reachReady, null, { timeout: 60000 });
  await page.evaluate(([r, s, v, sc]) => window.reachStart(r, s, v, sc), [room, size, view, room === 'room-a' ? scenesA : null]);
  await page.waitForFunction(() => window.reachDone || window.reachError, null, { timeout: 3600000, polling: 1000 });
  const result = await page.evaluate(() => (window.reachError ? { error: window.reachError } : window.reachResult));
  await page.close();
  return result;
}
const results = new Array(runs.length);
let next = 0;
await Promise.all(Array.from({ length: PAGES_AT_ONCE }, async () => { while (next < runs.length) { const i = next++; results[i] = await measureOne(runs[i]); } }));
await browser.close();
server.close();
const failed = results.find(p => p.error);
if (failed || problems.length) { console.error('the measure failed:', failed?.error ?? '', problems.slice(0, 5).join(' | ')); process.exit(1); }
const unionOf = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice());
function merge(parts) {
  const all = { ...parts[0], sizes: {}, layers: 0, edges: [], injuredAsHealthy: true, views: {} };
  for (const part of parts) {
    if (part.module !== parts[0].module) { console.error('the pages measured different modules'); process.exit(1); }
    Object.assign(all.sizes, part.sizes); all.layers += part.layers; all.edges.push(...part.edges);
    all.injuredAsHealthy &&= part.injuredAsHealthy;
    for (const [view, places] of Object.entries(part.views)) for (const [place, boxes] of Object.entries(places)) {
      const entry = ((all.views[view] ??= {})[place] ??= {});
      for (const [size, box] of Object.entries(boxes)) entry[size] = size === 'union' ? unionOf(entry.union, box) : box;
    }
  }
  return all;
}
const measured = merge(results.filter((r, i) => runs[i].room === 'room-b'));
const measuredA = merge(results.filter((r, i) => runs[i].room === 'room-a'));

// The checks.
const checks = [], fail = [];
const check = (ok, what) => { checks.push({ ok, what }); if (!ok) fail.push(what); };
for (const [room, m] of [['room-b', measured], ['room-a', measuredA]]) {
  check(m.module === ROOM_PEOPLE_VERSION && m.room === room, `${room}: the pages measured ${ROOM_PEOPLE_VERSION}`);
  check(m.edges.length === 0, `${room}: no painted pixel reaches the window's edge (${m.edges.length})`);
  check(m.injuredAsHealthy, `${room}: Injured stands as Healthy, the same markup in every layer`);
}
const proposed = { 'room-a': {}, 'room-b': {} };
for (const view of VIEWS) {
  const places = paintedView('room-b', ROOM_VIEWS_RELEASE, view).places, drawn = Object.keys(places).sort();
  check(JSON.stringify(Object.keys(measured.views[view] ?? {}).sort()) === JSON.stringify(drawn), `room-b ${view}: something is painted at each place the view draws, and nowhere else`);
  proposed['room-b'][view] = {};
  for (const place of ['B1', 'B2', 'B3', 'B4', 'B5']) {
    const reach = roomPeopleReach('room-b', view, place);
    if (!drawn.includes(place)) { check(reach === null, `room-b ${view} ${place}: not drawn, so null`); continue; }
    const m = clip(measured.views[view][place].union);
    proposed['room-b'][view][place] = clip([Math.floor(m[0]) - 2, Math.floor(m[1]) - 2, Math.ceil(m[2]) + 2, Math.ceil(m[3]) + 2]);
    const p = places[place];
    check(inside(m, reachRule(p.feet, p.unit)), `room-b ${view} ${place}: the rule Room A's boxes follow holds where the module draws`);
    if (!reach) { check(false, `room-b ${view} ${place}: a reach`); continue; }
    check(reach.version === ROOM_PEOPLE_VERSION, `room-b ${view} ${place}: the version`);
    for (const size of Object.keys(measured.sizes)) check(inside(clip(measured.views[view][place][size]), reach.box), `room-b ${view} ${place} at ${size}: every painted pixel inside the box`);
  }
}
for (const view of VIEWS) {
  proposed['room-a'][view] = {};
  const drawn = Object.keys(roomA.views[view]).sort();
  check(JSON.stringify(Object.keys(measuredA.views[view] ?? {}).sort()) === JSON.stringify(drawn), `room-a ${view}: something is painted at each place the view draws, and nowhere else`);
  for (const place of ['A1', 'A2', 'A3', 'A4', 'A5']) {
    const entry = roomA.views[view][place], reach = roomPeopleReach('room-a', view, place);
    if (!entry) { check(reach === null, `room-a ${view} ${place}: not in the view, so null`); continue; }
    const m = clip(measuredA.views[view][place].union);
    proposed['room-a'][view][place] = clip([Math.floor(m[0]) - 2, Math.floor(m[1]) - 2, Math.ceil(m[2]) + 2, Math.ceil(m[3]) + 2]);
    check(inside(m, entry.rule), `room-a ${view} ${place}: inside the bound it replaces`);
    if (!reach) { check(false, `room-a ${view} ${place}: a reach`); continue; }
    check(reach.version === ROOM_PEOPLE_VERSION, `room-a ${view} ${place}: the version`);
    for (const size of Object.keys(measuredA.sizes)) check(inside(clip(measuredA.views[view][place][size]), reach.box), `room-a ${view} ${place} at ${size}: every painted pixel inside the box`);
    entry.measured = Object.fromEntries(Object.entries(measuredA.views[view][place]).map(([s, b]) => [s, b.map(r2)]));
  }
}
if (process.argv.includes('--propose')) console.log(JSON.stringify(proposed));

const round = b => b.map(r2);
const record = {
  tool: 'design/tools/room-people-reach.mjs',
  component: 'design/phone-ui/components/room-people',
  module: ROOM_PEOPLE_VERSION,
  moduleFile: { file: 'design/phone-ui/components/room-people/room-people.mjs', sha256: sha256(readFileSync(join(COMPONENT, 'room-people.mjs'))) },
  environment: 'Desktop Chromium (headless). Each layer drawn again on a canvas at 3 device pixels a CSS pixel, at each phone\'s own frame. Not a phone, not Safari.',
  measure: { rooms: ['room-b', 'room-a'], sizes: measured.sizes, dpr: measured.dpr, characters: measured.characters, times: { 'room-b': measured.times, 'room-a': measuredA.times }, timesMs: { 'room-b': measured.timesMs, 'room-a': measuredA.timesMs }, layers: measured.layers + measuredA.layers, layersByRoom: { 'room-b': measured.layers, 'room-a': measuredA.layers }, edges: measured.edges.length + measuredA.edges.length, injuredAsHealthy: measured.injuredAsHealthy && measuredA.injuredAsHealthy },
  roomB: Object.fromEntries(Object.entries(measured.views).map(([view, places]) => [view, Object.fromEntries(Object.entries(places).map(([place, sizes]) => [place, Object.fromEntries(Object.entries(sizes).map(([s, b]) => [s, round(b)]))]))])),
  roomA,
  table: Object.fromEntries(['room-a', 'room-b'].map(room => [room, Object.fromEntries(VIEWS.map(view => [view, Object.fromEntries((room === 'room-a' ? ['A1', 'A2', 'A3', 'A4', 'A5'] : ['B1', 'B2', 'B3', 'B4', 'B5']).map(place => [place, roomPeopleReach(room, view, place)?.box ?? null]).filter(([, b]) => b))]))])),
  checks: { passed: checks.filter(c => c.ok).length, of: checks.length, failed: fail },
};
if (!process.argv.includes('--propose') || fail.length === 0) writeFileSync(join(COMPONENT, 'review/reach.json'), JSON.stringify(record, null, 1) + '\n');
console.log(`${checks.length - fail.length} of ${checks.length} checks; ${measured.layers + measuredA.layers} layers measured (Room B ${measured.layers}, Room A ${measuredA.layers}); ${measured.edges.length + measuredA.edges.length} at the window's edge`);
for (const f of fail.slice(0, 20)) console.log('FAILED', f);
process.exit(fail.length ? 1 : 0);
