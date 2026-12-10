// The four fixed rooms' owner page (the Lead, 29 November 2026, about 19:02 UTC: "yes, you build it"), step 3: the page. One page, on
// Room A's owner page pattern (../../rooma/ownerRA/buildOwnerRA.mjs): the title and one line, the room straight away with its
// controls under it, plain notes, and the team's details in a closed fold. A test page.
// Each room's stage: its final plate (layers.json), the openings code fills drawn into the painted openings (the room scene's own
// ambient layer for the windows, screens, keys, the ECG, the keypad's cursor, the wall panel and the dust, mapped onto the fitted
// openings and clipped to them; the game's own art, still, for what the game sets), its lifted layers and its people, far to near
// in the room's order (roomsOwnerF.mjs), then the tags, the room's controls and the press areas where the plan's view code puts
// them (geom.json). The ambient module and what it imports, and the game's two art files, are copied read-only from the repository
// and checked by sha256. Under Reduce motion, with Still chosen, and in the captures, the ambient layer stands at 0 s.
// Writes pub/owner-fixed-rooms.html. Generates nothing. Usage: node buildOwnerF.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, statSync } from 'fs';
import { createHash } from 'crypto';
import { ROOMS, ORDER, PLATE, ART, PATHS, boxOf } from './roomsOwnerF.mjs';
const DIR = PATHS.DIR, PUB = DIR + 'pub/', REPO = '/home/user/GameN/';
const J = f => JSON.parse(readFileSync(f, 'utf8')), sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => Number(n).toLocaleString('en-GB');
const G = J(DIR + 'geom.json'), LAY = J(DIR + 'layers.json'), CHK = J(DIR + 'checks.json');
// the room scene's ambient module and what it imports (the copies Room A's owner page used), and the game's two art files
const VENDOR = [['design/phone-ui/components/room-scene/ambient.mjs', 'eeeb8e886dc2088c779f8dbfcf9833b39248b6d34c1d0815789585aa32e348a7'], ['design/phone-ui/components/room-scene/ambient.css', 'dc806a04b5ac2cbed19faa8160ac862033b5ab761831d86484ca9249fb7698bb'],
  ['apps/game/hosted/board-v2-drawing/lighting.mjs', '35134c4966b508f2a7b09931844f0f09eb07c4da8900c7fc9f35571ee5231e83'], ['apps/game/hosted/board-v2-drawing/scene-kit.mjs', '055640dad54bbc1b8b0be409e9a694acf8c02ead44feaaa2c0b07a10a1322e46']];
for (const a of Object.values(ART)) VENDOR.push([a.path, null, a.sha256]);
for (const [f, h, h16] of VENDOR) { const s = sha(REPO + f); if ((h && s !== h) || (h16 && !s.startsWith(h16))) throw new Error(`${f} is not the copy this page was built for`);
  mkdirSync(PUB + 'vendor/' + f.split('/').slice(0, -1).join('/'), { recursive: true }); copyFileSync(REPO + f, PUB + 'vendor/' + f); }
const PHONES = [['402x742', 'your phone in the app'], ['390x844', ''], ['430x932', '']];
// each fill carries its opening's name (data-fill), as the sheets' fitted files name it: the Motion builder's parts, when they come,
// step in by these names
const FILL = { FC: { window: 'window', screen1: 'console screen 1', screen2: 'console screen 2', screen3: 'console screen 3', screen4: 'console screen 4', 'keys-lower': 'console keys', 'keys-upper': 'console keys' },
  FH: { window: 'tall window', ecg: 'wall ECG', ...Object.fromEntries(['H1', 'H2', 'H3', 'H4'].flatMap(b => [[`${b}-monitor`, `berth ${b} monitor`], [`${b}-lamp`, `berth ${b} status lamp`]])) },
  FJ: { 'keypad-screen': 'keypad', 'keypad-keys': 'keypad', 'door-signal': 'door signal', 'caged-lamp': 'caged lamp' }, FP: { panel: 'wall panel', 'door-light': 'door light', motes: 'lamp' } };
