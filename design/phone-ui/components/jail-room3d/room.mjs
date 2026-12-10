// The Jail in 3D: the room the owner approved on 2 December 2026 (design/room-views/fixed-rooms/jail/FJ-3c.png, and its
// camera report data/camera-report-fj.json), built in code and painted as the Food room is. The plate is the reference
// for the layout, the props and the colours only: no picture of it is used.
//
// The room: 5.4 m across, 5.4 m deep and 3.1 m high, red painted steel (the Jail's approved tones). On the back wall the
// cell door with its frame, inspection slit, peephole and hazard bands, the caged lamp over it, the keypad, the ration
// hatch and the basin under it; the corner pipe; on the left wall the vent and the tally marks, and the bench along it;
// the ceiling's light panel, pipes and the floor's drain. x runs across the room, y up, z from the open front (0) to the
// back wall.
//
// The room is built in the plate's own coordinates (x to the right as the plate is drawn) and its group mirrors x, so
// that a view from the open front has the plate's left on the left (three.js's camera, looking along +z, has +x on its
// left). A point of the plate's (x, z) is at (-x, z) in the scene.
//
// The places are the approved ones (the camera report's J1 to J4), each with its pose from the game's gestures. Each
// phone sees the room from its own place at that pose's eye height; a phone with no place in the Jail sees it from the
// open front, as the plate is drawn.

import * as THREE from 'three';
import { palette, steelPanel, deckPlates, ceilingPanels, propSteel, hazardBands, canvasTexture, slats, rivet, rrect, rgba, mix, haloTexture, rng, scratches } from '../room3d-kit/paint.mjs';
import { createBuilder, roomShell } from '../room3d-kit/build.mjs';

/** The Jail's approved tones (tokens 0.5.0, the camera report's colours) and its ink. */
export const JAIL_PALETTE = palette({ deep: '#45100F', shadow: '#7E1B19', mid: '#BE2D26', light: '#E85C44', pale: '#F6A78F', ink: '#250605' });
export const JAIL_SIZE = Object.freeze({ W: 5.4, D: 5.4, H: 3.1 });

/**
 * The places: the camera report's J1 to J4, their floor points (x, z) and poses (the game's gestures), and where each
 * one's view looks (degrees in the floor's plane from +x toward the back wall), chosen to take in the door and the others.
 */
export const JAIL_PLACES = Object.freeze({
  J1: Object.freeze({ at: Object.freeze([-2.28, 4.15]), pose: 'benchHunched', look: -4 }),
  J2: Object.freeze({ at: Object.freeze([-1.42, 4.98]), pose: 'doorBack', look: -6 }),
  J3: Object.freeze({ at: Object.freeze([2.38, 4.3]), pose: 'wallLean', look: 172 }),
  J4: Object.freeze({ at: Object.freeze([1.75, 4.9]), pose: 'floorSit', look: 180 }),
});
/** The view from the room's open front, as the plate is drawn: 1.6 m up, straight in, 5 degrees down, 70 across. */
export const JAIL_SET_VIEW = Object.freeze({ at: Object.freeze([0, 0]), eye: 1.6, look: 90, down: 5, across: 70 });

const P = JAIL_PALETTE, { W, D, H } = JAIL_SIZE;

