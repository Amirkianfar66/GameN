// A Food Task person as layers: each part that moves on its own is its own picture, drawn once in each of its few
// states, so the page can rasterize every picture once and move the person by layer transforms and picture swaps,
// never by drawing again. Markup only: nothing here needs a document.
//
// The layers of a person, back to front, as the rig orders a figure seen from the front (turn.mjs):
//   armF: the far arm and its hand;      body: the legs, the torso and the neck;
//   armN: the near arm and its hand;     head: the approved head, set on the neck as room people set it.
// Every layer of a person is drawn in the same frame (the rig's figure frame, mirrored as room people mirror it, in
// VIEW.box), so laid one on another with no transform they are the person as drawn. The light is the place's
// (light.mjs), worked out once from the person at rest, so a layer's states differ only where the pose does.

import {crew, skeleton, drawTurned, litCanvas, ink, TURNED_HEADS, UNITS_PER_METRE} from './rig.mjs';
import {pitchedView} from './view.mjs';
import {lightingFor} from './light.mjs';
import {STATIONS, poseOf} from './stations.mjs';
import {viewFromWorld} from './world.mjs';

const {CREW} = crew;

/** The frame every layer is drawn in: room people's (room-b-people/draw.mjs VIEW). */
export const VIEW = Object.freeze({box: Object.freeze([-88, -40, 300, 300]), anchor: Object.freeze([62, 233]), mirror: 'translate(124 0) scale(-1 1)'});

/** The parts of the rig each layer draws. */
const PARTS = Object.freeze({armF: ['armF'], body: ['legF', 'legN', 'neck', 'torso'], armN: ['armN'], head: ['head']});

/** The head's states: the eyes open, half shut and shut (a blink), and the lids lowered (looking down). */
export const HEAD_FRAMES = Object.freeze(['open', 'half', 'shut', 'down']);
const HEAD = Object.freeze({open: {blink: 0}, half: {blink: 0.5}, shut: {blink: 1}, down: {view: 'down'}});

/**
 * Each place's layers, back to front, and the states each is drawn in: an arm's states are the place's poses it
 * differs in; the body's are the poses it changes in; the head's are HEAD_FRAMES, on the body at rest.
 */
export const LAYERS = Object.freeze({
  panel: Object.freeze([
    Object.freeze({name: 'armF', frames: Object.freeze(['rest', 'reach', 'brace-in', 'brace'])}),
    Object.freeze({name: 'body', frames: Object.freeze(['rest', 'reach', 'shrug'])}),
    Object.freeze({name: 'armN', frames: Object.freeze(['rest', 'reach-in', 'reach', 'brace-in', 'brace'])}),
    Object.freeze({name: 'head', frames: HEAD_FRAMES}),
  ]),
  winch: Object.freeze([
    Object.freeze({name: 'armF', frames: Object.freeze(['rest', 'hold-in', 'hold', 'brace-in', 'brace'])}),
    Object.freeze({name: 'body', frames: Object.freeze(['rest', 'hold', 'brace'])}),
    Object.freeze({name: 'armN', frames: Object.freeze(['rest', 'hold-in', 'hold', 'brace-in', 'brace'])}),
    Object.freeze({name: 'head', frames: HEAD_FRAMES}),
  ]),
});

/**
 * The camera each place's person is seen through on the Food page's default layout, from the Food builder's numbers
 * (world.mjs): the Winch player's cab looks down at the Panel player, and the Panel player looks up at the cab.
 * yawDeg: the angle round the person (0 their front); pitchDeg: above them (+) or below (-); distanceM and pivotM in
 * the person's own metres (the person is drawn at true size and the page scales it to Larger).
 */
export const CAMERAS = Object.freeze({panel: Object.freeze(viewFromWorld('panel')), winch: Object.freeze(viewFromWorld('winch'))});

/** The view of a place's person: its camera, as view.mjs draws it. */
export function viewOf(station, camera = CAMERAS[station]) {
  const u = UNITS_PER_METRE;
  return pitchedView(camera.yawDeg, camera.pitchDeg, {distance: camera.distanceM * u, pivot: camera.pivotM.map(v => v * u)});
}

