// The three people of Mira's view of Room B, as the owner chose them on 18 November 2026 ("As you recommended",
// recorded on #280): Vega with her approved face, the test tube held up before her eyes and her far hand on her
// bench's near corner; Lyra seen from behind, typing at her console; Juno side-on, looking down at the laptop on
// her cart. Each is posed at camera report v4's spot, facing and angle.
//
// A pose is held in three dimensions (turn.mjs): X to the person's right, Y up from the floor, Z the way the hips
// face, in drawing units (239.7 units are 1.72 m). The furniture is not drawn here: it is the room's painted picture
// (PV6-A-3). Where a hand meets it, the pose is fitted to the painting, not to the plan the painting was made from:
// the painted bench, console and cart stand lower than the plan's, so the hands are lower than in the sketches.
//
// A pose or prop comes only from the place or the character, never from a role.

import {ink} from './lib.mjs';
import {UNITS_PER_METRE as U, handAlone} from './turn.mjs';

const {INK} = ink;
const m = metres => metres * U;
/** The rig's public tones for things held (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});
const PAPER = Object.freeze({shade: '#E3D6C2'});
/** The screens' blue-green, as the owner's colours for the test have it. */
export const SCREEN = '#8FE0D8';

// ---------- Vega (c1): spot (0.74, 1.33), facing 241.1, seen at +40: a front three-quarter, from her right ----------

