// One phone view of a fixed room at eye level, drawn and checked as Rooms A and B's layout tests were (rooma/vis/visA.mjs), with
// the same camera rule (PV6's: straight lines, the phone's 70° slice at 5° down, at eye height 1.6 m), shared by everyone in the
// room. Everyone in the room is drawn and tagged; the viewer's own tag reads "You". The room's overlays are the room scene's own,
// measured with its styles (measured.json): its name label, its control or status pill, and the Board chip above them (as Rooms
// A and B's tests stacked them). The Private Room is shown on the talk screen: under the top bar, its two buttons at the foot.
import { readFileSync } from 'fs';
import { camera, project, UNIT_M, DEG, TOP, BOT } from '../roomb/ring/ring4b.mjs';
import { layoutTags } from '../pr284/design/phone-ui/components/tag-layout.mjs';
import { skeletonOf } from '../pr284/apps/game/hosted/scene-drawing/gestures.mjs';
import { pressPoint } from '../pr284/apps/game/hosted/scene-drawing/frame.mjs';
import { pressSide } from '../pr284/apps/game/hosted/board-v2-drawing/fit-four.mjs';
import { sittingPose } from '../pr284/design/board-v2/figures/capsule.mjs';
export { DEG, TOP, BOT };

const DIR = new URL('./', import.meta.url).pathname;
const M = JSON.parse(readFileSync(DIR + 'measured.json', 'utf8'));
const ALPHA = Object.fromEntries(Object.entries(JSON.parse(readFileSync(DIR + 'alpha.json', 'utf8'))).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
const FONT = 'font-family="-apple-system, system-ui, sans-serif"';
const f1 = n => (+n).toFixed(1);
export const FOV = 70, PITCH = -5;
// The plate: 1024 x 1536, straight lines, 80° across, its axis 5° down (the horizon at 714 px), as PV6's. Each phone shows the
// middle 70° of it; where a stage is taller than the plate covers at 70° (the talk screen on the two taller phones), it shows the
// plate's whole height and a little less across.
export const PLATE = { W: 1024, H: 1536, fov: 80 }; PLATE.f = (PLATE.W / 2) / Math.tan((PLATE.fov / 2) * Math.PI / 180); PLATE.hy = PLATE.H / 2 + PLATE.f * Math.tan(-5 * Math.PI / 180);
export const fovFor = (W, SH) => Math.min(FOV, (2 * Math.atan(((PLATE.H / 2) * W) / (PLATE.f * SH)) * 180) / Math.PI);
export const skeletonFor = p => (p.pose === 'sit' ? sittingPose('sit') : skeletonOf(p.pose));

const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const box2 = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const nearBox = (b, c, r) => Math.hypot(Math.max(b.x0, Math.min(c[0], b.x1)) - c[0], Math.max(b.y0, Math.min(c[1], b.y1)) - c[1]) < r;
const seenQ = (cam, q) => { const p0 = q.pts[0], d = [cam.C[0] - p0[0], cam.C[1] - p0[1], cam.C[2] - p0[2]]; return d[0] * q.n[0] + d[1] * q.n[1] + d[2] * q.n[2] > 0; };
export const spriteRect = fg => ({ left: fg.anchor[0] - (fg.p.mirror ? 148 : 152) * fg.u, top: fg.anchor[1] - 273 * fg.u, size: 300 * fg.u, flip: !!fg.p.mirror });
function paints(r, key, x, y) { let sx = ((x - r.left) / r.size) * 300; const sy = ((y - r.top) / r.size) * 300; if (r.flip) sx = 300 - sx; return !(sx < 0 || sy < 0 || sx >= 300 || sy >= 300) && ALPHA[key][Math.floor(sy) * 300 + Math.floor(sx)] === 1; }
const boxOf = pp => { const xs = pp.map(p => p[0]), ys = pp.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };

// A person as a flat cut-out turned to the camera: where the anchor, head, press point and painted box land.
export function figure(cam, p) {
  const v = cam.view([p.x, p.Y, p.z]); if (v[2] < 0.25) return null;
  const u = (cam.f * UNIT_M) / cam.dist(v), [ax, ay] = cam.proj(v), sk = skeletonFor(p), m = p.mirror ? -1 : 1, at = ([x, y]) => [ax + m * (x - 62) * u, ay + (y - 233) * u];
  const [bx0, by0, bx1, by1] = M.boxes[`${p.room}-${p.id}`], xs = [at([bx0 - 90, 0])[0], at([bx1 - 90, 0])[0]];
  return { id: p.id, z: cam.dist(v), u, anchor: [ax, ay], head: at(sk.head), headR: 30 * u, press: at(pressPoint(sk)), side: pressSide(u), box: [Math.min(...xs), at([0, by0 - 40])[1], Math.max(...xs), at([0, by1 - 40])[1]], p };
}

export function stageOf(room, W, H) { return room.talk ? { top: TOP, SH: H - TOP } : { top: TOP, SH: H - TOP - BOT }; }

export function phoneView(room, { W = 390, H = 844, pct = 100, viewer = null, squares: showSquares = true, ink = true } = {}) {
  const { SH } = stageOf(room, W, H), m = M[pct], k2 = pct / 100, T = room.T;
  const fov = fovFor(W, SH), f = W / 2 / Math.tan((fov / 2) * DEG), hy = SH / 2 + f * Math.tan(PITCH * DEG);
  const cam = camera({ C: room.camera.C, yaw: 0, f, cx: W / 2, hy, mode: 'rect' });
  const poly = (pts, fill, line = true) => `<polygon points="${pts.map(p => p.map(f1).join(',')).join(' ')}" fill="${fill}"${line && ink ? ` stroke="${T.deep}" stroke-width="0.9" stroke-linejoin="round"` : ''}/>`;
  // the shell and what is painted flat on the walls, floor and ceiling (behind everything); things on furniture go with the furniture
  const wallQuads = room.quads.filter(q => !q.front && !q.berth), onFurniture = room.quads.filter(q => q.front || q.berth);
  const shell = wallQuads.filter(q => ['floor', 'ceiling', 'seam'].includes(q.kind) || seenQ(cam, q)).map(q => { const pp = project(cam, q.pts); return pp && { q, pp, svg: poly(pp, q.fill, !['seam', 'light'].includes(q.kind)) }; }).filter(Boolean);
  const items = room.objects.map(o => ({ z: o.depth != null ? cam.dist(cam.view([o.c[0], o.c[1], o.depth])) : cam.dist(cam.view(o.c)), kind: 'object', name: o.name, okind: o.kind,
    polys: o.faces.filter(fc => !fc.n || seenQ(cam, fc) || fc.cyl).map(fc => ({ pp: project(cam, fc.pts), fill: fc.fill, cyl: fc.cyl })).filter(x => x.pp) }));
  for (const it of items) { // a cylinder's sides: only those facing the camera
    it.polys = it.polys.filter(x => { if (!x.cyl) return true; const c = x.pp.reduce((s, p) => [s[0] + p[0] / x.pp.length, s[1] + p[1] / x.pp.length], [0, 0]); return true; });
    it.svg = it.polys.map(x => poly(x.pp, x.fill)).join(''); }
  for (const q of onFurniture) { const pp = seenQ(cam, q) ? project(cam, q.pts) : null; if (pp) { const c = q.pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]); items.push({ z: cam.dist(cam.view(c)) - 0.02, kind: 'flat', name: q.name, q, polys: [{ pp, fill: q.fill }], svg: poly(pp, q.fill) }); } }
  const people = room.people.map(p => ({ p, fg: figure(cam, p) })).filter(a => a.fg);
  for (const { p, fg } of people) { const r = spriteRect(fg), xc = r.left + r.size / 2; items.push({ z: fg.z - 0.03, kind: 'figure', id: p.id, key: `${p.room}-${p.id}`, rect: r, svg: `<image href="../standins/${p.room}-${p.id}.png" x="${f1(r.left)}" y="${f1(r.top)}" width="${f1(r.size)}" height="${f1(r.size)}"${r.flip ? ` transform="translate(${f1(2 * xc)} 0) scale(-1 1)"` : ''}/>` }); }
  items.sort((a, b) => b.z - a.z);
  const figs = people.map(a => ({ ...a.fg, id: a.p.id, name: a.p.name, num: a.p.num, self: a.p.id === viewer, key: `${a.p.room}-${a.p.id}` }));
  // the overlays: the room's name, its control or status pill, the Board chip above it; on the talk screen, its two buttons
  const chrome = [];
  let label = null, ctl = null, chip = null, buttons = null;
  if (room.talk) { const bh = m.talkButtons[0]; buttons = { x0: 16, x1: W - 16, y0: SH - 34 - 18 - bh, y1: SH - 34 - 18 }; chrome.push(['buttons', buttons]); }
  else {
    const [lw, lh] = m[`l-${room.id}`]; label = { x0: 12, y0: 10, x1: 12 + lw, y1: 10 + lh }; chrome.push(['label', label]);
    if (room.control) { const [cw, ch] = m[room.control.id]; ctl = { x0: W / 2 - cw / 2, x1: W / 2 + cw / 2, y1: SH - 32, y0: SH - 32 - ch }; chrome.push([room.control.kind === 'status' ? 'status pill' : 'control', ctl]); }
    const below = ctl ? ctl.y0 - 8 : SH - 32; chip = { x0: W / 2 - m.chip[0] / 2, x1: W / 2 + m.chip[0] / 2, y1: below, y0: below - m.chip[1] }; chrome.push(['Board chip', chip]);
  }
  const squares = figs.map(fg => ({ id: fg.id, x0: fg.press[0] - fg.side / 2, x1: fg.press[0] + fg.side / 2, y0: fg.press[1] - fg.side / 2, y1: fg.press[1] + fg.side / 2 }));
  const faces = figs.map(fg => { const r = fg.headR * 0.85; return { x0: fg.head[0] - r, x1: fg.head[0] + r, y0: fg.head[1] - r, y1: fg.head[1] + r }; });
  const size = fg => m[`${fg.self ? 'y' : 't'}-${room.id}-${fg.id}`];
  const tagsIn = figs.map(fg => ({ seat: fg.id, at: { x: fg.press[0], bottom: fg.press[1] + fg.side / 2 }, width: size(fg)[0], height: size(fg)[1], self: fg.self }));
  const keepClear = [...chrome.map(([, b]) => b), ...faces].map(b => ({ left: b.x0, top: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0 }));
  const issues = [];
  const laid = layoutTags({ panel: { width: W, height: SH }, pad: 4, gap: 2, lift: 2, footClear: 34, keepClear, tags: tagsIn });
  const accepted = laid.places.map(pl => { const t = tagsIn.find(x => x.seat === pl.seat); return { id: pl.seat, x0: pl.left, x1: pl.left + t.width, y0: pl.top, y1: pl.top + t.height }; });
  // tags at the feet (Room B's five-view page, 18 November): just under the feet; else the smallest nudge, at most 6 px; else the
  // accepted layout's place
  const tags = [], blockers = [...chrome.map(([, b]) => b), ...faces];
  const free = b => b.x0 >= 4 && b.x1 <= W - 4 && b.y0 >= 4 && b.y1 <= SH - 34 && !blockers.some(o => box2(b, o)) && !tags.some(o => box2(b, o));
  for (const fg of [...figs].sort((a, b) => b.anchor[1] - a.anchor[1])) { const t = tagsIn.find(x => x.seat === fg.id), x0 = fg.anchor[0] - t.width / 2, y0 = fg.anchor[1] + 4;
    let put = null; for (let r = 0; r <= 6 && !put; r += 1) for (const [dx, dy] of r ? [[0, -r], [0, r], [-r, 0], [r, 0], [-r, -r], [r, -r], [-r, r], [r, r]] : [[0, 0]]) { const b = { id: fg.id, x0: x0 + dx, x1: x0 + dx + t.width, y0: y0 + dy, y1: y0 + dy + t.height }; if (free(b)) { put = { ...b, at: r ? `the feet, nudged ${r} px` : 'the feet' }; break; } }
    tags.push(put ?? { ...accepted.find(a => a.id === fg.id), at: 'the accepted place' }); }
  // where a tag that could not go to the feet would meet one that did, every tag takes the room scene's own layout (apart by rule)
  if (tags.some(t => t.at === 'the accepted place' && tags.some(o => o !== t && box2(t, o)))) tags.splice(0, tags.length, ...accepted.map(a => ({ ...a, at: 'the room scene’s layout' })));
  // the checks
  const per = {};
  for (const fg of figs) {
    const sq = squares.find(s => s.id === fg.id), tag = tags.find(t => t.id === fg.id), it = items.findIndex(i => i.kind === 'figure' && i.id === fg.id), nearer = it >= 0 ? items.slice(it + 1) : [];
    const pts = []; { const r = 0.8 * fg.headR; for (let gy = -1; gy <= 1.001; gy += 0.125) for (let gx = -1; gx <= 1.001; gx += 0.125) if (gx * gx + gy * gy <= 1) pts.push([fg.head[0] + gx * r, fg.head[1] + gy * r]); }
    const cover = {}; for (const [x, y] of pts) { let by = null; for (const n2 of nearer) { if (n2.kind !== 'figure') { if (n2.polys.some(q => inPoly(q.pp, x, y))) by = n2.name; } else if (paints(n2.rect, n2.key, x, y)) by = room.people.find(q => q.id === n2.id).name; } if (by) cover[by] = (cover[by] ?? 0) + 1; }
    const c = per[fg.id] = { name: fg.name, distM: +fg.z.toFixed(2), heightPx: Math.round(239.7 * fg.u), whole: fg.box[0] >= 0 && fg.box[2] <= W && fg.box[1] >= 0 && fg.box[3] <= SH,
      margins: [Math.round(fg.box[0]), Math.round(W - fg.box[2]), Math.round(fg.box[1]), Math.round(SH - fg.box[3])], tagAt: tag?.at ?? null, press: +fg.side.toFixed(1),
      pressInside: sq.x0 >= 0 && sq.x1 <= W && sq.y0 >= 0 && sq.y1 <= SH, tagged: !!tag, faceCovered: Object.fromEntries(Object.entries(cover).map(([n, c3]) => [n, Math.round((100 * c3) / pts.length)])) };
    if (!c.whole) issues.push(`${fg.name} cut off`); if (!c.tagged) issues.push(`${fg.name} has no tag`); if (c.press < 44) issues.push(`${fg.name}'s press area under 44 px`); if (!c.pressInside) issues.push(`${fg.name}'s press area not whole`);
    for (const [n, b] of chrome) { if (box2(sq, b)) issues.push(`${fg.name}'s press area under the ${n}`); if (nearBox(b, fg.head, fg.headR * 0.8)) issues.push(`${fg.name}'s face under the ${n}`); }
    if (tag) for (const o of figs) if (nearBox(tag, o.head, o.headR * 0.8)) issues.push(`${fg.name}'s tag on ${o.name}'s face`);
    for (const [n, val] of Object.entries(c.faceCovered)) if (val >= 10) issues.push(`${fg.name}'s face ${val}% behind ${n}`);
  }
  for (let i = 0; i < figs.length; i += 1) for (let j = i + 1; j < figs.length; j += 1) { if (Math.hypot(figs[i].head[0] - figs[j].head[0], figs[i].head[1] - figs[j].head[1]) < figs[i].headR + figs[j].headR + 4) issues.push(`faces ${figs[i].name}/${figs[j].name} touch`); if (box2(squares[i], squares[j])) issues.push(`press ${figs[i].name}/${figs[j].name} overlap`); }
  if (!laid.inside) issues.push('a tag does not fit inside'); if (!laid.apart) issues.push('tags touch');
  // the things kept clear: how much of each is painted over by a person, and whether it is in the picture
  const clear = (room.clear ?? []).map(cl => {
    const polys = cl.group ? shell.filter(s => s.q.group === cl.group).map(s => s.pp) : cl.kind ? items.filter(i => i.kind === 'flat' && i.q.kind === cl.kind).flatMap(i => i.polys.map(x => x.pp))
      : cl.quad ? items.filter(i => i.kind === 'flat' && i.name === cl.quad).flatMap(i => i.polys.map(x => x.pp)) : items.filter(i => i.name === cl.object).flatMap(i => i.polys.map(x => x.pp));
    if (!polys.length) return { name: cl.name, inPicture: false, covered: {} };
    const b = boxOf(polys.flat()), cov = {}; let n = 0, inside = 0;
    for (let gy = 0; gy <= 1.0001; gy += 0.05) for (let gx = 0; gx <= 1.0001; gx += 0.05) { const x = b.x0 + gx * (b.x1 - b.x0), y = b.y0 + gy * (b.y1 - b.y0); if (!polys.some(pp => inPoly(pp, x, y))) continue; n += 1; if (x >= 0 && x <= W && y >= 0 && y <= SH) inside += 1;
      for (const { p, fg } of people) if (paints(spriteRect(fg), `${p.room}-${p.id}`, x, y)) cov[p.name] = (cov[p.name] ?? 0) + 1; }
    const covered = Object.fromEntries(Object.entries(cov).map(([k, v]) => [k, Math.round((100 * v) / Math.max(1, n))]).filter(([, v]) => v > 0));
    const shownPct = Math.round((100 * inside) / Math.max(1, n));
    for (const [who, v] of Object.entries(covered)) issues.push(`${cl.name} ${v}% behind ${who}`);
    if (shownPct < 100) issues.push(`${cl.name} ${shownPct}% in the picture`);
    return { name: cl.name, inPicture: shownPct > 0, shownPct, covered, box: { x0: Math.round(b.x0), y0: Math.round(b.y0), x1: Math.round(b.x1), y1: Math.round(b.y1) } };
  });
  // drawing
  const pill = (t, fg) => { const h = t.y1 - t.y0, r = h / 2, d = 20 * k2, self = fg.self;
    return `<rect x="${f1(t.x0)}" y="${f1(t.y0)}" width="${f1(t.x1 - t.x0)}" height="${f1(h)}" rx="${f1(r)}" fill="${self ? '#F4EBDD' : 'rgba(12,15,22,0.86)'}" stroke="${self ? '#10141C' : 'rgba(244,235,221,0.28)'}" stroke-width="1.5"/>`
      + `<circle cx="${f1(t.x0 + 3 * k2 + d / 2)}" cy="${f1(t.y0 + r)}" r="${f1(d / 2)}" fill="${self ? '#10141C' : '#F4EBDD'}"/><text x="${f1(t.x0 + 3 * k2 + d / 2)}" y="${f1(t.y0 + r + 4.2 * k2)}" text-anchor="middle" ${FONT} font-size="${12 * k2}" font-weight="800" fill="${self ? '#F4EBDD' : '#10141C'}">${fg.num}</text>`
      + `<text x="${f1(t.x0 + 3 * k2 + d + 5 * k2 + (fg.p.office ? 19 * k2 : 0))}" y="${f1(t.y0 + r + 4.5 * k2)}" ${FONT} font-size="${13 * k2}" font-weight="600" fill="${self ? '#10141C' : '#F4EBDD'}">${self ? 'You' : fg.name}${fg.p.status ? `<tspan font-weight="500" fill="${self ? '#5A5650' : '#B9C4D3'}"> · ${fg.p.status}</tspan>` : ''}</text>`
      + (fg.p.office ? `<circle cx="${f1(t.x0 + 3 * k2 + d + 5 * k2 + 7 * k2)}" cy="${f1(t.y0 + r)}" r="${f1(9 * k2)}" fill="#F7C52B"/>` : ''); };
  const sqSvg = b => `<rect x="${f1(b.x0)}" y="${f1(b.y0)}" width="${f1(b.x1 - b.x0)}" height="${f1(b.y1 - b.y0)}" fill="none" stroke="#00E5FF" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.9"/>`;
  const bars = `<rect width="${W}" height="${TOP}" fill="#0F1117"/><text x="${W / 2}" y="${TOP / 2 + 22}" text-anchor="middle" ${FONT} font-size="12" fill="#5B6273">${room.talk ? 'Top bar · Private talk' : 'Top bar'}</text>` + (room.talk ? '' : `<rect y="${H - BOT}" width="${W}" height="${BOT}" fill="#0F1117"/><text x="${W / 2}" y="${H - BOT / 2 + 4}" text-anchor="middle" ${FONT} font-size="12" fill="#5B6273">Bottom bar</text>`);
  let overlay = '';
  if (label) overlay += `<g transform="translate(${label.x0} ${label.y0}) skewX(-9) rotate(-1.4)"><rect width="${label.x1 - label.x0}" height="${label.y1 - label.y0}" fill="#F7C52B" stroke="#10141C" stroke-width="2"/></g><text x="${f1((label.x0 + label.x1) / 2)}" y="${f1(label.y0 + (label.y1 - label.y0) / 2 + 5.5 * k2)}" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-size="${15 * k2}" font-weight="800" letter-spacing="${0.9 * k2}" fill="#10141C">${room.name.toUpperCase()}</text>`;
  if (chip) overlay += `<rect x="${f1(chip.x0)}" y="${f1(chip.y0)}" width="${f1(chip.x1 - chip.x0)}" height="${f1(chip.y1 - chip.y0)}" rx="16" fill="rgba(12,15,22,0.86)" stroke="rgba(244,235,221,0.4)" stroke-dasharray="4 3"/><text x="${f1(W / 2)}" y="${f1(chip.y0 + (chip.y1 - chip.y0) / 2 + 4.5 * k2)}" text-anchor="middle" ${FONT} font-size="${13 * k2}" font-weight="600" fill="#F4EBDD">Other rooms on the Board</text>`;
  if (ctl) overlay += `<rect x="${f1(ctl.x0)}" y="${f1(ctl.y0)}" width="${f1(ctl.x1 - ctl.x0)}" height="${f1(ctl.y1 - ctl.y0)}" rx="${f1((ctl.y1 - ctl.y0) / 2)}" fill="#F4EBDD"/><text x="${f1(W / 2 + (room.control.kind === 'status' ? 6 : 11) * k2)}" y="${f1((ctl.y0 + ctl.y1) / 2 + 5 * k2)}" text-anchor="middle" ${FONT} font-size="${(room.control.kind === 'status' ? 13 : 15) * k2}" font-weight="600" fill="#10141C">${room.control.text}</text>`;
  if (buttons) { const w = (buttons.x1 - buttons.x0 - 10) / 2; for (const [i, t] of [[0, 'Promises'], [1, 'My card']]) { const x = buttons.x0 + i * (w + 10); overlay += `<rect x="${f1(x)}" y="${f1(buttons.y0)}" width="${f1(w)}" height="${f1(buttons.y1 - buttons.y0)}" rx="14" fill="#1E2433" stroke="rgba(244,235,221,0.25)"/><text x="${f1(x + w / 2)}" y="${f1((buttons.y0 + buttons.y1) / 2 + 5.5 * k2)}" text-anchor="middle" ${FONT} font-size="${16 * k2}" font-weight="600" fill="#F4EBDD">${t}</text>`; } }
  const stage = `<rect width="${W}" height="${SH}" fill="${T.deep}"/>${shell.map(s => s.svg).join('')}${items.map(i => i.svg).join('')}${showSquares ? squares.map(sqSvg).join('') : ''}${tags.map(t => pill(t, figs.find(x => x.id === t.id))).join('')}${overlay}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#0F1117"/>${bars}<svg x="0" y="${TOP}" width="${W}" height="${SH}" viewBox="0 0 ${W} ${SH}" overflow="hidden">${stage}</svg></svg>`;
  const k = (2 * PLATE.f * Math.tan((fov / 2) * DEG)) / W, slice = { x0: +(PLATE.W / 2 - (W / 2) * k).toFixed(1), x1: +(PLATE.W / 2 + (W / 2) * k).toFixed(1), y0: +(PLATE.H / 2 - (SH / 2) * k).toFixed(1), y1: +(PLATE.H / 2 + (SH / 2) * k).toFixed(1) };
  return { svg, issues: [...new Set(issues)], per, clear, cam, fov: +fov.toFixed(1), slice, f: +f.toFixed(2), hy: +hy.toFixed(1), SH, tags, squares, chrome: Object.fromEntries(chrome), figs: figs.map(fg => ({ id: fg.id, name: fg.name, anchor: fg.anchor.map(n => +n.toFixed(1)), head: fg.head.map(n => +n.toFixed(1)), u: +fg.u.toFixed(4), box: fg.box.map(n => +n.toFixed(1)) })) };
}
