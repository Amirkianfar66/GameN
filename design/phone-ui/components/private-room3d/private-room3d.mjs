// The Private Room in 3D: Designer's runtime component (design/phone-ui/components/private-room3d).
//
// The private talk's room, painted as the Food room is, seen by one of the two talkers from their own chair at seated
// eye height, across the round table to the other. The other talker is the game's own crew figure, seated and facing
// you at a three-quarter angle, hands on the table: the room people's seated pose drawn by their rig with the
// character's own approved face (room3d-kit/seated.mjs; the Lead, 10 December 2026).
//
//   const room = await createPrivateRoom3d({ canvas, versions, reducedMotion, onLost });
//   await room.update({ pair, self, lighting });     // pair: the two talkers { seat, character }, from the public talk
//   room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
//   room.setReducedMotion(reduced);
//   room.dispose();
//
// Where it draws: only on the two talkers' phones, where the private talk's capsule is drawn today. For anyone else, or
// with no pair, it draws nothing and holds nothing of the pair. What it reads: the two talkers' seats and public
// characters, which of them this phone is, and whether the ship is lit or in Blackout. In the Blackout it draws no one.
// It reads no side, claim, role or team, and it sends nothing. It decides nothing.
//
// No WebGL throws from here, and the app keeps its 2D capsule; a lost context calls onLost. It draws a frame only when
// the view, its size or its light changes.

import * as THREE from 'three';
import { createStage } from '../room3d-kit/stage.mjs';
import { createFigure } from '../room3d-kit/figures.mjs';
import { seatedFacingSvg, SEATED_MEASURES } from '../room3d-kit/seated.mjs';
import { vignette, disposeTree } from '../room3d-kit/paint.mjs';
import { buildPrivateRoom, PRIVATE_PALETTE, PRIVATE_PLACES, PRIVATE_TABLE } from './room.mjs';

export const PRIVATE_ROOM3D_VERSION = 'private-room3d-0.2.0';
/** People are drawn larger than true scale, as in the Jail and the Food room. */
export const PRIVATE_PEOPLE_SCALE = 1.15;
/**
 * The talker's view: its height in degrees; the camera behind their chair's middle and above its seat, aimed at the
 * other's chest, so the table takes about the lower third and the other's head and shoulders sit in the upper middle.
 */
const VIEW = Object.freeze({ fov: 58, back: 0.5, eye: 1.36, aimAt: 1.02 });
/**
 * Where the other sits: drawn so their hands rest on the table's edge (their figure lowered to meet it, which sets the
 * chairs' seat), and stood a little forward of their chair's middle, where the drawing's body is.
 */
const SIT = Object.freeze({ lower: PRIVATE_TABLE.top + 0.012 - SEATED_MEASURES.hands * PRIVATE_PEOPLE_SCALE, forward: 0.16 });
const KEYS = Object.freeze(['pair', 'self', 'lighting']);
const sameSeat = (a, b) => a !== null && a !== undefined && String(a) === String(b);
const seatNumber = seat => (typeof seat === 'number' ? seat : Number(String(seat).match(/\d+$/)?.[0] ?? NaN));

/** A view's input, checked: the pair in chair order (P1 the lower player number), this phone, the light. */
export function checkPrivateView(view) {
  for (const key of Object.keys(view ?? {})) if (!KEYS.includes(key)) throw new TypeError(`The Private Room's view has no ${key}`);
  const lighting = view?.lighting ?? 'lit';
  if (!['lit', 'dark'].includes(lighting)) throw new TypeError('Lighting is lit or dark');
  const pair = view?.pair ?? null;
  if (pair !== null && (!Array.isArray(pair) || pair.length !== 2)) throw new TypeError('The pair is the two talkers, or null');
  const people = pair?.map((p, i) => {
    for (const key of Object.keys(p)) if (!['seat', 'character'].includes(key)) throw new TypeError(`pair[${i}] has no ${key}`);
    return { seat: p.seat, character: p.character };
  }).sort((a, b) => seatNumber(a.seat) - seatNumber(b.seat)) ?? null;
  const self = view?.self ?? null;
  // Anyone but the two talkers: nothing at all (the capsule's own rule).
  if (!people || !people.some(p => sameSeat(p.seat, self))) return { pair: null, self: null, lighting };
  return { pair: { P1: people[0], P2: people[1] }, self, lighting };
}