/** The test tube in her near fist: glass, something in it, nothing written on it. It turns about her wrist. */
function tube(cv, c, sk) {
  const w = sk.wN, e = sk.eN, l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1;
  const at = [w[0] + ((w[0] - e[0]) / l) * 4.4, w[1] + ((w[1] - e[1]) / l) * 4.4];
  cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${sk.pose.tube ?? 0})`, () => {
    cv.form([[-2.3, -21], [2.3, -21], [2.3, 5.6], [0, 7.6], [-2.3, 5.6]], STEEL.pale, {weight: 1.3, depth: 0.8, tension: 0.3, rim: false, grain: false, seed: 301, step: 0.8});
    cv.flat([[-1.5, -11], [1.5, -11], [1.5, 5], [0, 6.4], [-1.5, 5]], PAPER.shade, {tension: 0.3});
    cv.line([[-3, -21], [3, -21]], {weight: 1.5, taper: 'none'});
  });
}

/** Where her far hand lies on the bench: the soft shadow under it, so the hand rests on the bench and does not hang before it. */
function rest(cv, c, sk) {
  if (!cv.light) return;
  const w = sk.wF, e = sk.eF, l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, at = [w[0] + ((w[0] - e[0]) / l) * 11, w[1] + ((w[1] - e[1]) / l) * 11];
  const id = cv.uid('rest');
  cv.def(`<radialGradient id="${id}"><stop offset="0" stop-color="#1A0C2A" stop-opacity="0.55"/><stop offset="0.6" stop-color="#1A0C2A" stop-opacity="0.22"/><stop offset="1" stop-color="#1A0C2A" stop-opacity="0"/></radialGradient>`);
  cv.raw(`<ellipse cx="${(at[0] - 2.5).toFixed(1)}" cy="${(at[1] + 1.5).toFixed(1)}" rx="10" ry="12.5" fill="url(#${id})"/>`);
}

/**
 * Standing beside her bench, the tube held up before her eyes toward the lamp ahead of her, the hand at the height
 * of her chin so the glass is at her eyes and her face is clear. The shoulders turn with the reach. She leans a
 * little to the bench: her far arm hangs nearly straight and its hand is on the painted bench's near corner, the
 * fingers over its edge. The painted bench top is at the height of her hanging hand, lower than the plan's 0.84 m,
 * and its corner is behind her hip as Mira sees her, so the hand shows just past the hip, in front of the dish.
 */
const VEGA = {
  id: 'c1', name: 'Vega', key: 'vega-tube', title: 'The test tube held up to the lamp', angle: 40, distance: m(1.814), weight: 1,
  pose: {
    pelvis: [0, 109, 0.5], hipR: [10.5, 107, 0.5], hipL: [-10.5, 107, 0.5],
    kR: [11, 58, -1.5], aR: [11.5, 18.5, -5], kL: [-11, 58.5, 5.5], aL: [-11.5, 18.5, 5],
    neck: [-2.6, 168.6, 2.5], twist: 22,
    sR: [20.6, 162, 11.4], sL: [-25.8, 157.5, -7.4],
    eR: [9.6, 158, 39], wR: [2.4, 178.6, 57], handR: {type: 'fist', angle: -104}, tube: -8,
    eL: [-30.5, 129.6, -4.7], wL: [-33, 101.3, 5.3], handL: {type: 'flat', angle: 100},
    head: {kind: 'traced', view: 'front', tilt: 5, from: [-4, -28]},
    order: ['rest', 'armF', 'legF', 'legN', 'neck', 'torso', 'head', 'armN', 'tube'],
  },
  props: {tube, rest},
  /** Camera report v4's lights on her: azimuth 0 behind her, +90 the picture's right, 180 toward the camera. */
  lamps: [
    {name: 'lamp N2', azimuthDeg: -104, elevationDeg: 51.3, share: 0.18},
    {name: 'lamp E1', azimuthDeg: -21.3, elevationDeg: 33.9, share: 0.09},
    {name: 'the ring', azimuthDeg: 82.6, elevationDeg: 64.5, share: 0.59},
  ],
  glow: null,
  /** The lamp's edge on her: the width of the warm band inside a form's edge, and how far the warm outline reaches in (drawing units). */
  edge: {band: 2.5, inside: 1.3},
  face: true,
  depthM: 1.64,
};

// ---------- Lyra (c3): spot (1.28, -0.10), facing 90, seen at -142.5: three-quarter back, from her left ----------

/**
 * Standing square to her console, leaning to it a little, both hands on its sloping glass (the painted console has
 * no keys: she types on the glass). Her eyes are on it, so we see the back of her head.
 */
const LYRA = {
  id: 'c3', name: 'Lyra', key: 'lyra-back', title: 'Typing, eyes on the console', angle: -142.5, distance: m(2.924), weight: 0.94,
  pose: {
    pelvis: [0, 109, -2], hipR: [10.5, 107, -2], hipL: [-10.5, 107, -2],
    kR: [11, 58, -4.5], aR: [11.5, 18.5, -8], kL: [-11, 58.5, 5], aL: [-11.5, 18.5, 4],
    neck: [0, 168, 7], skull: [0, 194.5, 13],
    sR: [25, 159.8, 6], sL: [-25, 159.8, 6],
    eR: [27.5, 130.5, 14], wR: [16, 119, 39.5], handR: {type: 'flat'},
    eL: [-27.5, 131, 17], wL: [-15, 120.5, 43], handL: {type: 'flat'},
    head: {kind: 'turned', yaw: 0, pitch: 10},
    order: ['armF', 'legF', 'neck', 'torso', 'legN', 'belt', 'armN', 'head'],
  },
  props: {},
  lamps: [
    {name: 'lamp E2', azimuthDeg: 16.5, elevationDeg: 37, share: 0.11},
    {name: 'lamp E1', azimuthDeg: -94.7, elevationDeg: 33.3, share: 0.09},
    {name: 'the ring', azimuthDeg: 148, elevationDeg: 69.4, share: 0.6},
  ],
  /** Her console's glass, in front of her hands: its light on what of her is turned to it. */
  glow: {at3: [0, 126, 62], reach: 74, colour: SCREEN, width: 2.2, amount: 0.95},
  /** Farther off, so the edge is wider in her own units and reads at the phone's size. */
  edge: {band: 3.1, inside: 1.8},
  /** Seen from behind: an ear and the cheek's edge show, no face. */
  face: false,
  depthM: 2.92,
};

// ---------- Juno (c7): spot (0.60, -1.68), facing 70, seen at -96: a profile, from her left ----------

/** The laptop on the painted cart's top: where the top is (Y), and the laptop from its near edge to its hinge. */
const LAPTOP = Object.freeze({top: 74, near: 43, far: 67, half: 19, lean: 7, tall: 27});

/**
 * The laptop, open toward her. It is drawn as the camera sees it at her distance (a little from above), so its deck
 * shows; the lid is seen almost from its edge, the lit screen just showing.
 */
function laptop(cv, c, sk) {
  const p2 = sk.scene.p2, {top: y, near, far, half, lean, tall} = LAPTOP, side = Math.sign(sk.scene.s || 1) * half;
  const deck = [[-half, y + 1.6, near], [half, y + 1.6, near], [half, y + 1.6, far], [-half, y + 1.6, far]].map(p2);
  const edge = [[side, y, near], [side, y + 1.6, near], [side, y + 1.6, far], [side, y, far]].map(p2);
  const screen = [[-half, y + 1.6, far], [half, y + 1.6, far], [half, y + tall, far + lean], [-half, y + tall, far + lean]].map(p2);
  cv.form(deck, STEEL.mid, {weight: 1.2, depth: 1.2, tension: 0.12, rim: false, grain: false, seed: 85, step: 0.9, wobble: 0.1});
  cv.form(edge, STEEL.deep, {weight: 1, depth: 0, tension: 0.12, rim: false, grain: false, seed: 86, step: 0.9, wobble: 0.08});
  // The keys: two faint rows along the deck.
  for (const k of [0.34, 0.62]) {
    const a = [deck[0][0] + (deck[1][0] - deck[0][0]) * k, deck[0][1] + (deck[1][1] - deck[0][1]) * k], b = [deck[3][0] + (deck[2][0] - deck[3][0]) * k, deck[3][1] + (deck[2][1] - deck[3][1]) * k];
    cv.line([[a[0] + (b[0] - a[0]) * 0.12, a[1] + (b[1] - a[1]) * 0.12], [a[0] + (b[0] - a[0]) * 0.8, a[1] + (b[1] - a[1]) * 0.8]], {weight: 0.7, color: STEEL.light, taper: 'none'});
  }
  // The lit screen: its own light, so no shade falls on it.
  cv.flat(screen, SCREEN, {tension: 0.08});
  cv.raw(`<path d="M${screen.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`);
}
/** Her far hand, drawn over the laptop it rests on. */
const handFar = (cv, c, sk) => handAlone(cv, c, sk, 'F');

