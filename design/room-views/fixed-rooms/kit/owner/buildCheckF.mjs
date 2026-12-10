// The fixed rooms' parts check page (the Lead, 29 November 2026, about 21:34 UTC): a page for the Lead's review only, not the owner
// page. Its base is the owner page, version 2 (1795983507-ccf5), as built: the same plates, layers, people, tags and fills, their files
// copied byte for byte, and its page's data, styles and script taken from that page and changed only where listed below (EDITS). On
// it, the Motion builder's parts (parts/fixed-room-parts.mjs, read whole first and pinned by its sha256) are mounted through the hook
// agreed on 29 November: mountFixedRoomParts({room, openings, layerFor, pictureFor, ambient, state, lighting, clock, reducedMotion}).
// - layerFor(name): an empty <g> in painting pixels (0 0 1024 1536): 'plate' just above the plate, under every lifted piece and
//   person; a lifted piece's name directly above that piece's layer; 'top' above the room, under the tags and controls.
// - pictureFor(name): 'plate' in every room, and in the Private Room 'door', FP-1's door box [434, 652, 589, 943] (pinned by FP-1's
//   sha256 and its own).
// - ambient: the room scene module's namespace (the page's read-only copy). clock.now(): Date.now(). lighting: 'lit', or 'dark' with
//   the page's stand-in room-wide dark. reducedMotion: under Reduce motion, or with Still chosen.
// - The page's fills step aside by name (data-fill) for what the parts cover, and come back when the parts are disposed.
// Writes check/pub/fixed-rooms-parts-check.html and copies the files. Generates nothing. Usage: node buildCheckF.mjs <module sha256>
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, statSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { ROOMS, ORDER, PATHS } from './roomsOwnerF.mjs';
// --stub <file>: a test of the page's mechanics with a stand-in module, written to check/_stubpub/ (never published)
const STUB = process.argv[2] === '--stub' ? process.argv[3] : null;
const DIR = PATHS.DIR, OWN = DIR + 'pub/', OUT = DIR + (STUB ? 'check/_stubpub/' : 'check/pub/'), PREP = DIR + 'parts-prep/';
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex'), shaS = s => createHash('sha256').update(s).digest('hex');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => Number(n).toLocaleString('en-GB');
const J = f => JSON.parse(readFileSync(f, 'utf8'));
// ---- the base: owner page version 2, as built (its page sha256, and its 38 files as read back from the published version)
const BASE = OWN + 'owner-fixed-rooms.html';   // checked below: version 2 as published holds this page whole
const RB2 = DIR + '_rb2/';
{ const page = readFileSync(BASE), rb = readFileSync(RB2 + 'index.html'); if (!rb.includes(page)) throw new Error('the base page is not version 2 as published'); }
const base = readFileSync(BASE, 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error('no ' + a); const j = s.indexOf(b, i + a.length); return s.slice(i + a.length, j); };
const CSS0 = between(base, '<style>', '</style>'), DATA0 = between(base, '<script type="application/json" id="rooms-data">', '</script>'), APP0 = between(base, '<script type="module">', '</script>');
// ---- the module, pinned
const MOD = STUB ?? PREP + 'fixed-room-parts.mjs', WANT = STUB ? sha(STUB) : process.argv[2];
if (!/^[0-9a-f]{64}$/.test(WANT ?? '')) throw new Error('usage: node buildCheckF.mjs <the module sha256> | --stub <file>');
if (sha(MOD) !== WANT) throw new Error(`the module is not ${WANT.slice(0, 12)}…: ${sha(MOD).slice(0, 12)}…`);
// the Motion builder's two patches, in turn: the shutter (the Lead, about 21:51) and the six changes (the Lead, 22:09). Each file
// before a patch, and each patch, pinned; the module is the last one's result.
const PATCHES = STUB ? [] : [
  { name: 'shutter', what: 'the shutter of a capsule that is not known takes the tone of the painted metal round its lens, read from the plate', before: PREP + '_in/fixed-room-parts-a7e4c03d.mjs', beforeSha: 'a7e4c03d771d1f34e7ee4ecbe5d961aca562190818e4955034f7d48dc607db2d', file: PREP + '_in/shutter-tone.patch', sha: '22543ced5f681562f568a5fae5434e5c203ba7ba66fab09929856785f40c2b7b', after: '852cf83d4b61be709e37a048768640e0365fde2760b197a6d959ac74e9d2b1d6' },
  { name: 'six changes', what: 'no dust over an open doorway; the Private Room’s doorway is the Jail’s corridor, at this view’s horizon; lights out, the wall panel’s and the keypad’s unlit keys are drawn, dimmed; a status lamp that is off draws nothing; set(state) replaces the state before; the Command Room’s open hatch has no pale line beside it', before: PREP + '_in/fixed-room-parts-852cf83d.mjs', beforeSha: '852cf83d4b61be709e37a048768640e0365fde2760b197a6d959ac74e9d2b1d6', file: PREP + '_in/six-changes.patch', sha: 'e1dfd27281f124268bad1d606357127a19cb87c94118389dbdb2ab69679ddfc5', after: '28c0f24e261d6fba420ae6333149ac6d8f3a4f9a0002903a5702dfa2b5d8127b' },
];
for (const [i, P] of PATCHES.entries()) if (sha(P.before) !== P.beforeSha || sha(P.file) !== P.sha || (i ? PATCHES[i - 1].after !== P.beforeSha : false) || (i === PATCHES.length - 1 && WANT !== P.after)) throw new Error(`the ${P.name} patch record does not hold`);
const PATCH = PATCHES[0] ?? null;
const MODTXT = readFileSync(MOD, 'utf8'), MODVER = (MODTXT.match(/fixed-room-parts-\d+\.\d+\.\d+/) ?? ['(no version string)'])[0];
// ---- the door picture: FP-1's door box, pinned
const DOOR = J(PREP + 'fp-door-FP-1.json');
if (DOOR.from.sha256 !== 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025' || sha(PREP + 'fp-door-FP-1.png') !== DOOR.sha256) throw new Error('the door picture is not the pinned crop of FP-1');
// ---- copy the base's files byte for byte, then the two new ones
const files = [];
const walk = d => readdirSync(OWN + d).flatMap(f => statSync(OWN + d + f).isDirectory() ? walk(d + f + '/') : [d + f]);
for (const f of [...walk('img/'), ...walk('vendor/')]) { mkdirSync(OUT + f.split('/').slice(0, -1).join('/'), { recursive: true }); copyFileSync(OWN + f, OUT + f);
  if (sha(OUT + f) !== sha(RB2 + f)) throw new Error(`${f} is not version 2's`); files.push(f); }
mkdirSync(OUT + 'parts', { recursive: true }); copyFileSync(MOD, OUT + 'parts/fixed-room-parts.mjs'); files.push('parts/fixed-room-parts.mjs');
copyFileSync(PREP + 'fp-door-FP-1.png', OUT + 'img/fp/door-FP-1.png'); files.push('img/fp/door-FP-1.png');
// ---- the check data: each room's id, its fitted openings as published, its pictures, its layers' names, and the states to show
const OPEN = { FC: ['pub-fc/openings-fc-fitted.json', 'sheet FC version 6 (1795980512-58a3)'], FH: ['pub-fh/openings-fh-fitted.json', 'sheet FH version 1.3 (1795956104-248b)'],
  FJ: ['pub-fj/openings-fj-fitted.json', 'sheet FJ version 1.3 (1795956780-06a9)'], FP: ['pub-fp/openings-fp-fitted.json', 'sheet FP version 5 (1795978845-f619)'] };
const PUBSHA = { FC: 'e28416c704b958319c6ac28924b7b32c754c5f0f2bf04cde2a57cd5cc4dc7fa7', FH: 'eed0bd74b7219460', FJ: 'f518a85a27a9be74', FP: 'b583bd4153224891f1a678f1f56d4faba8a6738bc43f35994d6e132b1c90aae3' };
const LAY = J(DIR + 'layers.json');
const injured = { monitor: 'unstable', lamp: 'amber', bedLight: 'on' };
// The owner page's own state first: the Lead's {capsule: 'stocked', hatch: 0} in the Command Room and the Jail; in the Private Room
// the door light lit (in use); in the Hospital every berth in the game's injured look, as its tags say (the Lead, 22:09: the unstable
// trace, the amber lamp, the bed light on, no plate marks). Then the Motion builder's section 9 states, word for word. Then the page's
// own timed states: section 9 gives doors and hatches as numbers, which the parts put at once; 'open' and 'shut' move them in their
// own time, so set()'s timed moves can be seen.
const STATES = {
  FP: [['As on the owner page', { light: 'busy' }], ['rest', {}], ['in use', { light: 'busy' }], ['door 1 of 3', { door: 1 / 3 }], ['door 2 of 3', { door: 2 / 3 }], ['door open', { door: 1 }],
    ['door opens (timed)', { door: 'open' }], ['door shuts (timed)', { door: 'shut' }]],
  FC: [['As on the owner page', { capsule: 'stocked', hatch: 0 }], ['no fact', {}], ['stocked', { capsule: 'stocked' }], ['empty', { capsule: 'empty' }], ['not known', { capsule: 'unknown' }],
    ['open, a portion', { capsule: 'stocked', hatch: 1, portion: true }], ['half open', { capsule: 'stocked', hatch: 0.5, portion: true }], ['open, the wrapper', { capsule: 'stocked', hatch: 1, wrapper: true }], ['open, empty', { capsule: 'empty', hatch: 1 }],
    ['hatch opens (timed)', { capsule: 'stocked', hatch: 'open', portion: true }], ['hatch shuts (timed)', { capsule: 'stocked', hatch: 'shut', portion: true }]],
  FJ: [['As on the owner page', { capsule: 'stocked', hatch: 0 }], ['rest', {}], ['green, shut', { lamp: 'green', keypad: 'green' }], ['green, half open', { lamp: 'green', keypad: 'green', door: 0.5 }], ['green, open', { lamp: 'green', keypad: 'green', door: 1 }],
    ['red', { lamp: 'red', keypad: 'red' }], ['red, keypad amber', { lamp: 'red', keypad: 'amber' }], ['amber', { lamp: 'amber', keypad: 'amber' }], ['hatch stocked', { capsule: 'stocked' }], ['hatch open, a portion', { capsule: 'stocked', hatch: 1, portion: true }], ['hatch not known', { capsule: 'unknown' }],
    ['door opens (timed)', { lamp: 'green', keypad: 'green', door: 'open' }], ['door shuts (timed)', { lamp: 'green', keypad: 'green', door: 'shut' }],
    ['hatch opens (timed)', { capsule: 'stocked', hatch: 'open', portion: true }], ['hatch shuts (timed)', { capsule: 'stocked', hatch: 'shut', portion: true }]],
  FH: [['As on the owner page', { berths: { H1: injured, H2: injured, H3: injured, H4: injured } }], ['rest', {}],
    ['patients', { berths: { H1: { monitor: 'unstable', lamp: 'amber', bedLight: 'on', tag: { tone: 'next' } }, H2: { monitor: 'unstable', lamp: 'red', bedLight: 'on', tag: { tone: 'current' } }, H3: { monitor: 'stable', lamp: 'calm', bedLight: 'on', tag: { tone: 'none' } }, H4: { monitor: 'flat', lamp: 'off', bedLight: 'off' } } }],
    ['more traces', { berths: { H1: { monitor: 'boot', lamp: 'amber', bedLight: 'on', tag: { tone: 'current' }, detention: true }, H2: { monitor: 'slowing', lamp: 'red', bedLight: 'on', tag: { tone: 'next' }, detention: true }, H3: { monitor: 'unstable', lamp: 'amber', bedLight: 'on', tag: { tone: 'current' } }, H4: { monitor: 'stable', lamp: 'calm', bedLight: 'on', tag: { tone: 'none' }, detention: true } } }],
    ['plates', { berths: { H1: { monitor: 'off', lamp: 'off', bedLight: 'on', detention: true }, H2: { monitor: 'stable', lamp: 'calm', bedLight: 'on', tag: { tone: 'none' } }, H3: { monitor: 'unstable', lamp: 'red', bedLight: 'on', tag: { tone: 'next' }, detention: true }, H4: { monitor: 'unstable', lamp: 'amber', bedLight: 'on', tag: { tone: 'current' }, detention: true } } }]],
};
const CHECK = { module: { path: 'parts/fixed-room-parts.mjs', sha256: WANT, version: MODVER }, rooms: {} };
for (const code of ORDER) {
  const f = PATHS.SH + OPEN[code][0], s = sha(f); if (!s.startsWith(PUBSHA[code])) throw new Error(`${code}'s fitted openings are not the published sheet's`);
  CHECK.rooms[code] = { id: ROOMS[code].id, openings: J(f), openingsSource: { file: OPEN[code][0].split('/').pop(), sheet: OPEN[code][1], sha256: s },
    pictures: code === 'FP' ? { door: { href: 'img/fp/door-FP-1.png', box: DOOR.box } } : {},
    layerNames: Object.fromEntries(Object.entries(LAY.rooms[code].layers).map(([slug, l]) => [slug, l.name])),
    states: STATES[code].map(([label, st], i) => ({ key: String(i), label, state: st })) };
}
// ---- the page's script: the owner page's, with these changes and nothing else
const EDITS = [
  // the room scene module whole, as the parts take it; the parts loaded once, their failure leaving the page's fills
  [`import { ambientLayer, settleAmbient } from './vendor/design/phone-ui/components/room-scene/ambient.mjs';`,
   `import * as ambient from './vendor/design/phone-ui/components/room-scene/ambient.mjs';
const { ambientLayer, settleAmbient } = ambient;
const CHECK = JSON.parse(document.getElementById('check-data').textContent);
let PARTS = null, partsError = null, mounted = null, mountedKey = null, mountCount = 0, reuse = false, slots = {}, slotEls = {};
try { PARTS = await import('./parts/fixed-room-parts.mjs'); if (typeof PARTS.mountFixedRoomParts !== 'function') throw new Error('the module has no mountFixedRoomParts'); } catch (e) { PARTS = null; partsError = String((e && e.message) || e); }
// a slot the parts draw in: an empty <g> in painting pixels, laid exactly over the plate, at this point of the room's order. When the
// parts are kept (only the viewer or the press areas changed), the slot is the same element, put back in its place with what it holds.
function slot(name, M) { const ns = 'http://www.w3.org/2000/svg', kept = reuse ? slotEls[name] : null, s = kept ?? document.createElementNS(ns, 'svg');
  if (!kept) { s.setAttribute('class', 'slot'); s.setAttribute('viewBox', '0 0 1024 1536'); s.setAttribute('preserveAspectRatio', 'none'); s.dataset.slot = name; s.appendChild(document.createElementNS(ns, 'g')); }
  Object.assign(s.style, { position: 'absolute', left: (+M.left).toFixed(2) + 'px', top: (+M.top).toFixed(2) + 'px', width: (1024 / M.k).toFixed(2) + 'px', height: (1536 / M.k).toFixed(2) + 'px', overflow: 'visible', pointerEvents: 'none' });
  stage.appendChild(s); slotEls[name] = s; slots[name] = s.firstChild; }
// the parts are mounted again only when one of these changes: the room, the phone, the text size, the lights (the Lead, 22:09), and
// Moving or Still, Reduce motion and Show, which the hook takes at mount or which take the parts away
const partsKey = () => JSON.stringify([state.room, state.phone, state.pct, state.lights, state.motion, state.reduce, state.show]);
const stateNow = () => JSON.parse(JSON.stringify(CHECK.rooms[state.room].states.find(s => s.key === state.partsState[state.room]).state));
function hideCovered() { const covers = new Set(mounted.covers ?? []); for (const el of stage.querySelectorAll('[data-fill]')) if (covers.has(el.dataset.fill)) el.style.display = 'none'; }
// a change of state goes to the mounted parts through set(): their timed moves and, under Reduce motion, their short fades show
function applyState() {
  if (!(mounted && mountedKey === partsKey())) { build(); return; }
  try { mounted.set(stateNow()); } catch (e) { partsError = 'set: ' + ((e && e.message) || e); }
  for (const b of document.querySelectorAll('#states button')) b.setAttribute('aria-pressed', String(b.dataset.v === state.partsState[state.room]));
}`],
  [`const state = { room: D.order[0], viewer: {}, phone: D.phones[0].key, pct: 100, press: false, show: 'all', motion: reduced ? 'still' : 'moving' };`,
   `const state = { room: D.order[0], viewer: {}, phone: D.phones[0].key, pct: 100, press: false, show: 'all', motion: reduced ? 'still' : 'moving', lights: 'on', partsState: {}, reduce: reduced };
for (const c of D.order) state.partsState[c] = CHECK.rooms[c].states[0].key;`],
  // the parts go before the stage is emptied
  [`stage.style.width = px(P.W); stage.style.height = px(P.SH); stage.innerHTML = '';`,
   `reuse = Boolean(mounted && mountedKey === partsKey());
  if (mounted && !reuse) { try { mounted.dispose(); } catch (e) { partsError = 'dispose: ' + ((e && e.message) || e); } mounted = null; mountedKey = null; }
  if (!reuse) { slots = {}; slotEls = {}; }
  stage.style.width = px(P.W); stage.style.height = px(P.SH); stage.innerHTML = ''; stage.classList.toggle('dark', state.lights === 'out');`],
  // the slots: just above the plate; directly above each lifted piece's layer; above the room
  [`img(R.plate.file, { left: M.left, top: M.top, width: 1024 / M.k, height: 1536 / M.k }, 'plate');`,
   `img(R.plate.file, { left: M.left, top: M.top, width: 1024 / M.k, height: 1536 / M.k }, 'plate');
  if (all) slot('plate', M);`],
  [`}, 'layer').dataset.layer = id; }`,
   `}, 'layer').dataset.layer = id; slot(CHECK.rooms[state.room].layerNames[id], M); }`],
  [`  if (all) {
    settleAmbient(stage,`,
   `  if (all) slot('top', M);
  if (all && PARTS && reuse) { try { mounted.set(stateNow()); hideCovered(); } catch (e) { partsError = 'set: ' + ((e && e.message) || e); } }
  else if (all && PARTS) { const C = CHECK.rooms[state.room];
    try {
      mounted = PARTS.mountFixedRoomParts({ room: C.id, openings: C.openings, layerFor: n => slots[n] ?? null,
        pictureFor: n => (n === 'plate' ? { href: R.plate.file, box: [0, 0, 1024, 1536] } : C.pictures[n] ?? null), ambient, state: stateNow(),
        lighting: state.lights === 'out' ? 'dark' : 'lit', clock: { now: () => Date.now() }, reducedMotion: state.reduce || state.motion === 'still' });
      mountedKey = partsKey(); mountCount += 1; hideCovered();
    } catch (e) { partsError = 'mount: ' + ((e && e.message) || e); mounted = null; mountedKey = null; } }
  if (all && state.lights === 'out') add('darkchip', { x0: P.W - 128, y0: 12, x1: P.W - 12, y1: 36 }, 'Stand-in dark');
  if (all) {
    settleAmbient(stage,`],
  // Reduce motion holds the page's own windows and screens still too, as the phone's setting would
  [`settleAmbient(stage, state.motion === 'moving' ? { live: true } : { at: 0 });`, `settleAmbient(stage, state.motion === 'moving' && !state.reduce ? { live: true } : { at: 0 });`],
  // the readout says what the parts cover, or why they are not there
  [`  const known = [...V.issues,`,
   `  const fills = [...stage.querySelectorAll('[data-fill]')], hidden = fills.filter(el => el.style.display === 'none').length;
  const partsLine = !all ? '' : PARTS && mounted ? ' Parts ' + CHECK.module.version + ' draw: ' + [...new Set(mounted.covers ?? [])].join(', ') + '. The page\\u2019s own fills under them are hidden: ' + hidden + ' of its ' + fills.length + ' here.' : ' The parts are not drawn: ' + (partsError ?? 'not loaded') + '.';
  const known = [...V.issues,`],
  [`nothing that must stay clear under a tag.';`, `nothing that must stay clear under a tag.';
  document.getElementById('readout').textContent += partsLine;`],
  [`for (const [id, v] of [['rooms', state.room], ['viewers', viewer],`, `for (const [id, v] of [['rooms', state.room], ['viewers', viewer], ['states', state.partsState[state.room]], ['lights', state.lights], ['reduce', state.reduce ? 'on' : 'off'],`],
  [`function viewers() { seg('viewers', D.rooms[state.room].people.map(p => [p.id, p.name]), v => { state.viewer[state.room] = v; }); }`,
   `function viewers() { seg('viewers', D.rooms[state.room].people.map(p => [p.id, p.name]), v => { state.viewer[state.room] = v; });
  seg('states', CHECK.rooms[state.room].states.map(s => [s.key, s.label]), v => { state.partsState[state.room] = v; });
  for (const b of document.querySelectorAll('#states button')) b.onclick = () => { state.partsState[state.room] = b.dataset.v; applyState(); }; }`],
  [`seg('show', [['all', 'Room and people'], ['room', 'Room only']], v => { state.show = v; });`,
   `seg('show', [['all', 'Room and people'], ['room', 'Room only']], v => { state.show = v; });
seg('lights', [['on', 'On'], ['out', 'Out (stand-in dark)']], v => { state.lights = v; });
seg('reduce', [['off', 'Off'], ['on', 'On']], v => { state.reduce = v === 'on'; });`],
  [`window.fixedRooms = { set(p) { if (p.viewer) {`, `window.fixedRooms = { parts: () => ({ loaded: !!PARTS, error: partsError, covers: mounted ? [...(mounted.covers ?? [])] : null, slots: Object.keys(slots), mounted: !!mounted, mounts: mountCount }), set(p) { const onlyState = 'partsState' in p && Object.keys(p).every(k => k === 'partsState' || (k === 'room' && p.room === state.room)); if (p.partsState) { state.partsState[p.room ?? state.room] = p.partsState; delete p.partsState; } if (onlyState) { applyState(); return; } if (p.viewer) {`],
];
let APP = APP0;
for (const [a, b] of EDITS) { const n = APP.split(a).length - 1; if (n !== 1) throw new Error(`the owner page's script has ${n} of: ${a.slice(0, 80)}`); APP = APP.replace(a, () => b); }
const CSS = CSS0 + `
/* the check page's own: the stand-in dark over the room's pictures (the parts dim their own windows), and its label */
.stage.dark img.plate, .stage.dark img.layer, .stage.dark img.person, .stage.dark [data-fill] { filter: brightness(0.3) saturate(0.6); }
.ov.darkchip { background: rgba(12,15,22,.86); border: 1px solid rgba(244,235,221,.4); color: #F4EBDD; font: 600 11px/1 var(--f-body); display: grid; place-items: center; border-radius: 999px; }
pre.states { margin: 0; padding: 12px 14px; overflow-x: auto; font: 0.76rem/1.45 var(--f-mono); background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }
`;
// ---- the page
const fileRows = files.sort().map(f => `<tr><td><code>${esc(f)}</code>${f === 'img/fp/door-FP-1.png' ? '<div class="dim">New: the Private Room\u2019s door, FP-1\u2019s door box, AI-generated (a crop of an AI-generated picture)</div>' : f.startsWith('parts/') ? '<div class="dim">New: the Motion builder\u2019s parts, pinned by sha256</div>' : ''}</td><td class="n">${num(statSync(OUT + f).size)}</td><td class="h"><code>${sha(OUT + f)}</code></td></tr>`).join('');
const roomRows = ORDER.map(code => { const C = CHECK.rooms[code]; return `<tr><td>${esc(ROOMS[code].name)}</td><td><code>${esc(C.id)}</code></td><td><code>${esc(C.openingsSource.file)}</code> <span class="dim">(${esc(C.openingsSource.sheet)}, ${C.openingsSource.sha256.slice(0, 12)}…)</span></td><td>${esc(['plate', ...Object.values(C.layerNames), 'top'].join(', '))}</td><td>${esc(['plate', ...Object.keys(C.pictures)].join(', '))}</td><td class="n">${C.states.length}</td></tr>`; }).join('');
const html = `<title>Fixed Rooms Parts Check</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="vendor/design/phone-ui/components/room-scene/ambient.css">
<style>${CSS}</style>
<div class="wrap">
  <header class="top">
    <span class="status">Check page · for the Lead’s review · 29 November</span>
    <h1>The fixed rooms with the Motion builder’s parts</h1>
    <p class="lede">The owner page’s four rooms (version 2), with the Motion builder’s parts (${esc(MODVER)}) drawn where the page drew its own fills. Each room is an AI-generated picture; the people are stand-ins; everything that lights or moves is drawn by code.</p>
  </header>

  <section id="live" class="live" aria-label="The room chosen">
    <div class="controls"><div class="group"><span>Room</span><div class="seg" id="rooms"></div></div></div>
    <div class="phone-wrap" id="phone-wrap"><div class="phone" id="phone">
      <div class="bar" id="bar-top">Top bar</div>
      <div class="stage" id="stage" role="img" aria-label="The Command Room"></div>
      <div class="bar" id="bar-bot">Bottom bar</div>
    </div></div>
    <p class="caption" id="room-caption"></p>
    <div class="controls">
      <div class="group"><span>State</span><div class="seg" id="states"></div></div>
      <div class="group"><span>Lights</span><div class="seg" id="lights"></div></div>
      <div class="group"><span>Seen by</span><div class="seg" id="viewers"></div></div>
      <div class="group"><span>Show</span><div class="seg" id="show"></div></div>
      <div class="group"><span>Phone size</span><div class="seg" id="phones"></div></div>
      <div class="group"><span>Text size</span><div class="seg" id="texts"></div></div>
      <div class="group"><span>Press areas</span><div class="seg" id="press"></div></div>
      <div class="group"><span>Windows, screens and lights</span><div class="seg" id="motion"></div></div>
      <div class="group"><span>Reduce motion</span><div class="seg" id="reduce"></div></div>
      <div class="readout" id="readout" aria-live="polite">Loading the room…</div>
    </div>
  </section>

  <section id="what" class="owner-notes" aria-label="What this page shows">
    <div><p><b>What this page is.</b> A check page for the Lead, not for the owner. The rooms, layers, people and tags are the owner page’s, byte for byte; the Motion builder’s parts are mounted over them through the agreed hook, and the page’s own fills step aside for what the parts cover. The first state of each room is the owner page’s look; then come the Motion builder’s list and the page’s own timed states, which open and shut doors and hatches in their own time. A new state goes to the parts already there, so they move or fade into it.</p></div>
    <div><p><b>Lights out is a stand-in.</b> The page has no lights out of its own yet. Out darkens the room’s pictures with a plain filter, labelled on the stage; the parts are told the lights are out and dim their own windows and switch off their own lights and screens.</p></div>
  </section>

  <details class="team" id="team"><summary>Details for the team</summary><div class="team-body">
  <section id="module">
    <span class="eyebrow">Mothership · the four fixed rooms · parts check page · version 2 · 29 November 2026</span>
    <h2>The parts</h2>
    <p><code>${esc(CHECK.module.path)}</code>, ${esc(MODVER)}: ${num(Buffer.byteLength(MODTXT))} bytes, sha256 <code>${WANT}</code>. ${PATCH ? `It is the file of ${num(statSync(PATCH.before).size)} bytes, sha256 <code>${PATCH.beforeSha}</code>, with the Motion builder’s ${PATCHES.length} patches applied in turn: ${PATCHES.map(P => `the ${P.name} patch (${num(statSync(P.file).size)} bytes, sha256 <code>${P.sha}</code>; result sha256 <code>${P.after}</code>): ${P.what}`).join('; then ')}. ` : ''}Read whole before it was published, the patches too; it imports nothing and fetches nothing. It reads the plate’s own pixels in two places: the Jail’s caged lamp and the metal round each food unit’s lens. The page loads it once; if it fails to load or to mount, the page’s own fills stay and the readout says why.</p>
    <p>The call: <code>mountFixedRoomParts({room, openings, layerFor, pictureFor, ambient, state, lighting, clock, reducedMotion})</code>. <code>layerFor</code> gives an empty group in painting pixels: <code>plate</code> just above the plate, under every lifted piece and person; a lifted piece’s name directly above its layer; <code>top</code> above the room, under the tags and controls. <code>pictureFor</code> gives <code>plate</code> in every room and the Private Room’s <code>door</code>. <code>ambient</code> is the room scene module the page already loads. <code>clock.now()</code> is <code>Date.now()</code>. <code>lighting</code> is <code>dark</code> with Lights out, else <code>lit</code>. <code>reducedMotion</code> is true under Reduce motion and with Still chosen. Reduce motion stands in for the phone’s own setting (it starts On when this device asks for reduced motion): it also holds the page’s own windows and screens still, whatever Moving or Still says. A change of state goes to the mounted parts through <code>set(state)</code>, so the doors’ and hatches’ timed moves show, and under Reduce motion the short fades. The parts are mounted again only for a change of room, phone, text size or lights, and of Moving or Still, Reduce motion or Show, which the hook takes at mount or which take the parts away; a change of Seen by or Press areas keeps them as they are.</p>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>Id</th><th>Openings</th><th>Layers offered</th><th>Pictures</th><th>States</th></tr></thead><tbody>${roomRows}</tbody></table></div>
  </section>
  <section id="door">
    <h2>The Private Room’s door</h2>
    <p><code>img/fp/door-FP-1.png</code>: FP-1’s door box [${DOOR.box.join(', ')}], ${DOOR.size.join(' × ')} px, cut from FP-1 (file sha256 <code>${DOOR.from.sha256}</code>), the door whole where FP-2c has the round table painted over its foot (rows ${DOOR.differsFromFP2c.rows.join('–')}, ${num(DOOR.differsFromFP2c.px)} px differ). File sha256 <code>${DOOR.sha256}</code>, pixels sha256 <code>${DOOR.pixelsSha256}</code>. AI-generated: a crop of an AI-generated picture.</p>
  </section>
  <section id="states-list">
    <h2>The states</h2>
    <p>As <code>set(state)</code> takes them. The first in each room is the owner page’s look: the Lead’s <code>{capsule: 'stocked', hatch: 0}</code> in the Command Room and the Jail; the door light lit in the Private Room; in the Hospital every berth in the game’s injured look, as its tags say: the unstable trace, the amber lamp, the bed light on, no plate marks. Then the Motion builder’s section 9, word for word. Last, the page’s own timed states (… opens, … shuts): section 9 gives doors and hatches as numbers, which the parts put at once, and <code>'open'</code> or <code>'shut'</code> moves them in their own time.</p>
    <pre class="states">${esc(JSON.stringify(Object.fromEntries(ORDER.map(c => [ROOMS[c].name, Object.fromEntries(CHECK.rooms[c].states.map(s => [s.label, s.state]))])), null, 1))}</pre>
  </section>
  <section id="files">
    <h2>The files on this page</h2>
    <p>The owner page’s files (version 2), byte for byte, and two new ones.</p>
    <div class="scroll wide"><table><thead><tr><th>File</th><th>Bytes</th><th>sha256</th></tr></thead><tbody>${fileRows}</tbody></table></div>
  </section>
  <section id="limits">
    <h2>What this page cannot show</h2>
    <ul><li>The films, the poses and the drone, which are not in this version of the parts, and any connection to the game: the states are set by this page.</li><li>The game’s own lights out: Out is a stand-in.</li><li>Speed on a real phone.</li></ul>
  </section>
  </div></details>
</div>
<div id="measure" aria-hidden="true" style="position:absolute;left:-10000px;top:0;width:1024px;height:768px;visibility:hidden;pointer-events:none"></div>
<script type="application/json" id="rooms-data">${DATA0}</script>
<script type="application/json" id="check-data">${JSON.stringify(CHECK).replace(/</g, '\\u003c')}</script>
<script type="module">${APP}</script>`;
writeFileSync(OUT + 'fixed-rooms-parts-check.html', html);
console.log('fixed-rooms-parts-check.html', html.length, 'chars | files', files.length, '| module', MODVER, WANT.slice(0, 12), '| edits applied', EDITS.length);