const r2 = n => +(+n).toFixed(2);
const rooms = {}, facts = {};
for (const code of ORDER) {
  const C = ROOMS[code], g = G.rooms[code], L = LAY.rooms[code], K = CHK.rooms[code];
  const live = Object.fromEntries(C.live.map(el => { const box = el.dst ?? boxOf(el.clip); if (!FILL[code][el.id] || !C.openings[FILL[code][el.id]]) throw new Error(`${code} ${el.id}: no opening named for it`);
    return [el.id, { fill: FILL[code][el.id], kind: el.kind, room: el.room, part: el.part, src: el.src, fit: el.fit ?? 'fill', mirror: !!el.mirror, box: { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) },
    clip: el.clip ? el.clip.map(pp => pp.map(([x, y]) => [r2(x), r2(y)])) : null, art: el.art ? 'vendor/' + ART[el.art].path : null, view: el.view ?? null, markup: el.markup ?? null, blend: el.blend ?? null }]; }));
  const people = g.people.map(p => ({ id: p.id, name: p.name, num: p.num, mirror: p.mirror, status: p.status, office: p.office, img: L.people[p.id].file }));
  // the known cases in each view: the model's issues, and where a tag lies over something kept clear (the room scene's next version,
  // 0.6.0, keeps tags off the monitors, the screens and the hatches: the Lead's note on sheet FJ version 1.3)
  const phones = {};
  for (const [key] of PHONES) { const P = g.phones[key];
    phones[key] = { W: P.W, H: P.H, SH: P.SH, top: P.top, bot: P.bot, talk: P.talk, plate: P.plate, byPct: Object.fromEntries(Object.entries(P.byPct).map(([pct, B]) => [pct, { chrome: B.chrome, figs: B.figs.map(f => ({ id: f.id, anchor: f.anchor.map(r2), u: +f.u.toFixed(5) })),
      byViewer: Object.fromEntries(Object.entries(B.byViewer).map(([id, V]) => [id, { tags: V.tags, squares: V.squares, issues: V.issues, tagCover: Object.entries(V.tagCover).map(([n, c]) => ({ what: n, pct: c.pct, by: Object.keys(c.by).map(i => g.people.find(q => q.id === i).name) })) }])) }])) }; }
  rooms[code] = { code, name: C.name, the: C.the, plate: { file: L.plate.file, name: L.plate.name }, layers: Object.fromEntries(Object.entries(L.layers).map(([s, l]) => [s, { file: l.file, box: l.box }])), people, order: C.order, live, phones,
    caption: `${C.name}: the room is an AI-generated picture, ${L.plate.name}, a code composite. ${C.live.map(el => el.what).filter(w => !/\(/.test(w)).length ? 'What lights and moves in it is drawn by code.' : ''} The ${people.length === 1 ? 'person is a stand-in' : 'people are stand-ins'} in the plan\u2019s ${people.length === 1 ? 'pose' : 'poses'}.` };
  const allViews = Object.values(phones).flatMap(P => Object.values(P.byPct).flatMap(B => Object.values(B.byViewer)));
  facts[code] = { C, g, L, K, people, views: allViews.length, issues: [...new Set(allViews.flatMap(v => v.issues))], tagCases: [...new Set(Object.entries(phones).flatMap(([k, P]) => Object.entries(P.byPct).flatMap(([pct, B]) => Object.values(B.byViewer).flatMap(v => v.tagCover.map(c => `${k.replace('x', ' × ')} at ${pct}%: ${c.by.join(' and ')}\u2019s tag over ${c.what} (${c.pct}%)`)))))] };
}
const DATA = { order: ORDER, rooms, phones: PHONES.map(([k, w]) => ({ key: k, words: w })) };
const ROOM_ROWS = ORDER.map(code => { const f = facts[code], C = f.C, L = f.L, fronts = Object.entries(f.K.layersOverPeoplePx).map(([id, o]) => `${Object.keys(o).map(s => L.layers[s].name).join(', ')} over ${f.people.find(p => p.id === id).name}`);
  return `<tr><td>${esc(C.name)}</td><td>${esc(L.plate.name)} <span class="dim">(${esc(C.plate.sheet)})</span></td><td>${esc(f.people.map(p => p.name).join(', '))}</td><td class="n">${Object.keys(L.layers).length}</td><td>${fronts.length ? esc(fronts.join('; ')) : '<span class="dim">none</span>'}</td><td><span class="pill ${f.issues.length ? 'warn' : 'ok'}">${f.issues.length ? f.issues.length + ' issues' : `${f.views} of ${f.views} pass`}</span></td></tr>`; }).join('');
const SRC_ROWS = ORDER.map(code => { const L = LAY.rooms[code].plate; return `<tr><td>${esc(ROOMS[code].name)}</td><td><code>${esc(L.file)}</code>${L.reencoded ? `<div class="dim">Re-encoded losslessly from ${L.sourceSha256.slice(0, 12)}…, the same pixels: its compressed bytes spelled a word on the team’s scan list by chance.</div>` : ''}</td><td class="n">${num(L.bytes)}</td><td class="h"><code>${L.sha256}</code></td><td class="h"><code>${L.pixelsSha256}</code></td></tr>`; }).join('');
const LAYER_ROWS = ORDER.flatMap(code => Object.entries(LAY.rooms[code].layers).map(([, l]) => `<tr><td>${esc(ROOMS[code].name)}</td><td>${esc(l.name)}</td><td class="n">${l.step}</td><td><code>${esc(l.lift.record)}</code> · ${esc(l.lift.kept)}</td><td class="n">${num(l.alphaPx)}</td><td class="n">${l.box.join(', ')}</td><td class="h"><code>${l.alphaSha256.slice(0, 16)}…</code></td></tr>`)).join('');
const LIVE_ROWS = ORDER.flatMap(code => ROOMS[code].live.map(el => `<tr><td>${esc(ROOMS[code].name)}</td><td>${esc(el.what)}</td><td>${el.kind === 'ambient' ? `the room scene\u2019s ambient layer (${esc(el.room)}), ${el.part === 'window' ? 'its window\u2019s voyage' : 'its piece at ' + [el.src.x, el.src.y, el.src.w, el.src.h].join(', ')}` : el.kind === 'art' ? `the game\u2019s <code>${esc(ART[el.art].path.split('/').pop())}</code>, still` : 'drawn for this page, still'}</td></tr>`)).join('');
const CHECK_ROWS = ORDER.map(code => { const f = facts[code], K = f.K;
  const faces = Object.values(K.faces).filter(x => Object.keys(x.coveredPct).length).map(x => `${x.name} ${JSON.stringify(x.coveredPct)}`);
  const kept = Object.entries(K.keptClear).filter(([, v]) => Object.keys(v.coveredBy).length).map(([n, v]) => `${n}: ${Object.entries(v.coveredBy).map(([w, p]) => `${w} ${p}%`).join(', ')}`);
  return `<tr><td>${esc(ROOMS[code].name)}</td><td>${f.issues.length ? esc(f.issues.join('; ')) : '<span class="pill ok">none</span>'}</td><td>${faces.length ? esc(faces.join('; ')) : '<span class="dim">none</span>'}</td><td>${kept.length ? esc(kept.join('; ')) : '<span class="dim">none</span>'}</td><td>${f.tagCases.length ? `<span class="pill warn">${f.tagCases.length}</span>` : '<span class="dim">none</span>'}</td></tr>`; }).join('');
