// The four fixed rooms at eye level (the owner's 17 November decision, Option 1: each room one shared eye-level picture, the same
// for every player in it), as a layout test with stand-ins and no pictures. Each room is a flat-shaded blockout in metres in its
// own colour family; its places are laid out again for its one camera, keeping their ids and order. x right, y up, z away from the
// camera; the camera stands in the room's open front (z 0), at eye height, looking straight in.
// Every item the game uses is listed with the work it needs: code fills a painted spot, or a new drawing in the new view (a film).
import { CAST, ROOM_NAME } from './cast.mjs';

export const EYE = 1.6;
// Colour families: tokens 0.5.0 (design/room-pilot/rooms.mjs FAMILIES) for the Command Room, the Hospital and the Jail; the
// Private Room's navy is a proposal (the Lead, 28 November), with the caption yellow for its lamp and its door light.
export const FAMILY = {
  'command-room': { deep: '#40300A', shadow: '#7A5A0C', mid: '#C4950F', light: '#EFC62F', pale: '#F9E48C', source: 'tokens 0.5.0, the Command Room (approved)' },
  hospital: { deep: '#0E3A3A', shadow: '#155B58', mid: '#1F8A80', light: '#57BBA8', pale: '#A6DFD0', source: 'tokens 0.5.0, the Hospital (approved)' },
  jail: { deep: '#45100F', shadow: '#7E1B19', mid: '#BE2D26', light: '#E85C44', pale: '#F6A78F', source: 'tokens 0.5.0, the Jail (approved)' },
  capsule: { deep: '#0D1733', shadow: '#1B2A57', mid: '#303F80', light: '#5763A9', pale: '#9C9CD9', accent: '#F7C52B', glow: '#F9E48C', source: 'a proposal: navy, with the caption yellow for the lamp and the door light' },
};
const INK = '#10141C', PAPER = '#F4EBDD', BLACK = '#000000', CAPSULE_ORANGE = '#E08A3C';

