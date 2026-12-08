// The Food Task's Supply Room in Three.js: the room, the crane, the crate and the two operators, drawn for one seat's
// view at a time (createFoodRoom). Used by food-room3d.mjs.
//
// Metres, Y up. X across the bay (+X the Winch's side), Z along the rail, negative from the intake toward the cab. The
// measurements are the owner's Food Supply Room layout (6 December 2026); RIG lifts the crane, the cab and the ceiling
// over them, so that the held crate passes over the Panel's head.
//
// The engine decides everything: the carriage, the swing, contact, landing, the catch and the outcome. This file maps
// the participant view at the match time to the world with the samplers the 2D game uses (foodPanelAt, foodCrateAt,
// foodTrajectoryAt), and stages what the engine has decided (the hit at 7, a crate breaking on the console, the
// delivery) without moving anything the engine places or changing a time.

import * as THREE from 'three';
import { foodPanelAt, foodCrateAt, foodTrajectoryAt, foodEase, foodClamp } from '@mothership/presentation';
import { createPainter } from './paint.mjs';
import { createPerson, createOwnArms, poseAt, armsFrameAt, ARMS_VIEW, PEOPLE_WORLD, UNITS_PER_METRE } from './figures.mjs';

// The layout, in metres. The crane rides RIG higher than the layout has it, its rope's length kept: the rail, the
// carriage, the cab with the Winch's eye, the stop plates, the empty hook and the ceiling. The held crate's bottom then
// clears the Panel's head by 0.31 m.
export const RIG = 1.75;
export const L = Object.freeze({
  rig: RIG,
  room: { halfWidth: 3.1, wallX: 3.13, endZ: [3.4, -16.75], ceilingY: 5.83 + RIG },
  rail: { webY: 5.09 + RIG, flangeY: [4.94 + RIG, 5.24 + RIG], centreZ: -6.9, length: 18.1, flangeWidth: 0.42, step: 2.3 },
  carriage: { y: 4.69 + RIG, size: [0.64, 0.48, 0.62], cableExitY: 4.52 + RIG },
  intake: { centre: [0, 0.07, 0], size: [1.548, 0.14, 1.4396], surfaceY: 0.14 },
  crate: { size: [1.485, 1.11, 1.23] },
  console: { body: [-0.6, 0.55, -9.57], bodySize: [0.8, 1.1, 0.36], yawDeg: -16, top: [-0.6, 1.12, -9.57], topSize: [0.85, 0.09, 0.4] },
  panelOperator: { root: [-0.98, 0, -9.2], yawDeg: -24 },
  receiver: { base: [0, 0.18, -11.5], baseSize: [1.6896, 0.32, 1.456], grate: [1.5972, 0.062, 1.352], barsY: 0.413, jawsClear: 1.5114 },
  cab: { mount: [0, 4.94 + RIG, -13.8], floor: [0.18, 2.13 + RIG, -13.815], floorSize: [1.46, 0.15, 1.0], yawDeg: 6 },
  winchOperator: { root: [0.62, 2.21 + RIG, -13.84], yawDeg: 148 },
  // The two views. Horizontal fields of view: 66.8 degrees for the Winch, 60.3 for the Panel; the vertical one follows
  // the phone's aspect. The Winch's eye rides up with the cab and keeps the layout's look point; the Panel's look point
  // is raised to keep the higher crate and the cab in view. The Panel's station (STATION) moves their eye and look.
  cameras: {
    winch: { eye: [0.55, 3.7 + RIG, -13.715], look: [-1.32, 1.0, -7.9], hFov: 66.8 },
    panel: { eye: [-0.98, 1.6, -9.1], look: [1.0, 4.3, -13.8], hFov: 60.3 },
  },
});

// The engine's place along the rail (stops 0 to 6) to world Z.
export const zOf = x => -L.rail.step * x;
// The engine's crate height (the 2D drawing's units) to the crate's centre Y, by anchors rather than one scale: 0 in
// the hatch, 0.04 on the deck, 0.36 on the grate, 0.472 on the console, 1 held, -0.184 a new crate under the hatch,
// -0.12 a delivered crate gone down with the grate. In the swing only the engine's small rise above 1 is added.
const ANCHORS = new Map([[0, 0.695], [0.04, 0.555], [0.36, 0.968], [0.472, 1.72], [1, 1.805 + RIG], [-0.184, -0.415], [-0.12, -0.6]]);
export function yOfHeight(h) {
  if (Math.abs(h - 0.472) < 1e-9) return 1.72;
  const held = 1.805 + RIG;
  if (Math.abs(h - 1) < 1e-9) return held;
  for (const [k, y] of ANCHORS) if (Math.abs(h - k) < 1e-9) return y;
  if (h >= 1) return held + (h - 1) * (0.12 / 0.104);
  if (h >= 0) return 0.695 + h * (held - 0.695);
  return 0.695 + (h / 0.184) * (0.695 + 0.415);
}
// A crate's centre Y in a motion: between its two anchors by the motion's own progress, so the engine's easing is kept.
function motionY(motion, height) {
  const a = motion.fromHeight, b = motion.toHeight;
  const u = Math.abs(b - a) < 1e-9 ? 1 : (height - a) / (b - a);
  return yOfHeight(a) + (yOfHeight(b) - yOfHeight(a)) * u;
}
// The plain room's colours. The painted look (paint.mjs) replaces most of these parts and keeps the ones it replaces on
// a layer the cameras skip.
const C = { deck: '#5A4232', wall: '#7A5A40', rib: '#5E4430', ceiling: '#4A3628', beam: '#8A6A4A', steel: '#8A93A3', crate: '#E3D6C2', crateIron: '#82512A',
  hazard: '#E0A53A', grate: '#3A3430', console: '#8A5A30', cab: '#9A7A58', glass: '#24303C', plate: '#F4EBDD', ink: '#151923', lamp: '#FFE2B0' };
const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(color), ...extra });
const r = deg => (deg * Math.PI) / 180;
// The Panel's station, under the crate's path at stop 5: their feet, the console in front of them as the Winch sees it
// (front), and their own view with its console (eye, look, desk), each moved as one piece.
//
// Where it stands: the engine's console zone is x 3.58 to 4.42, 0.966 m along the rail each side of stop 5; a crate let
// go just outside it breaks on the deck and the Panel lives. A crate is 1.23 m long, so such a crate lands 0.351 m from
// stop 5's centre, which leaves a strip 0.702 m long (Z -9.551 to -8.849) that no surviving crate reaches. The station
// is 0.96 m long, so a crate let go just past either edge of the zone lands up to DECK_SHIFT farther away (deckShift):
// every surviving crate lands at least 3 cm clear of the Panel and both consoles.
//
// feet: 0.18 m toward the intake from stop 5's centre. eye, look: their own view, 0.46 m to their right and 0.2 m
// behind their middle, turned with its console (turn) so that it still looks at the same point of the cab. desk: their
// own console where that turn takes it (deskSpan: its footprint). front: the console in front of them in the Winch's
// view (1.25 x 1.40 x 0.42 m, a 0.09 m top), square to the rail, 0.22 m in front of their middle. numbersX: the Winch's
// floor numbers 3, 4 and 5, in a line beside the path.
const STATION = (() => {
  const feet = [0, 0, -9.02], old = L.cameras.panel, eye = [0.46, old.eye[1], feet[2] + 0.2];
  const heading = (dx, dz) => Math.atan2(dx, -dz);
  const turn = heading(old.look[0] - old.eye[0], old.look[2] - old.eye[2]) - heading(old.look[0] - eye[0], old.look[2] - eye[2]);
  const c = Math.cos(turn), sn = Math.sin(turn);
  const rig = ([x, y, z]) => { const dx = x - old.eye[0], dz = z - old.eye[2]; return [eye[0] + dx * c + dz * sn, y - old.eye[1] + eye[1], eye[2] - dx * sn + dz * c]; };
  const look = rig(old.look), desk = rig(L.console.body), deskYaw = r(L.console.yawDeg) + turn;
  const corners = (w, d) => [-1, 1].flatMap(a => [-1, 1].map(b => { const x = (a * w) / 2, z = (b * d) / 2; return [desk[0] + x * Math.cos(deskYaw) + z * Math.sin(deskYaw), desk[2] - x * Math.sin(deskYaw) + z * Math.cos(deskYaw)]; }));
  const deskPts = [...corners(L.console.bodySize[0], L.console.bodySize[2]), ...corners(L.console.topSize[0], L.console.topSize[2])];
  const deskSpan = { x: [Math.min(...deskPts.map(p => p[0])), Math.max(...deskPts.map(p => p[0]))], z: [Math.min(...deskPts.map(p => p[1])), Math.max(...deskPts.map(p => p[1]))] };
  const f = Math.hypot(look[0] - eye[0], look[2] - eye[2]), facing = [(look[0] - eye[0]) / f, 0, (look[2] - eye[2]) / f];
  const size = [1.25, 1.40, 0.42], slab = [size[0] + 0.05, 0.09, size[2] + 0.04], centre = [feet[0] - 0.04, feet[2] - 0.22 - size[2] / 2];
  const front = { size, slab, yawDeg: 0, centre, top: size[1] + slab[1] - 0.025 };
  front.span = { x: [centre[0] - slab[0] / 2, centre[0] + slab[0] / 2], z: [centre[1] - slab[2] / 2, centre[1] + slab[2] / 2] };
  return Object.freeze({ feet, eye, look, turn, desk, deskYaw, deskSpan, facing, front: Object.freeze(front), numbersX: -1.3 });
})();
const FRONT = STATION.front;
// A crate broken on the deck just past the console zone's edge lands up to DECK_SHIFT m farther from the Panel along
// the rail, tapering to none DECK_TAPER rail units out.
const DECK_SHIFT = 0.16, DECK_TAPER = 0.15, ZONE = [4 - 0.42, 4 + 0.42];
function deckShift(x) {
  if (x > ZONE[1] && x < ZONE[1] + DECK_TAPER) return -DECK_SHIFT * (1 - (x - ZONE[1]) / DECK_TAPER);
  if (x < ZONE[0] && x > ZONE[0] - DECK_TAPER) return DECK_SHIFT * (1 - (ZONE[0] - x) / DECK_TAPER);
  return 0;
}
// A number plate: the stop's number in ink on paper, as a texture.
function numberTexture(n) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = C.plate; g.fillRect(0, 0, 128, 96); g.strokeStyle = C.ink; g.lineWidth = 8; g.strokeRect(4, 4, 120, 88);
  g.fillStyle = C.ink; g.font = '800 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// The room, for the two participants' characters ({ winch, panel }). Resolves once the figures are drawn.