/**
 * On her stool, hunched to the laptop on the cart, both hands at its keys, her head bowed to the screen. Her knees
 * come to the cart's near edge and her feet are tucked back under her, the toes on the deck: so nothing of her legs
 * crosses the part of the cart the room draws over her.
 */
const JUNO = {
  id: 'c7', name: 'Juno', key: 'juno-side', title: 'Side-on, looking down at the laptop', angle: -96, distance: m(3.739), weight: 0.9,
  pose: {
    pelvis: [0, 72, -11], hipR: [10.5, 70, -11], hipL: [-10.5, 70, -11],
    kR: [12.5, 64, 34], kL: [-12.5, 65, 35], aR: [12.5, 26, 14], aL: [-12.5, 27, 17],
    footR: {angle: 16}, footL: {angle: 16},
    neck: [0, 123, 7], skull: [0, 145.5, 18],
    sR: [25, 115, 6.5], sL: [-25, 115, 6.5],
    eR: [27, 91, 19], wR: [14, 83, 46], handR: {type: 'none'},
    eL: [-27, 90, 17], wL: [-14, 80, 43.5], handL: {type: 'flat'},
    head: {kind: 'turned', yaw: 0, pitch: 24},
    order: ['legF', 'armF', 'neck', 'torso', 'legN', 'belt', 'laptop', 'handFar', 'armN', 'head'],
  },
  props: {laptop, handFar},
  lamps: [
    {name: 'lamp S1', azimuthDeg: 111.7, elevationDeg: 58.1, share: 0.2},
    {name: 'lamp S2', azimuthDeg: -15.9, elevationDeg: 46.7, share: 0.15},
    {name: 'the ring', azimuthDeg: -146.1, elevationDeg: 58.9, share: 0.49},
  ],
  /**
   * The laptop's screen, at its hinge end: the only blue-green near her. A little of it on the front edge of her
   * face and on her hands (skin only), which are right at it.
   */
  glow: {at3: [0, 96, 68], reach: 118, colour: SCREEN, width: 2.6, amount: 0.9, skin: true, mix: 0.3, near: 40, tint: 0.3},
  edge: {band: 3.4, inside: 2},
  /** What is drawn again in front of the cart's nearer part (the room's band over her): the laptop and her hands. */
  front: ['laptop', 'handFar', 'armN'],
  /**
   * The painted stool's foot on the deck, from her feet's point as the picture has it (drawing units): where the
   * contact shadow under her seat goes.
   */
  seat: {right: 17.4, down: 13.1, rx: 32, ry: 7},
  face: true,
  depthM: 3.31,
};

/** The three, by the crew's ids. */
export const PEOPLE = Object.freeze({c1: VEGA, c3: LYRA, c7: JUNO});
/** Far to near from Mira's place: the order the room draws them in. */
export const PEOPLE_ORDER = Object.freeze(['c7', 'c3', 'c1']);
export {LAPTOP};