function builder(room, size, opts = {}) {
  const T = FAMILY[room], { W, D, H } = size, h = W / 2, quads = [], objects = [], items = [];
  const Q = (pts, fill, n, kind, extra = {}) => quads.push({ pts, fill, n, kind, ...extra });
  // the shell: floor, ceiling, back and side walls (the front is the camera's); the floor's seams every metre unless the room sets them
  // (opts.seamsX: the seams that run away from the camera, at these x; opts.seamsZ: the seams across, at these z)
  Q([[-h, 0, 0], [h, 0, 0], [h, 0, D], [-h, 0, D]], T.deep, [0, 1, 0], 'floor');
  Q([[-h, H, 0], [h, H, 0], [h, H, D], [-h, H, D]], T.deep, [0, -1, 0], 'ceiling');
  Q([[-h, 0, D], [h, 0, D], [h, H, D], [-h, H, D]], T.mid, [0, 0, -1], 'wall');
  Q([[-h, 0, 0], [-h, 0, D], [-h, H, D], [-h, H, 0]], T.shadow, [1, 0, 0], 'wall');
  Q([[h, 0, 0], [h, 0, D], [h, H, D], [h, H, 0]], T.shadow, [-1, 0, 0], 'wall');
  const sx = opts.seamsX ?? (() => { const a = []; for (let x = -Math.floor(h); x <= Math.floor(h) + 1e-9; x += 1) if (Math.abs(x) < h - 0.05) a.push(x); return a; })();
  const sz = opts.seamsZ ?? (() => { const a = []; for (let z = 1; z < D - 0.05; z += 1) a.push(z); return a; })();
  for (const x of sx) Q([[x - 0.012, 0.002, 0], [x + 0.012, 0.002, 0], [x + 0.012, 0.002, D], [x - 0.012, 0.002, D]], T.shadow, [0, 1, 0], 'seam');
  for (const z of sz) Q([[-h, 0.002, z - 0.012], [h, 0.002, z - 0.012], [h, 0.002, z + 0.012], [-h, 0.002, z + 0.012]], T.shadow, [0, 1, 0], 'seam');
  // a flat thing on a wall: wall 'back', 'left', 'right' or 'ceiling'; u0..u1 across (x on the back wall and the ceiling, z on the
  // side walls), v0..v1 up (y; on the ceiling, z)
  const flat = (name, wall, u0, u1, v0, v1, fill, kind = 'painted', extra = {}) => {
    const e = 0.006 + (extra.lift ?? 0);
    const pts = wall === 'back' ? [[u0, v0, D - e], [u1, v0, D - e], [u1, v1, D - e], [u0, v1, D - e]]
      : wall === 'left' ? [[-h + e, v0, u0], [-h + e, v0, u1], [-h + e, v1, u1], [-h + e, v1, u0]]
        : wall === 'right' ? [[h - e, v0, u0], [h - e, v0, u1], [h - e, v1, u1], [h - e, v1, u0]]
          : [[u0, H - e, v0], [u1, H - e, v0], [u1, H - e, v1], [u0, H - e, v1]];
    const n = { back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0], ceiling: [0, -1, 0] }[wall];
    Q(pts, fill, n, kind, { name, ...extra }); return pts;
  };
  // a box: x0..x1, y0..y1, z0..z1
  const box = (name, x0, x1, y0, y1, z0, z1, { fill = T.light, top = T.pale, side = null, kind = 'furniture', depth = null } = {}) => {
    const sideFill = side ?? fill;
    const faces = [
      { pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], fill },
      { pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], fill: sideFill, n: [-1, 0, 0] },
      { pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], fill: sideFill, n: [1, 0, 0] },
      { pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], fill: top, n: [0, 1, 0] },
    ];
    const o = { name, faces, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], kind, depth, bounds: { x0, x1, y0, y1, z0, z1 } }; objects.push(o); return o;
  };
  const cyl = (name, cx, cz, r, y0, y1, { fill = T.light, top = T.pale, kind = 'furniture', depth = null, n = 24 } = {}) => {
    const faces = [];
    for (let i = 0; i < n; i += 1) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; faces.push({ pts: [[cx + r * Math.cos(a), y0, cz + r * Math.sin(a)], [cx + r * Math.cos(b), y0, cz + r * Math.sin(b)], [cx + r * Math.cos(b), y1, cz + r * Math.sin(b)], [cx + r * Math.cos(a), y1, cz + r * Math.sin(a)]], fill, cyl: [cx, cz] }); }
    faces.push({ pts: Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), y1, cz + r * Math.sin((i / n) * 2 * Math.PI)]), fill: top, n: [0, 1, 0] });
    const o = { name, faces, c: [cx, (y0 + y1) / 2, cz], kind, depth, bounds: { x0: cx - r, x1: cx + r, y0, y1, z0: cz - r, z1: cz + r } }; objects.push(o); return o;
  };
  const item = (id, name, kind, work, who, extra = {}) => items.push({ id, name, kind, work, who, ...extra });
  return { T, W, D, H, h, quads, objects, items, Q, flat, box, cyl, item };
}
// a person: their place, where the stand-in's anchor (the figure's ground point, 62, 233) stands, and on what (Y)
const person = (room, id, x, z, Y = 0) => ({ room, ...CAST[room].find(p => p.id === id), x, z, Y });