export async function createFoodRoom({ characters }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1A120C');
  const ready = [];
  const box = (size, color, pos, { parent = scene, cast = false, receive = true, yaw = 0, name = '' } = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), typeof color === 'string' ? mat(color) : color);
    m.position.set(...pos); m.rotation.y = yaw; m.castShadow = cast; m.receiveShadow = receive; m.name = name; parent.add(m); return m;
  };
  // A number plate; with `both`, readable from both faces (two single-sided faces back to back, never a mirrored one).
  const plate = (n, pos, { yaw = 0, parent = scene, size = [0.42, 0.32], both = false } = {}) => {
    const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = yaw; parent.add(g);
    for (const turn of both ? [0, Math.PI] : [0]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshLambertMaterial({ map: numberTexture(n) }));
      m.rotation.y = turn; m.position.z = turn ? -0.005 : 0.005; m.name = 'plate'; m.userData.n = n; g.add(m);
    }
    return g;
  };
  // ── The bay: deck, side walls with their ribs, pipes and lamps, end walls, ceiling and cross beams ──
  const [zA, zB] = L.room.endZ, len = zA - zB, zMid = (zA + zB) / 2, W = L.room.wallX;
  box([2 * L.room.halfWidth, 0.1, len], C.deck, [0, -0.05, zMid], { name: 'deck' });
  for (const side of [-1, 1]) {
    box([0.06, L.room.ceilingY, len], C.wall, [side * W, L.room.ceilingY / 2, zMid], { name: 'wall' });
    for (let z = zA - 1.15; z > zB; z -= 2.3) box([0.14, L.room.ceilingY, 0.16], C.rib, [side * (W - 0.07), L.room.ceilingY / 2, z], { name: 'rib' });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 10), mat(C.beam)); pipe.rotation.x = Math.PI / 2; pipe.position.set(side * (W - 0.18), 1.0, zMid); pipe.name = 'pipe'; scene.add(pipe);
    for (let z = zA - 2.3; z > zB + 1; z -= 4.6) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.lamp) }));
      lamp.position.set(side * (W - 0.2), 3.3, z); lamp.name = 'wall lamp'; lamp.userData.side = side; scene.add(lamp);
      const light = new THREE.PointLight(new THREE.Color('#FFD49A'), 4.5, 7, 1.6); light.position.copy(lamp.position); light.position.x -= side * 0.2; light.name = 'lamp light'; scene.add(light);
    }
  }
  for (const z of [zA, zB]) box([2 * W, L.room.ceilingY, 0.06], C.wall, [0, L.room.ceilingY / 2, z], { name: 'end wall' });
  const port = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#1B1838') }));
  port.position.set(0, 2.6, zA - 0.04); port.rotation.y = Math.PI; port.name = 'porthole'; scene.add(port);
  box([2 * W, 0.06, len], C.ceiling, [0, L.room.ceilingY, zMid], { name: 'ceiling' });
  for (let z = zA - 0.6; z > zB; z -= 1.15) box([2 * W, 0.18, 0.14], C.ceiling, [0, L.room.ceilingY - 0.12, z], { name: 'cross beam' });
  // ── The rail: one beam at X 0, its seven stops numbered from the intake ──
  const [fLo, fHi] = L.rail.flangeY;
  box([0.08, fHi - fLo, L.rail.length], C.beam, [0, L.rail.webY, L.rail.centreZ], { name: 'web' });
  for (const y of [fLo, fHi]) box([L.rail.flangeWidth, 0.04, L.rail.length], C.beam, [0, y, L.rail.centreZ], { name: 'flange' });
  for (let s = 0; s < 7; s += 1) plate(s + 1, [0, fLo - 0.22, zOf(s)], { both: true });
  // ── The intake hatch at 1 ──
  box(L.intake.size, '#3A2A1E', L.intake.centre, { name: 'hatch' });
  box([L.intake.size[0] - 0.1, 0.02, L.intake.size[2] - 0.1], '#C8B48C', [0, L.intake.surfaceY + 0.01, 0], { name: 'hatch plate' });
  // ── The receiving grate at 6, its jaws open until a crate lands, and its number ──
  const grate = new THREE.Group(); scene.add(grate);
  const [gx, gy, gz] = L.receiver.base;
  box(L.receiver.baseSize, C.hazard, [gx, gy, gz], { parent: grate, name: 'grate base' });
  box(L.receiver.grate, C.grate, [gx, L.receiver.barsY - L.receiver.grate[1] / 2, gz], { parent: grate, name: 'grate bars' });
  const JAW_OPEN = L.receiver.jawsClear / 2 + 0.035 + 0.16, JAW_SHUT = L.crate.size[0] / 2 + 0.035;
  const jaw = side => box([0.07, 0.34, 1.3], C.hazard, [side * JAW_OPEN, L.receiver.barsY + 0.17, gz], { parent: grate, name: 'jaw' });
  const jaws = [jaw(-1), jaw(1)];
  plate(6, [0, 0.2, gz + L.receiver.baseSize[2] / 2 + 0.01], { parent: grate, size: [0.36, 0.27] });
  // ── The consoles: the Panel's own (desk, moved to their station by placeStation) and the one in front of them in the
  // Winch's view (deskFront); render() draws one or the other ──
  const desk = new THREE.Group(); scene.add(desk);
  const deskFront = new THREE.Group(); deskFront.name = 'front console'; deskFront.visible = false; scene.add(deskFront);
  {
    desk.position.set(L.console.body[0], 0, L.console.body[2]); desk.rotation.y = r(L.console.yawDeg);
    box(L.console.bodySize, C.console, [0, L.console.body[1], 0], { parent: desk, name: 'desk', cast: true });
    box(L.console.topSize, '#5E4430', [0, L.console.top[1], 0], { parent: desk, name: 'desk top' });
    plate(5, [0, 0.6, L.console.bodySize[2] / 2 + 0.01], { parent: desk, size: [0.3, 0.22] });
    deskFront.position.set(FRONT.centre[0], 0, FRONT.centre[1]); deskFront.rotation.y = r(FRONT.yawDeg);
    box(FRONT.size, C.console, [0, FRONT.size[1] / 2, 0], { parent: deskFront, name: 'desk', cast: true });
    box(FRONT.slab, '#5E4430', [0, FRONT.top - FRONT.slab[1] / 2, 0], { parent: deskFront, name: 'desk top' });
    deskFront.updateMatrixWorld(true);
  }
  // ── The Winch's cab at 7: hung from the beam, its window facing the intake ──
  const cab = new THREE.Group(); scene.add(cab);
  const cabParts = new THREE.Group(); cab.add(cabParts);
  // Clipping planes in world space: a plane keeps what lies on its positive side.
  const keep = (nx, nz, c) => new THREE.Plane(new THREE.Vector3(nx, 0, nz), c);
  const clipped = (planes, color = C.cab) => new THREE.MeshLambertMaterial({ color: new THREE.Color(color), clippingPlanes: planes });
  const cabState = (() => {
    const [fw, , fd] = L.cab.floorSize;
    const cx = L.cab.floor[0], floorY = L.cab.floor[1], z = L.cab.floor[2], floorTop = floorY + 0.075;
    const roofY = 4.35 + RIG, h = roofY - floorTop;
    cab.position.set(cx, 0, z); cab.rotation.y = r(L.cab.yawDeg);
    const piece = (size, pos, planes, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), planes ? clipped(planes) : mat(C.cab)); m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; m.name = name; cabParts.add(m); return m; };
    // The roof is open over the carriage's footprint at 7 (X -0.32 to 0.32); the shutter stops above it.
    const OPEN = { x: 0.32 };
    piece(L.cab.floorSize, [0, floorY, 0], null, 'cab floor');
    const sill = piece([fw, 0.42, 0.06], [0, floorTop + 0.21, fd / 2], null, 'cab front sill');
    piece([fw, 0.08, fd], [0, roofY, 0], [keep(-1, 0, -OPEN.x)], 'cab roof, inboard of the opening');
    piece([fw, 0.08, fd], [0, roofY, 0], [keep(1, 0, -OPEN.x)], 'cab roof, outboard of the opening');
    piece([fw, h, 0.06], [0, floorTop + h / 2, -fd / 2], null, 'cab back');
    piece([0.06, h, fd], [fw / 2, floorTop + h / 2, 0], null, 'cab outer wall');
    piece([0.06, 0.5, fd], [-fw / 2, floorTop + 0.25, 0], null, 'cab inboard sill');
    const plate7 = plate(7, [0.3, floorY + 0.25, fd / 2 + 0.04], { parent: cabParts, size: [0.3, 0.22] });
    // The hangers: outside |X| 0.32, clear of the carriage, its cable and the shutter at every stop, crossing inward to
    // the beam's web only above the carriage.
    const top = L.rail.webY;
    for (const wx of [-0.45, 0.45]) {
      const lx = wx - cx;
      box([0.06, top - roofY, 0.06], C.beam, [lx, roofY + (top - roofY) / 2, 0], { parent: cabParts, name: 'cab hanger' });
      box([Math.abs(wx) - 0.04, 0.06, 0.06], C.beam, [lx - Math.sign(wx) * (Math.abs(wx) - 0.04) / 2, top, 0], { parent: cabParts, name: 'cab hanger arm' });
    }
    return { floorTop, floorY, sill, plate7 };
  })();
  // ── The operators' places: the figures (figures.mjs) stand at these, each place where its person's feet are ──
  const people = {};
  for (const role of ['panel', 'winch']) { const holder = new THREE.Group(); holder.name = `${role} place`; scene.add(holder); people[role] = { holder }; }
  // The people are drawn larger than true scale, each about their feet.
  const PANEL_SIZE = 1.7, WINCH_SIZE = 1.6;
  // The Winch's head stays under the cab's top frame as the Panel sees it from the deck: their figure's top is 1.02 m
  // over their feet at true scale, and the figure sinks by any excess.
  const WINCH_TOP = 1.02, WINCH_HEAD_MAX = 4.1 + RIG;
  // The Winch sits forward at the cab's window, under the shutter's footprint (Z -14.11 to -13.49).
  const WINCH_Z = -13.62;
  // A view's camera: its eye, look point and horizontal field (the Panel's at their station).
  const camSpec = role => role !== 'panel' ? L.cameras[role] : { ...L.cameras.panel, eye: STATION.eye, look: STATION.look };
  // The Panel's own console at their station, its foot on the deck. Called once the room is painted.
  const placeStation = () => {
    desk.position.set(STATION.desk[0], 0, STATION.desk[2]);
    desk.rotation.y = STATION.deskYaw; desk.updateMatrixWorld(true);
  };
  const placePeople = () => {
    people.panel.holder.position.set(...STATION.feet);
    people.panel.holder.scale.setScalar(PANEL_SIZE);
    people.winch.holder.scale.setScalar(WINCH_SIZE);
    const [wx, wy] = L.winchOperator.root, sink = Math.max(0, wy + WINCH_TOP * WINCH_SIZE - WINCH_HEAD_MAX);
    people.winch.holder.position.set(wx, wy - sink, WINCH_Z);
    // Where a hit at 7 moves the Winch's figure from.
    people.winch.holder.userData.base = people.winch.holder.position.clone();
    people.winch.holder.userData.size = people.winch.holder.scale.x;
  };
  placePeople();
  // The cab's front sill is 0.24 m high, not the layout's 0.42, with the 7 plate on it, so that the Panel sees the
  // Winch from the waist up.
  const SILL = 0.24;
  const placeSill = () => {
    const { sill, plate7, floorTop } = cabState;
    const k = SILL / 0.42;
    sill.scale.y = k; sill.position.y = floorTop + 0.21 * k;
    plate7.position.y = floorTop + SILL / 2;
  };
  // ── Your own arm and hand, in front of your eye (your own body is not drawn). The Panel's plain sleeve and glove
  // show until their figure's arm is drawn; the Winch's group holds their arm consoles ──
  const arms = {};
  for (const role of ['panel', 'winch']) {
    const g = new THREE.Group();
    if (role === 'winch') { g.position.set(0.3, -0.36, -0.55); arms[role] = g; continue; }
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.5, 12), mat('#E8DCC8')); sleeve.rotation.x = Math.PI / 2.4; sleeve.position.set(0, -0.02, 0.18); sleeve.name = 'sleeve'; g.add(sleeve);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mat('#8A4A2A')); glove.scale.set(1.1, 0.7, 1.3); glove.position.set(0, -0.1, -0.08); glove.name = 'glove'; g.add(glove);
    g.position.set(0.3, -0.36, -0.55);
    arms[role] = g;
  }
  // The Winch's arm consoles (paint.mjs): a lever under each hand, joined by a front edge, in their own view only, in a
  // frame at their eye that moves with the camera. Tilted at the layout's 23.9 degrees, so they keep their place on the
  // screen while the higher cab looks down more steeply.
  const seat = new THREE.Group(); seat.name = 'arm consoles';
  seat.position.copy(arms.winch.position).negate(); arms.winch.add(seat);
  { const s = L.cameras.winch, e = s.eye, k = s.look; seat.rotation.x = Math.atan2(e[1] - RIG - k[1], Math.hypot(k[0] - e[0], k[2] - e[2])); }
  // ── The crane: carriage, shutter (the carriage's footprint), cable, hook block and crate; falling and broken crates
  // ──
  const carriage = new THREE.Group(); scene.add(carriage);
  box(L.carriage.size, C.steel, [0, L.carriage.y, 0], { parent: carriage, name: 'carriage', cast: true });
  const shutter = box([L.carriage.size[0], 1, L.carriage.size[2]], C.hazard, [0, 0, 0], { parent: carriage, name: 'shutter', cast: true });

  // The crate's underside darker (planks in shade), so that from below it reads as a crate's bottom.
  const crateMat = [mat(C.crate), mat(C.crate), mat('#F4EBDD'), mat('#9C8A72'), mat(C.crate), mat(C.crate)];
  const makeCrate = () => {
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(...L.crate.size), crateMat); body.name = 'crate body'; body.castShadow = true; body.receiveShadow = true; g.add(body);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mat(C.crateIron)); c.name = 'crate iron';
      c.position.set(sx * (L.crate.size[0] / 2 - 0.07), sy * (L.crate.size[1] / 2 - 0.07), sz * (L.crate.size[2] / 2 - 0.07)); g.add(c);
    }
    for (const sz of [-0.36, 0.36]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(L.crate.size[0] + 0.02, L.crate.size[1] + 0.02, 0.09), mat(C.crateIron)); strap.position.z = sz; strap.name = 'crate strap'; g.add(strap);
    }
    for (const sx of [-0.37, 0, 0.37]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.01, L.crate.size[2] - 0.2), mat('#5E4A36')); seam.position.set(sx, -L.crate.size[1] / 2 - 0.004, 0); seam.name = 'crate seam'; g.add(seam);
    }
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16), mat(C.steel)); eye.position.y = L.crate.size[1] / 2 + 0.08; eye.name = 'crate eye'; g.add(eye);
    return g;
  };
  const crate = makeCrate(), fallingCrates = [makeCrate(), makeCrate()];
  // A broken crate: a low body and two loose planks.
  const wrecks = Array.from({ length: 6 }, () => {
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(L.crate.size[0], 0.45, L.crate.size[2]), mat(C.crate)); body.position.y = 0.225; body.rotation.z = 0.08; body.name = 'wreck'; g.add(body);
    for (const [k, x] of [[0, -1.05], [1, 1.0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.18), mat(C.crate)); p.position.set(x, 0.03, k ? 0.4 : -0.3); p.rotation.y = k ? 0.4 : -0.6; p.name = 'wreck plank'; g.add(p); }
    g.visible = false; return g;
  });
  const hook = new THREE.Group(); scene.add(hook);
  box([0.28, 0.2, 0.22], C.steel, [0, 0.22, 0], { parent: hook, name: 'hook block', cast: true });
  const hookCurve = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16, Math.PI * 1.4), mat(C.ink)); hookCurve.position.y = 0.06; hookCurve.rotation.z = Math.PI; hookCurve.name = 'hook'; hook.add(hookCurve);
  const strands = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), mat(C.ink)); m.castShadow = true; m.name = 'cable'; scene.add(m); return m; });
  const strand = (m, a, b) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); m.visible = l > 0.01; m.scale.set(1, l, 1); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  // ── A LOCK at 7 ──
  // The engine decides who dies and when: a LOCK at 7 kills the Winch (death CUT), or the cab's buffer holds (STOPPED,
  // CUT). The hook's load, the crate if it hangs on the hook, else the hook block, swings into the cab: it reaches it
  // HIT_MS after the lock (the game's own cue for the hit), stays HOLD_MS and goes back over BACK_MS to where the
  // engine has it. A kill: the cab lurches and sways, its glass cracks and breaks, sparks and smoke, a flash hides the
  // Winch, the inside light flickers out and a red lamp blinks; in the Winch's own view the load fills the windscreen
  // and the view tilts and shakes with the cab. A catch: the same swing stops at the buffer short of the glass; the cab
  // shakes, sparks fly, nothing breaks. The shutter never goes into the cab. Reduced motion: no shake and nothing
  // flying; a catch's hit frame at once, a kill's end state.
  // PANEL_HIT: in the Panel's view the crate is thrown up into the cab's lower front edge, mostly under the cab, so
  // that the Winch stays in view from the hips up.
  const HIT_MS = 120, HOLD_MS = 90, BACK_MS = 320, CAB_ROOF_Y = 4.35 + RIG;
  const PANEL_HIT = Object.freeze({ top: 0.24, lz: -0.25, jerk: 1.6, outward: 0.45, dustSize: 0.8, dustSpeed: 2.6, glassSpeed: 4.8, glassSize: 0.085, back: 0.25 });
  // A small seeded generator, so that the same build draws the same frames.
  const seeded = seed => { let v = seed; return () => { v = (v * 16807) % 2147483647; return v / 2147483647; }; };
  // The crack in the cab's glass, drawn once.
  const crack = (() => {
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), rnd = seeded(7);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lines = [], radials = [];
    for (let i = 0; i < 14; i += 1) {
      let a = (i / 14) * Math.PI * 2 + rnd() * 0.3, x = S / 2, y = S / 2; const pts = [[x, y]], len = S * (0.3 + rnd() * 0.17);
      for (let d = 0; d < len; d += 22) { a += (rnd() - 0.5) * 0.45; x += Math.cos(a) * 22; y += Math.sin(a) * 22; pts.push([x, y]); }
      lines.push(pts); radials.push(pts);
    }
    for (const k of [2, 4, 7]) for (let i = 0; i < radials.length; i += 1) {
      const a = radials[i][k], b = radials[(i + 1) % radials.length][k]; if (a && b && rnd() > 0.25) lines.push([a, [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 10, (a[1] + b[1]) / 2 + (rnd() - 0.5) * 10], b]);
    }
    for (const [w, col] of [[6, 'rgba(8, 12, 22, 0.5)'], [2.4, 'rgba(236, 246, 255, 0.95)']]) {
      g.lineWidth = w; g.strokeStyle = col;
      for (const pts of lines) { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    }
    const hole = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, 34); hole.addColorStop(0, 'rgba(250, 252, 255, 0.95)'); hole.addColorStop(1, 'rgba(250, 252, 255, 0)');
    g.fillStyle = hole; g.fillRect(0, 0, S, S);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    m.name = 'hit crack'; m.visible = false; m.renderOrder = 6; cab.add(m); return m;
  })();
  const dotTexture = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255, 255, 255, 1)'); gr.addColorStop(0.45, 'rgba(255, 255, 255, 0.55)'); gr.addColorStop(1, 'rgba(255, 255, 255, 0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  // A cloud of n flying bits.
  const flying = (n, size, additive, seed) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dotTexture, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, ...(additive ? { blending: THREE.AdditiveBlending } : {}) }));
    pts.name = 'hit bits'; pts.visible = false; pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);
    const rnd = seeded(seed);
    pts.userData.seeds = Array.from({ length: n }, () => { const a = (rnd() - 0.5) * Math.PI * 0.9, b = 0.15 + rnd() * 1.05; return { d: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], v: 0.5 + rnd(), k: rnd(), e: rnd() * 2 - 1 }; });
    return pts;
  };
  const dust = flying(22, 0.5, false, 23), sparks = flying(34, 0.1, true, 41);
  const DUST = new THREE.Color('#B8AA98'), SPARK = new THREE.Color('#FFB347'), SMOKE = new THREE.Color('#8E8A94');
  const glass = flying(48, 0.09, false, 59), GLASS = new THREE.Color('#EAF8FF');
  glass.material.map = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(255, 255, 255, 1)'; g.beginPath(); g.moveTo(16, 2); g.lineTo(28, 13); g.lineTo(18, 30); g.lineTo(5, 18); g.closePath(); g.fill();
    return new THREE.CanvasTexture(cv);
  })();
  // three.js sorts transparent objects by their bounding sphere's centre, computing the sphere once, when first needed,
  // and the frames depend on that order. The hit's clouds keep the sphere they have at creation, with every bit at the
  // origin; the endings' clouds get theirs from three.js when they are first drawn.
  for (const p of [dust, sparks, glass]) p.geometry.computeBoundingSphere();
  // Moves a cloud's bits along their seeded directions, t ms after it starts, fading them over their life.
  function fly(pts, at, t, life, speed, drag, gravity, color, alpha, out, spread = 0) {
    const pos = pts.geometry.attributes.position, col = pts.geometry.attributes.color, seeds = pts.userData.seeds;
    pts.visible = t >= 0 && t < life;
    if (!pts.visible) return;
    const s = t / 1000;
    seeds.forEach((q, i) => {
      const v = speed * q.v, travel = drag ? (v * (1 - Math.exp(-drag * s))) / drag : v * s;
      const d = out.clone().multiplyScalar(q.d[2]).add(new THREE.Vector3(q.d[0], q.d[1], 0));
      const ex = q.e * spread * out.z, ez = -q.e * spread * out.x;
      pos.setXYZ(i, at.x + ex + d.x * travel, at.y + d.y * travel - 0.5 * gravity * s * s, at.z + ez + d.z * travel);
      const fade = Math.max(0, 1 - t / (life * (0.6 + 0.4 * q.k)));
      col.setXYZW(i, color.r, color.g, color.b, alpha * fade);
    });
    pos.needsUpdate = col.needsUpdate = true;
  }
  // The cab in its own frame (the window's plane, the sill's top, the roof, its yaw); and points given as world X with
  // cab-local Y and Z.
  const cabFrame = () => ({ glassZ: L.cab.floorSize[2] / 2 - 0.02, sillTop: cabState.floorTop + SILL, roof: CAB_ROOF_Y, yaw: r(L.cab.yawDeg) });
  const cabLocal = (wx, y, lz) => { const f = cabFrame(); return new THREE.Vector3((wx - L.cab.floor[0] - lz * Math.sin(f.yaw)) / Math.cos(f.yaw), y, lz); };
  const onCab = (wx, y, lz) => { const f = cabFrame(), [cx, , cz] = L.cab.floor, { x: lx } = cabLocal(wx, y, lz); return new THREE.Vector3(cx + lx * Math.cos(f.yaw) + lz * Math.sin(f.yaw), y, cz - lx * Math.sin(f.yaw) + lz * Math.cos(f.yaw)); };
  const jolt = (t, span) => (t < 0 || t >= span ? 0 : Math.sin((t / span) * Math.PI * 3) * (1 - t / span));
  // The hit at 7, if this view's Task has one now: moves the load, jolts the cab, shows the crack and the flying bits,
  // and returns what it drew (for the Winch's camera, their figure and the page).
  function hitAt7(task, now, reduced, crateOnHook, viewer) {
    crate.rotation.y = 0; hook.rotation.z = 0; crack.visible = false; dust.visible = false; sparks.visible = false; glass.visible = false;
    for (const m of shards) m.visible = false; hitFlash.visible = false; redLamp.visible = false; redHalo.visible = false;
    cab.position.set(L.cab.floor[0], 0, L.cab.floor[2]); cab.rotation.set(0, r(L.cab.yawDeg), 0);
    const winchPerson = task.people.find(x => x.seatId === task.winchSeatId);
    const killAt = winchPerson.death?.mechanism === 'CUT' ? winchPerson.death.at : null;
    const stopped = task.events.events.filter(e => e.kind === 'STOPPED' && e.mechanism === 'CUT' && e.at <= now).pop();
    const at = killAt !== null && now >= killAt ? killAt : stopped ? stopped.at : null;
    if (at === null) return null;
    const kind = at === killAt ? 'kill' : 'catch', t = now - at, f = cabFrame(), load = crateOnHook ? 'crate' : 'hook';
    const end = HIT_MS + HOLD_MS + BACK_MS;
    if (kind === 'catch' && t > end + 700) return null;
    const eyeY = L.cameras.winch.eye[1], half = L.crate.size;
    let to, contact, decal = null;
    const fromPanel = viewer === 'panel' && load === 'crate';
    let glassAt = null;
    if (fromPanel) {
      const top = cabState.floorTop + PANEL_HIT.top - (kind === 'kill' ? 0 : 0.07);
      const lz = f.glassZ + PANEL_HIT.lz;
      to = onCab(0, top - half[1] / 2, lz);
      contact = onCab(0, top, f.glassZ + 0.04);
      glassAt = onCab(-0.25, f.sillTop, f.glassZ + 0.05);
      if (kind === 'kill') decal = { at: cabLocal(0.05, f.sillTop + 0.4, f.glassZ + 0.004), size: 1.25 };
    } else if (load === 'crate') {
      const top = kind === 'kill' ? f.sillTop + 0.35 : f.sillTop - 0.01, y = top - half[1] / 2, lz = f.glassZ + half[2] / 2 + (kind === 'kill' ? 0.015 : 0.07);
      to = onCab(0, y, lz);
      contact = onCab(0, top - 0.02, f.glassZ + 0.03);
      if (kind === 'kill') decal = { at: cabLocal(0.05, f.sillTop + 0.75, f.glassZ + 0.004), size: 1.3 };
    } else {
      const block = kind === 'kill' ? onCab(0.46, eyeY - 0.3, f.glassZ - 0.122) : onCab(0.46, eyeY - 0.25, f.glassZ - 0.16);
      to = block.clone().add(new THREE.Vector3(0, -0.22, 0));
      contact = kind === 'kill' ? onCab(0.46, eyeY - 0.3, f.glassZ + 0.03) : onCab(0.46, eyeY - 0.25, f.glassZ - 0.05);
      if (kind === 'kill') decal = { at: cabLocal(0.46, eyeY - 0.3, f.glassZ + 0.004), size: 0.8 };
    }
    const obj = load === 'crate' ? crate : hook, from = obj.position.clone(), yawFrom = 0;
    let u;
    if (reduced) u = kind === 'kill' ? 0 : t < HIT_MS + HOLD_MS + BACK_MS ? 1 : 0;
    else if (t < HIT_MS) u = foodEase('CUBIC_IN', t / HIT_MS);
    else if (t < HIT_MS + HOLD_MS) u = 1;
    else if (t < end) u = 1 - foodEase('CUBIC_IN', (t - HIT_MS - HOLD_MS) / BACK_MS);
    else u = 0;
    if (u > 0) {
      const p = from.clone().lerp(to, u);
      if (!reduced && t >= HIT_MS && t < HIT_MS + HOLD_MS) p.addScaledVector(new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)), 0.05 * Math.sin(((t - HIT_MS) / HOLD_MS) * Math.PI));
      obj.position.copy(p);
      obj.rotation.y = (yawFrom + (f.yaw - yawFrom) * u) * (load === 'crate' ? 1 : 0);
      if (load === 'crate') obj.rotation.x *= 1 - u; else { obj.rotation.x = -0.5 * u; obj.rotation.z = 0.3 * u; }
    }
    const impact = at + (reduced ? 0 : HIT_MS), ti = now - impact;
    let sway = 0;
    if (kind === 'catch' && ti >= 0 && (!reduced || ti < end)) {
      if (!reduced) {
        const k = 0.55 * (fromPanel ? PANEL_HIT.jerk : 1), j = jolt(ti, 450);
        cab.position.y += 0.08 * k * j; cab.rotation.x -= 0.07 * k * j; cab.rotation.z += 0.035 * k * jolt(ti + 60, 450);
      }
      const out = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
      if (fromPanel) { sparks.material.size = 0.08; fly(sparks, contact, reduced ? 35 : ti, 420, 3.6, 0, 9.8, SPARK, 1, out.clone().multiplyScalar(PANEL_HIT.outward), 0.5); }
      else { const spread = load === 'crate' ? 0.68 : 0.12; sparks.material.size = load === 'crate' ? 0.1 : 0.05; fly(sparks, contact, reduced ? 35 : ti, 400, 3.2, 0, 9.8, SPARK, 1, out, spread); }
    }
    if (kind === 'kill' && ti >= 0) {
      const out = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
      if (!reduced) {
        sway = swayAt(ti);
        const q = swayRotation(sway), o = cab.position.clone().sub(SWAY_PIVOT).applyQuaternion(q);
        cab.position.copy(SWAY_PIVOT).add(o); cab.quaternion.premultiply(q);
        if (viewer === 'panel') {
          const up = out.clone().multiplyScalar(PANEL_HIT.outward);
          if (ti < ENDING.shakeB) { const d = (1 - ti / ENDING.shakeB) ** 2; cameras.panel.userData.shake2 = [0.03 * d * Math.sin(ti * 0.13), 0.035 * d * Math.sin(ti * 0.17 + 1), 0, 0.01 * d * Math.sin(ti * 0.15 + 2), 0.012 * d * Math.sin(ti * 0.11)]; }
          dust.material.size = 0.95; sparks.material.size = 0.075;
          fly(dust, contact, ti, 1500, 1.15, 1.1, -0.7, SMOKE, 0.8, up, 0.75);
          fly(sparks, contact, ti, 560, 4.2, 0, 9.8, SPARK, 1, up, 0.95);
          const fl = 1 - foodClamp(ti / 220);
          hitFlash.visible = fl > 0; hitFlash.position.copy(onCab(0.1, f.sillTop + 0.45, f.glassZ + 0.1)); hitFlash.material.opacity = fl * fl; hitFlash.scale.setScalar(2.2 + 0.8 * (1 - fl));
        } else {
          const spread = load === 'crate' ? 0.68 : 0.12;
          dust.material.size = load === 'crate' ? 0.5 : 0.18; sparks.material.size = load === 'crate' ? 0.1 : 0.05;
          fly(dust, contact, ti, 950, 1.3, 2.0, -0.2, DUST, 0.8, out, spread);
          fly(sparks, contact, ti, 560, 4.4, 0, 9.8, SPARK, 1, out, spread);
        }
      }
      shards.forEach((m, i) => {
        const rnd = seeded(211 + i * 13), lx = -0.55 + (i + 0.5) * (1.1 / shards.length) + (rnd() - 0.5) * 0.08, ly = f.sillTop + 0.3 + rnd() * 0.5;
        const p0 = onCab(L.cab.floor[0] + lx, ly, f.glassZ + 0.06), vo = 1.0 + rnd() * 1.2, vs = (rnd() - 0.5) * 0.9, vy = rnd() * 0.9, spin = 6 + rnd() * 8;
        const side = new THREE.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
        const tl = (vy + Math.sqrt(vy * vy + 2 * 9.8 * (p0.y - 0.012))) / 9.8, s = reduced ? tl : Math.min(ti / 1000, tl);
        const p = p0.clone().addScaledVector(out, vo * s).addScaledVector(side, vs * s); p.y = s >= tl ? 0.012 : p0.y + vy * s - 4.9 * s * s;
        m.visible = true; m.position.copy(p);
        if (s >= tl) m.rotation.set(-Math.PI / 2, 0, i * 1.3); else m.rotation.set(spin * s * 0.6, f.yaw + i, spin * s);
        const glint = s >= tl ? 0 : Math.max(0, Math.sin(spin * s * 1.7 + i)) ** 8;
        m.material.opacity = 0.55 + 0.4 * glint; m.material.color.setRGB(0.81 + 0.19 * glint, 0.92 + 0.08 * glint, 1);
      });
    }
    if (decal && ti >= 0) {
      crack.visible = true; crack.position.copy(decal.at); crack.rotation.set(0, 0, 0); crack.scale.setScalar(decal.size);
    }
    const cam = { shake: [0, 0, 0, 0, 0], drop: 0, fade: 0, sway: kind === 'kill' ? sway : 0 };
    if (!reduced && ti >= 0) {
      const k = kind === 'kill' ? 1 : 0.45, span = kind === 'kill' ? 380 : 300, d = ti < span ? (1 - ti / span) : 0;
      cam.shake = [0.05 * k * d * Math.sin(ti * 0.09), 0.045 * k * d * Math.sin(ti * 0.13 + 1), 0.02 * k * d * Math.sin(ti * 0.11 + 2), 0.04 * k * d * Math.sin(ti * 0.07 + 2), 0.05 * k * d * Math.sin(ti * 0.1 + 0.5)];
    }
    let fall = null;
    if (fromPanel && kind === 'kill') fall = { back: 0, tilt: 0, squash: 1, visible: ti < 0 };
    else if (fromPanel && !reduced && ti >= 0) {
      const w = Math.sin(Math.PI * foodClamp(ti / 260)); fall = { back: 0.05 * w, tilt: -0.08 * w, squash: 1, visible: true };
    }
    if (kind === 'kill' && ti >= 0) {
      const level = reduced ? 0 : viewer === 'panel' ? flicker(ti) : Math.max(0, 1 - ti / 400);
      const { light, panel } = cabLamp();
      if (light) { light.userData.base ??= light.intensity; light.intensity = light.userData.base * level; }
      if (panel && level < 0.5) swapTo(panel, darkMat);
      if (reduced || ti >= ENDING.light) {
        const b = reduced ? 1 : 0.5 + 0.5 * Math.cos(((ti - ENDING.light) / 1400) * 2 * Math.PI);
        redLamp.visible = true; redLamp.material.color.copy(RED_OFF).lerp(RED_ON, b);
        redHalo.visible = b > 0.02; redHalo.material.opacity = 0.85 * b;
      }
    }
    return { kind, load, at, impactAt: impact, down: kind === 'kill' && ti >= 0, cam, fall };
  }
  // ── The endings: A, the Panel crushed by a crate on the console; B, the Winch crushed at 7 (hitAt7); C, the delivery
  // ──
  // Their pieces are made here, hidden, and shown by setTask from the engine's events. Times in ms.
  const ENDING = Object.freeze({ shakeA: 250, shakeB: 200, sway: 2200, light: 450, burst: 220 });
  const glowMat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, depthWrite: false, toneMapped: false, fog: false, ...extra });
  const spriteOf = (color, size, extra = {}) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, color: new THREE.Color(color), transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, ...extra }));
    sp.scale.setScalar(size); sp.visible = false; sp.renderOrder = 8; return sp;
  };
  const points = (n, size, color, additive, seed, map = null) => { const pp = flying(n, size, additive, seed); pp.userData.color = new THREE.Color(color); if (map) pp.material.map = map; pp.name = 'ending bits'; return pp; };
  function place(pts, at) {
    const pos = pts.geometry.attributes.position, col = pts.geometry.attributes.color, c = pts.userData.color;
    let any = false;
    pts.userData.seeds.forEach((q, i) => { const v = at(i, q); if (v) any = true; pos.setXYZ(i, v ? v[0] : 0, v ? v[1] : -50, v ? v[2] : 0); col.setXYZW(i, c.r, c.g, c.b, v ? v[3] : 0); });
    pos.needsUpdate = col.needsUpdate = true; pts.visible = any;
  }
  const chipMap = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(255, 255, 255, 1)'; g.beginPath(); g.moveTo(3, 21); g.lineTo(27, 8); g.lineTo(30, 12); g.lineTo(6, 26); g.closePath(); g.fill();
    return new THREE.CanvasTexture(cv);
  })();
  const ringDust = points(40, 0.5, '#B8AA98', false, 71), climbDust = points(14, 0.42, '#B8AA98', false, 83);
  const splinters = points(30, 0.09, '#C89A62', false, 97, chipMap), deskSparks = points(24, 0.07, '#FFB347', true, 101);
  const burst = spriteOf('#FFE4B4', 1.4); burst.name = 'impact burst'; scene.add(burst);
  const parcels = [0, 1, 2].map(() => {
    const g = new THREE.Group(); g.name = 'parcel'; g.visible = false; scene.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.24), mat('#EADBC0')); b.castShadow = true; g.add(b);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.306, 0.206, 0.05), mat('#9A6A3A')));
    return g;
  });
  const shards = Array.from({ length: 6 }, (_, i) => {
    const rnd = seeded(131 + i * 7), w = 0.2 + rnd() * 0.16, h = 0.26 + rnd() * 0.2;
    const shp = new THREE.Shape([new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2((w / 2) * (0.4 + rnd() * 0.6), -h / 2 + rnd() * 0.08), new THREE.Vector2((rnd() - 0.5) * w * 0.6, h / 2)]);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shp), glowMat('#CFEAFF', { opacity: 0.72, side: THREE.DoubleSide }));
    m.name = 'shard'; m.visible = false; m.renderOrder = 6; scene.add(m); return m;
  });
  const hitFlash = spriteOf('#FFF0D8', 2.6); hitFlash.name = 'hit flash'; scene.add(hitFlash);
  const RED_AT = [0.63, 4.35 + RIG - 0.1, 0.5];
  const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), glowMat('#FF3A2A', { transparent: false, depthWrite: true }));
  redLamp.name = 'ending red lamp'; redLamp.visible = false; redLamp.position.set(...RED_AT); cab.add(redLamp);
  const redHalo = spriteOf('#FF3A2A', 0.95); redHalo.name = 'ending red halo'; redHalo.position.set(...RED_AT); cab.add(redHalo);
  const RED_ON = new THREE.Color('#FF3A2A'), RED_OFF = new THREE.Color('#4A0C0A'), GREEN_ON = new THREE.Color('#5AF0A0'), GREEN_OFF = new THREE.Color('#123A26');
  const darkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#16131E'), toneMapped: false });
  const darkProbe = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), darkMat); darkProbe.name = 'ending warm-up'; darkProbe.visible = false;
  let warmDue = true;
  const [px0, , pz0] = L.receiver.base, [pw, , pd] = L.receiver.baseSize;
  const rimLamps = new THREE.Group(); rimLamps.name = 'platform lamps'; rimLamps.visible = false; scene.add(rimLamps);
  const greenLamp = glowMat('#5AF0A0', { transparent: false, depthWrite: true });
  for (const [w, d, x, z] of [[pw + 0.16, 0.05, 0, pd / 2 + 0.05], [pw + 0.16, 0.05, 0, -pd / 2 - 0.05], [0.05, pd + 0.06, pw / 2 + 0.05, 0], [0.05, pd + 0.06, -pw / 2 - 0.05, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.024, d), greenLamp); m.position.set(px0 + x, 0.012, pz0 + z); rimLamps.add(m);
  }
  const rimGlow = [-1, 1].flatMap(sx => [-1, 1].map(sz => { const g = spriteOf('#5AF0A0', 0.7); g.position.set(px0 + sx * (pw / 2 + 0.05), 0.08, pz0 + sz * (pd / 2 + 0.05)); g.visible = true; rimLamps.add(g); return g; }));
  const jawSparks = points(24, 0.06, '#FFD27A', true, 113);
  const sweep = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.03, 64), glowMat('#7CFFB8', { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  sweep.rotation.x = -Math.PI / 2; sweep.position.set(px0, 0.36, pz0); sweep.visible = false; sweep.renderOrder = 7; sweep.name = 'platform sweep'; scene.add(sweep);
  const beamMap = (() => {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255, 255, 255, 0)'); gr.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)'); gr.addColorStop(1, 'rgba(255, 255, 255, 1)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(cv);
  })();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 4.2, 32, 1, true), glowMat('#C8FFE4', { map: beamMap, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0 }));
  beam.position.set(px0, 0.5, pz0); beam.visible = false; beam.renderOrder = 7; beam.name = 'delivery beam'; scene.add(beam);
  const beamFoot = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), glowMat('#B8FFD8', { map: dotTexture, blending: THREE.AdditiveBlending, opacity: 0 }));
  beamFoot.rotation.x = -Math.PI / 2; beamFoot.position.set(px0, 0.02, pz0); beamFoot.visible = false; beamFoot.renderOrder = 7; beamFoot.name = 'delivery beam foot'; scene.add(beamFoot);
  const iconMap = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = '#F4EBDD'; g.strokeStyle = '#151923'; g.lineWidth = 5; g.beginPath(); g.roundRect(8, 12, 48, 42, 7); g.fill();
    g.fillStyle = '#B0782E'; g.fillRect(29, 12, 7, 42); g.fillRect(8, 29, 48, 7); g.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const icons = Array.from({ length: 5 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconMap, transparent: true, depthWrite: false, toneMapped: false, fog: false })); sp.scale.setScalar(0.34); sp.visible = false; sp.renderOrder = 9; sp.name = 'package icon'; scene.add(sp); return sp; });
  const ENDING_BITS = [ringDust, climbDust, splinters, deskSparks, burst, ...parcels, ...shards, hitFlash, redLamp, redHalo, rimLamps, jawSparks, sweep, beam, beamFoot, ...icons];
  for (const o of ENDING_BITS) o.traverse(x => { x.raycast = () => {}; x.userData.painted = true; });
  // Ending A: three parcels bounce out of the broken crate (a fixed-step simulation, the same at any frame rate).
  const PARCEL_OUT = [[-0.9, 2.0], [0.15, 2.4], [1.1, 1.8]];
  function parcelAt(k, from, away, t) {
    const [da, v] = PARCEL_OUT[k], a = away + da, dir = [Math.sin(a), Math.cos(a)];
    let x = from.x, y = from.y, z = from.z, vx = dir[0] * v, vz = dir[1] * v, vy = 2.2 + k * 0.25, bounces = 0, s = 0, rest = false;
    const dt = 1 / 240, T = Math.min(t, 2000) / 1000;
    while (s < T && !rest) {
      s += dt; x += vx * dt; z += vz * dt; vy -= 9.8 * dt; y += vy * dt;
      if (y <= 0.1) { y = 0.1; bounces += 1; if (bounces > 2 || Math.abs(vy) < 0.6) { rest = true; vy = 0; } else { vy = -vy * 0.38; vx *= 0.55; vz *= 0.55; } }
      if (Math.abs(x) > L.room.halfWidth - 0.25) { x = Math.sign(x) * (L.room.halfWidth - 0.25); vx = -vx * 0.3; }
    }
    const spin = (1 - Math.exp(-Math.min(s, 1.4) * 2.5)) * (2.4 + k);
    return { x, y, z, yaw: a + spin, roll: rest ? 0 : Math.sin(s * 9 + k) * 0.35 };
  }
  // Materials an ending swaps for a frame (the console's lamps going dark), restored at the start of every setTask.
  const swapped = new Map();
  const swapTo = (m, material) => { if (!swapped.has(m)) swapped.set(m, m.material); m.material = material; };
  const restoreSwaps = () => { for (const [m, material] of swapped) m.material = material; swapped.clear(); };
  const deskLamps = () => { const out = []; scene.traverse(o => { if (o.isMesh && o.name === 'console top' && o.material?.isMeshBasicMaterial) out.push(o); }); return out; };
  const cabLamp = () => { let light = null, panel = null; cabParts.traverse(o => { if (o.name === 'cab light') light = o; if (o.name === 'cab light panel') panel = o; }); return { light, panel }; };
  const flicker = t => (t < 50 ? 0.15 : t < 110 ? 1 : t < 190 ? 0.1 : t < 240 ? 0.8 : t < 330 ? 0 : t < 370 ? 0.5 : 0);
  // Ending B: the cab sways on its hangers, about the beam (SWAY_PIVOT).
  const swayAt = t => (t < 0 || t >= ENDING.sway ? 0 : 0.12 * Math.exp(-t / 700) * Math.sin((t / 900) * 2 * Math.PI));
  function swayRotation(pitch) {
    const yaw = r(L.cab.yawDeg), ax = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), az = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    return new THREE.Quaternion().setFromAxisAngle(ax, pitch).multiply(new THREE.Quaternion().setFromAxisAngle(az, pitch * 0.35));
  }
  const SWAY_PIVOT = new THREE.Vector3(0, L.rail.webY, L.cab.floor[2]);
  // After a crush, the crushed player's own arm is not drawn.
  let armsGone = { winch: false, panel: false };
  // ── Light: a fill, and one shadow light straight down the bay (paint.mjs sets their colours) ──
  const hemi = new THREE.HemisphereLight(new THREE.Color('#9AA8C0'), new THREE.Color('#3A2A1E'), 1.1); hemi.name = 'hemi'; scene.add(hemi);
  const sun = new THREE.DirectionalLight(new THREE.Color('#FFE8CC'), 1.4);
  sun.position.set(0, 12, -7); sun.target.position.set(0, 0, -7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 11, bottom: -11, near: 1, far: 20 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  // A crate the engine breaks on the console comes down on the Panel at their station: from where it was let go (z0) to
  // over their feet, by no more than its own half length (zEnd).
  function stationKill(b) {
    const z0 = zOf(b.motion.toX), zh = STATION.feet[2], hd = L.crate.size[2] / 2;
    return { z0, zEnd: Math.abs(z0 - zh) <= hd ? z0 : zh + Math.sign(z0 - zh) * hd };
  }
  // Where that crate rests in a view: on that view's console (the one in front of the Panel in the Winch's view, their
  // own in theirs) if it comes down over any of it, else on the deck. y: its centre.
  function stationRest(zEnd, viewer) {
    const span = viewer === 'winch' ? FRONT.span.z : STATION.deskSpan.z, hd = L.crate.size[2] / 2, on = zEnd - hd < span[1] && zEnd + hd > span[0];
    const top = (viewer === 'winch' ? FRONT.top : L.console.top[1] + L.console.topSize[1] / 2) + 0.033;
    return { on, y: on ? top + L.crate.size[1] / 2 : yOfHeight(0.04) };
  }
  // Where a crate falling to its landing is drawn for the engine's fall sample `s` (foodTrajectoryAt): onto the Panel
  // at their station when it breaks on the console; a crate breaking on the deck just past the zone drifts DECK_SHIFT
  // farther from them, most of it early in the fall.
  function fallPose(b, s, viewer = 'panel') {
    if (b.landing === 'CONSOLE') {
      const { z0, zEnd } = stationKill(b), rest = stationRest(zEnd, viewer), y0 = yOfHeight(b.motion.fromHeight);
      const k = (s.height - b.motion.fromHeight) / (b.motion.toHeight - b.motion.fromHeight);
      return { x: 0, y: y0 + (rest.y - y0) * k, z: z0 + (zEnd - z0) * s.progress, th: 0 };
    }
    const d = b.landing === 'DECK' ? deckShift(b.motion.toX) : 0;
    return { x: 0, y: motionY(b.motion, s.height), z: zOf(s.x) + d * (1 - (1 - s.progress) ** 2), th: 0 };
  }
  // In the Panel's own view a falling crate is not drawn once it comes within NEAR_EYE m of their eye (it would fill
  // the screen); the page darkens the view instead.
  const NEAR_EYE = 0.6;
  function eyeToCrate(f) {
    const e = camSpec('panel').eye, h = L.crate.size;
    const px = e[0] - f.x, py = e[1] - f.y, pz = e[2] - f.z, c = Math.cos(f.th), sn = Math.sin(f.th);
    const lx = px * c + py * sn, ly = -px * sn + py * c;
    return Math.hypot(Math.max(0, Math.abs(lx) - h[0] / 2), Math.max(0, Math.abs(ly) - h[1] / 2), Math.max(0, Math.abs(pz) - h[2] / 2));
  }
  // When a crate falling onto the console first comes within NEAR_EYE of the Panel's eye (sampled every 5 ms of its
  // fall), or null.
  const nearCache = new Map();
  function nearAt(b) {
    const key = `${b.at}|${b.motion.endsAt}`;
    if (!nearCache.has(key)) {
      let found = null;
      for (let t = b.at; t < b.motion.endsAt && found === null; t += 5) {
        const s = foodTrajectoryAt(b.motion, t, { reduced: false });
        if (s.progress < 1 && eyeToCrate(fallPose(b, s)) < NEAR_EYE) found = t;
      }
      nearCache.set(key, found);
    }
    return nearCache.get(key);
  }
  // The room at the match time, from one participant view (the Task as the engine projects it to that seat). Returns
  // what it drew, for the page's screen effects and for tests.
  function setTask(task, now, { reduced = false } = {}) {
    restoreSwaps(); for (const o of ENDING_BITS) o.visible = false; armsGone = { winch: false, panel: false };
    { const { light } = cabLamp(); if (light?.userData.base !== undefined) light.intensity = light.userData.base; }
    for (const cam of Object.values(cameras)) { cam.userData.zoom = 1; cam.userData.shake2 = null; }
    const p = foodPanelAt(task.panel, now, reduced), c = task.crate, sample = foodCrateAt(task, now, reduced);
    const carriageZ = zOf(p.at);
    carriage.position.set(0, 0, carriageZ);
    // The shutter is the panel's blade: down at every accepted LOCK, up at every RELEASE (a 90 ms drop, as the game
    // cues it). At 7 it stops just over the cab's roof.
    const blade = task.panel.blade;
    const atCab = blade.stop === 6 && task.panel.locked;
    let drop = blade.state === 'RAISED' ? 0 : 0.45, since = blade.changedAt, over = 90;
    if (atCab) drop = Math.min(drop, L.carriage.y - 0.24 - (CAB_ROOF_Y + 0.02));
    if (!reduced && blade.state !== 'RAISED') drop *= foodEase('CUBIC_IN', foodClamp((now - since) / over));
    shutter.scale.y = Math.max(0.05, drop); shutter.position.set(0, L.carriage.y - 0.24 - Math.max(0.05, drop) / 2, 0);
    // The crate: on the hook, falling, in the hatch, on the grate, or gone down with the grate.
    const hooked = ['LIFTING', 'HELD', 'BRAKED', 'FALLING'].includes(c.state) || (c.state === 'INTAKE' && p.locked && p.stop === 0);
    let cy = c.motion ? motionY(c.motion, sample.height) : yOfHeight(sample.height);
    // The brake's save (STOPPED, a drop): the crate drops a few cm and stops with a jolt, then hangs, as the 2D game
    // draws it.
    const stopped = task.events.events.find(e => e.kind === 'STOPPED' && e.mechanism !== 'CUT' && now >= e.at);
    let brakeAt = null;
    if (stopped && c.state === 'BRAKED') {
      brakeAt = stopped.at;
      const u = reduced ? 1 : foodClamp((now - stopped.at) / 320);
      cy -= 0.06 * Math.min(1, u * 2.2) - (u > 0.45 && u < 1 ? 0.02 * Math.sin(((u - 0.45) / 0.55) * Math.PI * 2) : 0);
    }
    let grateDrop = 0;
    if (c.state === 'SENT' && c.motion) { const u = reduced ? 1 : foodEase(c.motion.easing, sample.progress); grateDrop = u * (L.receiver.barsY + 1.2); }
    grate.position.y = -grateDrop;
    for (const o of [platformSix, grateCatcher]) if (o) o.position.y = o.userData.y0 - grateDrop;
    const crateVisible = !(c.state === 'SENT' && sample.progress >= 1);
    crate.visible = crateVisible;
    const tilt = c.motion ? 0 : sample.tilt;
    crate.position.set(0, cy, zOf(sample.x)); crate.rotation.x = -tilt;
    // The hook: on the crate's eye, or back up under the carriage.
    let hookPos;
    if (hooked && crateVisible) hookPos = new THREE.Vector3(0, cy + L.crate.size[1] / 2 + 0.06, zOf(sample.x));
    else hookPos = new THREE.Vector3(0, 3.6 + RIG, carriageZ);
    hook.position.copy(hookPos); hook.rotation.x = hooked ? -tilt : 0;
    // The load is what the hook holds (the crate's holder: the Winch or the brake).
    const viewer = task.selfControl === 'PANEL' ? 'panel' : 'winch';
    const hit = hitAt7(task, now, reduced, (c.holder === 'WINCH' || c.holder === 'BRAKE') && crateVisible, viewer);
    if (hit?.load === 'crate') { hook.position.set(crate.position.x, crate.position.y + L.crate.size[1] / 2 + 0.06, crate.position.z); hook.rotation.copy(crate.rotation); }
    hookPos.copy(hook.position);
    for (const [k, d] of [-0.05, 0.05].entries()) strand(strands[k], new THREE.Vector3(d, L.carriage.cableExitY, carriageZ), new THREE.Vector3(d, hookPos.y + 0.32, hookPos.z));
    // Broken crates: falling whole until their fall ends, then broken where they landed. A crate broken on the console
    // comes down on the Panel (stationKill) and rests on the console this view draws in front of them, or on the deck
    // (stationRest).
    const front = viewer === 'winch', hd = L.crate.size[2] / 2, hy = L.crate.size[1] / 2;
    let falling = 0, broken = 0, deskAt = null;
    const spans = [];
    for (const b of task.broken) {
      const s = foodTrajectoryAt(b.motion, now, { reduced });
      const desk = b.landing === 'CONSOLE';
      const z0 = zOf(b.motion.toX);
      const kill = desk ? stationKill(b) : null, rest = kill ? stationRest(kill.zEnd, viewer) : null;
      const shift = b.landing === 'DECK' ? deckShift(b.motion.toX) : 0;
      const zEnd = kill ? kill.zEnd : z0 + shift;
      spans.push({ landing: b.landing, at: b.at, endsAt: b.motion.endsAt, z: [zEnd - hd, zEnd + hd], slide: zEnd - z0, ...(rest ? { rest: { on: rest.on, bottom: +(rest.y - hy).toFixed(3) } } : {}) });
      if (!reduced && s.progress < 1 && falling < fallingCrates.length) {
        const g = fallingCrates[falling++], f = fallPose(b, s, viewer);
        g.visible = true; g.position.set(f.x, f.y, f.z); g.rotation.set(0, 0, f.th);
        if (viewer === 'panel' && eyeToCrate(f) < NEAR_EYE) g.visible = false;
      }
      else if (broken < wrecks.length) {
        const w = wrecks[broken++]; w.visible = true;
        const level = !!rest?.on;
        for (const o of w.children) if (o.name === 'wreck plank') o.visible = !level;
        w.rotation.z = level ? -0.08 : 0;
        if (kill) w.position.set(0, rest.y - hy, zEnd);
        else w.position.set(0, 0, zOf(b.motion.toX) + shift);
      }
      if (kill) deskAt = new THREE.Vector3(0, rest.y - hy, zEnd);
    }
    for (let k = falling; k < fallingCrates.length; k += 1) fallingCrates[k].visible = false;
    for (let k = broken; k < wrecks.length; k += 1) wrecks[k].visible = false;
    // The jaws close on a landed crate 140 ms after the landing (at once with reduced motion), as the 2D game draws
    // them.
    const landTarget = c.state === 'FALLING' && c.motion?.toHeight === 0.36;
    const landedAt = c.state === 'LANDED' ? c.anchorAt : landTarget && (reduced || now >= c.motion.endsAt) ? c.motion.endsAt : null;
    const clamp = c.state === 'SENT' || (landedAt !== null && (reduced || now - landedAt >= 140));
    jaws[0].position.x = -(clamp ? JAW_SHUT : JAW_OPEN); jaws[1].position.x = clamp ? JAW_SHUT : JAW_OPEN;
    // A crate falling on the console: the Panel goes down at its fall's end, not at the let-go.
    const onDesk = task.broken.find(b => b.landing === 'CONSOLE');
    const impactAt = onDesk ? onDesk.motion.endsAt : null;
    if (hit?.kind === 'kill' && hit.down) armsGone.winch = true;
    // Ending A, the Panel crushed: the engine's DROP death and the crate it broke on the console. At the contact (the
    // let-go with reduced motion): dust along the floor and up the console, splinters, three parcels, sparks, the
    // console's lamps flickering out, a burst of light at the crate and a short shake in the Winch's view; the Panel
    // and their hand are not drawn after it. The page draws the rest (endings.mjs).
    const panelSeat = task.people.find(x => x.seatId === task.panelSeatId);
    const endA = onDesk && panelSeat?.death?.mechanism === 'DROP' ? { at: panelSeat.death.at, contact: reduced ? panelSeat.death.at : impactAt, fallFrom: onDesk.at, near: reduced ? null : nearAt(onDesk) } : null;
    if (endA && now >= endA.contact) {
      const ta = now - endA.contact, P = (deskAt ?? new THREE.Vector3(...L.console.top)).clone();
      armsGone.panel = true;
      const C0 = front ? new THREE.Vector3(FRONT.centre[0], 0, FRONT.centre[1]) : new THREE.Vector3(STATION.desk[0], 0, STATION.desk[2]);
      const topY = front ? FRONT.top + 0.031 : L.console.top[1], top = new THREE.Vector3(C0.x, topY, C0.z);
      const dir = front ? new THREE.Vector3(-Math.sin(r(FRONT.yawDeg)), 0, -Math.cos(r(FRONT.yawDeg))) : new THREE.Vector3(P.x - C0.x, 0, P.z - C0.z); if (dir.lengthSq() < 1e-6) dir.set(-1, 0, 0); dir.normalize();
      const away = Math.atan2(dir.x, dir.z), face = C0.clone().addScaledVector(dir, front ? FRONT.size[2] / 2 + 0.04 : 0.36), across = new THREE.Vector3(dir.z, 0, -dir.x);
      const climbFrom = front ? face : P;
      if (!reduced) {
        place(ringDust, (i, q) => (ta >= 1400 ? null : (() => { const a = (i / 40) * 2 * Math.PI + q.e * 0.12, rr = 0.35 + 1.9 * (1 - Math.exp(-ta / 330)) * (0.85 + 0.3 * q.k); return [P.x + Math.sin(a) * rr, 0.05 + 0.08 * q.k * Math.min(1, ta / 200), P.z + Math.cos(a) * rr, 0.85 * (1 - ta / 1400) ** 1.3]; })()));
        place(climbDust, (i, q) => {
          if (ta >= 1100) return null;
          const u1 = foodEase('CUBIC_OUT', foodClamp(ta / 280)), u2 = foodEase('CUBIC_OUT', foodClamp((ta - 220) / 700)), w = (i / 13 - 0.5) * 0.6;
          const fx = face.x + across.x * w * (front ? 1.8 : 1), fz = face.z + across.z * w * (front ? 1.8 : 1);
          return [climbFrom.x + (fx - climbFrom.x) * u1, 0.08 + (topY - 0.1) * u2 * (0.7 + 0.3 * q.k), climbFrom.z + (fz - climbFrom.z) * u1, 0.8 * (1 - ta / 1100)];
        });
        place(splinters, (i, q) => {
          if (ta >= 1700) return null;
          const a = (i / 30) * 2 * Math.PI + q.e, vh = 1.2 + 1.6 * q.k, vy = 1.4 + 1.2 * q.v, y0 = P.y + 0.35;
          const tl = (vy + Math.sqrt(vy * vy + 2 * 9.8 * (y0 - 0.03))) / 9.8, sx = Math.min(ta / 1000, tl);
          return [P.x + Math.sin(a) * vh * sx, sx >= tl ? 0.03 : y0 + vy * sx - 4.9 * sx * sx, P.z + Math.cos(a) * vh * sx, ta < 1300 ? 1 : 1 - (ta - 1300) / 400];
        });
        place(deskSparks, (i, q) => {
          const life = 420 + 160 * q.k; if (ta >= life) return null;
          const sx = ta / 1000, a = q.e * Math.PI, v = 1.8 + 1.4 * q.v;
          return [top.x + Math.sin(a) * v * 0.6 * sx, top.y + 0.05 + v * 0.85 * sx - 4.9 * sx * sx, top.z + Math.cos(a) * v * 0.6 * sx, 1 - ta / life];
        });
        if (ta < ENDING.shakeA) { const d = (1 - ta / ENDING.shakeA) ** 2; cameras.winch.userData.shake2 = [0.03 * d * Math.sin(ta * 0.12), 0.03 * d * Math.sin(ta * 0.17 + 1), 0, 0.012 * d * Math.sin(ta * 0.15 + 2), 0.015 * d * Math.sin(ta * 0.13)]; }
        if (viewer === 'winch' && ta < ENDING.burst) { const v = ta / ENDING.burst; burst.visible = true; burst.position.set(P.x, P.y + 0.75, P.z); burst.material.opacity = (1 - v) ** 2; burst.scale.setScalar(1.7 + 1.9 * v); }
      }
      const P1 = P.clone().add(new THREE.Vector3(0, 0.4, 0));
      parcels.forEach((g, k) => { const q = parcelAt(k, P1, away, reduced ? 1e9 : ta); g.visible = true; g.position.set(q.x, q.y, q.z); g.rotation.set(q.roll, q.yaw, 0); });
      const level = reduced ? 0 : flicker(ta);
      if (level < 0.5) for (const m of deskLamps()) swapTo(m, darkMat);
    }
    // Ending C, the delivery: the platform's lamps turn green and the jaws close tight; then, without reduced motion,
    // the platform's own effects (sparks, a sweep, a beam and the food icons).
    const delivered = task.events.events.find(e => e.kind === 'DELIVERED' && now >= e.at);
    const endC = delivered ? { at: delivered.at } : null;
    if (endC) {
      const tc = now - endC.at, lit = reduced ? 1 : foodClamp(tc / 120);
      rimLamps.visible = true; greenLamp.color.copy(GREEN_OFF).lerp(GREEN_ON, lit); for (const g of rimGlow) g.material.opacity = 0.8 * lit;
      const sq = reduced ? 1 : foodEase('CUBIC_OUT', foodClamp(tc / 70)); jaws[0].position.x += 0.015 * sq; jaws[1].position.x -= 0.015 * sq;
      if (!reduced) {
        const jawTop = L.receiver.barsY + 0.34 - grateDrop;
        place(jawSparks, (i, q) => {
          const life = 300 + 120 * q.k; if (tc >= life) return null;
          const side = i < 12 ? -1 : 1, sx = tc / 1000, v = 1.4 + q.v, zz = pz0 + ((i % 12) / 11 - 0.5) * 1.0;
          return [side * (JAW_SHUT - 0.03) - side * (0.4 + 0.6 * q.k) * v * 0.35 * sx, jawTop + v * 0.9 * sx - 4.9 * sx * sx, zz + q.e * v * 0.25 * sx, 1 - tc / life];
        });
        const us = foodClamp((tc - 60) / 520);
        sweep.visible = tc >= 60 && us < 1; sweep.position.y = 0.36 + 1.4 * foodEase('CUBIC_OUT', us); sweep.material.opacity = 0.9 * (1 - us) ** 1.2;
        const ob = tc < 250 ? tc / 250 : tc < 1150 ? 1 : Math.max(0, 1 - (tc - 1150) / 750);
        beam.visible = beamFoot.visible = ob > 0; beam.material.opacity = 0.8 * ob; beamFoot.material.opacity = 0.9 * ob;
        icons.forEach((sp, i) => {
          const t0 = tc - (380 + i * 110), u = t0 / 1200;
          if (t0 < 0 || u >= 1) return;
          sp.visible = true; sp.position.set(px0 + (i - 2) * 0.24, 0.3 + 1.35 * foodEase('CUBIC_OUT', u), pz0 + (i % 2 ? 0.12 : -0.08));
          sp.material.opacity = Math.min(1, t0 / 120) * (u > 0.62 ? 1 - (u - 0.62) / 0.38 : 1);
        });
        cameras.winch.userData.zoom = cameras.panel.userData.zoom = 1 - 0.07 * foodEase('QUADRATIC_IN_OUT', foodClamp(tc / 1600));
      }
    }
    renderer.shadowMap.needsUpdate = true;
    // The jolt in the Panel's view at the crate's hit (a kill) or at the brake (a save): 160 ms, a few cm.
    const shake = (at, amp) => at !== null && !reduced && now >= at && now < at + 160 ? amp * Math.sin(((now - at) / 160) * Math.PI * 3) * (1 - (now - at) / 160) : 0;
    cameras.panel.userData.jolt = shake(impactAt, 0.05) + shake(brakeAt, 0.025);
    cameras.winch.userData.jolt = 0;
    cameras.winch.userData.hit = hit?.cam ?? null;
    // The other player's figure, posed by food-people for this moment; your own is not drawn.
    const figOn = figuresOn(), drawnFigures = {};
    for (const station of ['panel', 'winch']) {
      const f = figures.people[station]; if (!f) continue;
      if (!figOn || station === viewer) { f.holder.visible = false; continue; }
      const contact = station === 'panel' ? endA?.contact : hit?.kind === 'kill' ? hit.impactAt : null;
      const pose = poseAt({ character: f.character, station, anchors: f.anchors, t: now, state: figureState(task, now, reduced, station, contact), reducedMotion: reduced });
      f.update({ feet: feetOf(station), eye: eyeOf(viewer), facing: facingOf(station), pose, shown: true });
      if (station === 'winch' && hit?.fall && hit.kind !== 'kill') { const yaw = r(L.cab.yawDeg); f.holder.position.add(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(hit.fall.back)); f.holder.rotation.x = hit.fall.tilt; }
      drawnFigures[station] = { visible: pose.visible, order: pose.order, step: pose.step, frames: Object.fromEntries(Object.entries(pose.layers).map(([k, l]) => [k, l.frame])) };
    }
    // Your own arms (food-people), and the Winch's levers tilting under a Hold.
    let ownFrame = null;
    for (const g of Object.values(figures.levers)) g.rotation.x = 0;
    if (figures.arms[viewer] && figuresOn()) {
      ownFrame = armsFrameAt({ station: viewer, t: now, press: lastPress(task, viewer, now), reducedMotion: reduced });
      figures.arms[viewer].show(ownFrame);
      if (viewer === 'winch') for (const g of Object.values(figures.levers)) g.rotation.x = -LEVER_TILT * (ownFrame === 'hold' ? 1 : ownFrame === 'hold-in' ? 0.5 : 0);
    }
    const endings = { a: endA, b: hit?.kind === 'kill' ? { at: hit.at, contact: hit.impactAt, load: hit.load } : null, c: endC };
    return { spans, impactAt, brakeAt, carriageZ, carriageAt: p.at, crate: crateVisible ? { y: cy, z: zOf(sample.x), tilt, state: c.state } : null, blade: blade.state, shutterBottom: L.carriage.y - 0.24 - Math.max(0.05, drop), clamp, hit: hit ? { kind: hit.kind, load: hit.load, at: hit.at, impactAt: hit.impactAt, fade: hit.cam.fade } : null, endings, figures: figOn ? { people: drawnFigures, ownArms: ownFrame } : null };
  }
  // ── The two cameras, each carrying its own arm ──
  const cameras = {}, cameraOf = role => cameras[role];
  for (const role of ['winch', 'panel']) {
    const cam = new THREE.PerspectiveCamera(60, 390 / 644, 0.06, 40);
    cam.add(arms[role]); scene.add(cam);
    cameras[role] = cam;
  }
  // ── The figures (figures.mjs, over food-people) ──
  const figures = { people: {}, arms: {}, building: {}, key: {}, levers: {}, anchors: {}, frame: {} };
  const figuresOn = () => !!figures.people.panel && !!figures.people.winch;
  // In the Winch's view the Panel's figure is cut where the console in front of them covers it, as seen from `eye`:
  // clipping planes through the eye and the console's silhouette edges. No eye, no cut.
  function cutPanel(eye) {
    if (!eye) { for (const p of PANEL_CUT) p.set(UPV, 1e3); return; }
    const hx = FRONT.slab[0] / 2 + 0.015, hz = FRONT.slab[2] / 2 + 0.015, hy = FRONT.top + 0.031, m = deskFront.matrixWorld;
    const at = ([x, y, z]) => new THREE.Vector3(x * hx, ((y + 1) / 2) * hy, z * hz).applyMatrix4(m), mid = at([0, 0, 0]);
    const corners = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x, y, z]);
    const world = corners.map(at), out = [];
    for (let i = 0; i < 8; i += 1) for (let j = i + 1; j < 8; j += 1) {
      const a = corners[i], b = corners[j]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) !== 2) continue;
      const pl = new THREE.Plane().setFromCoplanarPoints(eye, world[i], world[j]);
      if (!Number.isFinite(pl.constant)) continue;
      if (pl.distanceToPoint(mid) > 0) pl.negate();
      if (world.every(c => pl.distanceToPoint(c) <= 1e-5)) out.push(pl);
    }
    for (let k = 0; k < PANEL_CUT.length; k += 1) PANEL_CUT[k].copy(out[Math.min(k, out.length - 1)] ?? new THREE.Plane(UPV, 1e3));
  }
  const viewerOf = station => (station === 'panel' ? 'winch' : 'panel');
  const eyeOf = viewer => new THREE.Vector3(...camSpec(viewer).eye);
  const facingOf = station => { const c = camSpec(station); return new THREE.Vector3(c.look[0] - c.eye[0], 0, c.look[2] - c.eye[2]).normalize(); };
  // The figures' texture density: twice the CSS pixels per unit at the other player's eye on a 390 px wide phone, with
  // a small margin.
  function figureTexels(station) {
    const viewer = viewerOf(station), c = L.cameras[viewer], eye = new THREE.Vector3(...c.eye), P = PEOPLE_WORLD[station];
    const fwd = new THREE.Vector3(...c.look).sub(eye).normalize(), pivot = new THREE.Vector3(...P.feet); pivot.y += P.heightM / 2;
    const f = 390 / 2 / Math.tan(r(c.hFov) / 2), cssPerUnit = (f * (P.larger / UNITS_PER_METRE)) / pivot.sub(eye).dot(fwd);
    return 2 * cssPerUnit * 1.07 * 1.05;
  }
  const UPV = new THREE.Vector3(0, 1, 0), PANEL_CUT = Array.from({ length: 6 }, () => new THREE.Plane(UPV.clone(), 1e3));
  // The figures, drawn once at load; the Panel's is clipped by PANEL_CUT.
  ready.push(Promise.all(['panel', 'winch'].map(async station => {
    const f = await createPerson({ station, character: characters[station], tpu: figureTexels(station), clip: station === 'panel' ? PANEL_CUT : null, trueDepth: station === 'panel' });
    scene.add(f.holder); figures.people[station] = f;
  })));
  const feetOf = station => (station === 'panel' ? new THREE.Vector3(...STATION.feet) : people.winch.holder.userData.base.clone());
  // How long a caught player's flinch shows (ms).
  const CAUGHT_SHOWN = 120;
  // How far the Winch's levers tilt forward under a Hold (rad).
  const LEVER_TILT = 0.24;
  // The last press a player made by now, from the events: the Winch's hold, the Panel's release or lock.
  function lastPress(task, station, now) {
    const ev = task.events.events, seat = station === 'panel' ? task.panelSeatId : task.winchSeatId;
    if (station === 'winch') {
      const down = ev.filter(e => e.kind === 'LIFTED' && e.actorSeatId === seat && e.at <= now).pop();
      if (!down) return null;
      const up = ev.find(e => e.kind === 'RELEASED' && e.actorSeatId === seat && e.at >= down.at && e.at <= now);
      return { kind: 'hold', down: down.at, up: up ? up.at : null };
    }
    const taps = ev.filter(e => e.kind === 'RELEASED' && e.actorSeatId === seat && e.at <= now).map(e => ({ kind: 'release', down: e.at, up: e.at }));
    const p = task.panel;
    if (p.locked && p.anchorAt > task.runningAt && p.anchorAt <= now) taps.push({ kind: 'lock', down: p.anchorAt, up: p.anchorAt });
    return taps.sort((a, b) => a.down - b.down).pop() ?? null;
  }
  const crateWorldAt = (task, t, reduced) => {
    const c = task.crate, sample = foodCrateAt(task, t, reduced);
    return new THREE.Vector3(0, c.motion ? motionY(c.motion, sample.height) : yOfHeight(sample.height), zOf(sample.x));
  };
  const panelX = () => -STATION.feet[2] / L.rail.step;
  // When the held crate passed over the Panel's station (their figure looks up), or undefined.
  function overheadAt(task, now, reduced) {
    const PANEL_X = panelX();
    if (reduced) return undefined;
    const ev = task.events.events, p = task.panel, rel = ev.filter(e => e.kind === 'RELEASED' && e.actorSeatId === task.panelSeatId && e.at <= now).pop();
    if (!rel) return undefined;
    let at;
    if (p.locked && p.anchorAt >= rel.at) {
      const x0 = rel.x, x1 = p.stop;
      if (x1 !== x0 && (PANEL_X - x0) * (PANEL_X - x1) <= 0) at = rel.at + ((PANEL_X - x0) / (x1 - x0)) * (p.anchorAt - rel.at);
    } else {
      let prev = null;
      for (let t = Math.max(rel.at, now - 1000); t <= now; t += 20) { const x = foodPanelAt(p, t, reduced).at; if (prev !== null && x !== prev && (PANEL_X - prev) * (PANEL_X - x) <= 0) at = t; prev = x; }
    }
    if (at === undefined || at > now) return undefined;
    const lifted = ev.filter(e => e.kind === 'LIFTED' && e.at <= at).pop();
    const dropped = lifted && ev.find(e => e.kind === 'RELEASED' && e.actorSeatId === task.winchSeatId && e.at >= lifted.at && e.at <= at);
    return lifted && !dropped ? at : undefined;
  }
  // The figure's state for food-people: its last press, its danger (a fall or a lock) and whether it was caught, the
  // contact, the delivery, and where it looks (at the crate).
  function figureState(task, now, reduced, station, contact) {
    const ev = task.events.events, seat = station === 'panel' ? task.panelSeatId : task.winchSeatId, panel = station === 'panel';
    const state = { press: lastPress(task, station, now) };
    const danger = ev.filter(e => (e.kind === 'ELIMINATED' || e.kind === 'STOPPED') && e.victimSeatId === seat && e.mechanism === (panel ? 'DROP' : 'CUT') && e.at <= now).pop();
    if (danger) { state[panel ? 'fall' : 'lock'] = danger.at; if (danger.kind === 'STOPPED') state.caught = danger.at + CAUGHT_SHOWN; }
    if (contact != null) state.contact = contact;
    const delivered = ev.find(e => e.kind === 'DELIVERED' && e.at <= now); if (delivered) state.delivered = delivered.at;
    if (panel) state.overhead = overheadAt(task, now, reduced);
    const eye = eyeOf(viewerOf(station)), head = feetOf(station), P = PEOPLE_WORLD[station]; head.y += P.heightM * 0.9;
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), eye.clone().sub(head)).normalize();
    state.look = t => {
      const d = crateWorldAt(task, Math.min(t, now), reduced).sub(head), len = d.length() || 1;
      return { turn: Math.max(-1, Math.min(1, (2 * d.dot(right)) / len)), up: Math.max(-1, Math.min(1, Math.atan2(d.y, Math.hypot(d.x, d.z)) / (Math.PI / 4))) };
    };
    return state;
  }
  // Your own arms' frame on the phone: the arms' drawing at a fixed share of the phone's width, its foot a fixed
  // distance below the middle of the view above the controls.
  const ARMS_PLACE = { pxPerUnit: 5.3 / 390, foot: { winch: (558 - 298.95) / 5.3, panel: (558 - 280.75) / 5.3 } };
  function armsFrame(role, cw, ch, below) {
    const [, , FW, FH] = ARMS_VIEW.box, ppu = ARMS_PLACE.pxPerUnit * cw, foot = (ch * (1 - below)) / 2 + ARMS_PLACE.foot[role] * ppu, x0 = cw / 2 - (FW / 2) * ppu;
    return { cw, ch, x0, top: foot - FH * ppu, pxPerUnit: ppu, shown: [-x0 / ppu, (cw - x0) / ppu] };
  }
  const inFrame = (cam, frame, w) => { const v = w.clone().project(cam); return [(((v.x + 1) / 2) * frame.cw - frame.x0) / frame.pxPerUnit, (((1 - v.y) / 2) * frame.ch - frame.top) / frame.pxPerUnit]; };
  // The Winch's grips on their levers, at rest and tilted, in the arms' frame.
  function gripAnchors(cam, frame) {
    const grips = () => { seat.updateMatrixWorld(true); return Object.fromEntries(['L', 'R'].map(k => [k, inFrame(cam, frame, figures.levers[k].localToWorld(figures.levers[k].userData.grip.clone()))])); };
    const rest = grips();
    for (const g of Object.values(figures.levers)) g.rotation.x = -LEVER_TILT;
    const held = grips();
    for (const g of Object.values(figures.levers)) g.rotation.x = 0;
    seat.updateMatrixWorld(true);
    return { left: rest.L, right: rest.R, push: [(held.L[0] - rest.L[0] - (held.R[0] - rest.R[0])) / 2, (held.L[1] - rest.L[1] + (held.R[1] - rest.R[1])) / 2] };
  }
  // The Panel's hand where the plain glove is, in the arms' frame.
  function handAnchors(cam, rest, frame) {
    arms.panel.updateMatrixWorld(true);
    const at = rest.localToWorld(cam.worldToLocal(arms.panel.children.find(o => o.name === 'glove').getWorldPosition(new THREE.Vector3())));
    const r0 = inFrame(rest, frame, at);
    return { rest: r0, release: [r0[0] - 2, r0[1] + 2], lock: [r0[0] + 5, r0[1] + 1] };
  }
  // Your own arms, drawn for this phone's frame from the camera at rest (no shake or sway), again whenever the frame
  // changes.
  function buildArms(role, cam, cw, ch, below, key) {
    const s = camSpec(role);
    cam.updateMatrixWorld();
    const rest = new THREE.PerspectiveCamera().copy(cam, false);
    rest.position.set(...s.eye); rest.up.set(0, 1, 0); rest.lookAt(new THREE.Vector3(...s.look));
    rest.fov = (2 * Math.atan(Math.tan(r(s.hFov) / 2) / rest.aspect) * 180) / Math.PI; rest.updateProjectionMatrix(); rest.updateMatrixWorld(true);
    const frame = armsFrame(role, cw, ch, below), anchors = role === 'winch' ? gripAnchors(rest, frame) : handAnchors(cam, rest, frame);
    figures.building[role] = createOwnArms({ station: role, character: characters[role], anchors, tpu: 2 * frame.pxPerUnit, shown: frame.shown })
      .then(a => {
        const old = figures.arms[role];
        if (old) { cameras[role].remove(old.group); old.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
        cameras[role].add(a.group); figures.arms[role] = a; figures.key[role] = key; figures.anchors[role] = anchors; figures.frame[role] = frame; warmDue = true;
      })
      .finally(() => { figures.building[role] = null; });
  }
  // A view's camera at its eye, with the hit's shake and sway (the Winch's), the jolts and an ending's short shake.
  function placeCamera(role) {
    const s = camSpec(role), cam = cameras[role];
    cam.position.set(...s.eye); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(...s.look));
    if (cam.userData.jolt) cam.position.y += cam.userData.jolt;
    const hit = role === 'winch' ? cam.userData.hit : null;
    if (hit) {
      if (hit.sway) { const q = swayRotation(hit.sway); cam.position.sub(SWAY_PIVOT).applyQuaternion(q).add(SWAY_PIVOT); cam.quaternion.premultiply(q); }
      const [sx, sy, sz, rr, rp] = hit.shake, d = hit.drop;
      cam.position.x += sx; cam.position.y += sy - 0.85 * d; cam.position.z += sz - 0.06 * d;
      cam.rotateX(rp - 0.45 * d); cam.rotateZ(rr + 0.6 * d);
    }
    const s2 = cam.userData.shake2;
    if (s2) { cam.position.x += s2[0]; cam.position.y += s2[1]; cam.position.z += s2[2]; cam.rotateZ(s2[3]); cam.rotateX(s2[4]); }
  }
  function placeCameras() { placeCamera('winch'); placeCamera('panel'); }
  placeCameras();
  // One renderer draws both views; each view is copied onto its phone right after it is drawn, so the drawing buffer is
  // not kept.
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  // One seat's view. `below`: the share of the view's height the game's controls cover. The camera's frame is kept
  // whole above the controls and the view extends under them (a lens shift), so nothing is cropped and the view does
  // not tilt.
  function render(role, { width, height, dpr = 1, below = 0 }) {
    if (warmDue) { warmDue = false; warmEndingsNow(); }
    renderer.setPixelRatio(dpr);
    if (renderer.domElement.width !== Math.round(width * dpr) || renderer.domElement.height !== Math.round(height * dpr)) renderer.setSize(width, height, false);
    const cam = cameras[role], s = camSpec(role), aspect = width / height;
    const frameH = height * (1 - below), frameAspect = width / frameH;
    placeCamera(role);
    cam.aspect = frameAspect; cam.fov = ((2 * Math.atan(Math.tan(r(s.hFov) / 2) / frameAspect) * 180) / Math.PI) * (cam.userData.zoom ?? 1);
    if (below > 0) cam.setViewOffset(width, frameH, 0, 0, width, height); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.userData.shift = below; cam.userData.pxHeight = frameH; void aspect;
    for (const [who, a] of Object.entries(arms)) a.visible = who === role && !(who === 'panel' && armsGone.panel);
    seat.traverse(o => { if (o.name === 'arm consoles hands' && !o.isMesh) o.visible = !armsGone.winch; });
    {
      const key = `${Math.round(width)}|${characters[role]}`, want = figuresOn();
      if (want && figures.key[role] !== key && !figures.building[role]) buildArms(role, cam, width, height, below, key);
      const own = figures.arms[role], on = want && !!own && figures.key[role] === key;
      for (const [who, a] of Object.entries(figures.arms)) a.group.visible = who === role && on && !armsGone[who];
      if (role === 'panel') for (const o of arms.panel.children) if (o.name === 'sleeve' || o.name === 'glove') o.visible = !on;
      if (role === 'winch' && on) seat.traverse(o => { if (o.name === 'arm consoles hands' && !o.isMesh) o.visible = false; });
      if (on) own.place(cam, armsFrame(role, width, height, below));
    }
    // The floor numbers are the Winch's; the crate's shadow shows in both views.
    floorNumbers.visible = role === 'winch';
    // The cab's front wall in the Panel's view only; the console in front of the Panel in the Winch's view only, their
    // own console in theirs; the cab's desk stations in the Panel's view only (the Winch has the arm consoles).
    const frontWall = cabParts.getObjectByName('cab front wall'); if (frontWall) frontWall.visible = role === 'panel' && figuresOn();
    const front = role === 'winch' && figuresOn() && deskFront.children.length > 0;
    desk.visible = !front; deskFront.visible = front;
    cutPanel(front ? cam.position : null);
    const winchDesk = cabParts.children.find(o => o.name === 'winch desk'); if (winchDesk) winchDesk.visible = role !== 'winch';
    // The painter reads the camera's world matrix (with the shake): brought up to date first.
    cam.updateMatrixWorld(); scene.updateMatrixWorld();
    painter.prepare(cam);
    renderer.render(scene, cam);
    return renderer.domElement;
  }
  // ── The painted look (paint.mjs); then the Panel's console moved to their station and the cab's sill lowered ──
  const painter = createPainter({ scene, renderer, L });
  painter.paint(scene); painter.cab(cabParts); painter.seat(seat);
  seat.traverse(o => { const m = /^arm console lever ([LR])$/.exec(o.name); if (m) figures.levers[m[1]] = o; });
  placeStation(); placeSill();

  // ── The floor's stop numbers (the Winch's view) and the crate's shadow ──
  // Each stop's number on the floor under it, upright for the Winch, 1 to 6 (the 6 on the grate, underlined); 3, 4 and
  // 5 beside the path, by the Panel's station. Shadow catchers over the deck, the hatch and the grate darken the shadow
  // light's shadows enough to read on the dark deck, so the crate's shadow lies straight under it. Nothing here changes
  // with the danger.
  const marks = new THREE.Group(); marks.name = 'floor marks'; scene.add(marks);
  const floorNumbers = new THREE.Group(); floorNumbers.name = 'floor numbers'; marks.add(floorNumbers);
  let platformSix = null, grateCatcher = null;
  {
    const numeral = (n, up, size = 1) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 352; const g = c.getContext('2d');
      g.font = '800 330px "Arial Black", "DejaVu Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#EFE7D2'; g.fillText(String(n), 128, n === 6 ? 166 : 186);
      if (n === 6) g.fillRect(52, 318, 152, 26);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * size, 0.58 * size), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2; if (up > 0) m.rotation.z = Math.PI;
      m.name = 'floor number'; m.renderOrder = 1; m.raycast = () => {};
      return m;
    };
    const catcher = (w, d, at) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShadowMaterial({ color: new THREE.Color('#07051A'), opacity: 0.74, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(...at); m.receiveShadow = true; m.name = 'floor shadow'; m.renderOrder = 2; m.raycast = () => {};
      return m;
    };
    const hatchY = L.intake.surfaceY + 0.02, grateY = L.receiver.barsY;
    for (let n = 1; n <= 6; n += 1) {
      const z = zOf(n - 1), y = (n === 1 ? hatchY : n === 6 ? grateY : 0) + 0.006;
      if (n === 6) { const h = numeral(6, 1, 0.82); h.position.set(0.05, y, z + 0.33); h.userData.y0 = y; platformSix = h; floorNumbers.add(h); continue; }
      const m = numeral(n, 1, 1.15); m.position.set(n >= 3 ? STATION.numbersX : 0.05, y, z); floorNumbers.add(m);
    }
    grateCatcher = catcher(1.6, 1.35, [0, grateY + 0.004, zOf(5)]); grateCatcher.userData.y0 = grateY + 0.004;
    marks.add(catcher(6.1, 20.0, [0, 0.009, -6.9]), catcher(1.5, 1.4, [0, hatchY + 0.004, 0]), grateCatcher);
  }
  // The endings' materials compiled for the room's lights, each shown for that and hidden again, so that an ending
  // starting in play compiles nothing. Due at load and after new arms are drawn; runs at the next render.
  function warmEndingsNow() {
    scene.add(darkProbe);
    const warm = [...ENDING_BITS, dust, sparks, glass, crack, darkProbe], was = warm.map(o => o.visible);
    for (const o of warm) o.visible = true;
    renderer.compile(scene, cameras.winch);
    warm.forEach((o, i) => { o.visible = was[i]; });
    scene.remove(darkProbe);
  }
  await Promise.all(ready);
  // For tests and captures: the figures' atlases and the arms' anchors, and a promise for arms still being drawn.
  const figuresInfo = () => ({
    on: figuresOn(),
    people: Object.fromEntries(Object.entries(figures.people).map(([k, f]) => [k, { character: f.character, pictures: f.pictures, atlas: f.atlas, bytes: f.bytes, texelsPerUnit: +f.texelsPerUnit.toFixed(3) }])),
    arms: Object.fromEntries(Object.entries(figures.arms).map(([k, a]) => [k, { pictures: a.pictures, bands: a.bands, atlas: a.atlas, bytes: a.bytes, texelsPerUnit: +a.texelsPerUnit.toFixed(3), anchors: figures.anchors[k], frame: figures.frame[k] && { x0: +figures.frame[k].x0.toFixed(2), top: +figures.frame[k].top.toFixed(2), foot: +(figures.frame[k].top + ARMS_VIEW.box[3] * figures.frame[k].pxPerUnit).toFixed(2), pxPerUnit: +figures.frame[k].pxPerUnit.toFixed(4), shown: a.shown.map(x => +x.toFixed(2)) }, cut: a.cut, boxes: a.boxes, key: figures.key[k] }])),
  });
  const figuresIdle = () => Promise.all(Object.values(figures.building).filter(Boolean));
  // Frees everything the room holds on the GPU, and its WebGL context.
  function dispose() {
    const textures = new Set();
    scene.traverse(o => {
      o.geometry?.dispose?.();
      for (const m of [o.material, o.customDepthMaterial].flat().filter(Boolean)) { for (const v of Object.values(m)) if (v?.isTexture) textures.add(v); m.dispose(); }
    });
    for (const t of textures) t.dispose();
    renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  return { scene, cameras, setTask, render, dispose, get figures() { return figuresInfo(); }, figuresIdle, renderer };
}
