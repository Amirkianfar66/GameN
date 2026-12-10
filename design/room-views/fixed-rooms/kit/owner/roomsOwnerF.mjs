// The four fixed rooms' owner page: what each room is made of. Each room's final plate (pinned by its pixels), its lifted layers
// (the sheet's own lift outlines on the composite, from the sheet's dry run, their colour taken from the final plate), the people at
// the camera reports' places (the Hospital's patients at the places fitted to FH-2c's beds), the openings that code fills (fitted
// to the painting) and the order things are drawn in, far to near. Read by buildOwnerF.mjs (geometry and the page) and, through
// geom.json, by layersF.py (the layers and the checks on the picture). Generates nothing.
import { readFileSync } from 'fs';
const DIR = new URL('./', import.meta.url).pathname, FX = DIR + '../', SH = FX + 'sheet/';
export const PATHS = { DIR, FX, SH };
const J = f => JSON.parse(readFileSync(f, 'utf8'));
// the plate camera (the sheets' guides: 1024 x 1536, straight lines, 80 degrees across, the horizon at y 714, the eye 1.6 m up)
export const PLATE = { W: 1024, H: 1536, f: J(SH + 'pub-fc/edges-fc.json').camera.f, cx: 512, hy: 714 };

// one opening from a fitted-openings file, as polygons in plate px (pixel-corner coordinates), whatever the file's form
export function openingPolys(o) {
  if (o.polygons) return o.polygons;
  if (o.polygon) return [o.polygon];
  if (o.fitted) return o.fitted;
  if (o.centre && o.radiusPx) return [Array.from({ length: 24 }, (_, i) => [o.centre[0] + o.radiusPx * Math.cos((i / 24) * 2 * Math.PI), o.centre[1] + o.radiusPx * Math.sin((i / 24) * 2 * Math.PI)])];
  throw new Error(`no polygon for ${o.name}`);
}
export const boxOf = polys => { const p = polys.flat(); const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
const ellipsePoly = (e, n = 36) => { const [cx, cy] = e.centre, [a, b] = e.semiAxes, t = (e.angleDeg * Math.PI) / 180;
  return Array.from({ length: n }, (_, i) => { const u = (i / n) * 2 * Math.PI, x = a * Math.cos(u), y = b * Math.sin(u); return [+(cx + x * Math.cos(t) - y * Math.sin(t)).toFixed(2), +(cy + x * Math.sin(t) + y * Math.cos(t)).toFixed(2)]; }); };

// The game's own art for what the game sets (shown in one plain state, still): read-only copies from the repository.
export const ART = {
  berthStable: { path: 'apps/game/hosted/board-v2-film-art/medical/berth-screen-stable.svg', sha256: 'b0d099ca528ca5e1', view: [40, 24], what: 'a berth monitor, stable' },
  lampCalm: { path: 'apps/game/hosted/board-v2-film-art/medical/lamp-calm.svg', sha256: 'cbf9f9c216b80864', view: [40, 40], what: 'a status lamp, calm' },
};

function rooms() {
  const O = x => Object.fromEntries(J(SH + `pub-${x}/openings-${x}-fitted.json`).openings.map(o => [o.name, o]));
  const REP = x => J(SH + `pub-${x}/camera-report-${x}.json`);
  const R = {};
  // ---------------- the Command Room
  { const o = O('fc'), cap = o['food capsule'];
    const keys = openingPolys(o['console keys']), upper = keys.slice(0, 5), lower = keys.slice(5, 10);
    R.FC = { code: 'FC', x: 'fc', id: 'command-room', name: 'Command Room', the: 'the Command Room', report: REP('fc'),
      plate: { name: 'FC-3c', file: FX + 'fc3c/_out/fc-3c.png', pixels: '50b232d57f2f5b448838f4398d89069e3b8d524ca724b9b2d9ea8d6b1304dd1f', what: 'a code composite of AI-generated pictures: FC-2c, with step 3’s capsule hatch traced on FC-3’s raw', sheet: 'sheet FC version 6 (1795980512-58a3), accepted by the Lead' },
      layers: [
        { slug: 'console-bank', name: 'console bank', file: 'fc-l2-console-bank.png', record: 'fc-l2-lift.json', step: 2 },
        { slug: 'food-capsule', name: 'food capsule', file: 'fc-l3-food-capsule.png', record: 'fc-l3-lift3.json', step: 3 },
        { slug: 'chart-table', name: 'chart table', file: 'fc-l2-chart-table.png', record: 'fc-l2-lift.json', step: 2 },
        { slug: 'chair-left', name: 'chair, left', file: 'fc-l2-chair-left.png', record: 'fc-l2-lift.json', step: 2 },
        { slug: 'chair-right', name: 'chair, right', file: 'fc-l2-chair-right.png', record: 'fc-l2-lift.json', step: 2 } ],
      live: [
        { id: 'window', kind: 'ambient', room: 'command-room', part: 'window', src: { x: 207, y: 107, w: 610, h: 174 }, fit: 'cover', clip: openingPolys(o.window), what: 'the voyage in the wide window' },
        ...[1, 2, 3, 4].map(i => ({ id: `screen${i}`, kind: 'ambient', room: 'command-room', part: 'piece', src: { x: [196, 318, 584, 706][i - 1], y: 326, w: 96, h: 36 }, clip: openingPolys(o[`console screen ${i}`]), what: `console screen ${i}` })),
        { id: 'keys-lower', kind: 'ambient', room: 'command-room', part: 'piece', src: { x: 446, y: 350, w: 122, h: 10 }, clip: lower, what: 'the lower row of key lamps' },
        { id: 'keys-upper', kind: 'ambient', room: 'command-room', part: 'piece', src: { x: 446, y: 350, w: 122, h: 10 }, mirror: true, clip: upper, what: 'the upper row of key lamps (the same row, lit right to left)' } ],
      order: ['live:window', 'layer:console-bank', 'layer:food-capsule', 'live:screen1', 'live:screen2', 'live:screen3', 'live:screen4', 'live:keys-lower', 'live:keys-upper', 'person:C1', 'layer:chart-table', 'layer:chair-left', 'layer:chair-right'],
      keptClear: { 'the window': ['window'], 'the console screens': ['console screen 1', 'console screen 2', 'console screen 3', 'console screen 4'], 'the food capsule': ['food capsule'] },
      openings: o, line: 'the capsule built into the console’s end; the table and chairs lower and the two back chairs left out; the floor’s seams laid clear of the furniture.',
      still: ['The food capsule’s hatch is shown closed, as painted (it has no painted handle): its states and the visit are the Motion builder’s.', 'The chart table stays as painted: nothing on it moves.'] };
    void cap; }
  // ---------------- the Hospital
  { const o = O('fh'), fit = J(SH + 'pub-fh/patients-fh-fitted.json').patients;
    const berths = ['H1', 'H2', 'H3', 'H4'];
    R.FH = { code: 'FH', x: 'fh', id: 'hospital', name: 'Hospital', the: 'the Hospital', report: REP('fh'), fitted: fit,
      plate: { name: 'FH-2c', file: SH + 'fh2c/out13/fh-2c.png', pixels: '9b1bb05c69b4b8956d65a2fa4b0774a9dc89e8ede2110c2f340bc3ddf8508276', what: 'a code composite of AI-generated pictures: FH-1, with the four berths traced on step 2’s raw', sheet: 'sheet FH version 1.3, accepted by the Lead' },
      layers: berths.flatMap(b => [{ slug: `berth-${b}-head`, name: `berth ${b} head`, file: `fh-l2-berth-${b}-head.png`, record: 'fh-l2-lift.json', step: 2 }, { slug: `berth-${b}-blanket`, name: `berth ${b} blanket`, file: `fh-l2-berth-${b}-blanket.png`, record: 'fh-l2-lift.json', step: 2 }]),
      live: [
        { id: 'window', kind: 'ambient', room: 'hospital', part: 'window', src: { x: 751, y: 131, w: 112, h: 160 }, fit: 'cover', clip: openingPolys(o['tall window']), what: 'the voyage in the tall window' },
        { id: 'ecg', kind: 'ambient', room: 'hospital', part: 'piece', src: { x: 172, y: 142, w: 106, h: 72 }, clip: openingPolys(o['wall ECG']), what: 'the wall ECG’s trace' },
        ...berths.map(b => ({ id: `${b}-monitor`, kind: 'art', art: 'berthStable', dst: boxOf(openingPolys(o[`berth ${b} monitor`])), clip: openingPolys(o[`berth ${b} monitor`]), what: `berth ${b}’s monitor (the game’s stable picture)` })),
        ...berths.map(b => { const l = o[`berth ${b} status lamp`], s = (20 * l.radiusPx) / 6.5; return { id: `${b}-lamp`, kind: 'art', art: 'lampCalm', dst: { x: l.centre[0] - s, y: l.centre[1] - s, w: 2 * s, h: 2 * s }, what: `berth ${b}’s status lamp (the game’s calm lamp)` }; }) ],
      order: ['live:window', 'live:ecg', 'layer:berth-H3-head', 'layer:berth-H4-head', 'live:H3-monitor', 'live:H4-monitor', 'live:H3-lamp', 'live:H4-lamp', 'person:H3', 'person:H4', 'layer:berth-H3-blanket', 'layer:berth-H4-blanket',
        'layer:berth-H1-head', 'layer:berth-H2-head', 'live:H1-monitor', 'live:H2-monitor', 'live:H1-lamp', 'live:H2-lamp', 'person:H1', 'person:H2', 'layer:berth-H1-blanket', 'layer:berth-H2-blanket'],
      keptClear: { 'the tall window': ['tall window'], 'the wall ECG': ['wall ECG'], ...Object.fromEntries(berths.map(b => [`berth ${b}’s monitor`, [`berth ${b} monitor`]])), ...Object.fromEntries(berths.map(b => [`berth ${b}’s status lamp`, [`berth ${b} status lamp`]])) },
      openings: o, line: 'the IV stand left out, and the beds where the painting put them.',
      still: ['The berths’ monitors and status lamps are the game’s, set from public facts: shown here in one calm state, still.', 'The bed lights and the status plates stay as painted; the drone and its dock are the Motion builder’s.'] };
  }
  // ---------------- the Jail
  { const o = O('fj'), kp = o.keypad.box, sig = o['door signal'], lamp = o['caged lamp'];
    R.FJ = { code: 'FJ', x: 'fj', id: 'jail', name: 'Jail', the: 'the Jail', report: REP('fj'),
      plate: { name: 'FJ-3c', file: SH + 'fj3c/out/fj-3c.png', pixels: '2344ab50bd49b9a77e6ba2c11c6207fea8a9fe9160822341c83fcd4b20e4e18c', what: 'a code composite of AI-generated pictures: FJ-2c, with step 3’s ration hatch moved into place', sheet: 'sheet FJ version 1.3, accepted by the Lead' },
      layers: [{ slug: 'ration-hatch', name: 'ration hatch', file: 'fj-l3-ration-hatch.png', record: 'fj-l3-lift3.json', step: 3 }],
      layersLeftOut: 'The bench and the basin are behind everyone in view (Lyra sits on the bench; Vega stands nearer than the basin), so no layer of theirs is drawn over a person. The sheet’s step-2 lift was not run on FJ-2c, and is not used here.',
      live: [
        { id: 'keypad-screen', kind: 'ambient', room: 'jail', part: 'piece', src: { x: 754, y: 196, w: 42, h: 22 }, dst: { x: kp[0] + 3, y: kp[1] + 3, w: kp[2] - kp[0] - 6, h: 16 }, what: 'the keypad’s screen, its cursor blinking' },
        { id: 'keypad-keys', kind: 'svg', view: [30, 36], dst: { x: kp[0] + 2, y: kp[1] + 21, w: kp[2] - kp[0] - 4, h: kp[3] - kp[1] - 24 },
          markup: Array.from({ length: 12 }, (_, i) => `<rect x="${1.5 + (i % 3) * 9.5}" y="${1.5 + Math.floor(i / 3) * 8.6}" width="7.5" height="6.6" rx="1.4" fill="#2A2F3A" stroke="#151923" stroke-width="1"/>`).join(''), what: 'the keypad’s twelve keys, unlit (they never light: that would read as someone keying the code)' },
        { id: 'door-signal', kind: 'svg', view: [40, 40], dst: { x: sig.ellipse.centre[0] - 20 * sig.ellipse.semiAxes[0] / 8, y: sig.ellipse.centre[1] - 20 * sig.ellipse.semiAxes[1] / 8, w: 40 * sig.ellipse.semiAxes[0] / 8, h: 40 * sig.ellipse.semiAxes[1] / 8 },
          markup: '<defs><radialGradient id="g-sig"><stop offset="0" stop-color="#F4EBDD" stop-opacity="0.75"/><stop offset="1" stop-color="#F4EBDD" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="19" fill="url(#g-sig)"/><circle cx="20" cy="20" r="8" fill="#F4EBDD" stroke="#151923" stroke-width="1.6"/><circle cx="18" cy="18" r="2.4" fill="#FFFFFF" opacity="0.8"/>', what: 'the door’s signal lamp, in its normal state (the game sets it: normal, green, red, amber)' },
        { id: 'caged-lamp', kind: 'svg', view: [100, 60], dst: boxOf([ellipsePoly(lamp.ellipse)]), clip: [ellipsePoly(lamp.ellipse)], blend: 'screen',
          markup: '<defs><radialGradient id="g-cage" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#FFF2C4" stop-opacity="0.95"/><stop offset="0.55" stop-color="#F9E48C" stop-opacity="0.7"/><stop offset="1" stop-color="#F2A33A" stop-opacity="0.35"/></radialGradient></defs><rect width="100" height="60" fill="url(#g-cage)"/>', what: 'the caged lamp’s glass, lit (its painted bars stay over it)' } ],
      order: ['layer:ration-hatch', 'live:keypad-screen', 'live:keypad-keys', 'live:door-signal', 'live:caged-lamp', 'person:J2', 'person:J4', 'person:J3', 'person:J1'],
      keptClear: { 'the door': ['door'], 'the keypad': ['keypad'], 'the lamp': ['caged lamp'], 'the ration hatch': ['ration hatch'] },
      openings: o, line: 'the hatch right of the keypad, larger than planned.',
      still: ['The door is shown shut, as painted: its opening and closing are the Motion builder’s.', 'The ration hatch is shown closed, as painted: its states and the visit are the Motion builder’s.'] };
  }
  // ---------------- the Private Room
  { const o = O('fp'), dl = o['door light'].box, lp = o.lamp.box;
    R.FP = { code: 'FP', x: 'fp', id: 'capsule', name: 'Private Room', the: 'the Private Room', report: REP('fp'),
      plate: { name: 'FP-2c', file: FX + 'fp2c4/_out/fp-2c.png', pixels: '51012457f671d9a0b28828c8a8889dbcdfb08669070a557e3332a0a0a9ec7e4b', what: 'a code composite of AI-generated pictures: FP-1, with the round table and the two chairs traced on step 2’s raw', sheet: 'sheet FP version 5 (1795978845-f619), accepted by the Lead' },
      layers: [
        { slug: 'left-chair', name: 'left chair', file: 'fp-l2-left-chair.png', record: 'fp-l2-lift.json', step: 2 },
        { slug: 'right-chair', name: 'right chair', file: 'fp-l2-right-chair.png', record: 'fp-l2-lift.json', step: 2 },
        { slug: 'round-table', name: 'round table', file: 'fp-l2-round-table.png', record: 'fp-l2-lift.json', step: 2 } ],
      live: [
        { id: 'panel', kind: 'ambient', room: 'capsule', part: 'piece', src: { x: 456, y: 190, w: 34, h: 44 }, clip: openingPolys(o['wall panel']), fit: 'contain', what: 'the wall panel’s three lamps and two keys' },
        { id: 'door-light', kind: 'svg', view: [108, 38], dst: { x: dl[0] - 20, y: dl[1] - 14, w: dl[2] - dl[0] + 40, h: dl[3] - dl[1] + 28 },
          markup: '<ellipse cx="54" cy="19" rx="52" ry="18" fill="#F9E48C" opacity="0.3"/><rect x="20" y="14" width="68" height="10" rx="4" fill="#F7C52B" stroke="#151923" stroke-width="2"/><rect x="26" y="16" width="22" height="3" rx="1.5" fill="#F4EBDD" opacity="0.6"/>', what: 'the door light, lit: the room is in use (the game’s busy light)' },
        { id: 'motes', kind: 'ambient', room: 'capsule', part: 'piece', src: { x: 140, y: 132, w: 232, h: 446 }, dst: { x: lp[0] - 44, y: lp[3], w: lp[2] - lp[0] + 88, h: 300 },
          clip: [[[lp[0] + 6, lp[3]], [lp[2] - 6, lp[3]], [lp[2] + 44, lp[3] + 300], [lp[0] - 44, lp[3] + 300]]], what: 'dust drifting in the lamp’s light over the table' } ],
      order: ['live:panel', 'live:door-light', 'layer:left-chair', 'layer:right-chair', 'layer:round-table', 'live:motes', 'person:P1', 'person:P2'],
      keptClear: { 'the door': ['door'], 'the door light': ['door light'] },
      openings: o, line: 'the table larger and nearer, so it stands clear in front of the door.',
      still: ['The sliding door is shown shut, as painted: its opening and closing, with the walks in and out, are the Motion builder’s.', 'The lamp over the table stays as painted, lit.'] };
  }
  return R;
}
export const ROOMS = rooms();
export const ORDER = ['FC', 'FH', 'FJ', 'FP'];
