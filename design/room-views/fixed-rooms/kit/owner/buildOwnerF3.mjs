// The four fixed rooms' owner page, version 3 (the Lead, 29 November 2026, about 23:01 UTC). Its base is version 2 (1795983507-ccf5)
// as built and published: the same plates, layers, people, tags, fills and words, their files copied byte for byte. On it, the Motion
// builder's parts, as accepted on the check page (version 2, 1795992909-75a6): parts/fixed-room-parts.mjs (pinned by its sha256,
// read whole) mounted through the agreed hook, and img/fp/door-FP-1.png for the Private Room's door. Each room shows one state, set
// here: the Command Room and the Jail stocked and shut; the Private Room in use (its door light lit); the Hospital's four berths in
// the game's injured look. No new switches: Moving and Still stay as they are. The Lead's plain lines go into the notes. The page's
// script and words change only where listed below (EDITS, WORDS). Writes pub3/ and copies the files. Generates nothing.
// Usage: node buildOwnerF3.mjs <module sha256>
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'fs';
import { createHash } from 'crypto';
import { ROOMS, ORDER, PATHS } from './roomsOwnerF.mjs';
const DIR = PATHS.DIR, OWN = DIR + 'pub/', OUT = DIR + 'pub3/', PREP = DIR + 'parts-prep/', RB2 = DIR + '_rb2/';
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => Number(n).toLocaleString('en-GB');
const J = f => JSON.parse(readFileSync(f, 'utf8'));
// ---- the base: owner page version 2 as published holds this page whole; its 38 files are checked against the read-back below
const BASE = OWN + 'owner-fixed-rooms.html';
{ const page = readFileSync(BASE), rb = readFileSync(RB2 + 'index.html'); if (!rb.includes(page)) throw new Error('the base page is not version 2 as published'); }
const base = readFileSync(BASE, 'utf8');
// ---- the module, pinned, with the record of its two patches (as on the check page)
const MOD = PREP + 'fixed-room-parts.mjs', WANT = process.argv[2];
if (!/^[0-9a-f]{64}$/.test(WANT ?? '')) throw new Error('usage: node buildOwnerF3.mjs <the module sha256>');
if (sha(MOD) !== WANT) throw new Error(`the module is not ${WANT.slice(0, 12)}…: ${sha(MOD).slice(0, 12)}…`);
const ACCEPTED = '28c0f24e261d6fba420ae6333149ac6d8f3a4f9a0002903a5702dfa2b5d8127b';   // check page version 2, accepted by the Lead (23:01)
if (WANT !== ACCEPTED) throw new Error('the module is not the one accepted on the check page');
const PATCHES = [
  { name: 'shutter', before: '_in/fixed-room-parts-a7e4c03d.mjs', beforeSha: 'a7e4c03d771d1f34e7ee4ecbe5d961aca562190818e4955034f7d48dc607db2d', file: '_in/shutter-tone.patch', sha: '22543ced5f681562f568a5fae5434e5c203ba7ba66fab09929856785f40c2b7b', after: '852cf83d4b61be709e37a048768640e0365fde2760b197a6d959ac74e9d2b1d6' },
  { name: 'six changes', before: '_in/fixed-room-parts-852cf83d.mjs', beforeSha: '852cf83d4b61be709e37a048768640e0365fde2760b197a6d959ac74e9d2b1d6', file: '_in/six-changes.patch', sha: 'e1dfd27281f124268bad1d606357127a19cb87c94118389dbdb2ab69679ddfc5', after: ACCEPTED },
];
for (const [i, P] of PATCHES.entries()) if (sha(PREP + P.before) !== P.beforeSha || sha(PREP + P.file) !== P.sha || (i && PATCHES[i - 1].after !== P.beforeSha) || (i === PATCHES.length - 1 && WANT !== P.after)) throw new Error(`the ${P.name} patch record does not hold`);
const MODTXT = readFileSync(MOD, 'utf8'), MODVER = (MODTXT.match(/fixed-room-parts-\d+\.\d+\.\d+/) ?? ['(no version string)'])[0];
// ---- the door picture: FP-1's door box, pinned
const DOOR = J(PREP + 'fp-door-FP-1.json');
if (DOOR.from.sha256 !== 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025' || sha(PREP + 'fp-door-FP-1.png') !== DOOR.sha256) throw new Error('the door picture is not the pinned crop of FP-1');
// ---- the files: version 2's byte for byte, then the two new ones
const files = [];
const walk = d => readdirSync(OWN + d).flatMap(f => statSync(OWN + d + f).isDirectory() ? walk(d + f + '/') : [d + f]);
for (const f of [...walk('img/'), ...walk('vendor/')]) { mkdirSync(OUT + f.split('/').slice(0, -1).join('/'), { recursive: true }); copyFileSync(OWN + f, OUT + f);
  if (sha(OUT + f) !== sha(RB2 + f)) throw new Error(`${f} is not version 2's`); files.push(f); }
mkdirSync(OUT + 'parts', { recursive: true }); copyFileSync(MOD, OUT + 'parts/fixed-room-parts.mjs'); files.push('parts/fixed-room-parts.mjs');
copyFileSync(PREP + 'fp-door-FP-1.png', OUT + 'img/fp/door-FP-1.png'); files.push('img/fp/door-FP-1.png');
// ---- the parts' data: each room's id, its fitted openings as published, its pictures, its layers' names, and its one state
const OPEN = { FC: ['pub-fc/openings-fc-fitted.json', 'e28416c704b958319c6ac28924b7b32c754c5f0f2bf04cde2a57cd5cc4dc7fa7'], FH: ['pub-fh/openings-fh-fitted.json', 'eed0bd74b7219460'],
  FJ: ['pub-fj/openings-fj-fitted.json', 'f518a85a27a9be74'], FP: ['pub-fp/openings-fp-fitted.json', 'b583bd4153224891f1a678f1f56d4faba8a6738bc43f35994d6e132b1c90aae3'] };
const injured = { monitor: 'unstable', lamp: 'amber', bedLight: 'on' };
// the Lead, 23:01: the food units stocked and shut, the Private Room's door light lit, the Hospital's berths in the injured look
const STATE = { FC: { capsule: 'stocked', hatch: 0 }, FJ: { capsule: 'stocked', hatch: 0 }, FP: { light: 'busy' }, FH: { berths: { H1: injured, H2: injured, H3: injured, H4: injured } } };
const LAY = J(DIR + 'layers.json');
const PD = { module: { path: 'parts/fixed-room-parts.mjs', sha256: WANT, version: MODVER }, rooms: {} };
for (const code of ORDER) {
  const f = PATHS.SH + OPEN[code][0]; if (!sha(f).startsWith(OPEN[code][1])) throw new Error(`${code}'s fitted openings are not the published sheet's`);
  PD.rooms[code] = { id: ROOMS[code].id, openings: J(f), pictures: code === 'FP' ? { door: { href: 'img/fp/door-FP-1.png', box: DOOR.box } } : {},
    layerNames: Object.fromEntries(Object.entries(LAY.rooms[code].layers).map(([slug, l]) => [slug, l.name])), state: STATE[code] };
}
// ---- the page's script: version 2's, with these changes and nothing else
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error('no ' + a); const j = s.indexOf(b, i + a.length); return [i + a.length, j]; };
const [a0, a1] = between(base, '<script type="module">', '</script>');
const APP0 = base.slice(a0, a1);
const EDITS = [
  // the room scene module whole, as the parts take it; the parts loaded once, their failure leaving the page's own fills
  [`import { ambientLayer, settleAmbient } from './vendor/design/phone-ui/components/room-scene/ambient.mjs';`,
   `import * as ambient from './vendor/design/phone-ui/components/room-scene/ambient.mjs';
const { ambientLayer, settleAmbient } = ambient;
const PD = JSON.parse(document.getElementById('parts-data').textContent);
let PARTS = null, partsError = null, mounted = null, slots = {};
try { PARTS = await import('./parts/fixed-room-parts.mjs'); if (typeof PARTS.mountFixedRoomParts !== 'function') throw new Error('the module has no mountFixedRoomParts'); } catch (e) { PARTS = null; partsError = String((e && e.message) || e); }
// a slot the parts draw in: an empty <g> in painting pixels, laid exactly over the plate, at this point of the room's order
function slot(name, M) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('class', 'slot'); s.setAttribute('viewBox', '0 0 1024 1536'); s.setAttribute('preserveAspectRatio', 'none'); s.dataset.slot = name;
  Object.assign(s.style, { position: 'absolute', left: (+M.left).toFixed(2) + 'px', top: (+M.top).toFixed(2) + 'px', width: (1024 / M.k).toFixed(2) + 'px', height: (1536 / M.k).toFixed(2) + 'px', overflow: 'visible', pointerEvents: 'none' });
  const g = document.createElementNS(ns, 'g'); s.appendChild(g); stage.appendChild(s); slots[name] = g; }`],
  // the parts go before the stage is emptied
  [`stage.style.width = px(P.W); stage.style.height = px(P.SH); stage.innerHTML = '';`,
   `if (mounted) { try { mounted.dispose(); } catch (e) { partsError = 'dispose: ' + ((e && e.message) || e); } mounted = null; }
  slots = {};
  stage.style.width = px(P.W); stage.style.height = px(P.SH); stage.innerHTML = '';`],
  // the slots: just above the plate; directly above each lifted piece's layer; above the room
  [`img(R.plate.file, { left: M.left, top: M.top, width: 1024 / M.k, height: 1536 / M.k }, 'plate');`,
   `img(R.plate.file, { left: M.left, top: M.top, width: 1024 / M.k, height: 1536 / M.k }, 'plate');
  if (all) slot('plate', M);`],
  [`}, 'layer').dataset.layer = id; }`,
   `}, 'layer').dataset.layer = id; slot(PD.rooms[state.room].layerNames[id], M); }`],
  // the parts mounted with the room's one state; the page's own fill steps aside under each part
  [`  if (all) {
    settleAmbient(stage,`,
   `  if (all) slot('top', M);
  if (all && PARTS) { const C = PD.rooms[state.room];
    try {
      mounted = PARTS.mountFixedRoomParts({ room: C.id, openings: C.openings, layerFor: n => slots[n] ?? null,
        pictureFor: n => (n === 'plate' ? { href: R.plate.file, box: [0, 0, 1024, 1536] } : C.pictures[n] ?? null), ambient, state: JSON.parse(JSON.stringify(C.state)),
        lighting: 'lit', clock: { now: () => Date.now() }, reducedMotion: reduced || state.motion === 'still' });
      const covers = new Set(mounted.covers ?? []);
      for (const el of stage.querySelectorAll('[data-fill]')) if (covers.has(el.dataset.fill)) el.style.display = 'none';
    } catch (e) { partsError = 'mount: ' + ((e && e.message) || e); mounted = null; } }
  if (all) {
    settleAmbient(stage,`],
  // for checking: what the parts drew
  [`window.fixedRooms = { set(p) {`, `window.fixedRooms = { parts: () => ({ loaded: !!PARTS, error: partsError, covers: mounted ? [...(mounted.covers ?? [])] : null, slots: Object.keys(slots), mounted: !!mounted }), set(p) {`],
];
let APP = APP0;
for (const [a, b] of EDITS) { const n = APP.split(a).length - 1; if (n !== 1) throw new Error(`version 2's script has ${n} of: ${a.slice(0, 80)}`); APP = APP.replace(a, () => b); }
// ---- the words: the Lead's plain lines, and the team's details of the parts
const roundRow = (base.match(/<tr><td><code>img\/fp\/layer-round-table\.png<\/code>.*?<\/tr>/) ?? [null])[0];
if (!roundRow) throw new Error('no round table row in the files table');
const doorRow = `<tr><td><code>img/fp/door-FP-1.png</code><div class="dim">Private Room: the door whole, FP-1’s door box [${DOOR.box.join(', ')}], for the parts’ door; AI-generated (a crop of an AI-generated picture)</div></td><td class="n">${num(statSync(OUT + 'img/fp/door-FP-1.png').size)}</td><td class="h"><code>${sha(OUT + 'img/fp/door-FP-1.png')}</code></td></tr>`;
const partsSection = `<section id="parts">
    <h2>The Motion builder’s parts</h2>
    <p><code>${esc(PD.module.path)}</code>, ${esc(MODVER)}: ${num(Buffer.byteLength(MODTXT))} bytes, sha256 <code>${WANT}</code>, the file accepted on the check page (version 2, 1795992909-75a6). It is the file of ${num(statSync(PREP + PATCHES[0].before).size)} bytes, sha256 <code>${PATCHES[0].beforeSha}</code>, with the Motion builder’s two patches applied in turn: the shutter (sha256 <code>${PATCHES[0].sha}</code>) and the six changes (sha256 <code>${PATCHES[1].sha}</code>). Read whole before it was published, the patches too. It imports nothing and fetches nothing; it reads the plate’s own pixels for the Jail’s caged lamp and for the metal round each food unit’s lens.</p>
    <p>It is mounted through the agreed hook, <code>mountFixedRoomParts({room, openings, layerFor, pictureFor, ambient, state, lighting, clock, reducedMotion})</code>: <code>layerFor</code> gives an empty group in painting pixels, <code>plate</code> just above the plate, a lifted piece’s name directly above its layer, <code>top</code> above the room; <code>pictureFor</code> gives <code>plate</code>, and in the Private Room <code>door</code>, <code>img/fp/door-FP-1.png</code>; <code>ambient</code> is the room scene module the page already loads; <code>lighting</code> is <code>lit</code>; <code>reducedMotion</code> is true under Reduce motion and with Still chosen. The parts draw over every opening the page’s own code fills (described below), and the page hides its own fill under each; the page’s fills come back only if the parts cannot load. Each change of room, viewer, phone, text size, Show or motion mounts them again.</p>
    <p>Each room shows one state, which this page sets: the game does not drive it yet. The Command Room and the Jail: <code>{capsule: 'stocked', hatch: 0}</code>, the food lamp lit and the hatch shut. The Private Room: <code>{light: 'busy'}</code>, its door light lit. The Hospital: each berth <code>{monitor: 'unstable', lamp: 'amber', bedLight: 'on'}</code>, the game’s look for an injured patient, with no plate marks.</p>
  </section>
  `;