// ---------------------------------------------------------------------------------------------------------------------------
// The Command Room: the Captain at the chart table, the wide window over the console bank. One place, C1.
export function commandRoom() {
  // Sheet FC version 2 (29 November 2026; the Lead's extended kit test): the floor's seams 2 m from the middle, and across at 3 m and
  // 5 m, are left out: those 2 m from the middle crossed the console's foot and the chairs at 39 degrees (less than 45), the one at 3 m
  // ran along the chairs' seats and the one at 5 m ran 2 px under the console's foot
  const b = builder('command-room', { W: 6.2, D: 5.8, H: 3.2 }, { seamsX: [-3, -1, 0, 1, 3], seamsZ: [1, 2, 4] }), { T, D, h, flat, box, cyl, item } = b;
  // the window wall: three panes over the console bank
  flat('window frame', 'back', -2.55, 2.55, 1.2, 3.02, T.pale, 'frame');
  for (const [u0, u1] of [[-2.45, -0.88], [-0.78, 0.78], [0.88, 2.45]]) flat('window', 'back', u0, u1, 1.3, 2.92, BLACK, 'window', { lift: 0.004, group: 'window' });
  // the console bank along the window wall, its four screens and its keys
  box('console bank', -2.9, 2.9, 0, 1.0, D - 0.75, D, { fill: T.mid, top: T.light, kind: 'furniture', depth: D - 0.4 });
  const screens = [[-2.55, -1.65], [-1.45, -0.55], [0.55, 1.45], [1.65, 2.55]].map(([x0, x1], i) => ({ i, pts: [[x0, 0.55, D - 0.756], [x1, 0.55, D - 0.756], [x1, 0.88, D - 0.756], [x0, 0.88, D - 0.756]] }));
  for (const s of screens) b.Q(s.pts, BLACK, [0, 0, -1], 'screen', { name: `console screen ${s.i + 1}`, front: true });
  for (let r = 0; r < 2; r += 1) for (let k = 0; k < 5; k += 1) { const x0 = -0.45 + k * 0.19, y0 = 0.58 + r * 0.16; b.Q([[x0, y0, D - 0.756], [x0 + 0.14, y0, D - 0.756], [x0 + 0.14, y0 + 0.11, D - 0.756], [x0, y0 + 0.11, D - 0.756]], PAPER, [0, 0, -1], 'key', { name: 'console key', front: true }); }
  // the food capsule (ship life's counter unit, on the console's very right end, right of the window's frame): not on main. Sheet FC
  // moves it from x 2.25-2.60 to 2.60-2.90 (0.30 m wide): in the planned place it covered the corner of the window's right pane and frame;
  // and 3 cm nearer the console's front (z D - 0.65 to D - 0.33), so the back wall's right corner meets its top 16 px inside its right side
  box('food capsule', 2.6, 2.9, 1.0, 1.52, D - 0.65, D - 0.33, { fill: CAPSULE_ORANGE, top: '#F2B07A', kind: 'capsule', depth: D - 0.53 });
  // the lamps: three panels in the ceiling
  for (const x of [-1.7, 0, 1.7]) flat('ceiling lamp', 'ceiling', x - 0.45, x + 0.45, 3.7, 4.3, PAPER, 'light');
  // the chart table and its two chairs. Sheet FC version 2: the table's top is 0.85 m high, not 0.97, and the chairs' backs 0.95 m, not
  // 1.05, so the console's screens and keys stay in full view (every piece 15 px or more clear of them); the two chairs behind the
  // table are left out: to clear the screens their backs would stand 0.74 m high, only 0.24 m over the seat. The two at the sides stand
  // 1.2 m from the middle, not 1.45, 0.21 m from the table's rim: at 1.45 the side walls' dark band ran out over their backs' tops at
  // 22 degrees
  const TZ = 2.45, TR = 0.75;
  const TOP = 0.85, THK = 0.15;
  cyl('chart table foot', 0, TZ, 0.22, 0, TOP - THK, { fill: T.mid, top: T.mid, depth: TZ });
  cyl('chart table', 0, TZ, TR, TOP - THK, TOP, { fill: T.mid, top: '#3A2E10', depth: TZ - 0.05 });
  const chair = (name, x, z, top = 0.95) => { box(name + ' seat', x - 0.24, x + 0.24, 0.42, 0.5, z - 0.24, z + 0.24, { fill: T.light, top: T.pale }); box(name + ' back', x - 0.22, x + 0.22, 0.5, top, z + 0.18, z + 0.26, { fill: T.light, top: T.pale }); cyl(name + ' post', x, z, 0.05, 0, 0.42, { fill: T.shadow, top: T.shadow }); };
  chair('chair, left', -1.2, TZ - 0.05); chair('chair, right', 1.2, TZ - 0.05);
  const people = [person('command-room', 'C1', 0, TZ + TR + 0.28)];
  item('window', 'The wide window', 'code-fill', 'Painted black; code draws the voyage in it, cut by a mask, as in Rooms A and B. It sees each passer first (WINDOW_DELAY 0).', 'Rooms: the mask and the fit');
  item('screens', 'The console’s four screens', 'code-fill', 'Painted black; code fills each with its picture, fitted to the painted corners.', 'Rooms: the fit');
  item('keys', 'The console’s ten key lamps', 'code-fill', 'Painted dark; code lights them, as the ambient layer does today.', 'Rooms: the fit');
  item('table', 'The chart table', 'painted', 'Painted, no state. Its near half is lifted as a layer, so it stands in front of the Captain.', 'Rooms: the layer');
  item('chairs', 'The two chairs', 'painted', 'Painted, no state.', 'none');
  item('capsule', 'The food capsule (ship life, not on main)', 'code-fill', 'A counter unit on the console’s right end, painted closed; code draws its states and the visit, as ship life does.', 'Rooms: the fit; the Motion builder: the visit', { notOnMain: true });
  item('inset', 'The Captain console inset', 'film', 'Today’s inset is drawn for today’s view. It needs a new drawing of the console from this camera.', 'The Motion builder: a new film');
  item('lamps', 'The ceiling lamps', 'painted', 'Painted lit; code darkens the room for lights out, as today.', 'none');
  return { id: 'command-room', name: ROOM_NAME['command-room'], ...b, people, camera: { C: [0, EYE, 0] }, control: { id: 'c-command-room', text: 'Captain console', kind: 'button' },
    clear: [{ name: 'the window', group: 'window' }, { name: 'the console screens', kind: 'screen' }, { name: 'the food capsule', object: 'food capsule' }] };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The Hospital: the ward of four berths (the owner's 18 October decision), the beds' feet toward us. The front row (H1, H2)
// stands at the sides, the back row (H3, H4) between them, so every patient shows at eye level.
export function hospital() {
  const b = builder('hospital', { W: 6.2, D: 5.4, H: 3.1 }), { T, D, h, flat, box, cyl, item } = b;
  const berth = (id, x, zHead, { front }) => {
    const zFoot = zHead - 2.05, zPelvis = zHead - 0.72;
    box(`berth ${id} head unit`, x - 0.42, x + 0.42, 0, 1.95, zHead, zHead + 0.18, { fill: T.mid, top: T.light, depth: zHead + 0.1 });
    // its monitor, status plate, status lamp and bed light: on the head unit's face
    b.Q([[x - 0.28, 1.5, zHead - 0.004], [x + 0.28, 1.5, zHead - 0.004], [x + 0.28, 1.82, zHead - 0.004], [x - 0.28, 1.82, zHead - 0.004]], BLACK, [0, 0, -1], 'screen', { name: `berth ${id} monitor`, berth: id });
    b.Q([[x - 0.34, 1.3, zHead - 0.004], [x + 0.12, 1.3, zHead - 0.004], [x + 0.12, 1.43, zHead - 0.004], [x - 0.34, 1.43, zHead - 0.004]], PAPER, [0, 0, -1], 'plate', { name: `berth ${id} status plate`, berth: id });
    b.Q([[x + 0.18, 1.31, zHead - 0.004], [x + 0.3, 1.31, zHead - 0.004], [x + 0.3, 1.42, zHead - 0.004], [x + 0.18, 1.42, zHead - 0.004]], T.pale, [0, 0, -1], 'lamp', { name: `berth ${id} status lamp`, berth: id });
    b.Q([[x - 0.2, 1.88, zHead - 0.004], [x + 0.2, 1.88, zHead - 0.004], [x + 0.2, 1.93, zHead - 0.004], [x - 0.2, 1.93, zHead - 0.004]], PAPER, [0, 0, -1], 'lamp', { name: `berth ${id} bed light`, berth: id });
    // the bed: its frame, the pillow end behind the patient, and the blanket in front (a layer in the game, as today)
    box(`berth ${id} frame`, x - 0.47, x + 0.47, 0, 0.5, zFoot, zHead, { fill: T.shadow, top: T.mid, depth: zPelvis + 0.3 });
    box(`berth ${id} pillow end`, x - 0.45, x + 0.45, 0.5, 0.64, zPelvis, zHead, { fill: T.pale, top: PAPER, depth: zPelvis + 0.25 });
    box(`berth ${id} blanket`, x - 0.46, x + 0.46, 0.5, 0.72, zFoot, zPelvis - 0.05, { fill: T.light, top: T.light, kind: 'layer', depth: zPelvis - 0.5 });
    return { zHead, zPelvis, zFoot };
  };
  const FX = 1.45, BX = 1.0, FH = 3.45, BH = D - 0.22;
  const f1 = berth('H1', -FX, FH, { front: true }), f2 = berth('H2', FX, FH, { front: true }), b3 = berth('H3', -BX, BH, {}), b4 = berth('H4', BX, BH, {});
  // the IV stand between the back berths; the medicine cabinet above them; the tall window and the wall ECG on the back wall
  // no IV stand at eye level: every place it could stand is hidden behind a front head unit, or in front of the window or a patient
  flat('medicine cabinet', 'back', -2.75, -1.75, 2.25, 2.95, PAPER, 'painted');
  flat('tall window frame', 'back', -0.46, 0.46, 0.85, 2.8, T.pale, 'frame', { group: 'window' });
  flat('tall window', 'back', -0.36, 0.36, 0.95, 2.7, BLACK, 'window', { lift: 0.004, group: 'window' });
  flat('wall ECG', 'back', 1.75, 2.75, 2.38, 2.95, BLACK, 'screen', { name: 'wall ECG', group: 'ecg' });
  flat('drone dock', 'ceiling', -0.35, 0.35, D - 1.9, D - 1.3, T.pale, 'dock');
  for (const z of [3.2]) flat('ceiling lamp', 'ceiling', -1.4, 1.4, z - 0.2, z + 0.2, PAPER, 'light');
  const people = [person('hospital', 'H1', -FX, f1.zPelvis, 0.58), person('hospital', 'H2', FX, f2.zPelvis, 0.58), person('hospital', 'H3', -BX, b3.zPelvis, 0.58), person('hospital', 'H4', BX, b4.zPelvis, 0.58)];
  item('monitors', 'Each berth’s monitor (off, boot, unstable, stable, slowing, flat)', 'code-fill', 'Painted black; code draws its trace, fitted to the painted corners.', 'Rooms: the fit');
  item('plates', 'Each berth’s status plate', 'code-fill', 'A plain painted plate; code writes its status on it.', 'Rooms: the fit');
  item('lamps', 'Each berth’s status lamp (off, amber, red, calm) and bed light', 'code-fill', 'Painted off; code lights them.', 'Rooms: the fit');
  item('blankets', 'The four blankets', 'painted', 'Lifted from the picture as layers in front of the patients, as today’s berth layers.', 'Rooms: the layers');
  item('window', 'The tall window', 'code-fill', 'Painted black; code draws the voyage in it, 18 s after the Command Room’s (WINDOW_DELAY 18), cut by a mask.', 'Rooms: the mask and the fit');
  item('ecg', 'The wall ECG', 'code-fill', 'Painted black; code draws the trace, as today.', 'Rooms: the fit');
  item('drone', 'The drone and its dock (folded, open, charge, pulse)', 'film', 'Today’s drone is drawn for today’s view. It needs new drawings from this camera.', 'The Motion builder: a new film');
  item('tags', 'RESCUE and DETAINED tags, HOSPITAL FULL', 'overlay', 'Drawn by code over the picture, as today.', 'none');
  item('cabinet', 'The medicine cabinet', 'painted', 'Painted, no state. The IV stand is left out: at eye level, every place it could stand is hidden behind a front head unit, or in front of the window or a patient.', 'none');
  return { id: 'hospital', name: ROOM_NAME.hospital, ...b, people, camera: { C: [0, EYE, 0] }, control: { id: 'c-hospital', text: 'Hospital panel', kind: 'button' },
    clear: [{ name: 'the tall window', group: 'window' }, { name: 'the wall ECG', group: 'ecg' }, ...['H1', 'H2', 'H3', 'H4'].map(id => ({ name: `berth ${id}'s monitor`, quad: `berth ${id} monitor` }))] };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The Jail: the striped door in the back wall with its keypad and caged lamp, kept clear; four places (J5 and its cot dropped).
export function jail() {
  const b = builder('jail', { W: 5.4, D: 5.4, H: 3.1 }), { T, D, h, flat, box, cyl, item } = b;
  // the door, its frame, its stripes and signal; the caged lamp over it; the keypad on its right; the ration hatch right of the
  // keypad, above the basin (sheet FJ version 1.2, the Lead's call of 28 November: the painted door frame left no room beside the door);
  // version 1.3: at the size and place FJ-3c paints it (step 3's raw hatch, moved right 3 px and up 25 px in code: the Lead's calls of
  // about 21:19 and 21:50 UTC), 0.47 x 0.74 m, not the planned 0.19 x 0.40
  flat('door frame', 'back', -0.92, 0.92, 0, 2.55, T.light, 'frame', { group: 'door' });
  flat('door', 'back', -0.72, 0.72, 0, 2.35, T.mid, 'door', { lift: 0.004, group: 'door' });
  for (let i = 0; i < 4; i += 1) { const x0 = -0.72 + i * 0.36; b.Q([[x0, 1.0, D - 0.014], [x0 + 0.18, 1.0, D - 0.014], [x0 + 0.36, 1.6, D - 0.014], [x0 + 0.18, 1.6, D - 0.014]].map(([x, y, z]) => [Math.min(x, 0.72), y, z]), PAPER, [0, 0, -1], 'door', { name: 'door stripes', group: 'door' }); }
  flat('door signal', 'back', -0.12, 0.12, 1.66, 1.86, '#2B0606', 'lamp', { lift: 0.012, group: 'door', name: 'door signal' });
  flat('inspection slit', 'back', -0.3, 0.3, 1.98, 2.06, INK, 'painted', { lift: 0.012, group: 'door' });
  flat('caged lamp', 'back', -0.3, 0.3, 2.66, 2.86, PAPER, 'lamp', { group: 'lamp', name: 'caged lamp' });
  flat('keypad', 'back', 1.45, 1.78, 1.05, 1.58, INK, 'screen', { group: 'keypad', name: 'keypad' });
  flat('ration hatch', 'back', 2.078, 2.544, 1.217, 1.96, CAPSULE_ORANGE, 'capsule', { group: 'hatch', name: 'ration hatch' });
  // the bench on the left wall, the vent and the tally marks above it; the pipe and basin on the right wall; the drain
  box('bench', -h, -h + 0.5, 0, 0.46, 3.3, 5.0, { fill: T.light, top: T.pale });
  flat('vent', 'left', 4.2, 4.9, 2.1, 2.5, INK, 'painted');
  flat('tally marks', 'left', 3.4, 4.0, 1.35, 1.7, T.pale, 'painted');
  box('pipe', h - 0.14, h - 0.04, 0.4, 2.9, 4.75, 4.85, { fill: T.pale, top: T.pale });
  box('basin', h - 0.42, h - 0.02, 0.78, 0.92, 4.6, 5.0, { fill: T.pale, top: PAPER });
  b.Q([[0.2, 0.003, 2.6], [0.45, 0.003, 2.6], [0.45, 0.003, 2.85], [0.2, 0.003, 2.85]], INK, [0, 1, 0], 'painted', { name: 'drain' });
  flat('ceiling lamp', 'ceiling', -0.8, 0.8, 3.2, 3.6, PAPER, 'light');
  const people = [person('jail', 'J1', -h + 0.42, 4.15), person('jail', 'J2', -1.42, D - 0.42), person('jail', 'J3', h - 0.32, 4.3), person('jail', 'J4', 1.75, D - 0.5)];
  item('door', 'The striped door (its signals: normal, green, red, amber)', 'film', 'The door’s opening and closing (JAIL_DOOR) is drawn for today’s view; it needs a new drawing from this camera. Its signal lamp is a painted spot that code lights.', 'The Motion builder: the door’s motion; Rooms: the signal’s fit');
  item('keypad', 'The keypad and its screen', 'code-fill', 'Painted dark; code lights its keys and screen.', 'Rooms: the fit');
  item('lamp', 'The caged lamp over the door', 'code-fill', 'Painted off; code lights it.', 'Rooms: the fit');
  item('airlock', 'The airlock (only while ejecting)', 'film', 'Drawn for today’s view; it needs a new drawing from this camera.', 'The Motion builder: a new film');
  item('hatch', 'The ration hatch (ship life, not on main)', 'code-fill', 'Flush in the back wall right of the keypad, above the basin, painted closed; code draws its states and the visit, as ship life does.', 'Rooms: the fit; the Motion builder: the visit', { notOnMain: true });
  item('status', 'Detained · you can still vote', 'overlay', 'The status pill, drawn by code over the picture.', 'none');
  item('set', 'The bench, the vent, the tally marks, the pipe and basin, the drain', 'painted', 'Painted, no state. J5’s cot goes with J5.', 'none');
  return { id: 'jail', name: ROOM_NAME.jail, ...b, people, camera: { C: [0, EYE, 0] }, control: { id: 'c-jail', text: 'Detained · you can still vote', kind: 'status' },
    clear: [{ name: 'the door', group: 'door' }, { name: 'the keypad', group: 'keypad' }, { name: 'the lamp', group: 'lamp' }, { name: 'the ration hatch', group: 'hatch' }] };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The Private Room: two chairs facing across a round table under one lamp; the sliding door at the back, its light over it.
export function capsule() {
  // Sheet FP version 2 (29 November 2026; the Lead's extended kit test): the floor's seams run 0.5 m either side of the middle and across
  // at 1.45 m and 2.9 m, clear of the table and the chairs (the seams every metre ran along the seats' edges, and the middle one up the
  // table's slim post)
  const b = builder('capsule', { W: 3.4, D: 4.4, H: 2.7 }, { seamsX: [-0.5, 0.5], seamsZ: [1.45, 2.9] }), { T, D, h, flat, box, cyl, item } = b;
  const F = FAMILY.capsule;
  flat('door frame', 'back', -0.62, 0.62, 0, 2.16, T.light, 'frame', { group: 'door' });
  flat('door', 'back', -0.52, 0.52, 0, 2.06, T.mid, 'door', { lift: 0.004, group: 'door' });
  flat('door window', 'back', -0.36, -0.16, 1.2, 1.75, INK, 'painted', { lift: 0.008, group: 'door' });
  flat('door window', 'back', 0.16, 0.36, 1.2, 1.75, INK, 'painted', { lift: 0.008, group: 'door' });
  flat('door light', 'back', -0.25, 0.25, 2.22, 2.31, F.accent, 'lamp', { group: 'door light', name: 'door light' });
  flat('wall panel', 'right', 2.6, 3.2, 1.2, 1.75, INK, 'screen', { name: 'wall panel', group: 'panel' });
  flat('vent', 'left', 2.6, 3.2, 1.6, 1.95, INK, 'painted');
  flat('wall rail', 'back', -h, -0.62, 1.0, 1.06, T.light, 'painted'); flat('wall rail', 'back', 0.62, h, 1.0, 1.06, T.light, 'painted');
  // Sheet FP version 2: the table, both chairs and the pair stand 0.5 m nearer, 2.5 m from the camera, not 3.0, so the table stands
  // clear in front of the door: its widest points 16 px outside the door frame's outer edges, where they lined up with them. The chairs
  // stand 0.75 m from the middle, not 0.86, so their backs stay clear of the back wall's corners (at 2.5 m, 0.86 would put the backs'
  // edges on the corners, 0.7 px apart). The lamp stays where it hung, 3.0 m: over the table, its shade would sit 11 px over the
  // ceiling's edge, not 15
  // Sheet FP version 4 (the Lead, 29 November 2026, about 16:31 and 16:53 UTC): the table is sized on FP-1's painted lines, not the
  // guide's. FP-1 paints the door frame wider (its outer ink at x 413.9 and 609.2, not 425.9 and 598.1) and the back wall's dark band
  // top 11 px lower (y 897.5): the table is 0.92 m across, not 0.84, so its widest points stand 15.7 and 16.7 px outside the painted
  // frame's outer ink, and its top 0.70 m high, not 0.72, so its far rim stands 15 px or more under the painted band. The chairs and
  // the pair stay where they are; the seats stand 6.9 px from the rim
  const TZ = 2.5, TR = 0.46, CX = 0.75, LZ = 3.0, TH = 0.70;
  cyl('table foot', 0, TZ, 0.07, 0, TH - 0.06, { fill: T.light, top: T.light });
  cyl('round table', 0, TZ, TR, TH - 0.06, TH, { fill: T.light, top: F.pale, depth: TZ - 0.1 });
  const chair = (name, x, side) => { box(name + ' seat', x - 0.22, x + 0.22, 0.42, 0.48, TZ - 0.22, TZ + 0.22, { fill: T.light, top: T.pale }); box(name + ' back', side < 0 ? x - 0.24 : x + 0.18, side < 0 ? x - 0.18 : x + 0.24, 0.48, 1.12, TZ - 0.2, TZ + 0.2, { fill: T.light, top: T.pale, depth: TZ + 0.3 }); cyl(name + ' post', x, TZ, 0.04, 0, 0.42, { fill: T.shadow, top: T.shadow }); };
  chair('left chair', -CX, -1); chair('right chair', CX, 1);
  // the lamp hanging over the table
  box('lamp cord', -0.01, 0.01, 2.34, b.H, LZ - 0.01, LZ + 0.01, { fill: INK, top: INK });
  box('lamp shade', -0.26, 0.26, 2.2, 2.34, LZ - 0.26, LZ + 0.26, { fill: T.light, top: T.light, kind: 'lamp' });
  b.Q([[-0.2, 2.199, LZ - 0.2], [0.2, 2.199, LZ - 0.2], [0.2, 2.199, LZ + 0.2], [-0.2, 2.199, LZ + 0.2]], F.accent, [0, -1, 0], 'lamp', { name: 'lamp bulb', front: true });
  const people = [person('capsule', 'P1', -CX, TZ), person('capsule', 'P2', CX, TZ)];
  item('door', 'The sliding door (door-0 to door-3)', 'film', 'Its opening and closing are drawn for today’s view; they need new drawings from this camera, with the walks in and out.', 'The Motion builder: a new film');
  item('door light', 'The door light (busy)', 'code-fill', 'Painted off; code lights it while the room is in use.', 'Rooms: the fit');
  item('lamp', 'The lamp over the table', 'code-fill', 'Painted lit; code darkens it for lights out.', 'Rooms: the fit');
  item('panel', 'The wall panel’s lamps and keys', 'code-fill', 'Painted dark; code lights them, as the ambient layer does today.', 'Rooms: the fit');
  item('set', 'The round table, the two chairs, the vent', 'painted', 'Painted, no state. The near chair backs and the table are lifted as layers.', 'Rooms: the layers');
  return { id: 'capsule', name: ROOM_NAME.capsule, ...b, people, camera: { C: [0, EYE, 0] }, control: null, talk: true,
    clear: [{ name: 'the door', group: 'door' }, { name: 'the door light', group: 'door light' }] };
}

export const BUILD = { 'command-room': commandRoom, hospital, jail, capsule };
