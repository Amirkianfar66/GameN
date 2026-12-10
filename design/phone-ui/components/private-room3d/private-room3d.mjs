// The Private Room in 3D: Designer's runtime component (design/phone-ui/components/private-room3d).
//
// The private talk's room, painted as the Food room is, seen by one of the two talkers from their own chair at seated
// eye height, across the round table to the other. The other talker is the game's own crew figure, seated as the
// private talk seats them (board-v2-drawing/capsule-figures.mjs).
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
import { sittingPose } from '../../../../apps/game/hosted/board-v2-drawing/capsule-figures.mjs';
import { outfitFor } from '../../../../apps/game/hosted/crew-runtime.mjs';
import { createStage } from '../room3d-kit/stage.mjs';
import { createFigure, eyeOf, seatOf } from '../room3d-kit/figures.mjs';
import { vignette, disposeTree } from '../room3d-kit/paint.mjs';
import { buildPrivateRoom, PRIVATE_PALETTE, PRIVATE_PLACES } from './room.mjs';

export const PRIVATE_ROOM3D_VERSION = 'private-room3d-0.1.0';
/** People are drawn larger than true scale, as in the Jail and the Food room. */
export const PRIVATE_PEOPLE_SCALE = 1.15;
const FOV = 70;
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
  const sit = sittingPose('sit');
  const room = buildPrivateRoom({ seat: seatOf(sit, PRIVATE_PEOPLE_SCALE) - 0.02 });
  const scene = new THREE.Scene(); scene.add(room.group); scene.background = room.background;
  const camera = new THREE.PerspectiveCamera(FOV, 0.5, 0.05, 20);
  let view = checkPrivateView({}), mine = null, other = null, figure = null, figureKey = null, dirty = true, last = null, disposed = false;

  /**
   * The camera at this talker's chair: from just behind and above their head (their seated eye, raised to take in the
   * table), looking down across it to the other. The plate's (x, z) is at (-x, z) in the scene (room.mjs).
   */
  function aim() {
    const place = PRIVATE_PLACES[mine], [cx, cz] = place.at, f = place.facing;
    const eye = eyeOf(sit, PRIVATE_PEOPLE_SCALE) + 0.1, x = cx - f * 0.36, down = (9 * Math.PI) / 180;
    camera.position.set(-x, eye, cz);
    camera.lookAt(-(x + f * 3), eye - Math.tan(down) * 3, cz);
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
        const place = PRIVATE_PLACES[other], made = await createFigure({ character: view.pair[other].character, poses: { sit }, outfit: outfitFor('Private Room'), versions,
          scale: PRIVATE_PEOPLE_SCALE, mirror: place.mirror, tint: '#ECEEFF', prefix: `pr-${other}`, centre: sit.pelvis[0] });
        if (disposed || figureKey !== wanted) { made.dispose(); return; }
        figure = made; figure.show('sit'); figure.shadow.visible = false;
        figure.group.position.set(-place.at[0], 0, place.at[1]); scene.add(figure.group);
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
      figure?.face(camera);
      stage.draw(scene, camera, { width, height, dpr }, (ctx, W, H) => vignette(ctx, W, H, PRIVATE_PALETTE.deep, view.lighting === 'dark' ? 0.7 : 0.45));
      return true;
    },
    /** For tests and the page: this phone's chair, or null where nothing is drawn. */
    get place() { return mine; },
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
