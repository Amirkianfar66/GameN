// The Private Room in 3D: the room the owner approved on 2 December 2026 (design/room-views/fixed-rooms/private-room/
// FP-2c.png, and its camera report data/camera-report-fp.json), built in code and painted as the Food room is. The plate
// is the reference for the layout, the props and the colours only: no picture of it is used.
//
// The room: 3.4 m across, 4.4 m deep and 2.7 m high, navy painted steel (the plate's colours), the lamp and the door's
// light in the caption yellow. On the back wall the double door with its two narrow windows and the light over it, and
// a rail each side; the pendant lamp over the round table; the two chairs facing each other across it; on the left wall
// the vent and two pinned papers; on the right wall the framed screen, two pinned papers and a box; on both, conduits and
// their clamps, a junction box and its cables and a wall panel, kept off where the other talker's face falls; pipes and
// junction boxes. x runs
// across the room, y up, z from the open front (0) to the back wall.
//
// The room is built in the plate's own coordinates and its group mirrors x, as the Jail's: a point of the plate's (x, z)
// is at (-x, z) in the scene.
//
// The places are the approved chairs (the camera report's P1, the left chair, for the lower player number, and P2). Each
// talker's phone sees the room from their own chair at seated eye height, across the table to the other.

import * as THREE from 'three';
import { palette, steelPanel, deckPlates, ceilingPanels, propSteel, canvasTexture, slats, rivet, rrect, rgba, mix, haloTexture, paperNote, rng, scratches, blobShadow } from '../room3d-kit/paint.mjs';
import { createBuilder, roomShell, cornerShade, lightPool, calmPatch, mergeStatic } from '../room3d-kit/build.mjs';
import { PRIVATE_SIZE, PRIVATE_PLACES, PRIVATE_TABLE, PRIVATE_LAMP } from './places.mjs';

export { PRIVATE_SIZE, PRIVATE_PLACES, PRIVATE_TABLE, PRIVATE_LAMP };

/** The plate's colours (the camera report's: navy, with the caption yellow for the lamp and the door's light) and its ink. */
export const PRIVATE_PALETTE = palette({ deep: '#0D1733', shadow: '#1B2A57', mid: '#303F80', light: '#5763A9', pale: '#9C9CD9', accent: '#F7C52B', glow: '#F9E48C', ink: '#050817' });


const P = PRIVATE_PALETTE, { W, D, H } = PRIVATE_SIZE;
/** The papers' tint: their cream dimmed toward the room's blue, so they sit below the faces in brightness. */
const paperTint = '#BDBCD0';
/** The worn steel of the chairs and the table: the navy, its edges worn to the caption yellow. */
const wornSteel = (seed, tone) => canvasTexture(192, 192, (g, w, h) => {
  const rand = rng(seed), k = w / 192;
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, mix(P.light, P.pale, tone)); grd.addColorStop(1, mix(P.mid, P.light, 0.4));
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  scratches(g, P, w, h, rand, 40, k, P.pale);
  scratches(g, P, w, h, rand, 30, k, '#C9A042');
  for (let i = 0; i < 9; i += 1) { g.fillStyle = rgba('#B8913A', 0.25 + rand() * 0.25); g.beginPath(); g.ellipse(rand() * w, rand() * h, (4 + rand() * 12) * k, (2 + rand() * 5) * k, rand() * 3, 0, Math.PI * 2); g.fill(); }
});

