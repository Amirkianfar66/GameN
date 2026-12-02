// The fixed rooms' sheets (FC, FH, FJ, FP): the guides, from the approved layout (../rooms.mjs, the plan page "Fixed Rooms at Eye
// Level" at version 1795876364-6a19, approved by the owner on 28 November, #280 at 1d9ad63a). The painting is PV6's, as Rooms A and
// B's: 1024 x 1536, straight lines, 80° across (focal 610.2 px), level, the horizon at y 714, so each phone's slice (70° at 5° down;
// the talk screen's taller stages 66.8° and 66° at 390 x 844 and 430 x 932) is a centred crop of it. The camera is the room's one
// shared camera: in its open front, in the middle, 1.6 m up, looking straight in. The colour plan is the room's own family (tokens
// 0.5.0; the Private Room's navy a proposal) with its own light: the lamps' cream cores, their glow on the ceiling and the walls'
// upper parts, pools of light on the floor, the walls darker toward their foot. Openings code fills (windows and screens) are flat
// black; lamps code lights are drawn unlit. Usage: node guideF.mjs <FC|FH|FJ|FP>. Writes, for the room, <x>-empty.svg (step 1's
// input), <x>-guide-s2.svg (with the furniture), <x>-guide.svg (with the step-3 piece too, where the room has one), <x>-regions.svg and
// <x>-empty-regions.svg (the colour check's maps), <x>-furniture.svg and <x>-stations.svg (step 2's outlines and their label map),
// <x>-capsule.svg and <x>-capsule-label.svg (step 3's, where the room has one), <x>-openings.svg (each opening in its own grey),
// <x>-empty-annotated.svg (for checking: the phones' slices, the pieces, the openings and the stand-ins), pieces-<x>.json and
// openings-<x>.json. Generates no picture.
import { writeFileSync, readFileSync } from 'fs';
import { camera, project } from '../../roomb/ring/ring4b.mjs';
import { BUILD, FAMILY, EYE } from '../rooms.mjs';
import { figure, spriteRect, fovFor, stageOf } from '../view.mjs';
const DIR = new URL('./', import.meta.url).pathname, DEG = Math.PI / 180;
export const GW = 1024, GH = 1536, ACROSS = 80, FP = GW / 2 / Math.tan((ACROSS / 2) * DEG), GHY = 714, GCX = 512;
export const WARM = { cream: '#FCE3A0', paper: '#F4EBDD', ink: '#10141C', capsule: '#E08A3C', capsuleLight: '#F2B07A' };
export const MAP = { back: '#FF0000', left: '#00FF00', right: '#0000FF', deck: '#FFFF00', window: '#FF00FF', lamp: '#FFC800' };
export const POOL_R = 1.3;   // the Private Room's lamp pool in the map (sheet FP version 3), metres
export const SHEETS = {
  FJ: { room: 'jail', name: 'Sheet FJ', file: 'fj' },
  FH: { room: 'hospital', name: 'Sheet FH', file: 'fh' },
  FC: { room: 'command-room', name: 'Sheet FC', file: 'fc' },
  FP: { room: 'capsule', name: 'Sheet FP', file: 'fp' },
};
// Each room's steps: what step 1 paints with the empty room (objects that are part of the room's build), step 2's pieces (each a
// name and its objects; a piece is one masked shape's part and one lifted layer), step 3's piece (the food capsule, where the room has
// one) and the openings code fills or draws over (names of flats, or of quads on furniture).
export const STEPS = {
  jail: { step1: ['pipe'], step2: [['bench', ['bench']], ['basin', ['basin']]], step3: { name: 'ration hatch', flat: 'ration hatch' },
    openings: [['door', ['door', 'door stripes'], 'door'], ['door signal', ['door signal'], 'lamp'], ['inspection slit', ['inspection slit'], 'painted'], ['caged lamp', ['caged lamp'], 'lamp'], ['keypad', ['keypad'], 'screen'], ['ration hatch', ['ration hatch'], 'capsule']] },
  hospital: { step1: [], step2: ['H1', 'H2', 'H3', 'H4'].flatMap(id => [[`berth ${id} head`, [`berth ${id} head unit`, `berth ${id} pillow end`]], [`berth ${id} blanket`, [`berth ${id} blanket`, `berth ${id} frame`]]]), step3: null,
    openings: [['tall window', ['tall window'], 'window'], ['wall ECG', ['wall ECG'], 'screen'], ['drone dock', ['drone dock'], 'dock'], ...['H1', 'H2', 'H3', 'H4'].flatMap(id => [[`berth ${id} monitor`, [`berth ${id} monitor`], 'screen'], [`berth ${id} status plate`, [`berth ${id} status plate`], 'plate'], [`berth ${id} status lamp`, [`berth ${id} status lamp`], 'lamp'], [`berth ${id} bed light`, [`berth ${id} bed light`], 'lamp']])] },
  'command-room': { step1: [], step2: [['console bank', ['console bank']], ['chart table', ['chart table', 'chart table foot']], ...['chair, left', 'chair, right'].map(c => [c, [`${c} seat`, `${c} back`, `${c} post`]])], step3: { name: 'food capsule', object: 'food capsule' },
    openings: [['window', ['window'], 'window'], ...[1, 2, 3, 4].map(i => [`console screen ${i}`, [`console screen ${i}`], 'screen']), ['console keys', ['console key'], 'lamp'], ['food capsule', ['food capsule'], 'capsule']] },
  capsule: { step1: ['lamp cord', 'lamp shade'], step2: [['round table', ['round table', 'table foot']], ['left chair', ['left chair seat', 'left chair back', 'left chair post']], ['right chair', ['right chair seat', 'right chair back', 'right chair post']]], step3: null,
    openings: [['door', ['door', 'door window'], 'door'], ['door light', ['door light'], 'lamp'], ['wall panel', ['wall panel'], 'screen'], ['lamp', ['lamp bulb'], 'lamp']] },
};
export const sheetOf = code => { const s = SHEETS[code]; if (!s) throw new Error('the sheet is FC, FH, FJ or FP'); return s; };
export function setup(code) {
  const S = sheetOf(code), room = BUILD[S.room](), T = FAMILY[S.room], st = STEPS[S.room];
  const cam = camera({ C: room.camera.C, yaw: 0, f: FP, cx: GCX, hy: GHY, mode: 'rect' });
  return { S, room, T, st, cam };
}
const f1 = n => (+n).toFixed(1), pts = pp => pp.map(p => p.map(f1).join(',')).join(' ');
// the phones' slices of the painting: the same straight-line camera, scaled about the horizon point
export const PHONES = [[390, 844], [430, 932], [402, 742]];
export function slice(room, [W, H]) {
  const { SH } = stageOf(room, W, H); let fov = fovFor(W, SH), fs = W / 2 / Math.tan((fov / 2) * DEG), k = FP / fs;
  // the slice stays inside the painting: a stage that takes the painting's whole height (the Private Room's, beside the talk panel) is
  // fitted with the guide's horizon (GHY), which leaves 0.6 px less above it than below; k is the largest that keeps both edges inside
  const T5 = FP * Math.tan(5 * DEG), kMax = Math.min((GHY + T5) / (SH / 2), (GH - GHY - T5) / (SH / 2));
  if (k > kMax) { k = kMax; fs = FP / k; fov = (2 * Math.atan(W / 2 / fs) * 180) / Math.PI; }
  const hys = SH / 2 - fs * Math.tan(5 * DEG);
  const toP = ([x, y]) => [GCX + (x - W / 2) * k, GHY + (y - hys) * k]; const [x0, y0] = toP([0, 0]), [x1, y1] = toP([W, SH]);
  return { W, H, SH, fov: +fov.toFixed(1), fs, hys, k, toP, rect: { x0, y0, x1, y1 } };
}
export function guides(code) {
  const { S, room, T, st, cam } = setup(code), P = q => project(cam, q), at = p => cam.proj(cam.view(p)), depth = p => cam.view(p)[2];
  const seen = q => { const p0 = q.pts[0], C = cam.C, d = [C[0] - p0[0], C[1] - p0[1], C[2] - p0[2]]; return d[0] * q.n[0] + d[1] * q.n[1] + d[2] * q.n[2] > 0; };
  const objByName = n => { const o = room.objects.find(o => o.name === n); if (!o) throw new Error(`${S.room}: no object ${n}`); return o; };
  const pieces2 = st.step2.map(([name, objs]) => ({ name, step: 2, objects: objs.map(objByName) }));
  const flatsOn = names => room.quads.filter(q => names.includes(q.name) || (q.name && names.some(n => q.name === n)));
  // the step-3 piece: an object (the Command Room's counter unit) or a flat in the wall (the Jail's ration hatch)
  const piece3 = st.step3 ? (st.step3.object ? { name: st.step3.name, step: 3, objects: [objByName(st.step3.object)] } : { name: st.step3.name, step: 3, objects: [], flats: flatsOn([st.step3.flat]) }) : null;
  const step3Flat = piece3?.flats ? new Set(piece3.flats) : new Set();
  const step1Objects = st.step1.map(objByName);
  // the room's lights: its ceiling lamps' centres, and the Private Room's lamp over the table
  const lights = room.quads.filter(q => q.kind === 'light').map(q => q.pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]));
  if (S.room === 'capsule') lights.push([0, 2.19, room.objects.find(o => o.name === 'lamp shade').c[2]]);   // the lamp over the table, where it hangs
  const pieceOfObject = new Map(); for (const p of pieces2) for (const o of p.objects) pieceOfObject.set(o, p); if (piece3) for (const o of piece3.objects) pieceOfObject.set(o, piece3);
  // quads that ride on furniture (screens and keys on the console, a berth's monitor and lamps, the lamp's bulb): with their piece
  const onPiece = q => { if (q.berth) return pieces2.find(p => p.name === `berth ${q.berth} head`); if (q.front && /console/.test(q.name)) return pieces2.find(p => p.name === 'console bank'); return null; };
  const normalOf = (fc, o) => { const [a, b, c] = fc.pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = fc.pts.reduce((s, p) => [s[0] + p[0] / fc.pts.length, s[1] + p[1] / fc.pts.length, s[2] + p[2] / fc.pts.length], [0, 0, 0]);
    if (nn[0] * (m[0] - o.c[0]) + nn[1] * (m[1] - o.c[1]) + nn[2] * (m[2] - o.c[2]) < 0) nn = nn.map(x => -x); const L = Math.hypot(...nn) || 1; return { n: nn.map(x => x / L), m }; };
  const facesCam = (fc, o) => { const { n, m } = normalOf(fc, o), C = cam.C; return n[0] * (C[0] - m[0]) + n[1] * (C[1] - m[1]) + n[2] * (C[2] - m[2]) > 0; };
  function painter() { const defs = []; let n = 0;
    const clip = pp => { const id = `c${n++}`; defs.push(`<clipPath id="${id}"><polygon points="${pts(pp)}"/></clipPath>`); return id; };
    const glow = (cx, cy, rx, ry, stops, cid) => { const id = `g${n++}`; defs.push(`<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`);
      return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="url(#${id})"${cid ? ` clip-path="url(#${cid})"` : ''}/>`; };
    return { defs, clip, glow }; }
  const wallRole = q => (q.n[2] === -1 ? 'back' : q.n[0] === 1 ? 'left' : q.n[0] === -1 ? 'right' : null);
  // a flat's fill in the colour plan: openings black, lamps that code lights unlit, plates blank paper
  const flatFill = q => {
    if (q.kind === 'window' || q.kind === 'screen') return { fill: '#000', stroke: T.deep, w: 1 };
    if (q.kind === 'frame') return { fill: T.light, stroke: T.pale, w: 2 };
    if (q.kind === 'door') return q.name === 'door stripes' ? { fill: WARM.paper, stroke: null } : { fill: T.mid, stroke: T.pale, w: 1.6 };
    if (q.kind === 'light') return { fill: WARM.cream, stroke: WARM.paper, w: 1.2 };
    if (q.kind === 'lamp') return q.name === 'lamp bulb' ? { fill: WARM.cream, stroke: null } : { fill: T.deep, stroke: T.pale, w: 1.2 };   // unlit: code lights it
    if (q.kind === 'plate') return { fill: WARM.paper, stroke: T.deep, w: 1 };
    if (q.kind === 'key') return { fill: T.deep, stroke: T.light, w: 0.8 };
    if (q.kind === 'dock') return { fill: T.light, stroke: T.deep, w: 1.2 };
    if (q.kind === 'capsule') return { fill: WARM.paper, stroke: T.deep, w: 1.2 };
    if (q.name === 'tally marks') return { fill: T.mid, stroke: T.pale, w: 1, tally: true };
    if (q.name === 'medicine cabinet') return { fill: WARM.paper, stroke: T.deep, w: 1.4, cross: true };
    return { fill: T.deep, stroke: T.shadow, w: 1 };
  };
  function faceFill(o, fc, top) {
    const { n } = normalOf(fc, o);
    // the food capsule (the Command Room's, step 3): from sheet FC version 4 (the Lead, 29 November, about 16:06 UTC) in the console's own
    // colours, its top and sides as the console's, with its paper-white hatch on the front, as FJ's ration hatch and Room A's capsules
    if (o.kind === 'capsule') return top ? { fill: T.pale, stroke: T.deep, w: 1 } : Math.abs(n[2]) > 0.7 ? { fill: WARM.paper, stroke: T.deep, w: 1.2 } : { fill: Math.abs(n[0]) > Math.abs(n[2]) ? T.shadow : T.mid, stroke: T.deep, w: 0.9 };
    if (/blanket/.test(o.name)) return { fill: top ? T.pale : T.light, stroke: T.deep, w: 1 };
    if (/pillow/.test(o.name)) return { fill: top ? WARM.paper : T.pale, stroke: T.deep, w: 1 };
    if (/lamp shade/.test(o.name)) return { fill: T.light, stroke: T.deep, w: 1.2 };
    if (/cord/.test(o.name)) return { fill: WARM.ink, stroke: null };
    if (top) return { fill: T.pale, stroke: T.deep, w: 1 };
    return { fill: Math.abs(n[0]) > Math.abs(n[2]) ? T.shadow : T.mid, stroke: T.deep, w: 0.9 };
  }
  const drawObject = (o, out, plan, mapFill = '#000') => { o.faces.forEach((fc, i) => { const top = fc.n && fc.n[1] === 1; if (!top && !facesCam(fc, o)) return; if (top && cam.C[1] < o.bounds.y1) return; const pp = P(fc.pts); if (!pp) return;
    if (!plan) { out.push(`<polygon points="${pts(pp)}" fill="${mapFill}"/>`); return; }
    const f = faceFill(o, fc, top); out.push(`<polygon points="${pts(pp)}" fill="${f.fill}"${f.stroke ? ` stroke="${f.stroke}" stroke-width="${f.w}" stroke-linejoin="round"` : ''}/>`); }); };
  const drawFlat = (q, out, plan, mapFill = null) => { if (!seen(q)) return; const pp = P(q.pts); if (!pp) return;
    if (!plan) { out.push(`<polygon points="${pts(pp)}" fill="${mapFill ?? '#000'}"/>`); return; }
    const f = flatFill(q); out.push(`<polygon points="${pts(pp)}" fill="${f.fill}"${f.stroke ? ` stroke="${f.stroke}" stroke-width="${f.w}" stroke-linejoin="round"` : ''}/>`);
    if (f.tally) { const [a, b, c, d] = q.pts; for (let k = 0; k < 6; k += 1) { const t = 0.1 + k * 0.13, lerp = (p, r, s) => p.map((x, j) => x + (r[j] - x) * s), top = lerp(d, c, t), bot = lerp(a, b, t + (k === 4 ? 0.35 : 0)); const pp2 = P([bot, lerp(bot, a, -0.01), lerp(top, d, -0.01), top]); if (pp2) out.push(`<polyline points="${pts([pp2[0], pp2[3]])}" stroke="${T.pale}" stroke-width="3" fill="none"/>`); } }
    if (f.cross) { const c = q.pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]); for (const [dx, dy, w, h] of [[-0.06, -0.18, 0.12, 0.36], [-0.18, -0.06, 0.36, 0.12]]) { const r = P([[c[0] + dx, c[1] + dy, c[2] - 0.004], [c[0] + dx + w, c[1] + dy, c[2] - 0.004], [c[0] + dx + w, c[1] + dy + h, c[2] - 0.004], [c[0] + dx, c[1] + dy + h, c[2] - 0.004]]); if (r) out.push(`<polygon points="${pts(r)}" fill="${T.mid}"/>`); } } };
  // draw: mode 'plan' (the colour plan) or 'map' (the colour check's regions); with or without the furniture and the step-3 piece
  function draw(mode, { furniture = true, step3 = true } = {}) {
    const plan = mode === 'plan', out = [], { defs, clip, glow } = painter();
    for (const q of room.quads.filter(q => ['floor', 'ceiling', 'wall', 'seam'].includes(q.kind))) { if (q.kind === 'wall' && !seen(q)) continue; const pp = P(q.pts); if (!pp) continue;
      if (q.kind === 'ceiling') { out.push(`<polygon points="${pts(pp)}" fill="${plan ? T.deep : '#000'}"/>`); if (!plan) continue; const cid = clip(pp);
        for (const c of lights) { if (c[1] < room.H - 0.05 || depth(c) < 0.3) continue; const a = at(c), r = (FP * 0.9) / depth(c);
          out.push(glow(a[0], a[1], r * 1.6, r * 0.8, [[0, WARM.cream, 0.85], [0.25, WARM.paper, 0.5], [0.5, T.pale, 0.25], [0.8, T.light, 0.1], [1, T.mid, 0]], cid)); } }
      else if (q.kind === 'floor') { out.push(`<polygon points="${pts(pp)}" fill="${plan ? T.shadow : MAP.deck}"/>`); if (!plan) continue; const cid = clip(pp);
        for (const c of lights) { const foot = [c[0], 0, c[2]]; if (depth(foot) < 0.3) continue; const a = at(foot), r = (FP * 1.5) / depth(foot);
          out.push(glow(a[0], a[1], r * 1.5, r * 0.55, [[0, T.pale, 0.55], [0.35, T.light, 0.4], [0.7, T.mid, 0.2], [1, T.shadow, 0]], cid)); } }
      else if (q.kind === 'seam') out.push(`<polygon points="${pts(pp)}" fill="${plan ? T.deep : MAP.deck}"${plan ? ' fill-opacity="0.85"' : ''}/>`);
      else { const role = wallRole(q); if (!plan) { out.push(`<polygon points="${pts(pp)}" fill="${MAP[role] ?? '#000'}"/>`); continue; }
        const cid = clip(pp); out.push(`<polygon points="${pts(pp)}" fill="${role === 'back' ? T.mid : T.shadow}"/>`);
        for (const c of lights) { const w = role === 'back' ? [c[0], Math.min(room.H - 0.4, c[1] - 0.5), room.D] : [role === 'left' ? -room.h : room.h, Math.min(room.H - 0.4, c[1] - 0.5), c[2]];
          const dM = Math.hypot(w[0] - c[0], w[2] - c[2]); if (depth(w) < 0.3 || dM > 3) continue; const a = at(w), r = (FP * (1.6 - 0.3 * dM)) / depth(w), k = Math.max(0, 1 - dM / 3);
          out.push(glow(a[0], a[1], r, r * 1.2, [[0, T.pale, 0.5 * k], [0.4, T.light, 0.45 * k], [1, T.mid, 0]], cid)); }
        const fl = q.pts.filter(p => p[1] === 0).slice(0, 2), base = (y0, y1) => [[fl[0][0], y0, fl[0][2]], [fl[1][0], y0, fl[1][2]], [fl[1][0], y1, fl[1][2]], [fl[0][0], y1, fl[0][2]]];
        const dark = P(base(0.08, 0.36)), kick = P(base(0, 0.08));
        if (dark) out.push(`<polygon points="${pts(dark)}" fill="${T.deep}" fill-opacity="0.5" clip-path="url(#${cid})"/>`);
        if (kick) out.push(`<polygon points="${pts(kick)}" fill="${T.deep}" clip-path="url(#${cid})"/>`); } }
    // the Private Room's map, from sheet FP version 3 (the Lead, 29 November, about 15:55 UTC): the lamp (its cord, shade and bulb) and
    // its pool of light are the lamps region. The pool is the floor disc POOL_R m in radius under the lamp: where the guide's own floor
    // glow falls to half its centre strength across the room (0.57 of its radius, 1.28 m from the lamp's foot), rounded. Drawn after the
    // floor's seams; defined from the plan, not traced from a picture. The other rooms' maps are as before.
    const lampMap = !plan && S.room === 'capsule';
    if (lampMap) { const sh = room.objects.find(o => o.name === 'lamp shade').c, N = 96, disc = Array.from({ length: N }, (_, k) => [sh[0] + POOL_R * Math.cos((2 * Math.PI * k) / N), 0.003, sh[2] + POOL_R * Math.sin((2 * Math.PI * k) / N)]);
      const pp = P(disc); if (pp) out.push(`<polygon points="${pts(pp)}" fill="${MAP.lamp}"/>`); }
    // what is flat on the walls, floor and ceiling (step 1), the step-3 flat only with step 3
    const flat1 = (q, out2) => { if (step3Flat.has(q) && !(furniture && step3)) return; const mapFill = q.kind === 'window' || q.kind === 'screen' ? MAP.window : q.kind === 'light' || (lampMap && q.name === 'lamp bulb') ? MAP.lamp : '#000'; drawFlat(q, out2, plan, mapFill); };
    for (const q of room.quads.filter(q => !['floor', 'ceiling', 'wall', 'seam'].includes(q.kind) && !onPiece(q) && !q.front)) flat1(q, out);
    for (const o of step1Objects) drawObject(o, out, plan, lampMap ? MAP.lamp : '#000');
    for (const q of room.quads.filter(q => q.front && !onPiece(q))) flat1(q, out);   // what hangs under a step-1 object: the Private Room's bulb
    if (furniture) { const objs = [...pieces2.flatMap(p => p.objects), ...(step3 && piece3 ? piece3.objects : [])].sort((a, b) => (depth(b.c) - depth(a.c)) || (a.c[1] - b.c[1]));   // farther first; at one depth, the lower first (a table over its foot, a seat over its post: all below the eye)
      for (const o of objs) { drawObject(o, out, plan); for (const q of room.quads.filter(q => onPiece(q) === pieceOfObject.get(o) && (q.berth ? new RegExp(`head unit$`).test(o.name) : o.name === 'console bank'))) drawFlat(q, out, plan); } }
    return { body: out.join(''), defs: defs.join('') };
  }
  const svgOf = (inner, defs, bg, extra = '', crisp = false) => `<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}" viewBox="0 0 ${GW} ${GH}"${crisp ? ' shape-rendering="crispEdges"' : ''}><defs>${defs}</defs><rect width="${GW}" height="${GH}" fill="${bg}"/>${inner}${extra}</svg>`;
  // a piece's outline: the faces the camera sees, and its quads on furniture
  const outline = p => [...p.objects.flatMap(o => o.faces.filter(fc => { const top = fc.n && fc.n[1] === 1; return top ? cam.C[1] >= o.bounds.y1 : facesCam(fc, o); }).map(fc => P(fc.pts)).filter(Boolean)), ...(p.flats ?? []).map(q => P(q.pts)).filter(Boolean)];
  const openings = st.openings.map(([name, names, kind]) => ({ name, kind, polys: room.quads.filter(q => names.includes(q.name) || names.includes(q.name?.replace(/ \d+$/, ''))).filter(q => seen(q)).map(q => P(q.pts)).filter(Boolean).concat(kind === 'capsule' && piece3?.objects.length ? outline(piece3) : []) }));
  for (const o of openings) if (!o.polys.length) throw new Error(`${S.room}: the opening ${o.name} is not in the picture`);
  return { S, room, T, st, cam, draw, svgOf, pieces2, piece3, outline, openings, lights, at, depth, P };
}
// The long painted edges, for the kit's extended test (sheets FC and FP, version 2; the Lead, 29 November): each a straight line in
// the room that step 1 paints: where the shell's surfaces meet (the corners), the walls' skirting top (0.08 m) and dark band top
// (0.36 m) less where a flat on the wall covers them, the floor's seams (their centre lines, 0.024 m wide), the frames' outer edges
// (less a foot on the floor, which is the wall's foot) and the rails' edges. Each with its ends in the room and in the painting
// (the part in front of the camera, clipped to the painting).
export function longEdges(G) {
  const { room, cam } = G, { h, D, H } = room, out = [], N = 0.12, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const seg = (a, b) => { const va = cam.view(a), vb = cam.view(b); if (va[2] < N && vb[2] < N) return null;
    const t0 = va[2] < N ? (N - va[2]) / (vb[2] - va[2]) : 0, t1 = vb[2] < N ? (N - va[2]) / (vb[2] - va[2]) : 1;
    const pa = cam.proj(cam.view(lerp(a, b, t0))), pb = cam.proj(cam.view(lerp(a, b, t1))), dx = pb[0] - pa[0], dy = pb[1] - pa[1]; let u0 = 0, u1 = 1;
    for (const [p, q] of [[-dx, pa[0]], [dx, GW - pa[0]], [-dy, pa[1]], [dy, GH - pa[1]]]) { if (p === 0) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) { if (r > u1) return null; u0 = Math.max(u0, r); } else { if (r < u0) return null; u1 = Math.min(u1, r); } }
    return u1 - u0 < 1e-9 ? null : { a: [pa[0] + u0 * dx, pa[1] + u0 * dy], b: [pa[0] + u1 * dx, pa[1] + u1 * dy] }; };
  const add = (name, kind, a3, b3, extra = {}) => { const s = seg(a3, b3); if (s) out.push({ name, kind, a3, b3, ...extra, a: s.a.map(v => +v.toFixed(2)), b: s.b.map(v => +v.toFixed(2)) }); };
  add('back wall foot', 'corner', [-h, 0, D], [h, 0, D]); add('back wall top', 'corner', [-h, H, D], [h, H, D]);
  add('back left corner', 'corner', [-h, 0, D], [-h, H, D]); add('back right corner', 'corner', [h, 0, D], [h, H, D]);
  for (const [s, x] of [['left', -h], ['right', h]]) { add(`${s} wall foot`, 'corner', [x, 0, 0], [x, 0, D]); add(`${s} wall top`, 'corner', [x, H, 0], [x, H, D]); }
  // the walls' foot: the skirting's top and the dark band's top, less what a flat on the same wall covers
  const wallOf = q => (q.n[2] === -1 ? 'back' : q.n[0] === 1 ? 'left' : q.n[0] === -1 ? 'right' : null);
  const flats = room.quads.filter(q => q.name && !['floor', 'ceiling', 'wall', 'seam'].includes(q.kind) && wallOf(q));
  for (const [what, y] of [['skirting top', 0.08], ['dark band top', 0.36]]) for (const w of ['back', 'left', 'right']) {
    const span = w === 'back' ? [-h, h] : [0, D], u = q => (w === 'back' ? q.pts.map(p => p[0]) : q.pts.map(p => p[2])), vy = q => q.pts.map(p => p[1]);
    const cover = flats.filter(q => wallOf(q) === w && Math.min(...vy(q)) <= y && Math.max(...vy(q)) >= y).map(q => [Math.min(...u(q)), Math.max(...u(q))]).sort((a, b) => a[0] - b[0]);
    let parts = [span]; for (const [c0, c1] of cover) parts = parts.flatMap(([p0, p1]) => (c1 <= p0 || c0 >= p1 ? [[p0, p1]] : [[p0, c0], [c1, p1]].filter(([a, b]) => b - a > 0.01)));
    const at = v => (w === 'back' ? [v, y, D] : [w === 'left' ? -h : h, y, v]);
    parts.forEach(([p0, p1], k) => add(`${w} wall ${what}${parts.length > 1 ? ` (${k + 1} of ${parts.length})` : ''}`, 'foot', at(p0), at(p1)));
  }
  // the floor's seams: each strip's centre line, from the middle of one short side to the middle of the other
  for (const q of room.quads.filter(q => q.kind === 'seam')) { const [p0, p1, p2, p3] = q.pts, L = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    const [a3, b3, w, across] = L(p0, p1) < L(p1, p2) ? [mid(p0, p1), mid(p2, p3), L(p0, p1), [1, 0, 0]] : [mid(p1, p2), mid(p3, p0), L(p1, p2), [0, 0, 1]];
    add(across[0] ? `floor seam at x ${String(+a3[0].toFixed(2))} m` : `floor seam at z ${String(+a3[2].toFixed(2))} m`, 'seam', a3.map(v => +v.toFixed(4)), b3.map(v => +v.toFixed(4)), { widthM: +w.toFixed(4), across }); }
  // the frames' outer edges and the rails' edges (the four sides of each flat, from its points: foot, right side, top, left side)
  for (const q of room.quads.filter(q => q.kind === 'frame' || q.name === 'wall rail')) { const [p0, p1, p2, p3] = q.pts, k = q.kind === 'frame' ? 'frame' : 'rail';
    const sides = q.kind === 'frame' ? [['foot', p0, p1], ['right side', p1, p2], ['top', p2, p3], ['left side', p3, p0]].filter(([s, a]) => !(s === 'foot' && a[1] <= 0.001)) : [['foot', p0, p1], ['top', p2, p3]];
    const tag = q.name === 'wall rail' ? `${q.name} ${p0[0] < 0 ? 'left' : 'right'} of the door` : q.name;
    for (const [s, a, b] of sides) add(`${tag}, ${s}`, k, a, b); }
  return out;
}
// the stand-ins on the annotated guide (for checking only: they are never painted), and the phones' slices
function annotations(G) {
  const { S, room, cam, pieces2, piece3, outline, openings } = G;
  const lab = (x, y, t, col, size = 14, anchor = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" font-family="-apple-system, system-ui, sans-serif" font-size="${size}" font-weight="700" fill="${col}" stroke="rgba(0,0,0,0.75)" stroke-width="3" paint-order="stroke">${t}</text>`;
  const out = [`<line x1="0" x2="${GW}" y1="${GHY}" y2="${GHY}" stroke="#F1B84B" stroke-width="1.5" stroke-dasharray="8 5"/>`, lab(GW - 8, GHY + 20, 'horizon y 714', '#F1B84B', 14, 'end')];
  for (let d = -40; d <= 40; d += 5) { const x = GCX + FP * Math.tan(d * DEG); out.push(`<line x1="${f1(x)}" x2="${f1(x)}" y1="${GHY - (d % 35 === 0 ? 12 : 6)}" y2="${GHY + (d % 35 === 0 ? 12 : 6)}" stroke="#F1B84B" stroke-width="1.5"/>`); }
  for (const p of [...pieces2, ...(piece3 ? [piece3] : [])]) { const step3 = p.step === 3, col = step3 ? '#FF9F5A' : '#FFD166', ol = outline(p); if (!ol.length) continue;
    out.push(ol.map(pp => `<polygon points="${pts(pp)}" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="${step3 ? '3 3' : '5 4'}" stroke-linejoin="round"/>`).join(''));
    const xs = ol.flat(), cx = xs.reduce((s, q) => s + q[0], 0) / xs.length, y0 = Math.min(...xs.map(q => q[1])); out.push(lab(Math.min(GW - 70, Math.max(70, cx)), Math.max(18, y0 - 8), `${p.name}${step3 ? ' (step 3)' : ''}`, col, 13)); }
  for (const o of openings) for (const pp of o.polys) out.push(`<polygon points="${pts(pp)}" fill="none" stroke="#7FDBFF" stroke-width="1.6" stroke-dasharray="2 3" stroke-linejoin="round"/>`);
  // the stand-ins at their places (half seen), for checking only: they are never painted
  for (const p of room.people) { const fg = figure(cam, p); if (!fg) continue; const r = spriteRect(fg), xc = r.left + r.size / 2, png = 'data:image/png;base64,' + readFileSync(DIR + `../standins/${p.room}-${p.id}.png`).toString('base64');
    out.push(`<image href="${png}" x="${f1(r.left)}" y="${f1(r.top)}" width="${f1(r.size)}" height="${f1(r.size)}" opacity="0.5"${r.flip ? ` transform="translate(${f1(2 * xc)} 0) scale(-1 1)"` : ''}/>`, lab(fg.anchor[0], fg.anchor[1] + 22, `${p.id} (stand-in)`, '#9FF3FF', 13)); }
  for (const [ph, col, dash] of [[[390, 844], '#FF6FB5', '6 5'], [[430, 932], '#7CFC9A', '12 6'], [[402, 742], '#8EC5FF', '3 4']]) { const s = slice(room, ph), r = s.rect;
    out.push(`<rect x="${f1(r.x0)}" y="${f1(r.y0)}" width="${f1(r.x1 - r.x0)}" height="${f1(r.y1 - r.y0)}" fill="none" stroke="${col}" stroke-width="2.5" stroke-dasharray="${dash}"/>`, lab(r.x0 + 8, ph[0] === 390 ? r.y0 + 18 : ph[0] === 430 ? r.y1 - 8 : r.y1 - 26, `${ph[0]} × ${ph[1]}: ${s.fov}° across, 5° down`, col, 13, 'start')); }
  out.push(`<rect x="8" y="8" width="${GW - 16}" height="76" rx="6" fill="rgba(12,15,22,0.86)"/>`,
    `<text x="20" y="30" font-family="-apple-system, system-ui, sans-serif" font-size="14" font-weight="700" fill="#F4EBDD">${S.name} · ${room.name}, the shared view · straight lines, 80° across · horizon y 714 · eye 1.6 m, level, upright</text>`,
    `<text x="20" y="52" font-family="-apple-system, system-ui, sans-serif" font-size="12.5" fill="#F4EBDD">Pink: 390 × 844 · green: 430 × 932 · blue: 402 × 742 (the owner's phone in the app) · each a centred crop</text>`,
    `<text x="20" y="72" font-family="-apple-system, system-ui, sans-serif" font-size="12.5" fill="#F4EBDD">Gold dashes: step 2's furniture${piece3 ? ' · orange: step 3\'s ' + piece3.name : ''} · pale blue: the openings code fills · stand-ins, for checking. No people are painted.</text>`);
  return out.join('');
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const code = process.argv[2], G = guides(code), { S, draw, svgOf, T, pieces2, piece3, outline, openings, room } = G, x = S.file, W = (f, s) => writeFileSync(DIR + f, s);
  const g = draw('plan'), s2 = draw('plan', { step3: false }), e = draw('plan', { furniture: false }), m = draw('map'), em = draw('map', { furniture: false });
  W(`${x}-guide-s2.svg`, svgOf(s2.body, s2.defs, T.deep)); W(`${x}-empty.svg`, svgOf(e.body, e.defs, T.deep)); if (piece3) W(`${x}-guide.svg`, svgOf(g.body, g.defs, T.deep));
  W(`${x}-regions.svg`, svgOf(m.body, m.defs, '#000', '', true)); W(`${x}-empty-regions.svg`, svgOf(em.body, em.defs, '#000', '', true));
  const grey = k => 10 * (k + 1);   // up to 25 pieces
  W(`${x}-furniture.svg`, svgOf(pieces2.flatMap(outline).map(pp => `<polygon points="${pts(pp)}" fill="#FFF"/>`).join(''), '', '#000', '', true));
  W(`${x}-stations.svg`, svgOf([...pieces2].map((p, k) => ({ p, k, d: Math.min(...p.objects.map(o => G.depth(o.c))) })).sort((a, b) => b.d - a.d).map(({ p, k }) => outline(p).map(pp => `<polygon points="${pts(pp)}" fill="rgb(${grey(k)},${grey(k)},${grey(k)})"/>`).join('')).join(''), '', '#000', '', true));
  if (piece3) { W(`${x}-capsule.svg`, svgOf(outline(piece3).map(pp => `<polygon points="${pts(pp)}" fill="#FFF"/>`).join(''), '', '#000', '', true)); W(`${x}-capsule-label.svg`, svgOf(outline(piece3).map(pp => `<polygon points="${pts(pp)}" fill="rgb(${grey(pieces2.length)},${grey(pieces2.length)},${grey(pieces2.length)})"/>`).join(''), '', '#000', '', true)); }
  W(`${x}-openings.svg`, svgOf(openings.map((o, k) => o.polys.map(pp => `<polygon points="${pts(pp)}" fill="rgb(${8 * (k + 1)},${8 * (k + 1)},${8 * (k + 1)})"/>`).join('')).join(''), '', '#000', '', true));
  W(`${x}-empty-annotated.svg`, svgOf(e.body, e.defs, T.deep, annotations(G)));
  // a preview for the phone crops: the full guide with the stand-ins over it (for checking only; no people are painted)
  const people = room.people.map(p => ({ p, fg: figure(G.cam, p) })).filter(a => a.fg).sort((a, b) => b.fg.z - a.fg.z).map(({ p, fg }) => { const r = spriteRect(fg), xc = r.left + r.size / 2;
    return `<image href="data:image/png;base64,${readFileSync(DIR + `../standins/${p.room}-${p.id}.png`).toString('base64')}" x="${f1(r.left)}" y="${f1(r.top)}" width="${f1(r.size)}" height="${f1(r.size)}"${r.flip ? ` transform="translate(${f1(2 * xc)} 0) scale(-1 1)"` : ''}/>`; }).join('');
  W(`${x}-preview.svg`, svgOf(g.body, g.defs, T.deep, people));
  W(`pieces-${x}.json`, JSON.stringify([...pieces2.map((p, k) => ({ grey: grey(k), name: p.name, step: 2, parts: p.objects.map(o => o.name), depthM: +Math.min(...p.objects.map(o => G.depth(o.c))).toFixed(2) })),
    ...(piece3 ? [{ grey: grey(pieces2.length), name: piece3.name, step: 3, kind: piece3.objects.length ? 'counter' : 'hatch', parts: piece3.objects.length ? piece3.objects.map(o => o.name) : piece3.flats.map(q => q.name) }] : [])], null, 1));
  W(`openings-${x}.json`, JSON.stringify({ sheet: S.name, room: room.id, note: 'each opening code fills or draws over, in the painting (1024 x 1536 px): its polygons, and its grey in the openings map', openings: openings.map((o, k) => ({ name: o.name, kind: o.kind, grey: 8 * (k + 1), polygons: o.polys.map(pp => pp.map(p => p.map(n => +n.toFixed(1)))) })) }, null, 1));
  // the kit's extended test (FC and FP, version 2): the long painted edges, and every piece's outline polygons (and step 1's own
  // objects', reported only: the Private Room's lamp)
  const s1 = G.st.step1.length ? { name: G.st.step1.join(' and '), step: 1, objects: G.st.step1.map(n => room.objects.find(o => o.name === n)), flats: room.quads.filter(q => q.front && q.kind === 'lamp') } : null;
  const polys = p => outline(p).map(pp => pp.map(q => q.map(v => +v.toFixed(2))));
  W(`edges-${x}.json`, JSON.stringify({ sheet: S.name, room: room.id, camera: { f: G.cam.f, cx: G.cam.cx, hy: G.cam.hy, eye: G.cam.C[1] }, note: 'the long painted edges step 1 paints: each a straight line in the room (a3, b3, metres) and its visible part in the painting (a, b, px); a seam is its strip\'s centre line, widthM wide across `across`', edges: longEdges(G) }, null, 1));
  W(`outlines-${x}.json`, JSON.stringify({ sheet: S.name, room: room.id, note: 'each piece\'s outline in the painting: the faces the camera sees and its flats, as polygons (px), hidden parts included', pieces: [...pieces2.map((p, k) => ({ name: p.name, step: 2, grey: grey(k), polygons: polys(p) })), ...(piece3 ? [{ name: piece3.name, step: 3, grey: grey(pieces2.length), polygons: polys(piece3) }] : [])], step1: s1 ? [{ name: s1.name, step: 1, polygons: polys(s1) }] : [] }));
  console.log(S.name, room.name, '| pieces', pieces2.map(p => p.name).join(', '), piece3 ? '| step 3: ' + piece3.name : '', '| openings', openings.length);
  for (const ph of PHONES) { const s = slice(room, ph); console.log(ph.join('x'), s.fov + '°', 'slice x', f1(s.rect.x0), '-', f1(s.rect.x1), 'y', f1(s.rect.y0), '-', f1(s.rect.y1), 'k', s.k.toFixed(4)); }
}