/** The pose a layer's state is drawn from: an arm's or the body's state is a place's pose; the head is on the body at rest. */
function poseFor(station, layer, frame) {
  if (layer !== 'head') return poseOf(station, frame);
  const pose = poseOf(station, 'rest');
  if (HEAD[frame]?.view) pose.head = {view: HEAD[frame].view};
  return pose;
}

/**
 * One layer of a person in one state, drawn. character: the crew id ('c1' to 'c9'); station: 'panel' or 'winch';
 * layer: a name of LAYERS[station]; frame: one of its states. finish: false draws the crew's plain ink, no light.
 * camera: the view's camera, to try others than CAMERAS; lighting: another light than the place's, to try it. Returns {defs, body}: the layer's markup in the figure's
 * frame (to go inside VIEW.mirror in VIEW.box), and the skeleton it was drawn on.
 */
export function drawLayer({character, station, layer, frame, finish = true, camera = CAMERAS[station], prefix = null, lighting: given = null}) {
  const c = CREW[character];
  if (!c) throw new Error(`Not one of the nine: ${character}`);
  const s = STATIONS[station], spec = LAYERS[station]?.find(l => l.name === layer);
  if (!s || !spec) throw new Error(`Not a layer of ${station}: ${layer}`);
  if (!spec.frames.includes(frame)) throw new Error(`Not a state of ${station} ${layer}: ${frame}`);
  const cam = viewOf(station, camera), id = prefix ?? `fp-${station}-${character}-${layer}-${frame}`;
  const lighting = given ?? lightingFor(s.place, character, skeleton(poseOf(station, 'rest'), cam), {distanceM: camera.distanceM});
  const cv = finish ? litCanvas(id, lighting) : ink.inkCanvas(id);
  const motion = layer === 'head' ? {blink: HEAD[frame].blink ?? 0} : {};
  // As Room B draws its people (room-b-people/draw.mjs): the turned heads, and the hooks always on, since the head's
  // own mark is how the finish knows the head to light it.
  const sk = drawTurned(cv, c, poseFor(station, layer, frame), cam, {heads: TURNED_HEADS, only: PARTS[layer], motion, live: true});
  return {defs: cv.defs(), body: cv.layer('body'), sk};
}

/**
 * A layer's state as a picture of its own: an SVG document of the figure's frame (VIEW.box), px pixels across, to be
 * rasterized once. Every picture of a person has the same frame, so they lie one on another as drawn.
 */
export function layerSvg(args, px = 600) {
  const {defs, body} = drawLayer(args), [x, y, w, h] = VIEW.box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${px}" height="${Math.round((px * h) / w)}"><defs>${defs}</defs><g transform="${VIEW.mirror}">${body}</g></svg>`;
}

/**
 * Where the layers turn and the person stands, in the figure's frame (mirrored as drawn): from the person at rest.
 * necks: how far the neck moves in each of the body's states, so the head (drawn on the body at rest) goes with it.
 */
export function anchorsOf(station, camera = CAMERAS[station]) {
  const view = viewOf(station, camera), sk = skeleton(poseOf(station, 'rest'), view);
  const mirror = ([x, y]) => [124 - x, y];
  const body = LAYERS[station].find(l => l.name === 'body').frames;
  const necks = Object.fromEntries(body.map(frame => {
    const n = skeleton(poseOf(station, frame), view).neck;
    return [frame, [sk.neck[0] - n[0], n[1] - sk.neck[1]]];
  }));
  return {
    feet: mirror(VIEW.anchor), neck: mirror(sk.neck), pelvis: mirror(sk.pelvis),
    shoulderN: mirror(sk.sN), shoulderF: mirror(sk.sF), head: mirror(sk.head ?? sk.headC), necks,
  };
}

/**
 * A step along the floor seen in the picture (for a flat picture of the person; the 3D page moves the holder
 * instead): metres in the person's own size, + forward and - back. Returns {x, y, scale} about the feet.
 */
export function stepInPicture(station, metres, camera = CAMERAS[station]) {
  const view = viewOf(station, camera), u = UNITS_PER_METRE * metres;
  const at = z => [view.p2([0, 0, z]), view.p2([0, 160, z])];
  const [f0, h0] = at(0), [f1, h1] = at(u);
  return {x: -(f1[0] - f0[0]), y: f1[1] - f0[1], scale: Math.hypot(h1[0] - f1[0], h1[1] - f1[1]) / Math.hypot(h0[0] - f0[0], h0[1] - f0[1])};
}