function ventTexture() {
  return canvasTexture(180, 120, (g, w, h) => {
    const k = w / 180;
    g.fillStyle = P.shadow; rrect(g, 0, 0, w, h, 6 * k); g.fill();
    slats(g, P, 12 * k, 12 * k, w - 24 * k, h - 24 * k, k, 8);
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; rrect(g, 2 * k, 2 * k, w - 4 * k, h - 4 * k, 6 * k); g.stroke();
  }, { wrap: false, mips: false });
}
function screenTexture(dark) {
  return canvasTexture(192, 180, (g, w, h) => {
    const k = w / 192;
    g.fillStyle = mix(P.mid, P.light, 0.2); g.fillRect(0, 0, w, h);
    g.strokeStyle = P.ink; g.lineWidth = 5 * k; g.strokeRect(2.5 * k, 2.5 * k, w - 5 * k, h - 5 * k);
    const sg = g.createLinearGradient(0, 0, w, h); sg.addColorStop(0, '#050811'); sg.addColorStop(1, dark ? '#03050B' : '#0B1226');
    g.fillStyle = sg; g.fillRect(14 * k, 14 * k, w - 28 * k, h - 28 * k);
    if (!dark) { g.fillStyle = 'rgba(160,170,230,0.08)'; g.beginPath(); g.moveTo(20 * k, 20 * k); g.lineTo(80 * k, 20 * k); g.lineTo(30 * k, h - 20 * k); g.lineTo(20 * k, h - 20 * k); g.closePath(); g.fill(); }
    for (const [x, y] of [[8, 8], [w / k - 8, 8], [8, h / k - 8], [w / k - 8, h / k - 8]]) rivet(g, P, x * k, y * k, 3 * k);
  }, { wrap: false, mips: false });
}
/** The air unit's face on the ceiling, as the plate's: a box with its grille. */
function unitTexture() {
  return canvasTexture(200, 120, (g, w, h) => {
    const rand = rng(41), k = w / 200;
    g.fillStyle = mix(P.mid, P.light, 0.15); g.fillRect(0, 0, w, h);
    scratches(g, P, w, h, rand, 20, k);
    slats(g, P, 110 * k, 18 * k, 74 * k, h - 36 * k, k, 6);
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; g.strokeRect(2 * k, 2 * k, w - 4 * k, h - 4 * k);
    for (const [x, y] of [[9, 9], [w / k - 9, 9], [9, h / k - 9], [w / k - 9, h / k - 9]]) rivet(g, P, x * k, y * k, 3 * k);
  }, { wrap: false, mips: false });
}
function tableTopTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const rand = rng(51), k = w / 256;
    const grd = g.createRadialGradient(w / 2, h / 2, 10 * k, w / 2, h / 2, w / 2); grd.addColorStop(0, mix(P.light, '#B8A060', 0.3)); grd.addColorStop(1, mix(P.mid, P.light, 0.35));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    scratches(g, P, w, h, rand, 50, k, P.pale); scratches(g, P, w, h, rand, 30, k, '#C9A042');
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3 * k, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * Math.PI * 2; rivet(g, P, w / 2 + Math.cos(a) * (w / 2 - 16 * k), h / 2 + Math.sin(a) * (h / 2 - 16 * k), 3.8 * k, '#7A86C8', '#E8E4FF'); }
  }, { wrap: false });
}