// ── Textures drawn for the Jail ──
function ventTexture() {
  return canvasTexture(160, 180, (g, w, h) => {
    const k = w / 160;
    g.fillStyle = P.shadow; rrect(g, 0, 0, w, h, 8 * k); g.fill();
    slats(g, P, 14 * k, 14 * k, w - 28 * k, h - 28 * k, k, 7);
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; rrect(g, 2 * k, 2 * k, w - 4 * k, h - 4 * k, 8 * k); g.stroke();
    for (const [x, y] of [[8, 8], [w / k - 8, 8], [8, h / k - 8], [w / k - 8, h / k - 8]]) rivet(g, P, x * k, y * k, 3 * k);
  }, { wrap: false, mips: false });
}
function tallyTexture() {
  return canvasTexture(256, 160, (g, w, h) => {
    const rand = rng(31);
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    const group = (x0, y0, n, slash) => {
      for (let i = 0; i < n; i += 1) { const x = x0 + i * 13 + (rand() - 0.5) * 2; g.strokeStyle = rgba('#F7D2C2', 0.9); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y0 + (rand() - 0.5) * 3); g.lineTo(x + (rand() - 0.5) * 4, y0 + 46 + (rand() - 0.5) * 4); g.stroke(); }
      if (slash) { g.lineWidth = 3; g.beginPath(); g.moveTo(x0 - 6, y0 + 38); g.lineTo(x0 + 4 * 13 + 4, y0 + 8); g.stroke(); }
    };
    group(14, 14, 4, true); group(104, 18, 4, true); group(22, 92, 3, false);
  }, { wrap: false, mips: false });
}
function hatchTexture() {
  return canvasTexture(128, 200, (g, w, h) => {
    const rand = rng(41), k = w / 128;
    g.fillStyle = mix(P.mid, P.shadow, 0.2); g.fillRect(0, 0, w, h);
    scratches(g, P, w, h, rand, 18, k);
    g.strokeStyle = P.ink; g.lineWidth = 5 * k; rrect(g, 3 * k, 3 * k, w - 6 * k, h - 6 * k, 6 * k); g.stroke();
    // The call button.
    const bx = w / 2, by = 40 * k;
    g.fillStyle = P.deep; g.beginPath(); g.arc(bx, by, 17 * k, 0, Math.PI * 2); g.fill();
    const bg = g.createRadialGradient(bx - 4 * k, by - 5 * k, 2 * k, bx, by, 13 * k); bg.addColorStop(0, '#FF9A80'); bg.addColorStop(1, '#8E1E18');
    g.fillStyle = bg; g.beginPath(); g.arc(bx, by, 12 * k, 0, Math.PI * 2); g.fill();
    g.strokeStyle = P.ink; g.lineWidth = 2.5 * k; g.stroke();
    // The hatch's flap: pale, with its pull.
    g.fillStyle = '#F0D9C8'; rrect(g, 22 * k, 78 * k, w - 44 * k, 74 * k, 4 * k); g.fill();
    g.strokeStyle = P.ink; g.lineWidth = 3 * k; g.stroke();
    g.fillStyle = rgba(P.shadow, 0.35); g.fillRect(24 * k, 80 * k, w - 48 * k, 8 * k);
    g.fillStyle = P.ink; rrect(g, 44 * k, 160 * k, w - 88 * k, 12 * k, 5 * k); g.fill();
    g.fillStyle = rgba(P.pale, 0.6); g.fillRect(48 * k, 161 * k, w - 96 * k, 3 * k);
    for (const [x, y] of [[12, 12], [w / k - 12, 12], [12, h / k - 12], [w / k - 12, h / k - 12]]) rivet(g, P, x * k, y * k, 3.4 * k);
  }, { wrap: false, mips: false });
}
function keypadTexture(dark) {
  return canvasTexture(96, 150, (g, w, h) => {
    const k = w / 96;
    g.fillStyle = P.shadow; g.fillRect(0, 0, w, h);
    g.strokeStyle = P.ink; g.lineWidth = 5 * k; g.strokeRect(2.5 * k, 2.5 * k, w - 5 * k, h - 5 * k);
    const sg = g.createLinearGradient(0, 14 * k, 0, h - 14 * k); sg.addColorStop(0, dark ? '#2A0705' : '#170606'); sg.addColorStop(1, dark ? '#4A0C08' : '#0B0303');
    g.fillStyle = sg; g.fillRect(14 * k, 14 * k, w - 28 * k, h - 28 * k);
    g.fillStyle = dark ? 'rgba(255,90,70,0.5)' : 'rgba(255,200,190,0.12)'; g.fillRect(20 * k, 22 * k, w - 52 * k, 4 * k);
  }, { wrap: false, mips: false });
}
function lightPanelTexture(on) {
  return canvasTexture(256, 112, (g, w, h) => {
    const k = w / 256;
    g.fillStyle = on ? P.shadow : '#1E0605'; g.fillRect(0, 0, w, h);
    const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, on ? '#FFF6E6' : '#2A0D0B'); lg.addColorStop(1, on ? '#FFE0BC' : '#1A0706');
    g.fillStyle = lg; g.fillRect(14 * k, 14 * k, w - 28 * k, h - 28 * k);
    g.strokeStyle = P.ink; g.lineWidth = 6 * k; g.strokeRect(3 * k, 3 * k, w - 6 * k, h - 6 * k);
    g.strokeStyle = rgba(P.ink, 0.55); g.lineWidth = 2 * k; for (const t of [0.33, 0.66]) { g.beginPath(); g.moveTo(14 * k + t * (w - 28 * k), 14 * k); g.lineTo(14 * k + t * (w - 28 * k), h - 14 * k); g.stroke(); }
  }, { wrap: false, mips: false });
}

