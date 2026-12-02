// The four fixed rooms' eye-level plan page, for the Lead and then the owner: the stand-in views on the three phones at both text
// sizes, the camera, each room's places, colours, furniture, items and the work each needs, the steps and the cost. Reads
// page/views.json (shots.mjs); writes page/fixed-rooms-plan.html. Generates nothing.
import { readFileSync, writeFileSync } from 'fs';
const DIR = new URL('./page/', import.meta.url).pathname;
const V = JSON.parse(readFileSync(DIR + 'views.json', 'utf8')), R = V.rooms, IDS = ['command-room', 'hospital', 'jail', 'capsule'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PH = { 402: '402 × 742', 390: '390 × 844', 430: '430 × 932' }, PHONES = [402, 390, 430];
const views = Object.values(V.views), passed = views.filter(v => !v.issues.length).length, checks = views.reduce((s, v) => s + v.eachViewer.length, 0);
const POSE = { captainTable: 'leaning on the chart table', bedLying: 'lying in the berth', bedSitting: 'sitting up in the berth', benchHunched: 'hunched on the bench', doorBack: 'at the door, back to us', wallLean: 'leaning on the wall', floorSit: 'sitting on the floor', sit: 'seated at the table' };
const m = n => `${(+n).toFixed(2)} m`;

// ---- each room from above: north (away from the camera) up, 1 m = 44 units; the camera at the open front with its 70° slice
function plan(id) {
  const r = R[id], S = 44, { W, D } = r.size, h = W / 2, X = x => (x * S).toFixed(1), Y = z => (-z * S).toFixed(1), out = [];
  out.push(`<rect x="${X(-h)}" y="${Y(D)}" width="${(W * S).toFixed(1)}" height="${(D * S).toFixed(1)}" class="p-floor"/>`);
  // the camera's 70° slice, to the walls
  const reach = a => { const t = Math.tan(a), zs = h / Math.abs(t); return zs < D ? [Math.sign(t) * h, zs] : [D * t, D]; };
  for (const a of [-35, 35]) { const [x, z] = reach((a * Math.PI) / 180); out.push(`<line x1="0" y1="0" x2="${X(x)}" y2="${Y(z)}" class="p-cone"/>`); }
  for (const o of r.objects) { const b = o.b; if (/cord|post|foot|bag|bulb/.test(o.name)) continue; const round = /table|IV stand|lamp shade/.test(o.name);
    const cls = o.kind === 'capsule' ? 'p-capsule' : o.kind === 'layer' ? 'p-furn2' : /head unit|console|frame/.test(o.name) ? 'p-dark' : 'p-furn';
    out.push(round ? `<ellipse cx="${X((b.x0 + b.x1) / 2)}" cy="${Y((b.z0 + b.z1) / 2)}" rx="${((b.x1 - b.x0) / 2 * S).toFixed(1)}" ry="${((b.z1 - b.z0) / 2 * S).toFixed(1)}" class="${cls}"/>` : `<rect x="${X(b.x0)}" y="${Y(b.z1)}" width="${((b.x1 - b.x0) * S).toFixed(1)}" height="${((b.z1 - b.z0) * S).toFixed(1)}" class="${cls}"/>`); }
  // what is on the walls: windows, doors, screens and the capsule hatch, drawn on the wall's line
  for (const f of r.flats) { const xs = f.pts.map(p => p[0]), zs = f.pts.map(p => p[2]), back = Math.abs(zs[0] - zs[2]) < 0.05 && zs[0] > D - 0.1, side = Math.abs(xs[0] - xs[2]) < 0.05;
    const cls = f.kind === 'window' ? 'p-window' : f.kind === 'door' && f.name !== 'door stripes' ? 'p-door' : f.kind === 'capsule' ? 'p-hatch' : ['screen', 'lamp'].includes(f.kind) && f.group ? 'p-mark' : null;
    if (!cls || (!back && !side)) continue;
    out.push(back ? `<line x1="${X(Math.min(...xs))}" y1="${Y(D)}" x2="${X(Math.max(...xs))}" y2="${Y(D)}" class="${cls}"/>` : `<line x1="${X(xs[0])}" y1="${Y(Math.min(...zs))}" x2="${X(xs[0])}" y2="${Y(Math.max(...zs))}" class="${cls}"/>`); }
  out.push(`<rect x="${X(-h)}" y="${Y(D)}" width="${(W * S).toFixed(1)}" height="${(D * S).toFixed(1)}" class="p-wall"/>`, `<line x1="${X(-h)}" y1="0" x2="${X(h)}" y2="0" class="p-open"/>`);
  for (const p of r.places) out.push(`<circle cx="${X(p.x)}" cy="${Y(p.z)}" r="11" class="p-person"/><text x="${X(p.x)}" y="${(+Y(p.z) + 4).toFixed(1)}" class="p-id">${p.id}</text>`);
  out.push(`<path d="M0 -2 L-9 12 L9 12 Z" class="p-cam"/><text x="0" y="28" class="p-note" text-anchor="middle">camera, 1.6 m up</text>`);
  const pad = 26;
  return `<svg viewBox="${(-h * S - pad).toFixed(0)} ${(-D * S - pad).toFixed(0)} ${(W * S + 2 * pad).toFixed(0)} ${(D * S + pad + 36).toFixed(0)}" role="img" aria-label="${esc(r.name)} from above: the camera at the open front, its 70° slice, the furniture and the places">${out.join('')}</svg>`;
}

// ---- tables
const placeRows = id => R[id].places.map(p => { const hs = PHONES.map(W => V.views[`${id}-${W}-100`].per[p.id].heightPx);
  return `<tr><td class="n">${p.id}</td><td>${esc(POSE[p.pose])}${p.mirror ? ' <span class="dim">(facing left)</span>' : ''}</td><td>${esc(p.name)}</td><td class="n">${p.x >= 0 ? '+' : '−'}${Math.abs(p.x).toFixed(2)}, ${p.z.toFixed(2)}</td><td class="n">${m(p.distM)}</td><td class="n">${hs.join(' · ')}</td><td class="n">${p.plate.at.map(n => Math.round(n)).join(', ')} · ${p.plate.standingPx}</td></tr>`; }).join('');
const KIND = { 'code-fill': ['Code fills a painted spot', 'fill'], film: ['A new drawing in the new view', 'film'], painted: ['Painted', 'paint'], overlay: ['Drawn over by code', 'paint'] };
const itemRows = id => R[id].items.map(it => `<tr><td>${esc(it.name)}${it.notOnMain ? ' <span class="pill warn">not on main</span>' : ''}</td><td><span class="kind ${KIND[it.kind][1]}">${KIND[it.kind][0]}</span></td><td>${esc(it.work)}</td><td>${esc(it.who)}</td></tr>`).join('');
const swatches = id => Object.entries(R[id].family).filter(([k]) => k !== 'source').map(([k, c]) => `<div class="sw"><i style="background:${c}"></i>${k} ${c}</div>`).join('');
const checkRows = IDS.flatMap(id => PHONES.flatMap(W => [100, 200].map(pct => { const v = V.views[`${id}-${W}-${pct}`], per = Object.values(v.per);
  const side = Math.min(...per.flatMap(c => [c.margins[0], c.margins[1]])), foot = Math.min(...per.map(c => c.margins[3]));
  const tagAt = [...new Set(v.tags.map(t => t.at.replace(/, nudged \d+ px/, ', nudged')))].join('; ');
  return `<tr><td>${R[id].name}</td><td class="n">${PH[W]}</td><td class="n">${pct}%</td><td>${v.issues.length ? `<span class="pill warn">${esc(v.issues.join('; '))}</span>` : `<span class="pill ok">pass · ${v.eachViewer.length} viewer${v.eachViewer.length > 1 ? 's' : ''}</span>`}</td><td class="n">${v.fov}°</td><td class="n">${side} px</td><td class="n">${foot} px</td><td>${esc(tagAt)}</td></tr>`; }))).join('');
const VIEWDATA = Object.fromEntries(Object.entries(V.views).map(([k, v]) => [k, { ok: !v.issues.length, n: v.eachViewer.length, fov: v.fov, people: Object.values(v.per).map(c => [c.name, c.heightPx, Math.min(c.margins[0], c.margins[1])]) }]));

const ROOMTEXT = {
  'command-room': {
    lede: 'One place: the Captain, leaning on the chart table. The camera looks across the table at the Captain, with the wide window and the console bank behind.',
    furniture: 'The chart table in the middle (1.5 m across), four chairs round it, the console bank along the window wall with its four screens and ten keys, three ceiling lamps.',
    notes: ['The table stands in front of the Captain, as today’s table layer does: its near half is lifted from the picture as a layer.', 'The food capsule stands on the console’s right end, beside the window’s frame, where ship life puts it.'] },
  hospital: {
    lede: 'The ward of four berths, the beds’ feet toward us. The front row (H1, H2) stands at the sides and the back row (H3, H4) between them, so every patient shows at eye level, with each berth’s monitor above its patient’s head.',
    furniture: 'Four berths, each with its head unit (monitor, status plate, status lamp, bed light), its pillow end and its blanket; the IV stand; the medicine cabinet and the wall ECG high on the back wall; the tall window between the back berths; the drone’s dock in the ceiling.',
    notes: ['At eye level a patient lying down shows the head and an arm over the blanket. The blankets are lifted from the picture as layers in front of the patients, as today’s berth layers are.', 'Today’s tall window moves to the middle of the back wall. At eye level, the front berths’ head units hide the back wall’s corners.', 'No food capsule: the Hospital has none.'] },
  jail: {
    lede: 'Four places: J1 on the bench, J2 beside the door, J3 leaning on the right wall, J4 on the floor in the far corner. Nobody stands in front of the door, the keypad, the lamp over the door or the ration hatch.',
    furniture: 'The striped door in the middle of the back wall, its caged lamp over it, the keypad on its right; the bench on the left wall with the vent and the tally marks above it; the pipe and basin on the right wall; the drain; one ceiling lamp.',
    notes: ['<b>Proposal for #96 and the owner:</b> J1 to J4 keep their order, so the order people enter in stays the same for the four. J5 and its cot are dropped.', 'J2 stands at the door’s left, beside its frame, so the door, its signal and the inspection slit stay clear.', 'The ration hatch is flush in the wall between the door’s frame and the keypad, where ship life puts it.'] },
  capsule: {
    lede: 'Two chairs facing across a round table under one lamp: P1 on the left, P2 on the right, the lower player number at P1, as the game seats them. Shown on the talk screen: under its top bar, with its two buttons at the foot.',
    furniture: 'The round table and its two chairs, the lamp hanging over the table, the sliding door in the middle of the back wall with its light over it, the wall panel on the right wall, the vent on the left.',
    notes: ['<b>Proposal:</b> the navy colours below, with the caption yellow for the lamp and the door light.', 'The door moves to the middle of the back wall, between the two chairs. Today it is at the back right, where P2 would sit in front of it at eye level.', 'On the talk screen at 390 × 844 and 430 × 932, the stage is taller than the plate covers at 70° across, so those two phones show the plate’s whole height at 67° and 66° across.', 'Its id is <code>capsule</code>, the name its pictures already have.'] },
};
const section = id => { const r = R[id], t = ROOMTEXT[id];
  return `<section class="room" id="${id === 'capsule' ? 'private-room' : id}" aria-labelledby="h-${id}">
<div class="room-head"><h2 id="h-${id}">${esc(r.name)}</h2><span class="pill">${r.places.length === 1 ? 'One place' : `${r.places.length} places`} · <code>${id}</code></span>${id === 'capsule' ? '<span class="pill rec">Colours: a proposal</span>' : ''}${id === 'jail' ? '<span class="pill rec">Four places: a proposal</span>' : ''}</div>
<p class="lede-s">${t.lede}</p>
<div class="pair">
  <figure><img src="today/${id}.webp" alt="${esc(r.name)} as the game draws it today" loading="lazy" width="${id === 'capsule' ? 427 : 640}" height="${id === 'capsule' ? 640 : 480}"><figcaption>Today: the room-drawing release’s picture</figcaption></figure>
  <figure class="planfig">${plan(id)}<figcaption>From above, ${m(r.size.W)} × ${m(r.size.D)}, ${m(r.size.H)} high. The camera stands in the open front; the lines are its 70° slice.</figcaption></figure>
</div>
<h3>The places</h3>
<div class="scroll"><table><thead><tr><th>Place</th><th>Pose (today’s)</th><th>Stand-in</th><th>Where (x, from the camera)</th><th>Distance</th><th>Height on 402 · 390 · 430 (px)</th><th>On the plate (x, y · a standing crew)</th></tr></thead><tbody>${placeRows(id)}</tbody></table></div>
<h3>Colours</h3>
<p class="dim">${esc(r.family.source)}.</p>
<div class="swatches">${swatches(id)}</div>
<h3>Furniture</h3>
<p>${t.furniture}</p>
<h3>The items the game uses, and the work each needs</h3>
<div class="scroll"><table class="items"><thead><tr><th>Item</th><th>Kind</th><th>The work</th><th>Who</th></tr></thead><tbody>${itemRows(id)}</tbody></table></div>
<ul class="notes">${t.notes.map(n => `<li>${n}</li>`).join('')}</ul>
</section>`; };

const html = `<title>Fixed Rooms at Eye Level</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600&display=swap">
<style>
/* Layout: one reading column; the four rooms side by side on the phones first (stacked on a phone), then a section a room. */
:root { --bg: #F3F4F7; --panel: #FFFFFF; --sunk: #E7E9EF; --fg: #161A24; --muted: #565E6E; --line: #D7DBE4; --accent: #6B4FA8; --accent-soft: #ECE6F7; --ok: #1D6B45; --ok-soft: #E2F3EA; --warn: #8A4B0F; --warn-soft: #FBEEDD; --film: #8C2D4A; --film-soft: #F8E3EA; --fill: #1F5F8A; --fill-soft: #E1EDF6;
  --plan-floor: #E4E6EC; --plan-wall: #161A24; --plan-furn: #A3A9B8; --plan-furn2: #C8CCD6; --plan-dark: #5B6274; --plan-person: #F1B84B; --plan-window: #3E8EDE; --plan-door: #C0392B; --plan-hatch: #E08A3C; --plan-cone: rgba(107, 79, 168, 0.45); --plan-text: #161A24;
  --f-body: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; --f-head: "Space Grotesk", Inter, system-ui, sans-serif; --f-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #0F1219; --panel: #171B25; --sunk: #1E2330; --fg: #E7EAF1; --muted: #9AA2B3; --line: #2A3040; --accent: #B9A2EC; --accent-soft: #2A2340; --ok: #6FD39E; --ok-soft: #173126; --warn: #F0B072; --warn-soft: #3A2817; --film: #F09AB4; --film-soft: #3A1D27; --fill: #8EC3EA; --fill-soft: #182B3A;
  --plan-floor: #1E2330; --plan-wall: #C9CEDA; --plan-furn: #4A5164; --plan-furn2: #3A4050; --plan-dark: #6B7388; --plan-person: #F1B84B; --plan-window: #6FB2F2; --plan-door: #E56A5C; --plan-hatch: #E08A3C; --plan-cone: rgba(185, 162, 236, 0.5); --plan-text: #E7EAF1; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #0F1219; --panel: #171B25; --sunk: #1E2330; --fg: #E7EAF1; --muted: #9AA2B3; --line: #2A3040; --accent: #B9A2EC; --accent-soft: #2A2340; --ok: #6FD39E; --ok-soft: #173126; --warn: #F0B072; --warn-soft: #3A2817; --film: #F09AB4; --film-soft: #3A1D27; --fill: #8EC3EA; --fill-soft: #182B3A;
  --plan-floor: #1E2330; --plan-wall: #C9CEDA; --plan-furn: #4A5164; --plan-furn2: #3A4050; --plan-dark: #6B7388; --plan-person: #F1B84B; --plan-window: #6FB2F2; --plan-door: #E56A5C; --plan-hatch: #E08A3C; --plan-cone: rgba(185, 162, 236, 0.5); --plan-text: #E7EAF1; color-scheme: dark }
body { background: var(--bg); color: var(--fg); font: 400 15px/1.55 var(--f-body); }
.wrap { max-width: 1120px; margin: 0 auto; padding-block: 28px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
h1, h2, h3 { font-family: var(--f-head); font-weight: 600; text-wrap: balance; margin: 0; }
h1 { font-size: clamp(28px, 5vw, 40px); line-height: 1.1; letter-spacing: -0.01em; }
h2 { font-size: 22px; line-height: 1.2; }
h3 { font-size: 15.5px; margin-top: 22px; }
p { margin: 10px 0 0; max-width: 72ch; }
ul, ol { margin: 10px 0 0; padding-left: 20px; max-width: 76ch; } li + li { margin-top: 7px; }
code { font-family: var(--f-mono); font-size: 13px; overflow-wrap: anywhere; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.eyebrow { font-size: 12px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent); margin: 0 0 8px; }
.lede { font-size: 17px; color: var(--muted); max-width: 66ch; }
.lede-s { color: var(--muted); }
.dim { color: var(--muted); }
.status { display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; padding: 6px 12px; border-radius: 999px; background: var(--warn-soft); color: var(--warn); font-size: 13px; font-weight: 600; }
.status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.status.ok { background: var(--ok-soft); color: var(--ok); }
.facts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--sunk); color: var(--muted); }
.facts .pill { font-size: 12.5px; padding: 4px 11px; }
.pill.ok { background: var(--ok-soft); color: var(--ok); } .pill.rec { background: var(--accent-soft); color: var(--accent); } .pill.warn { background: var(--warn-soft); color: var(--warn); }
.note { margin-top: 16px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px 16px; max-width: 80ch; }
.scroll { overflow-x: auto; margin-top: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); }
table { border-collapse: collapse; width: 100%; font-size: 13.5px; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 8px 11px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); font-weight: 600; background: var(--sunk); }
tr:last-child td { border-bottom: 0; }
td.n { white-space: nowrap; font-family: var(--f-mono); font-size: 12.5px; }
.scroll table { min-width: 640px; }
.kind { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.kind.fill { background: var(--fill-soft); color: var(--fill); } .kind.film { background: var(--film-soft); color: var(--film); } .kind.paint { background: var(--sunk); color: var(--muted); }
/* the four phones */
.controls { display: flex; flex-wrap: wrap; gap: 14px 22px; align-items: end; margin-top: 26px; }
.group { display: grid; gap: 6px; } .group > .name { font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.seg { display: flex; flex-wrap: wrap; gap: 6px; }
.seg button { font: 500 14px/1 var(--f-body); padding: 10px 14px; min-height: 40px; border-radius: 999px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); cursor: pointer; }
.seg button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.check { display: flex; gap: 8px; align-items: center; font-size: 14px; min-height: 40px; } .check input { width: 18px; height: 18px; accent-color: var(--accent); }
.phones { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-top: 18px; }
@media (max-width: 980px) { .phones { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 520px) { .phones { grid-template-columns: minmax(0, 1fr); } }
.phone { margin: 0; display: grid; gap: 8px; min-width: 0; }
.phone .frame { border-radius: 22px; overflow: hidden; background: #0F1117; box-shadow: 0 8px 24px rgba(10, 14, 30, 0.2); }
.phone img { display: block; width: 100%; height: auto; }
.phone figcaption { font-size: 13.5px; display: grid; gap: 2px; } .phone figcaption b { font-family: var(--f-head); font-size: 15px; } .phone .res { color: var(--ok); font-weight: 600; } .phone .res.bad { color: var(--warn); }
/* each room */
.room { margin-top: 52px; padding-top: 26px; border-top: 1px solid var(--line); }
.room-head { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: baseline; }
.pair { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 18px; margin-top: 16px; align-items: start; }
@media (max-width: 760px) { .pair { grid-template-columns: minmax(0, 1fr); } }
.pair figure { margin: 0; display: grid; gap: 6px; min-width: 0; } .pair img { width: 100%; height: auto; border-radius: 10px; border: 1px solid var(--line); background: #0F1117; }
.pair figcaption { font-size: 13px; color: var(--muted); }
.planfig svg { width: 100%; max-height: 420px; height: auto; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
.p-floor { fill: var(--plan-floor); } .p-wall { fill: none; stroke: var(--plan-wall); stroke-width: 4; } .p-open { stroke: var(--panel); stroke-width: 6; stroke-dasharray: 2 6; }
.p-furn { fill: var(--plan-furn); } .p-furn2 { fill: var(--plan-furn2); } .p-dark { fill: var(--plan-dark); } .p-capsule { fill: var(--plan-hatch); }
.p-window { stroke: var(--plan-window); stroke-width: 8; } .p-door { stroke: var(--plan-door); stroke-width: 8; } .p-hatch { stroke: var(--plan-hatch); stroke-width: 8; } .p-mark { stroke: var(--plan-text); stroke-width: 6; }
.p-cone { stroke: var(--plan-cone); stroke-width: 2; stroke-dasharray: 6 4; }
.p-person { fill: var(--plan-person); stroke: var(--plan-wall); stroke-width: 1.5; } .p-id { fill: #10141C; font: 700 10px var(--f-body); text-anchor: middle; }
.p-cam { fill: var(--accent); } .p-note { fill: var(--plan-text); font: 500 11px var(--f-body); }
.swatches { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.sw { display: grid; gap: 4px; font-size: 12px; color: var(--muted); font-family: var(--f-mono); } .sw i { display: block; width: 64px; height: 34px; border-radius: 6px; border: 1px solid var(--line); }
.notes { margin-top: 14px; }
.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; margin-top: 14px; }
.cols > div { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; min-width: 0; }
.cols h3 { margin: 0 0 6px; }
.cost td.n { text-align: right; }
.foot { margin-top: 52px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; } .foot p { max-width: 90ch; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
<div class="wrap">
<header>
<p class="eyebrow">Mothership · the fixed rooms · 28 November 2026</p>
<h1>Fixed rooms at eye level</h1>
<p class="lede">The Command Room, the Hospital, the Jail and the Private Room, each as one shared picture at eye level, the same for every player in the room, as you decided on 17 November. Their places are laid out again for that camera, keeping their ids and order. The people are stand-ins. No picture is made and nothing is spent before your go.</p>
<span class="status ok">Approved by the owner · 28 November</span>
<div class="facts"><span class="pill ok">${passed} of ${views.length} views pass: 4 rooms × 3 phones × 2 text sizes</span><span class="pill ok">Every person checked as the viewer: ${checks} checks</span><span class="pill">No pictures made · $0 of $5 spent</span><span class="pill">The Supply Room stays as the Food task’s environment</span></div>
</header>

<section aria-label="The four rooms on a phone">
<div class="controls">
  <div class="group"><span class="name" id="g-phone">Phone</span><div class="seg" data-set="phone" role="group" aria-labelledby="g-phone">${PHONES.map((W, i) => `<button type="button" id="b-phone-${W}" data-value="${W}" aria-pressed="${i === 0}">${PH[W]}${W === 402 ? ', in the app' : ''}</button>`).join('')}</div></div>
  <div class="group"><span class="name" id="g-pct">Text size</span><div class="seg" data-set="pct" role="group" aria-labelledby="g-pct"><button type="button" id="b-pct-100" data-value="100" aria-pressed="true">100%</button><button type="button" id="b-pct-200" data-value="200" aria-pressed="false">200%</button></div></div>
  <label class="check"><input type="checkbox" id="squares"> Show the press areas</label>
</div>
<div class="phones">${IDS.map(id => `<figure class="phone"><div class="frame"><img id="shot-${id}" src="shots/${id}-402-100.webp" width="402" height="742" alt="${esc(R[id].name)} at eye level with stand-ins, on a 402 by 742 phone at 100% text"></div><figcaption><b>${esc(R[id].name)}</b><span id="res-${id}" class="res"></span><span id="who-${id}" class="dim"></span></figcaption></figure>`).join('')}</div>
<p class="dim" style="margin-top:12px">Each picture shows the room as everyone in it sees it. The viewer here is the first place, whose tag reads “You”. The stand-ins are the approved crew drawings in each place’s own pose and the room’s own clothes, drawn flat and turned to the camera. The overlays are the room scene’s own, measured with its styles: the room’s name, its control or status pill, and the Board chip above them, as Rooms A and B were checked.</p>
</section>

<section class="room" aria-labelledby="h-camera">
<h2 id="h-camera">The camera</h2>
<p>Unlike Rooms A and B, where each player sees from their own place, a fixed room’s camera stands at its open front, so you see yourself with the others.</p>
<p>One camera per room, the same kind for all four, and the same lens as Rooms A and B’s views. It stands in the room’s open front, in the middle, 1.6 m up, and looks straight in. The lines stay straight. The phone shows a 70° slice across, 5° down. The plate is painted 1024 × 1536 at 80° across, with the horizon 714 px down, so every phone’s slice comes from the one picture.</p>
<div class="scroll"><table><thead><tr><th>Room</th><th>Room size</th><th>Across, on 402 · 390 · 430</th><th>The plate’s slice on 390 × 844 (x, y)</th><th>Overlays</th></tr></thead><tbody>
${IDS.map(id => { const r = R[id], s = V.views[`${id}-390-100`].slice; return `<tr><td>${esc(r.name)}</td><td class="n">${r.size.W} × ${r.size.D} × ${r.size.H} m</td><td class="n">${PHONES.map(W => V.views[`${id}-${W}-100`].fov + '°').join(' · ')}</td><td class="n">${Math.round(s.x0)}–${Math.round(s.x1)}, ${Math.round(s.y0)}–${Math.round(s.y1)}</td><td>${r.talk ? 'The talk screen: its top bar, its two buttons' : `The room’s name, ${r.control.kind === 'status' ? `the status pill “${esc(r.control.text)}”` : `the “${esc(r.control.text)}” button`}, the Board chip`}</td></tr>`; }).join('')}
</tbody></table></div>
</section>

${IDS.map(section).join('\n')}

<section class="room" aria-labelledby="h-supply">
<h2 id="h-supply">The Supply Room</h2>
<p>It stays as the Food task’s environment, with its current art and layout. You decided this today, about 13:57 UTC. It has no new picture and no plan here.</p>
</section>

<section class="room" aria-labelledby="h-capsules">
<h2 id="h-capsules">The food capsules</h2>
<p>They stand where ship life places them, on its branch (<code>claude/designer-ship-life</code>, <code>f60c6e80</code>), which is <b>not on main</b>. The Command Room’s is a counter unit on the console’s right end. The Jail’s is a ration hatch flush in the wall between the door’s frame and the keypad, reached without leaving the Jail. The Hospital and the Private Room have none. Each is painted closed. Code draws its states, and the Motion builder draws the visit in the new view.</p>
</section>

<section class="room" aria-labelledby="h-work">
<h2 id="h-work">The work, in order</h2>
<ol>
<li><b>This page:</b> the Lead first, then you. No picture is made for a room before you approve its layout (your rule of 17 November).</li>
<li><b>A sheet a room</b>, as for Rooms A and B: the camera report, the guide drawn from this layout, the prompts, and the masks for the windows, screens and doors. The Lead reviews each sheet before any picture.</li>
<li><b>The pictures</b>, in steps: the empty room, then the furniture, then the fixes. Each is checked against its guide for the horizon, the walls and where the furniture stands. A step is run again only when a check fails.</li>
<li><b>Code:</b> the fits of every screen, window and lamp, the masks, the layers lifted from the picture (the Command Room’s table, the blankets, the Private Room’s chairs), each room’s data, and the three-phone checks on the real picture.</li>
<li><b>The Motion builder:</b> the new drawings in the new view, which are the Captain console inset, the drone, the Jail door’s motion and the airlock, and the Private Room’s doors with the walks in and out. Also the visits to the two food capsules.</li>
<li><b>One page for you</b> with all four rooms painted, at 402 × 742, 390 and 430, with people and live screens. After your approval, the rooms are saved to GitHub as Rooms A and B were.</li>
</ol>
<div class="cols">
<div><h3>Who does what</h3><p style="margin-top:0">The Rooms builder: the sheets, the pictures, every fit, mask and layer. The Motion builder: every film. Integration and Frontend decide later how the game takes the painted rooms.</p></div>
<div><h3>Not in this plan</h3><p style="margin-top:0">The Board’s tiles keep today’s pictures and places until Integration decides how the Board takes the painted rooms. The Supply Room is not in this plan either.</p></div>
</div>
</section>

<section class="room" aria-labelledby="h-cost">
<h2 id="h-cost">The cost</h2>
<p>About six pictures a room at worst: three steps and up to three runs again. Room B’s step test was six pictures for about $0.35.</p>
<div class="scroll"><table class="cost"><thead><tr><th>Room</th><th>Pictures at worst</th><th>Cost at worst</th></tr></thead><tbody>
${IDS.map(id => `<tr><td>${esc(R[id].name)}</td><td class="n">6</td><td class="n">about $0.35</td></tr>`).join('')}
<tr><td><b>The four rooms</b></td><td class="n"><b>24</b></td><td class="n"><b>about $1.40</b></td></tr>
</tbody></table></div>
<p><b>The cap is under $5 for the four, as approved. Spent so far: $0 of $5.</b> Every picture made will be AI-generated and labelled so, with its record.</p>
</section>

<section class="room" aria-labelledby="h-checks">
<h2 id="h-checks">The checks</h2>
<p>Each view was checked with every person in the room as the viewer in turn. The checks are the same as for Rooms A and B. Everyone is whole on the screen. Each press area is at least 44 px, whole, apart from the others and clear of the overlays. No face is under an overlay or 10% or more behind furniture. The tags fit inside, stay apart and stay off faces. What each room keeps clear (the windows, screens, monitors, door, keypad, lamp, hatch and capsule) shows whole, with nobody in front of it.</p>
<div class="scroll"><table><thead><tr><th>Room</th><th>Phone</th><th>Text</th><th>Result</th><th>Across</th><th>Closest to a side</th><th>Above the foot</th><th>Tags</th></tr></thead><tbody>${checkRows}</tbody></table></div>
<p class="dim">At 200% text a tag can sit over a painted feature. In the Jail, for example, Echo’s tag sits over the door’s frame. The tags follow the room scene’s rules; only the people are kept off those features.</p>
</section>

<footer class="foot">
<p>The method: a flat blockout in each room’s colours, with the approved crew drawings as cut-outs (crew-drawing-1.0.0), placed and checked as in Rooms A and B’s layout tests. The room scene’s modules, its tag layout and its styles come from PR #284’s head (<code>5f1b1c83</code>), today’s pictures from the room-drawing release, the food capsules from ship life’s branch, and the colours from design tokens 0.5.0 (the Private Room’s are a proposal). Everything on this page is drawn by code. No picture was generated, and none of your reference pictures is used. Your decisions of 17 and 28 November are recorded on #280.</p>
</footer>
</div>
<script>
const DATA = ${JSON.stringify(VIEWDATA)}, IDS = ${JSON.stringify(IDS)}, NAMES = ${JSON.stringify(Object.fromEntries(IDS.map(id => [id, R[id].name])))};
const S = { phone: '402', pct: '100' };
const sq = document.getElementById('squares');
function show() {
  const W = +S.phone, H = { 402: 742, 390: 844, 430: 932 }[W];
  for (const id of IDS) {
    const k = id + '-' + S.phone + '-' + S.pct, d = DATA[k], img = document.getElementById('shot-' + id);
    img.src = 'shots/' + k + (sq.checked ? '-sq' : '') + '.webp'; img.width = W; img.height = H;
    img.alt = NAMES[id] + ' at eye level with stand-ins, on a ' + W + ' by ' + H + ' phone at ' + S.pct + '% text' + (sq.checked ? ', with the press areas' : '');
    const res = document.getElementById('res-' + id); res.textContent = d.ok ? 'Pass · ' + d.n + (d.n > 1 ? ' viewers' : ' viewer') + ' · ' + d.fov + '° across' : 'Needs work'; res.className = 'res' + (d.ok ? '' : ' bad');
    document.getElementById('who-' + id).textContent = d.people.map(p => p[0] + ' ' + p[1] + ' px').join(' · ');
  }
}
for (const seg of document.querySelectorAll('.seg')) seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S[seg.dataset.set] = b.dataset.value; for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); show(); });
sq.addEventListener('change', show);
show();
</script>`;
writeFileSync(DIR + 'fixed-rooms-plan.html', html);
console.log('wrote', (html.length / 1024).toFixed(1), 'KB;', passed, 'of', views.length, 'views pass;', checks, 'checks');