const WORDS = [
  // the Lead's lines, under "What is painted, and what is code"
  [`the chart table in front of Atlas, and each patient’s blanket.</p></div>`,
   `the chart table in front of Atlas, and each patient’s blanket.</p><p>The screens, lights, food lamps and doors are now drawn and moving. The food lamps show ‘food on board’: the page sets that here, because the game doesn’t drive it yet. The Hospital’s monitors and lamps show the game’s look for an injured patient.</p></div>`],
  // "Still to come", as the Lead wrote it
  [`<div><p><b>Still to come.</b> The people are stand-ins in the plan’s poses, each labelled so in the team’s details. The people moving and lit, the doors opening, the drone, the food capsule’s and the ration hatch’s visits, and the Captain console’s inset come with the Motion builder’s work. The monitors, status lamps and door lights are the game’s to set: they are shown here in one plain state. Where a name tag lies over a monitor, a window or the hatch, the room scene’s next version keeps it clear; the readout under the room says where. To see a painting alone, choose Room only under Show.</p></div>`,
   `<div><p><b>Still to come.</b> The people are stand-ins in the plan’s poses. Their moves, the drone, the visits to the food units and the Captain console’s inset come next.</p></div>`],
  // the team's details: this version, the parts, the door picture and the limit that changed
  [`owner page · test page · version 1 · 29 November 2026`, `owner page · test page · version 3 · 29 November 2026`],
  [`<section id="sources">`, partsSection + `<section id="sources">`],
  [roundRow, roundRow + doorRow],
  [`<li>The game’s states: the monitors, status lamps and door lights are shown in one state; lights out is not shown.</li>`,
   `<li>The game’s states: each room shows one state, which this page sets (the food units stocked and shut, the Private Room in use, the Hospital’s patients injured); the game does not drive them yet, and lights out is not shown.</li>`],
];
let html = base.slice(0, a0) + APP + base.slice(a1);
for (const [a, b] of WORDS) { const n = html.split(a).length - 1; if (n !== 1) throw new Error(`version 2's page has ${n} of: ${a.slice(0, 80)}`); html = html.replace(a, () => b); }
// the parts' data, beside the rooms' data
const dataTag = '<script type="application/json" id="rooms-data">';
if (html.split(dataTag).length !== 2) throw new Error('no rooms data');
html = html.replace(dataTag, () => `<script type="application/json" id="parts-data">${JSON.stringify(PD).replace(/</g, '\\u003c')}</script>\n` + dataTag);
writeFileSync(OUT + 'owner-fixed-rooms.html', html);
console.log('owner-fixed-rooms.html', html.length, 'chars | files', files.length, '| module', MODVER, WANT.slice(0, 12), '| edits', EDITS.length, '| words', WORDS.length);