/** Builds the Jail into a group; returns its lights and the parts the lit and dark rooms change. */
export function buildJail() {
  const group = new THREE.Group(); group.name = 'jail';
  const ink = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.ink), side: THREE.BackSide });
  const std = o => new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.08, ...o });
  const T = {
    wall: steelPanel(P, { w: 256, h: 244, seed: 3, rivets: 4 }), front: steelPanel(P, { w: 256, h: 244, seed: 5, rivets: 4, field: false }),
    door: steelPanel(P, { w: 200, h: 300, seed: 7, rivets: 5 }), floor: deckPlates(P, { seed: 8, dark: 0.12 }), ceiling: ceilingPanels(P, { seed: 9 }),
    prop: propSteel(P, { seed: 10, tone: 0.3 }), propDark: propSteel(P, { seed: 12, tone: -0.2 }), bands: hazardBands(P, { seed: 14 }),
    vent: ventTexture(), tally: tallyTexture(), hatch: hatchTexture(), keypad: keypadTexture(false), keypadDark: keypadTexture(true),
    panelOn: lightPanelTexture(true), panelOff: lightPanelTexture(false), halo: haloTexture('#FFD7B0'), red: haloTexture('#FF3A28'),
  };
  const M = {
    wall: std({ map: T.wall }), front: std({ map: T.front }), floor: std({ map: T.floor, roughness: 0.5 }), ceiling: std({ map: T.ceiling }),
    door: std({ map: T.door }), prop: std({ map: T.prop }), propDark: std({ map: T.propDark }),
    pipe: std({ color: new THREE.Color(mix(P.mid, P.light, 0.15)), roughness: 0.42, metalness: 0.2 }),
    pit: new THREE.MeshBasicMaterial({ color: new THREE.Color('#1A0504') }),
    bands: std({ map: T.bands, transparent: true, alphaTest: 0.4 }), vent: std({ map: T.vent }),
    tally: new THREE.MeshStandardMaterial({ map: T.tally, transparent: true, depthWrite: false, roughness: 0.9 }),
    hatch: std({ map: T.hatch }), keypad: new THREE.MeshBasicMaterial({ map: T.keypad, toneMapped: false }),
    panel: new THREE.MeshBasicMaterial({ map: T.panelOn, toneMapped: false }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE4B8'), toneMapped: false }),
    halo: new THREE.MeshBasicMaterial({ map: T.halo, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    signal: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF5040'), toneMapped: false }),
    redGlow: new THREE.MeshBasicMaterial({ map: T.red, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    basin: std({ color: new THREE.Color(mix(P.mid, P.pale, 0.2)), roughness: 0.35, metalness: 0.15 }),
  };
  T.ceiling.offset.set(0.5, 0); // the ceiling's seams off the room's centre line, under the light
  const B = createBuilder(group, ink);
  roomShell(group, JAIL_SIZE, { floor: M.floor, ceiling: M.ceiling, wall: M.wall, front: M.front, tileWall: [1.08, 1.03] });

  // The skirting: a darker band along each wall's foot.
  for (const [size, pos] of [[[W, 0.22, 0.04], [0, 0.11, D - 0.02]], [[W, 0.22, 0.04], [0, 0.11, 0.02]], [[0.04, 0.22, D], [-W / 2 + 0.02, 0.11, D / 2]], [[0.04, 0.22, D], [W / 2 - 0.02, 0.11, D / 2]]]) {
    B.box(size, M.propDark, { pos, tile: [0.6, 0.6], name: 'skirting', ink: 0.008 });
  }
  // The corners' ink.
  for (const [x, z] of [[-W / 2, D], [W / 2, D], [-W / 2, 0], [W / 2, 0]]) B.box([0.03, H, 0.03], ink, { pos: [x, H / 2, z], name: 'corner', ink: 0 });

  // ── The back wall: the cell door ──
  const zb = D;
  B.box([0.2, 2.56, 0.12], M.prop, { pos: [-0.94, 1.28, zb - 0.06], tile: [0.6, 0.6], name: 'door frame left' });
  B.box([0.2, 2.56, 0.12], M.prop, { pos: [0.94, 1.28, zb - 0.06], tile: [0.6, 0.6], name: 'door frame right' });
  B.box([2.08, 0.18, 0.12], M.prop, { pos: [0, 2.47, zb - 0.06], tile: [0.6, 0.6], name: 'door frame top' });
  B.box([1.6, 2.38, 0.06], M.door, { pos: [-0.01, 1.19, zb - 0.05], name: 'cell door' });
  B.plane(1.32, 0.42, M.bands, { pos: [0, 1.22, zb - 0.085], rot: [0, Math.PI, 0], name: 'hazard bands', order: 1 });
  B.box([0.62, 0.11, 0.05], M.prop, { pos: [0, 2.08, zb - 0.09], tile: [0.4, 0.4], name: 'slit frame' });
  B.box([0.5, 0.05, 0.02], M.pit, { pos: [0, 2.08, zb - 0.118], name: 'inspection slit', ink: 0 });
  B.cylinder(0.055, 0.055, 0.04, M.prop, { pos: [0, 1.84, zb - 0.09], rot: [Math.PI / 2, 0, 0], name: 'peephole rim' });
  B.cylinder(0.03, 0.03, 0.02, M.pit, { pos: [0, 1.84, zb - 0.112], rot: [Math.PI / 2, 0, 0], name: 'peephole', ink: 0 });
  // The caged lamp over the door.
  B.box([0.84, 0.05, 0.1], M.prop, { pos: [0, 2.72, zb - 0.05], tile: [0.4, 0.4], name: 'lamp bracket' });
  const lampGlass = B.cylinder(0.13, 0.13, 0.56, M.lamp, { pos: [0, 2.83, zb - 0.1], rot: [0, 0, Math.PI / 2], segments: 18, name: 'caged lamp', ink: 0.01 });
  for (const x of [-0.18, -0.06, 0.06, 0.18]) B.box([0.018, 0.27, 0.018], M.prop, { pos: [x, 2.83, zb - 0.23], name: 'cage bar', ink: 0.004 });
  const lampHalo = B.plane(1.1, 0.7, M.halo, { pos: [0, 2.83, zb - 0.26], rot: [0, Math.PI, 0], name: 'lamp halo', order: 3 });

  // The keypad, the door's signal, the ration hatch and the basin, right of the door.
  B.box([0.48, 0.7, 0.06], M.prop, { pos: [1.58, 1.27, zb - 0.03], tile: [0.4, 0.4], name: 'keypad frame' });
  const keypad = B.plane(0.36, 0.56, M.keypad, { pos: [1.58, 1.27, zb - 0.062], rot: [0, Math.PI, 0], name: 'keypad screen', order: 1 });
  const signal = B.box([0.05, 0.05, 0.03], M.signal, { pos: [1.58, 1.71, zb - 0.05], name: 'door signal', ink: 0.006 });
  const signalGlow = B.plane(0.3, 0.3, M.redGlow, { pos: [1.58, 1.71, zb - 0.08], rot: [0, Math.PI, 0], name: 'signal glow', order: 3 });
  B.box([0.46, 0.74, 0.08], M.hatch, { pos: [2.3, 1.6, zb - 0.04], name: 'ration hatch' });
  // The basin on its bracket, its tap from the wall.
  B.box([0.62, 0.2, 0.42], M.basin, { pos: [2.26, 0.74, zb - 0.22], name: 'basin' });
  B.box([0.5, 0.04, 0.3], M.pit, { pos: [2.26, 0.83, zb - 0.22], name: 'basin bowl', ink: 0 });
  B.box([0.08, 0.34, 0.3], M.propDark, { pos: [2.26, 0.48, zb - 0.16], tile: [0.4, 0.4], name: 'basin bracket' });
  B.pipe([[2.2, 1.06, zb], [2.2, 1.06, zb - 0.24], [2.2, 0.96, zb - 0.24]], 0.022, M.pipe, { name: 'tap' });
  B.box([0.12, 0.06, 0.05], M.pipe, { pos: [2.34, 1.06, zb - 0.05], name: 'tap handle', ink: 0.006 });
  // The corner pipe, floor to ceiling, with its bands.
  B.cylinder(0.07, 0.07, H, M.pipe, { pos: [2.52, H / 2, zb - 0.16], name: 'corner pipe' });
  for (const y of [0.3, 1.5, 2.7]) B.cylinder(0.095, 0.095, 0.07, M.prop, { pos: [2.52, y, zb - 0.16], name: 'pipe band' });
  // The left of the back wall: pipes down from the ceiling into a junction box, and a run along to the left wall.
  B.pipe([[-1.98, H, zb - 0.08], [-1.98, 1.95, zb - 0.08]], 0.032, M.pipe, { name: 'pipe down 1' });
  B.pipe([[-1.86, H, zb - 0.08], [-1.86, 1.95, zb - 0.08]], 0.032, M.pipe, { name: 'pipe down 2' });
  B.box([0.32, 0.26, 0.12], M.prop, { pos: [-1.92, 1.82, zb - 0.07], tile: [0.4, 0.4], name: 'junction box' });
  B.pipe([[-1.98, 1.69, zb - 0.08], [-1.98, 1.4, zb - 0.08], [-W / 2, 1.4, zb - 0.08]], 0.03, M.pipe, { name: 'pipe to the left wall' });
  B.box([0.44, 0.26, 0.03], M.prop, { pos: [-1.3, 0.86, zb - 0.02], tile: [0.4, 0.4], name: 'wall plate' });
  // Along the top of every wall, a pipe run.
  B.pipe([[-W / 2 + 0.1, H - 0.14, zb - 0.1], [W / 2 - 0.1, H - 0.14, zb - 0.1]], 0.04, M.pipe, { name: 'back pipe run', flanges: false });
  B.pipe([[-W / 2 + 0.1, H - 0.14, 0.1], [-W / 2 + 0.1, H - 0.14, zb - 0.1]], 0.04, M.pipe, { name: 'left pipe run', flanges: false });
  B.pipe([[W / 2 - 0.1, H - 0.14, 0.1], [W / 2 - 0.1, H - 0.14, zb - 0.1]], 0.04, M.pipe, { name: 'right pipe run', flanges: false });

  // ── The left wall: the vent, the tally marks and the bench ──
  const xl = -W / 2;
  B.box([0.06, 0.8, 1.0], M.vent, { pos: [xl + 0.03, 2.3, 4.3], name: 'vent' });
  B.plane(0.85, 0.53, M.tally, { pos: [xl + 0.012, 1.4, 3.95], rot: [0, Math.PI / 2, 0], name: 'tally marks', order: 1 });
  B.box([0.5, 0.08, 1.8], M.prop, { pos: [xl + 0.27, 0.53, 4.2], tile: [0.6, 0.6], name: 'bench' });
  B.box([0.06, 0.12, 1.8], M.prop, { pos: [xl + 0.49, 0.45, 4.2], tile: [0.6, 0.6], name: 'bench lip' });
  for (const z of [3.45, 4.95]) B.box([0.42, 0.49, 0.08], M.propDark, { pos: [xl + 0.25, 0.245, z], tile: [0.4, 0.4], name: 'bench leg' });

  // ── The right wall: patches; the front wall: a vent ──
  const xr = W / 2;
  for (const [y, z, w, h] of [[2.2, 3.4, 0.7, 0.5], [1.1, 1.9, 0.5, 0.6]]) B.box([0.03, h, w], M.prop, { pos: [xr - 0.015, y, z], tile: [0.4, 0.4], name: 'patch' });
  B.box([1.0, 0.6, 0.06], M.vent, { pos: [-1.4, 2.35, 0.03], name: 'front vent' });

  // ── The ceiling: the light panel, its halo; the floor's drain ──
  const panel = B.box([1.16, 0.05, 0.52], M.panel, { pos: [0, H - 0.03, 2.4], name: 'light panel', ink: 0.012 });
  B.box([0.36, 0.02, 0.24], M.pit, { pos: [0.32, 0.005, 2.7], name: 'drain', ink: 0.01 });
  for (let i = 0; i < 6; i += 1) B.box([0.32, 0.025, 0.012], M.prop, { pos: [0.32, 0.012, 2.6 + i * 0.04], name: 'drain bar', ink: 0 });

  // ── The light ──
  const hemi = new THREE.HemisphereLight(new THREE.Color('#FFDCCF'), new THREE.Color(P.shadow), 1.7); hemi.name = 'hemi';
  const main = new THREE.PointLight(new THREE.Color('#FFE9D6'), 12, 11, 1.2); main.position.set(0, H - 0.5, 3.0); main.name = 'panel light';
  const fill = new THREE.PointLight(new THREE.Color('#FFD2BC'), 3.2, 8, 1.3); fill.position.set(0, 2.4, 1.0); fill.name = 'fill';
  const lamp = new THREE.PointLight(new THREE.Color('#FFCFA0'), 1.6, 3.2, 1.5); lamp.position.set(0, 2.7, zb - 0.4); lamp.name = 'caged lamp light';
  const redLight = new THREE.PointLight(new THREE.Color('#FF3A28'), 0, 3.2, 1.6); redLight.position.set(1.58, 1.5, zb - 0.4); redLight.name = 'signal light';
  group.add(hemi, main, fill, lamp, redLight);

  /** The lit room, or the Blackout: the lamps out, a faint deep red, the keypad and the door's signal glowing. */
  function setLighting(lighting) {
    const dark = lighting === 'dark';
    hemi.intensity = dark ? 0.16 : 1.7; hemi.color.set(dark ? '#8A2A20' : '#FFDCCF');
    main.visible = fill.visible = lamp.visible = !dark;
    redLight.intensity = dark ? 0.9 : 0;
    M.panel.map = dark ? T.panelOff : T.panelOn; M.panel.needsUpdate = true;
    M.lamp.color.set(dark ? '#3A1410' : '#FFE4B8'); lampHalo.visible = !dark;
    M.keypad.map = dark ? T.keypadDark : T.keypad; M.keypad.needsUpdate = true;
    signalGlow.visible = dark; M.signal.color.set(dark ? '#FF5040' : '#C0302A');
  }
  group.scale.x = -1;
  return { group, setLighting, keypad, signal, panel, lampGlass, background: new THREE.Color('#120404') };
}