export async function createPrivateRoom3d({ canvas, versions, reducedMotion = false, onLost = () => {} } = {}) {
  const stage = createStage({ canvas, onLost });
  const room = buildPrivateRoom({ seat: SEATED_MEASURES.seat * PRIVATE_PEOPLE_SCALE + SIT.lower });
  const scene = new THREE.Scene(); scene.add(room.group); scene.background = room.background;
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 0.5, 0.05, 20);
  let view = checkPrivateView({}), mine = null, other = null, figure = null, figureKey = null, dirty = true, last = null, disposed = false;

  /**
   * The camera at this talker's chair: from just behind and above their head (their seated eye, raised to take in the
   * table), looking down across it to the other. The plate's (x, z) is at (-x, z) in the scene (room.mjs).
   */
  function aim() {
    const place = PRIVATE_PLACES[mine], [cx, cz] = place.at, f = place.facing, other = PRIVATE_PLACES[mine === 'P1' ? 'P2' : 'P1'];
    const x = cx - f * VIEW.back;
    camera.position.set(-x, VIEW.eye, cz);
    camera.lookAt(-(other.at[0] - f * SIT.forward), VIEW.aimAt, other.at[1]);
  }

  async function update(next) {
    if (disposed) return;
    view = checkPrivateView(next);
    mine = view.pair ? (sameSeat(view.pair.P1.seat, view.self) ? 'P1' : 'P2') : null;
    other = mine === 'P1' ? 'P2' : mine === 'P2' ? 'P1' : null;
    room.setLighting(view.lighting);
    const wanted = mine && view.lighting === 'lit' ? `${view.pair[other].character}/${other}` : null;
    if (wanted !== figureKey) {
      figure?.group.removeFromParent(); figure?.dispose(); figure = null; figureKey = wanted;
      if (wanted) {
        const place = PRIVATE_PLACES[other], character = view.pair[other].character;
        const made = await createFigure({ character, drawings: { seated: (w, h) => seatedFacingSvg(character, { prefix: `pr-${other}`, width: w, height: h }) },
          scale: PRIVATE_PEOPLE_SCALE, mirror: place.mirror, tint: '#E6E8FF', prefix: `pr-${other}` });
        if (disposed || figureKey !== wanted) { made.dispose(); return; }
        figure = made; figure.show('seated'); figure.shadow.visible = false;
        // The other's figure turned toward this phone's camera, standing forward of their chair's middle (plate x, z).
        figure.group.position.set(-(place.at[0] + place.facing * SIT.forward), SIT.lower, place.at[1]); scene.add(figure.group);
      }
    }
    dirty = true;
  }

  return {
    update,
    render({ width, height, dpr = 1 }) {
      if (disposed) return false;
      const size = `${width}x${height}@${dpr}`;
      if (!dirty && size === last) return false;
      dirty = false; last = size;
      if (!mine) { stage.clear(); return true; }
      aim();
      camera.fov = VIEW.fov;
      figure?.face(camera);
      stage.draw(scene, camera, { width, height, dpr }, (ctx, W, H) => vignette(ctx, W, H, PRIVATE_PALETTE.deep, view.lighting === 'dark' ? 0.7 : 0.45));
      return true;
    },
    /** For tests and the page: this phone's chair, or null where nothing is drawn. */
    get place() { return mine; },
    /** For tests and the page: the other talker, and where they are on the picture (top and foot, 0 to 1 down it). */
    measure() { camera.updateMatrixWorld(); const span = figure?.span(camera); return span ? [{ key: figureKey, span }] : []; },
    setReducedMotion() { /* no motion of its own yet */ },
    dispose() {
      if (disposed) return;
      disposed = true;
      figure?.dispose(); figure = null;
      disposeTree(scene);
      stage.dispose();
    },
  };
}