/** Builds the Private Room into a group; returns its lights and the parts the lit and dark rooms change. */
export function buildPrivateRoom({ seat = 0.44 } = {}) {
  const group = new THREE.Group(); group.name = 'private room';
  const ink = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.ink), side: THREE.BackSide });
  const std = o => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1, ...o });
  const T = {
    wall: steelPanel(P, { w: 256, h: 290, seed: 21, rivets: 4, wear: 1.3, split: 0.42, vsplit: 0.6, worn: 38, thin: 5, patches: 1, cuts: 9, edge: 0.45 }),
    front: steelPanel(P, { w: 256, h: 290, seed: 23, rivets: 4, field: false, wear: 1.2, split: 0.5, worn: 34, thin: 4, cuts: 8, edge: 0.45 }),
    door: steelPanel(P, { w: 160, h: 360, seed: 25, rivets: 6, wear: 1.1 }), floor: deckPlates(P, { seed: 26, dark: 0.0, wear: 1.3 }), ceiling: ceilingPanels(P, { seed: 27, wear: 0.9 }),
    prop: propSteel(P, { seed: 28, tone: 0.15, wear: 0.8 }), worn: wornSteel(29, 0.25), wornDark: wornSteel(30, 0.0), top: tableTopTexture(),
    vent: ventTexture(), screen: screenTexture(false), screenDark: screenTexture(true), noteA: paperNote({ seed: 31, pin: true }), noteB: paperNote({ seed: 33, w: 90, h: 116, pin: true }), noteC: paperNote({ seed: 35, w: 84, h: 104, pin: true }),
    halo: haloTexture(P.glow), shadow: blobShadow('#02040C'), unit: unitTexture(),
  };
  for (const t of [T.wall, T.front]) t.offset.set(0.27, 0);
  const M = {
    wall: std({ map: T.wall }), front: std({ map: T.front }), floor: std({ map: T.floor, roughness: 0.5 }), ceiling: std({ map: T.ceiling }),
    door: std({ map: T.door }), prop: std({ map: T.prop }), worn: std({ map: T.worn, roughness: 0.45, metalness: 0.25 }), wornDark: std({ map: T.wornDark, roughness: 0.45, metalness: 0.25 }),
    top: std({ map: T.top, roughness: 0.4, metalness: 0.25 }),
    pipe: std({ color: new THREE.Color(mix(P.mid, P.light, 0.35)), roughness: 0.4, metalness: 0.25 }),
    glass: new THREE.MeshBasicMaterial({ color: new THREE.Color('#070B18') }), vent: std({ map: T.vent }),
    screen: std({ map: T.screen, roughness: 0.3, metalness: 0.2 }),
    noteA: std({ map: T.noteA, color: new THREE.Color(paperTint), transparent: true, alphaTest: 0.3, roughness: 0.9 }),
    noteB: std({ map: T.noteB, color: new THREE.Color(paperTint), transparent: true, alphaTest: 0.3, roughness: 0.9 }),
    noteC: std({ map: T.noteC, color: new THREE.Color(paperTint), transparent: true, alphaTest: 0.3, roughness: 0.9 }),
    light: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow), toneMapped: false }),
    doorLight: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow), toneMapped: false }),
    halo: new THREE.MeshBasicMaterial({ map: T.halo, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    shade: std({ map: T.worn, roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide }),
    shadow: new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, depthWrite: false, toneMapped: false }),
    cable: std({ color: new THREE.Color(mix(P.deep, P.ink, 0.4)), roughness: 0.7 }),
    unit: std({ map: T.unit }),
  };
  const B = createBuilder(group, ink);
  // The side walls' small things (conduits, clamps, boxes, cables, papers): built lean, then merged into a few meshes.
  const detail = new THREE.Group(); detail.name = 'wall detail'; group.add(detail);
  const BW = createBuilder(detail, ink, { lean: true });
  roomShell(group, PRIVATE_SIZE, { floor: M.floor, ceiling: M.ceiling, wall: M.wall, front: M.front, tileWall: [1.0, 0.82], tileFloor: [1.13, 1.1] });
  for (const [size, pos] of [[[W, 0.18, 0.04], [0, 0.09, D - 0.02]], [[W, 0.18, 0.04], [0, 0.09, 0.02]], [[0.04, 0.18, D], [-W / 2 + 0.02, 0.09, D / 2]], [[0.04, 0.18, D], [W / 2 - 0.02, 0.09, D / 2]]]) {
    B.box(size, M.prop, { pos, tile: [0.6, 0.6], name: 'skirting', ink: 0.008 });
  }
  for (const [x, z] of [[-W / 2, D], [W / 2, D], [-W / 2, 0], [W / 2, 0]]) B.box([0.03, H, 0.03], ink, { pos: [x, H / 2, z], name: 'corner', ink: 0 });

  // ── The back wall: the double door, its windows and its light; the rails ──
  const zb = D;
  B.box([0.14, 2.17, 0.1], M.prop, { pos: [-0.63, 1.085, zb - 0.05], tile: [0.5, 0.5], name: 'door frame left' });
  B.box([0.14, 2.17, 0.1], M.prop, { pos: [0.63, 1.085, zb - 0.05], tile: [0.5, 0.5], name: 'door frame right' });
  B.box([1.4, 0.14, 0.1], M.prop, { pos: [0, 2.1, zb - 0.05], tile: [0.5, 0.5], name: 'door frame top' });
  for (const s of [-1, 1]) {
    B.box([0.55, 2.03, 0.05], M.door, { pos: [s * 0.282, 1.015, zb - 0.04], name: 'door leaf' });
    B.box([0.2, 0.56, 0.02], M.glass, { pos: [s * 0.27, 1.48, zb - 0.068], name: 'door window', ink: 0.01 });
  }
  B.box([0.06, 2.03, 0.02], M.glass, { pos: [0, 1.015, zb - 0.06], name: 'door seam', ink: 0 });
  const slit = B.box([0.5, 0.07, 0.03], M.doorLight, { pos: [0, 2.27, zb - 0.03], name: 'door light', ink: 0.01 });
  const slitHalo = B.plane(1.0, 0.3, M.halo, { pos: [0, 2.27, zb - 0.06], rot: [0, Math.PI, 0], name: 'door light halo', order: 3 });
  for (const s of [-1, 1]) {
    B.pipe([[s * 0.74, 1.2, zb - 0.06], [s * 1.62, 1.2, zb - 0.06]], 0.025, M.pipe, { name: 'rail' });
    for (const x of [0.9, 1.4]) B.box([0.05, 0.1, 0.07], M.prop, { pos: [s * x, 1.2, zb - 0.035], name: 'rail bracket', ink: 0.006 });
  }
  // Pipes down the back wall's sides, and junction boxes.
  B.pipe([[-1.35, H, zb - 0.07], [-1.35, 0.9, zb - 0.07]], 0.03, M.pipe, { name: 'pipe left' });
  B.pipe([[-1.25, H, zb - 0.07], [-1.25, 1.5, zb - 0.07], [-1.05, 1.5, zb - 0.07]], 0.024, M.pipe, { name: 'pipe left 2' });
  B.pipe([[1.28, H, zb - 0.07], [1.28, 1.95, zb - 0.07], [1.52, 1.7, zb - 0.07], [1.52, 0.9, zb - 0.07]], 0.03, M.pipe, { name: 'pipe right' });
  B.box([0.24, 0.24, 0.12], M.prop, { pos: [1.15, 2.2, zb - 0.07], tile: [0.4, 0.4], name: 'junction box' });
  B.box([0.2, 0.16, 0.1], M.prop, { pos: [-0.95, 2.4, zb - 0.06], tile: [0.4, 0.4], name: 'junction box 2' });
  // The pipe runs along the ceiling's edges, the big duct on the right.
  B.pipe([[-W / 2 + 0.1, H - 0.12, zb - 0.1], [W / 2 - 0.1, H - 0.12, zb - 0.1]], 0.035, M.pipe, { name: 'back pipe run', flanges: false });
  B.pipe([[-W / 2 + 0.1, H - 0.12, 0.1], [-W / 2 + 0.1, H - 0.12, zb - 0.1]], 0.035, M.pipe, { name: 'left pipe run', flanges: false });
  B.pipe([[W / 2 - 0.16, H - 0.18, 0.1], [W / 2 - 0.16, H - 0.18, zb - 0.2]], 0.09, M.pipe, { name: 'duct', flanges: true });
  B.pipe([[W / 2 - 0.36, H - 0.1, 0.1], [W / 2 - 0.36, H - 0.1, zb - 0.1]], 0.04, M.pipe, { name: 'right pipe run', flanges: false });

  // ── The ceiling: the plate's pipes along its right, the air unit at its front left, cables hung across ──
  for (const [x, y, r] of [[W / 2 - 0.62, H - 0.1, 0.075], [W / 2 - 0.86, H - 0.08, 0.05]]) {
    B.pipe([[x, y, 0.05], [x, y, zb - 0.2]], r, M.pipe, { name: 'ceiling pipe', flanges: false });
  }
  for (let z = 0.7; z < zb - 0.3; z += 0.95) B.box([0.6, 0.05, 0.07], M.prop, { pos: [W / 2 - 0.68, H - 0.03, z], name: 'pipe strap', ink: 0.006 });
  B.box([0.7, 0.36, 0.55], M.prop, { pos: [-W / 2 + 0.5, H - 0.26, 0.75], tile: [0.4, 0.4], name: 'air unit' });
  B.plane(0.66, 0.4, M.unit, { pos: [-W / 2 + 0.5, H - 0.26, 0.75 + 0.278], name: 'air unit face', order: 1 });
  B.pipe([[-W / 2 + 0.5, H - 0.08, 1.02], [-W / 2 + 0.5, H - 0.08, 2.2], [-W / 2 + 0.12, H - 0.08, 2.6]], 0.05, M.pipe, { name: 'air duct', bend: 0.2 });
  for (const [a, b, sag] of [[[-1.0, H - 0.04, 1.5], [0.35, H - 0.04, 2.0], 0.14], [[0.35, H - 0.04, 2.0], [W / 2 - 0.9, H - 0.06, 2.6], 0.1], [[-1.25, H - 0.04, 3.2], [0.2, H - 0.04, 3.6], 0.16], [[0.2, H - 0.04, 3.6], [W / 2 - 0.9, H - 0.06, 3.3], 0.12]]) {
    B.cable(a, b, sag, 0.011, M.cable, { name: 'cable' });
  }
  B.box([0.3, 0.14, 0.22], M.prop, { pos: [0.2, H - 0.07, 3.15], tile: [0.4, 0.4], name: 'ceiling box' });
  // A conduit down the left wall's back corner, and a pipe along the left wall under the ceiling.
  B.pipe([[-W / 2 + 0.06, H - 0.3, zb - 0.35], [-W / 2 + 0.06, 1.1, zb - 0.35], [-W / 2 + 0.06, 1.1, zb - 0.9]], 0.022, M.pipe, { name: 'left conduit' });

  // ── The side walls, each seen by the talker across from it, behind the other talker. Where the other's face falls on
  // the wall (about 1.1 m up, 2.5 m in) the wall is kept calm: nothing on it, and a soft wash of its own tone that quiets
  // its detail. Around that, at eye level: pinned blank papers, a vent or the framed screen, conduits and their clamps, a
  // junction box and its cables, a wall panel. Nothing written anywhere. ──
  const face = { y: 1.15, z: 2.5 };
  /** The things on one side wall: at x (its face), turned to face the room by `turn`, with `inward` the room's side. */
  const sideWall = (x, inward, turn) => {
    const at = (d, y, z) => [x + inward * d, y, z];
    calmPatch(group, at(0.004, face.y, face.z), [0, turn, 0], 0.95, P.mid, 0.62);
    const run = [at(0.05, 2.3, 0.3), at(0.05, 2.3, 4.1)];
    BW.pipe(run, 0.024, M.pipe, { name: 'side conduit', flanges: false }); BW.clamps(run, 0.024, 0.5, M.prop, { name: 'conduit clamp' });
    // A junction box off the run, toward the open front, its cables down the wall, clamped; well clear of the face.
    BW.pipe([at(0.05, 2.3, 1.95), at(0.05, 2.19, 1.95)], 0.02, M.pipe, { name: 'junction conduit', flanges: false });
    BW.box([0.1, 0.26, 0.22], M.prop, { pos: at(0.05, 2.06, 1.92), tile: [0.4, 0.4], name: 'junction box' });
    for (const [dz, r] of [[-0.06, 0.012], [-0.095, 0.011]]) BW.pipe([at(0.04, 1.93, 1.92 + dz), at(0.04, 0.3, 1.92 + dz), at(0.04, 0.2, 1.76 + dz)], r, M.cable, { name: 'cable', flanges: false, ink: 0.004 });
    BW.clamps([at(0.04, 1.6, 1.843), at(0.04, 0.4, 1.843)], 0.03, 0.4, M.prop, { name: 'cable clamp' });
    BW.box([0.07, 0.44, 0.38], M.prop, { pos: at(0.035, 0.66, 3.2), tile: [0.3, 0.3], name: 'wall panel' });
    BW.box([0.012, 0.08, 0.24], M.cable, { pos: at(0.072, 0.8, 3.2), name: 'wall panel slot', ink: 0.004 });
    return at;
  };
  // ── The left wall (seen from P2): the vent moved off the face, two pinned papers ──
  const xl = -W / 2, atL = sideWall(xl, 1, Math.PI / 2);
  BW.box([0.05, 0.46, 0.5], M.vent, { pos: atL(0.025, 1.9, 2.98), name: 'vent' });
  BW.plane(0.25, 0.32, M.noteA, { pos: atL(0.012, 1.95, 2.22), rot: [0, Math.PI / 2, 0.03], name: 'pinned paper', order: 1 });
  BW.plane(0.21, 0.27, M.noteB, { pos: atL(0.012, 1.16, 3.1), rot: [0, Math.PI / 2, 0.05], name: 'pinned paper', order: 1 });
  // ── The right wall (seen from P1): the framed screen moved off the face, two pinned papers, the box ──
  const xr = W / 2, atR = sideWall(xr, -1, -Math.PI / 2);
  const sy = 1.9, sz = 2.98;
  const screen = B.box([0.05, 0.48, 0.52], M.screen, { pos: atR(0.025, sy, sz), name: 'screen' });
  for (const [dy, dz, fy, fz] of [[0.27, 0, 0.06, 0.62], [-0.27, 0, 0.06, 0.62], [0, 0.29, 0.6, 0.06], [0, -0.29, 0.6, 0.06]]) {
    BW.box([0.07, fy, fz], M.prop, { pos: atR(0.035, sy + dy, sz + dz), tile: [0.3, 0.3], name: 'screen frame', ink: 0.008 });
  }
  for (const [dy, dz] of [[0.27, 0.29], [0.27, -0.29], [-0.27, 0.29], [-0.27, -0.29]]) BW.cylinder(0.014, 0.014, 0.02, M.pipe, { pos: atR(0.075, sy + dy, sz + dz), rot: [0, 0, Math.PI / 2], name: 'frame bolt', ink: 0.004 });
  BW.pipe([atR(0.04, sy - 0.3, sz + 0.24), atR(0.04, 0.9, sz + 0.24)], 0.012, M.cable, { name: 'screen cable', flanges: false, ink: 0.004 });
  BW.plane(0.25, 0.32, M.noteC, { pos: atR(0.012, 1.95, 2.2), rot: [0, -Math.PI / 2, -0.04], name: 'pinned paper', order: 1 });
  BW.plane(0.2, 0.26, M.noteA, { pos: atR(0.012, 0.78, 1.96), rot: [0, -Math.PI / 2, 0], name: 'pinned paper', order: 1 });
  BW.box([0.1, 0.26, 0.2], M.prop, { pos: atR(0.05, 1.12, 3.62), tile: [0.4, 0.4], name: 'wall box' });

  // ── The pendant lamp over the table ──
  const [lx, ly, lz] = PRIVATE_LAMP;
  B.cylinder(0.012, 0.012, H - (ly + 0.27), M.pipe, { pos: [lx, (H + ly + 0.27) / 2, lz], name: 'lamp rod', ink: 0.006 });
  B.cylinder(0.18, 0.36, 0.22, M.shade, { pos: [lx, ly + 0.14, lz], segments: 4, open: true, rot: [0, Math.PI / 4, 0], name: 'lamp shade', ink: 0.012 });
  const lampFace = B.box([0.46, 0.02, 0.46], M.light, { pos: [lx, ly + 0.03, lz], name: 'lamp light', ink: 0 });
  const lampHalo = B.plane(1.1, 0.5, M.halo, { pos: [lx, ly + 0.02, lz - 0.02], name: 'lamp halo', order: 3 });

  // ── The table and the two chairs ──
  const [tx, tz] = PRIVATE_TABLE.at, top = PRIVATE_TABLE.top;
  B.cylinder(PRIVATE_TABLE.radius, PRIVATE_TABLE.radius, 0.05, M.worn, { pos: [tx, top - 0.025, tz], segments: 40, name: 'table edge', ink: 0.012 });
  B.disc(PRIVATE_TABLE.radius, M.top, { pos: [tx, top + 0.001, tz], name: 'table top', order: 1 });
  B.cylinder(0.055, 0.055, top - 0.05, M.wornDark, { pos: [tx, (top - 0.05) / 2, tz], name: 'table post' });
  B.cylinder(0.2, 0.26, 0.05, M.worn, { pos: [tx, 0.025, tz], segments: 32, name: 'table base' });
  const floorShadow = (x, z, w, d) => B.plane(w, d, M.shadow, { pos: [x, 0.003, z], rot: [-Math.PI / 2, 0, 0], name: 'shadow', order: 1 });
  floorShadow(tx, tz, 1.2, 0.9);
  for (const [key, place] of Object.entries(PRIVATE_PLACES)) {
    const [cx, cz] = place.at, back = -place.facing; // the backrest on the far side from the table
    B.cylinder(0.17, 0.2, 0.04, M.worn, { pos: [cx, 0.02, cz], segments: 28, name: `${key} chair base` });
    B.cylinder(0.035, 0.035, seat - 0.05, M.wornDark, { pos: [cx, (seat - 0.05) / 2, cz], name: `${key} chair post` });
    B.box([0.46, 0.06, 0.46], M.worn, { pos: [cx, seat - 0.03, cz], name: `${key} chair seat` });
    B.box([0.05, 0.64, 0.44], M.worn, { pos: [cx + back * 0.23, seat + 0.29, cz], name: `${key} chair back` });
    floorShadow(cx, cz, 0.7, 0.55);
  }

  // ── The darkness in the corners; the lamp's warm pool on the table and the floor under it ──
  const shade = cornerShade(group, PRIVATE_SIZE, { color: '#02040E', foot: 0.5, head: 0.6, side: 0.35, floor: 0.6, ceiling: 0.7, opacity: 0.6 });
  const pools = [lightPool(group, [tx, 0.009, tz + 0.15], [2.6, 2.2], '#F6C66A', 0.34), lightPool(group, [tx, top + 0.004, tz], [1.1, 1.1], '#FFC860', 0.24)];

  // ── The light: the lamp's warm pool, falling off to a dark navy room ──
  const hemi = new THREE.HemisphereLight(new THREE.Color('#FFEDE6'), new THREE.Color('#C8BCCC'), 4.4); hemi.name = 'hemi';
  const spot = new THREE.SpotLight(new THREE.Color(P.glow), 12, 6, 1.0, 0.8, 1.4); spot.position.set(lx, ly, lz); spot.target.position.set(tx, 0, tz); spot.name = 'lamp';
  const bulb = new THREE.PointLight(new THREE.Color('#FFE7A8'), 1.6, 3.0, 1.8); bulb.position.set(lx, ly - 0.05, lz); bulb.name = 'lamp glow';
  const fill = new THREE.PointLight(new THREE.Color('#E4DEF0'), 3.5, 7, 1.4); fill.position.set(0, 2.0, 2.5); fill.name = 'fill';
  const door = new THREE.PointLight(new THREE.Color(P.glow), 0.6, 2.2, 1.6); door.position.set(0, 2.2, zb - 0.35); door.name = 'door light';
  group.add(hemi, spot, spot.target, bulb, fill, door);

  function setLighting(lighting) {
    const dark = lighting === 'dark';
    hemi.intensity = dark ? 0.45 : 4.4; hemi.color.set(dark ? '#2A3A80' : '#FFEDE6'); hemi.groundColor.set(dark ? P.deep : '#C8BCCC');
    spot.visible = bulb.visible = fill.visible = !dark;
    for (const pool of pools) pool.visible = !dark;
    shade.material.opacity = 0.6;
    door.intensity = dark ? 0.35 : 0.6;
    M.light.color.set(dark ? '#3A3A50' : P.glow); lampHalo.visible = !dark;
    M.screen.map = dark ? T.screenDark : T.screen; M.screen.needsUpdate = true;
    // The door's light stays on, dimmer, in the Blackout: the room is not wholly black.
    M.doorLight.color.set(dark ? mix(P.glow, P.deep, 0.45) : P.glow); slitHalo.visible = true; M.halo.opacity = dark ? 0.3 : 0.55;
  }
  mergeStatic(detail);
  group.scale.x = -1;
  return { group, setLighting, screen, lampFace, slit, background: new THREE.Color('#03050D') };
}