const TAG_CASES = ORDER.filter(code => facts[code].tagCases.length).map(code => `<h3>${esc(ROOMS[code].name)}</h3><ul>${facts[code].tagCases.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('');
const files = [];
for (const code of ORDER) { const L = LAY.rooms[code];
  const re = r => r.reencoded ? ' (re-encoded losslessly: the same pixels)' : '';
  files.push([L.plate.file, `${ROOMS[code].name}: ${L.plate.name}, AI-generated (a code composite of AI-generated pictures)${re(L.plate)}`]);
  for (const l of Object.values(L.layers)) files.push([l.file, `${ROOMS[code].name}: the ${l.name}\u2019s layer, AI-generated pixels (the plate\u2019s), cut by its lift`]);
  for (const [id, p] of Object.entries(L.people)) files.push([p.file, `${ROOMS[code].name}: ${facts[code].people.find(q => q.id === id).name}\u2019s stand-in, the plan\u2019s crew drawing in their place\u2019s gesture (drawn by code)${re(p)}`]); }
const FILE_ROWS = files.map(([f, what]) => `<tr><td><code>${esc(f)}</code><div class="dim">${esc(what)}</div></td><td class="n">${num(statSync(PUB + f).size)}</td><td class="h"><code>${sha(PUB + f)}</code></td></tr>`).join('');
const VENDOR_ROWS = VENDOR.map(([f]) => `<tr><td><code>${esc(f)}</code></td><td class="h"><code>${sha(PUB + 'vendor/' + f)}</code></td></tr>`).join('');
const COST = { images: 12, usd: '0.69', cap: 5, from: 'the image builder\u2019s running estimate for the four rooms, in FC-3\u2019s record (sheet FC version 6)' };
const knownAny = ORDER.some(code => facts[code].issues.length || facts[code].tagCases.length);
const CSS = `
/* The four fixed rooms' owner page, on Room A's owner page: the title and one line, the room with its controls under it, plain
   notes, and the team's details in a closed fold. Neutral ship steel; each room brings its own colours in its picture. */
:root { --bg: #EEF1F5; --surface: #FFFFFF; --sunk: #E3E8EF; --ink: #161C26; --muted: #556071; --line: #D3DAE3; --accent: #3D5A80; --accent-soft: #E1E8F2;
  --warn: #8A4B0F; --warn-soft: #FBEEDD; --ok: #1D6B45; --ok-soft: #E2F3EA; --f-body: system-ui, -apple-system, "Segoe UI", sans-serif; --f-mono: ui-monospace, Menlo, Consolas, monospace; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #0F141B; --surface: #171E28; --sunk: #1D2633; --ink: #E7ECF3; --muted: #9DA9B9; --line: #2B3747; --accent: #9DB7DC; --accent-soft: #1F2D42; --warn: #F0B072; --warn-soft: #3A2817; --ok: #6FD39E; --ok-soft: #173126; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #0F141B; --surface: #171E28; --sunk: #1D2633; --ink: #E7ECF3; --muted: #9DA9B9; --line: #2B3747; --accent: #9DB7DC; --accent-soft: #1F2D42; --warn: #F0B072; --warn-soft: #3A2817; --ok: #6FD39E; --ok-soft: #173126; color-scheme: dark }
* { box-sizing: border-box; }
body { background: var(--bg); color: var(--ink); font: 15px/1.55 var(--f-body); margin: 0; }
.wrap { max-width: 1000px; margin: 0 auto; padding-block: 16px 56px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 22px; }
h1, h2, h3 { text-wrap: balance; margin: 0; line-height: 1.15; } h1 { font-size: clamp(1.45rem, 6vw, 2.1rem); font-weight: 650; } h2 { font-size: 1.3rem; font-weight: 650; } h3 { font-size: 1.05rem; font-weight: 650; }
p { margin: 0; max-width: 70ch; } section { display: grid; gap: 14px; min-width: 0; } ul { margin: 0; padding-left: 1.25em; display: grid; gap: 6px; } li { max-width: 76ch; }
header.top { display: grid; gap: 8px; width: 100%; max-width: 640px; justify-self: center; }
.status { display: inline-flex; gap: 8px; align-items: center; padding: 4px 10px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-size: 0.78rem; font-weight: 600; width: fit-content; }
.status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: currentColor; flex: none; }
.lede { font-size: 1rem; line-height: 1.45; }
.live { display: grid; gap: 14px; justify-items: center; min-width: 0; }
.phone-wrap { position: relative; max-width: 100%; }
.phone { position: absolute; left: 0; top: 0; transform-origin: top left; background: #0F1117; border-radius: 28px; overflow: hidden; box-shadow: 0 1px 0 rgba(0,0,0,.08), 0 10px 30px rgba(10,20,40,.18); }
.bar { display: grid; place-items: center; color: #5B6273; font: 12px/1 var(--f-body); letter-spacing: 0.5px; }
.stage { position: relative; overflow: hidden; background: #10141C; user-select: none; -webkit-user-select: none; }
.stage img { position: absolute; display: block; max-width: none; max-height: none; pointer-events: none; }
.stage img.flip { transform: scaleX(-1); }
.piece { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
.ov { position: absolute; box-sizing: border-box; white-space: nowrap; pointer-events: none; overflow: hidden; }
.ov.label { background: #F7C52B; border: 2px solid #10141C; transform: skewX(-9deg) rotate(-1.4deg); display: grid; place-items: center; color: #10141C; font-family: "Arial Narrow", Arial, sans-serif; font-weight: 800; overflow: visible; }
.ov.board { background: rgba(12,15,22,.86); border: 1px dashed rgba(244,235,221,.4); color: #F4EBDD; font-weight: 600; display: grid; place-items: center; border-radius: 16px; }
.ov.control { background: #F4EBDD; color: #10141C; font-weight: 600; display: grid; place-items: center; }
.ov.talkbtn { background: #1E2433; border: 1px solid rgba(244,235,221,.25); color: #F4EBDD; font-weight: 600; display: grid; place-items: center; border-radius: 14px; }
.ov.tag { display: flex; align-items: center; background: rgba(12,15,22,.86); border: 1.5px solid rgba(244,235,221,.28); color: #F4EBDD; font-weight: 600; }
.ov.tag.self { background: #F4EBDD; border-color: #10141C; color: #10141C; }
.ov.tag .n { display: grid; place-items: center; border-radius: 50%; background: #F4EBDD; color: #10141C; font-weight: 800; flex: none; }
.ov.tag.self .n { background: #10141C; color: #F4EBDD; }
.ov.tag .o { border-radius: 50%; background: #F7C52B; flex: none; }
.ov.tag .s { font-weight: 500; color: #B9C4D3; } .ov.tag.self .s { color: #5A5650; }
.ov.press { border: 1.5px dashed #00E5FF; opacity: 0.85; }
.controls { width: 100%; max-width: 640px; display: grid; gap: 12px; }
.group { display: grid; gap: 6px; } .group > span { font-size: 0.78rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
.seg { display: flex; flex-wrap: wrap; gap: 6px; }
.seg button { font: 500 0.88rem/1 var(--f-body); padding: 9px 12px; min-height: 44px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); cursor: pointer; }
.seg button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--surface); }
.seg button:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.readout { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px; font-size: 0.88rem; }
.caption { font-size: 0.86rem; color: var(--muted); max-width: 640px; text-align: center; }
.owner-notes { display: grid; gap: 12px; width: 100%; max-width: 640px; justify-self: center; }
.owner-notes > div { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 12px 16px; display: grid; gap: 8px; }
.owner-notes dl { margin: 0; display: grid; gap: 6px; } .owner-notes dt { font-weight: 650; } .owner-notes dd { margin: 0 0 4px; }
details.team { border-top: 1px solid var(--line); min-width: 0; }
details.team > summary { cursor: pointer; font-weight: 600; font-size: 1.1rem; min-height: 44px; display: flex; align-items: center; gap: 8px; list-style: none; }
details.team > summary::-webkit-details-marker { display: none; }
details.team > summary::before { content: "▸"; color: var(--muted); width: 1em; } details.team[open] > summary::before { content: "▾"; }
.team-body { display: grid; gap: 30px; padding-top: 14px; min-width: 0; }
.eyebrow { font: 500 0.72rem/1.3 var(--f-mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
.dim { color: var(--muted); font-size: 0.86rem; }
.pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.78rem; font-weight: 650; } .pill.ok { background: var(--ok-soft); color: var(--ok); } .pill.warn { background: var(--warn-soft); color: var(--warn); }
.scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
table { border-collapse: collapse; width: 100%; font-size: 0.86rem; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 8px 11px; border-bottom: 1px solid var(--line); vertical-align: top; } th { font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); background: var(--sunk); }
tr:last-child td { border-bottom: 0; } td.n { white-space: nowrap; font-family: var(--f-mono); font-size: 0.8rem; } td.h code { font-size: 0.74rem; }
.wide table { min-width: 680px; }
code { font-family: var(--f-mono); font-size: 0.82em; overflow-wrap: anywhere; }
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
`;
const APP = `
// The room chosen, live: the plate; then, far to near in the room's order, the openings code fills, the lifted layers and the people;
// then the tags, the room's controls and the press areas at the boxes the plan's view code gives. Everything is placed in the
// plate's pixels and carried onto the phone's stage by the phone's own slice of the picture.
import { ambientLayer, settleAmbient } from './vendor/design/phone-ui/components/room-scene/ambient.mjs';
const D = JSON.parse(document.getElementById('rooms-data').textContent);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { room: D.order[0], viewer: {}, phone: D.phones[0].key, pct: 100, press: false, show: 'all', motion: reduced ? 'still' : 'moving' };
for (const c of D.order) state.viewer[c] = D.rooms[c].people[0].id;
const wrap = document.getElementById('phone-wrap'), phone = document.getElementById('phone'), stage = document.getElementById('stage'), measure = document.getElementById('measure');
const px = n => (+n).toFixed(2) + 'px';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const add = (cls, b, html = '') => { const e = document.createElement('div'); e.className = 'ov ' + cls; Object.assign(e.style, { left: px(b.x0), top: px(b.y0), width: px(b.x1 - b.x0), height: px(b.y1 - b.y0) }); e.innerHTML = html; stage.appendChild(e); return e; };
const img = (src, r, cls) => { const im = new Image(); im.src = src; im.alt = ''; im.decoding = 'async'; if (cls) im.className = cls; Object.assign(im.style, { left: px(r.left), top: px(r.top), width: px(r.width), height: px(r.height) }); stage.appendChild(im); return im; };
let uid = 0;
// an opening code fills: the room scene's ambient piece, mapped from its scene box onto the painted opening and clipped to it
function ambientPiece(el, M) {
  const svg = ambientLayer(el.room, { tx: 0, ty: 0, k: 1 }); if (!svg) return;
  measure.appendChild(svg);
  const S = el.src, keep = el.part === 'window' ? (c => c.tagName === 'style' || (c.getAttribute('clip-path') || '').includes('-glass'))
    : (c => { if (c.tagName === 'style' || /-glass|-cone|-frame/.test(c.getAttribute('clip-path') || '')) return false; const b = c.getBBox(); return b.x <= S.x + S.w + 2 && b.x + b.width >= S.x - 2 && b.y <= S.y + S.h + 2 && b.y + b.height >= S.y - 2; });
  for (const c of [...svg.children]) if (c.tagName !== 'defs' && c.tagName !== 'clipPath' && !keep(c)) c.remove();
  const B = el.box; let sx = B.w / S.w, sy = B.h / S.h, ox = B.x, oy = B.y;
  if (el.fit !== 'fill') { const s = el.fit === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy) * 0.85; ox = B.x + (B.w - S.w * s) / 2; oy = B.y + (B.h - S.h * s) / 2; sx = sy = s; }
  const a = el.mirror ? -sx : sx, e = el.mirror ? ox + (S.x + S.w) * sx : ox - S.x * sx, f = oy - S.y * sy;
  if (el.clip) {   // the painted opening, in the scene's own units, as the clip of everything kept
    const id = 'own-clip-' + (++uid), ns = 'http://www.w3.org/2000/svg', cp = document.createElementNS(ns, 'clipPath'); cp.setAttribute('id', id); cp.setAttribute('clipPathUnits', 'userSpaceOnUse');
    for (const pp of el.clip) { const pg = document.createElementNS(ns, 'polygon'); pg.setAttribute('points', pp.map(([x, y]) => ((x - e) / a).toFixed(2) + ',' + ((y - f) / sy).toFixed(2)).join(' ')); cp.appendChild(pg); }
    const g = document.createElementNS(ns, 'g'); g.setAttribute('clip-path', 'url(#' + id + ')');
    for (const c of [...svg.children]) if (c.tagName !== 'defs' && c.tagName !== 'style' && c.tagName !== 'clipPath') g.appendChild(c);
    svg.insertBefore(cp, svg.firstChild); svg.appendChild(g);
  }
  svg.dataset.fill = el.fill;
  Object.assign(svg.style, { left: '0px', top: '0px', zIndex: 'auto', transformOrigin: '0 0', transform: 'matrix(' + [a / M.k, 0, 0, sy / M.k, M.left + e / M.k, M.top + f / M.k].map(v => +v.toFixed(5)).join(',') + ')' });
  stage.appendChild(svg);
}
function clipCss(poly, B, M) { return 'polygon(' + poly.map(([x, y]) => px((x - B.x) / M.k) + ' ' + px((y - B.y) / M.k)).join(', ') + ')'; }
function livePiece(el, M) {
  if (el.kind === 'ambient') return ambientPiece(el, M);
  const B = el.box, r = { left: M.left + B.x / M.k, top: M.top + B.y / M.k, width: B.w / M.k, height: B.h / M.k };
  let node;
  if (el.kind === 'art') node = img(el.art, r, 'art');
  else { const box = document.createElement('div'); box.className = 'piece'; Object.assign(box.style, { left: px(r.left), top: px(r.top), width: px(r.width), height: px(r.height) });
    box.innerHTML = '<svg width="100%" height="100%" viewBox="0 0 ' + el.view.join(' ') + '" preserveAspectRatio="none" overflow="visible">' + el.markup.replace(/id="(g-[a-z]+)"/g, (m0, i) => 'id="' + i + '-' + uid + '"').replace(/url\\(#(g-[a-z]+)\\)/g, (m0, i) => 'url(#' + i + '-' + uid + ')') + '</svg>';
    uid += 1; if (el.blend) box.style.mixBlendMode = el.blend; stage.appendChild(box); node = box; }
  node.dataset.fill = el.fill;
  if (el.clip && el.clip.length === 1) node.style.clipPath = clipCss(el.clip[0], B, M);
}
function fit() { const P = D.rooms[state.room].phones[state.phone], avail = Math.max(200, wrap.parentElement.clientWidth), k = Math.min(1, avail / P.W);
  phone.style.transform = 'scale(' + k + ')'; wrap.style.width = px(P.W * k); wrap.style.height = px(P.H * k); }
function tag(t, p, self, k2) {
  const e = add('tag' + (self ? ' self' : ''), t), h = t.y1 - t.y0; e.style.cssText += ';border-radius:' + px(h / 2) + ';font-size:' + px(13 * k2) + ';gap:' + px(5 * k2) + ';padding:0 ' + px(8 * k2) + ' 0 ' + px(3 * k2);
  e.dataset.id = p.id;
  e.innerHTML = '<span class="n">' + p.num + '</span>' + (p.office ? '<span class="o"></span>' : '') + '<span class="t">' + (self ? 'You' : esc(p.name)) + (p.status ? '<span class="s"> · ' + esc(p.status) + '</span>' : '') + '</span>';
  Object.assign(e.querySelector('.n').style, { width: px(20 * k2), height: px(20 * k2), fontSize: px(12 * k2) });
  if (p.office) Object.assign(e.querySelector('.o').style, { width: px(18 * k2), height: px(18 * k2) });
}
function build() {
  const R = D.rooms[state.room], P = R.phones[state.phone], B = P.byPct[state.pct], viewer = state.viewer[state.room], V = B.byViewer[viewer], k2 = state.pct / 100, M = P.plate, all = state.show === 'all';
  phone.style.width = px(P.W); phone.style.height = px(P.H);
  const top = document.getElementById('bar-top'), bot = document.getElementById('bar-bot');
  top.style.height = px(P.top); top.textContent = P.talk ? 'Top bar · Private talk' : 'Top bar'; bot.style.height = px(P.bot); bot.hidden = !P.bot;
  stage.style.width = px(P.W); stage.style.height = px(P.SH); stage.innerHTML = '';
  img(R.plate.file, { left: M.left, top: M.top, width: 1024 / M.k, height: 1536 / M.k }, 'plate');
  if (all) for (const t of R.order) { const [kind, id] = t.split(':');
    if (kind === 'live') livePiece(R.live[id], M);
    else if (kind === 'layer') { const L = R.layers[id], [x0, y0, x1, y1] = L.box; img(L.file, { left: M.left + x0 / M.k, top: M.top + y0 / M.k, width: (x1 - x0) / M.k, height: (y1 - y0) / M.k }, 'layer').dataset.layer = id; }
    else { const p = R.people.find(q => q.id === id), fg = B.figs.find(q => q.id === id), s = 300 * fg.u;
      const im = img(p.img, { left: fg.anchor[0] - (p.mirror ? 148 : 152) * fg.u, top: fg.anchor[1] - 273 * fg.u, width: s, height: s }, p.mirror ? 'person flip' : 'person'); im.dataset.id = id; } }
  if (all) {
    settleAmbient(stage, state.motion === 'moving' ? { live: true } : { at: 0 });
    const C = B.chrome;
    if (C.label) { const e = add('label', C.label, esc(R.name.toUpperCase())); e.style.fontSize = px(15 * k2); e.style.letterSpacing = px(0.9 * k2); }
    if (C['Board chip']) add('board', C['Board chip'], 'Other rooms on the Board').style.fontSize = px(13 * k2);
    for (const n of ['control', 'status pill']) if (C[n]) { const e = add('control', C[n], esc(R.code === 'FJ' ? 'Detained · you can still vote' : R.code === 'FC' ? 'Captain console' : 'Hospital panel')); e.style.fontSize = px((n === 'control' ? 15 : 13) * k2); e.style.borderRadius = px((C[n].y1 - C[n].y0) / 2); }
    if (C.buttons) { const b = C.buttons, w = (b.x1 - b.x0 - 10) / 2; ['Promises', 'My card'].forEach((t, i) => { add('talkbtn', { x0: b.x0 + i * (w + 10), x1: b.x0 + i * (w + 10) + w, y0: b.y0, y1: b.y1 }, t).style.fontSize = px(16 * k2); }); }
    for (const t of V.tags) tag(t, R.people.find(q => q.id === t.id), t.id === viewer, k2);
    if (state.press) for (const q of V.squares) add('press', q);
  }
  const who = R.people.find(q => q.id === viewer);
  stage.setAttribute('aria-label', all ? R.name + ', seen by ' + who.name + ': ' + R.people.map(p => p.name).join(', ') + (R.people.length > 1 ? ' are' : ' is') + ' in the room, with their name tags; ' + who.name + '\\u2019s own tag reads You.' : R.name + ': the painted room only, with nothing drawn over it');
  document.getElementById('room-caption').textContent = R.caption + (R.people.length > 1 ? ' Seen by ' + who.name + ': their own tag reads You.' : ' Seen by ' + who.name + ', whose own tag reads You.');
  const known = [...V.issues, ...V.tagCover.map(c => c.by.join(' and ') + '\\u2019s tag over ' + c.what + ' (' + c.pct + '%)')];
  document.getElementById('readout').textContent = !all ? 'Room only: the painting as this phone shows it, with the people, tags, controls, screens, lights and windows hidden.' : known.length ? 'Known here: ' + known.join('; ') + '. The room scene\\u2019s next version keeps tags off the monitors, the windows and the hatches.' : 'Every check passes here: everyone whole, every face and press area clear of the controls, every tag whole and apart, and nothing that must stay clear under a tag.';
  for (const [id, v] of [['rooms', state.room], ['viewers', viewer], ['show', state.show], ['phones', state.phone], ['texts', String(state.pct)], ['press', String(state.press)], ['motion', state.motion]]) for (const b of document.querySelectorAll('#' + id + ' button')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
  fit();
}
function seg(id, items, on) { const el = document.getElementById(id); el.innerHTML = ''; for (const [v, t] of items) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = t; b.onclick = () => { on(v); build(); }; el.appendChild(b); } }
function viewers() { seg('viewers', D.rooms[state.room].people.map(p => [p.id, p.name]), v => { state.viewer[state.room] = v; }); }
seg('rooms', D.order.map(c => [c, D.rooms[c].name]), v => { state.room = v; viewers(); });
viewers();
seg('show', [['all', 'Room and people'], ['room', 'Room only']], v => { state.show = v; });
seg('phones', D.phones.map(o => [o.key, o.key.replace('x', ' × ') + (o.words ? ' · ' + o.words : '')]), v => { state.phone = v; });
seg('texts', [['100', '100%'], ['200', '200%']], v => { state.pct = +v; });
seg('press', [['false', 'Hidden'], ['true', 'Shown']], v => { state.press = v === 'true'; });
seg('motion', [['moving', 'Moving'], ['still', 'Still']], v => { state.motion = v; });
addEventListener('resize', fit);
window.fixedRooms = { set(p) { if (p.viewer) { state.viewer[p.room ?? state.room] = p.viewer; delete p.viewer; } Object.assign(state, p); viewers(); build(); }, state: () => JSON.parse(JSON.stringify(state)), data: D };
build();
`;
const LINES = ORDER.map(code => `<dt>${esc(ROOMS[code].name)}</dt><dd>${esc(ROOMS[code].line[0].toUpperCase() + ROOMS[code].line.slice(1))}</dd>`).join('');
const html = `<title>Four Fixed Rooms</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="vendor/design/phone-ui/components/room-scene/ambient.css">
<style>${CSS}</style>
<div class="wrap">
  <header class="top">
    <span class="status">For your review · 29 November</span>
    <h1>The four fixed rooms, painted</h1>
    <p class="lede">The Command Room, the Hospital, the Jail and the Private Room at eye level. Each room is an AI-generated picture; the people, their name tags, the screens, the lights and the room’s controls are drawn by code.</p>
  </header>

  <section id="live" class="live" aria-label="The room chosen">
    <div class="controls"><div class="group"><span>Room</span><div class="seg" id="rooms"></div></div></div>
    <div class="phone-wrap" id="phone-wrap"><div class="phone" id="phone">
      <div class="bar" id="bar-top">Top bar</div>
      <div class="stage" id="stage" role="img" aria-label="The Command Room"></div>
      <div class="bar" id="bar-bot">Bottom bar</div>
    </div></div>
    <p class="caption" id="room-caption">${esc(rooms.FC.caption)}</p>
    <div class="controls">
      <div class="group"><span>Seen by</span><div class="seg" id="viewers"></div></div>
      <div class="group"><span>Show</span><div class="seg" id="show"></div></div>
      <div class="group"><span>Phone size</span><div class="seg" id="phones"></div></div>
      <div class="group"><span>Text size</span><div class="seg" id="texts"></div></div>
      <div class="group"><span>Press areas</span><div class="seg" id="press"></div></div>
      <div class="group"><span>Windows, screens and lights</span><div class="seg" id="motion"></div></div>
      <div class="readout" id="readout" aria-live="polite">Loading the room…</div>
    </div>
  </section>

  <section id="notes" class="owner-notes" aria-label="Notes">
    <div><p><b>The question for you.</b> If the four rooms look right, their pictures are done: say so. If something should change, say which room and what. The four rooms used ${COST.images} pictures, about $${COST.usd} of your $${COST.cap} cap.</p></div>
    <div><p><b>What changed from the plan you approved.</b></p><dl>${LINES}</dl></div>
    <div><p><b>What is painted, and what is code.</b> Each room is one painted picture, made by the image tool and recorded as AI-generated, with its furniture finished in code where the painting stopped short. The people, their name tags, the screens’ pictures, the voyage in the windows, the lights and the room’s controls are drawn by code. Where a painted piece is nearer than a person, it is drawn over them: the chart table in front of Atlas, and each patient’s blanket.</p></div>
    <div><p><b>Still to come.</b> The people are stand-ins in the plan’s poses, each labelled so in the team’s details. The people moving and lit, the doors opening, the drone, the food capsule’s and the ration hatch’s visits, and the Captain console’s inset come with the Motion builder’s work. The monitors, status lamps and door lights are the game’s to set: they are shown here in one plain state.${knownAny ? ' Where a name tag lies over a monitor, a window or the hatch, the room scene’s next version keeps it clear; the readout under the room says where.' : ''} To see a painting alone, choose Room only under Show.</p></div>
  </section>

  <details class="team" id="team"><summary>Details for the team</summary><div class="team-body">
  <section id="about">
    <span class="eyebrow">Mothership · the four fixed rooms · owner page · test page · version 1 · 29 November 2026</span>
    <p>Each room is its shared view in the PV6 camera of its camera report: straight lines, the phone’s 70° slice at 5° down. The stage draws the final plate; then, far to near in the room’s order, the openings code fills, the lifted layers and the people; then the tags, the room’s controls and the press areas. The people stand at their camera reports’ places (the Hospital’s patients at the places fitted to FH-2c’s beds, as sheet FH’s runs), each within 0.75 px on the plate; the tags, controls and press areas are the plan’s own view code (view.mjs), with the plan’s furniture taken out of its model: what the painted layers cover and what the people cover is measured on the picture. All ${ORDER.reduce((n, c) => n + facts[c].views, 0)} views run (${ORDER.map(c => `${esc(ROOMS[c].name)} ${facts[c].views}`).join(', ')}): three phones, two text sizes, each person in turn the viewer.</p>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>Plate</th><th>People</th><th>Layers</th><th>Drawn over a person</th><th>Model checks</th></tr></thead><tbody>${ROOM_ROWS}</tbody></table></div>
  </section>
  <section id="sources">
    <h2>The plates</h2>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>File</th><th>Bytes</th><th>File sha256</th><th>Pixels sha256</th></tr></thead><tbody>${SRC_ROWS}</tbody></table></div>
  </section>
  <section id="layers">
    <h2>The lifted layers</h2>
    <p>Each layer’s alpha is its sheet’s lift on the pinned picture, from the sheet’s dry run, checked against the lift record’s sha256; its colour is the final plate’s, so the Command Room’s console layer holds the capsule’s hatch. ${esc(ROOMS.FJ.layersLeftOut)}</p>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>Layer</th><th>Step</th><th>Lift record · kept picture</th><th>Alpha px</th><th>Box (plate px)</th><th>Alpha sha256</th></tr></thead><tbody>${LAYER_ROWS}</tbody></table></div>
  </section>
  <section id="live-code">
    <h2>What code draws in the painted openings</h2>
    <p>The room scene’s ambient layer (read-only copies below), each piece mapped from its place in the room scene onto the opening fitted to the painting and clipped to it: the windows’ voyage on the ship’s one clock, the console screens retyping, the key lamps, the wall ECG, the keypad’s cursor, the wall panel’s lamps and keys, the dust in the lamp’s light. What the game sets is drawn still, in one plain state. Under Reduce motion, and with Still chosen, the ambient layer stands at 0 s.</p>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>What</th><th>Drawn by</th></tr></thead><tbody>${LIVE_ROWS}</tbody></table></div>
    <div class="scroll wide"><table><thead><tr><th>Read-only copy</th><th>sha256</th></tr></thead><tbody>${VENDOR_ROWS}</tbody></table></div>
  </section>
  <section id="checks">
    <h2>The checks</h2>
    <p>Model checks: whole figures, tags inside and apart, press areas of 44 px or more, inside and clear of the controls, faces clear of the controls, of each other and of the tags. On the picture: the faces under the layers drawn after their person (counted when 10% or more), the things kept clear under the people, and the tags over the things kept clear.</p>
    <div class="scroll wide"><table><thead><tr><th>Room</th><th>Model issues</th><th>Faces under a layer</th><th>Kept clear, under a person</th><th>Tag cases</th></tr></thead><tbody>${CHECK_ROWS}</tbody></table></div>
    ${TAG_CASES ? `<h3>Where a tag lies over something kept clear</h3><p class="dim">For the room scene’s next version (0.6.0), which keeps tags off the monitors, the windows and the hatches (the Lead’s note on sheet FJ version 1.3).</p>${TAG_CASES}` : ''}
  </section>
  <section id="files">
    <h2>The pictures on this page</h2>
    <div class="scroll wide"><table><thead><tr><th>File</th><th>Bytes</th><th>sha256</th></tr></thead><tbody>${FILE_ROWS}</tbody></table></div>
  </section>
  <section id="spend">
    <h2>Spend</h2>
    <p>From ${esc(COST.from)}: ${COST.images} pictures, about $${COST.usd} in all, against the cap of under $${COST.cap} for the four rooms. This page made no picture and spent nothing.</p>
  </section>
  <section id="limits">
    <h2>What this test cannot show</h2>
    <ul><li>Motion and light: the stand-ins hold one pose and are not lit by the rooms’ lamps; the windows’ voyage runs on this device’s clock, not the match’s.</li><li>The game’s states: the monitors, status lamps and door lights are shown in one state; lights out is not shown.</li><li>Speed on a real phone, and how the rooms look inside the game’s own screens.</li></ul>
  </section>
  </div></details>
</div>
<div id="measure" aria-hidden="true" style="position:absolute;left:-10000px;top:0;width:1024px;height:768px;visibility:hidden;pointer-events:none"></div>
<script type="application/json" id="rooms-data">${JSON.stringify(DATA).replace(/</g, '\\u003c')}</script>
<script type="module">${APP}</script>`;
writeFileSync(PUB + 'owner-fixed-rooms.html', html);
console.log('owner-fixed-rooms.html', html.length, 'chars | rooms', ORDER.map(c => `${c} issues ${facts[c].issues.length} tag cases ${facts[c].tagCases.length}`).join(' | '));
