// The Private Room in 3D, its Three.js scene: loaded on demand by the entry (private-room3d.mjs) once WebGL is known to
// be there. Who is drawn is view.mjs's; this module paints it.

import * as THREE from 'three';
import { createStage } from '../room3d-kit/stage.mjs';
import { createFigure } from '../room3d-kit/figures.mjs';
import { seatedFacingSvg, SEATED_MEASURES } from '../room3d-kit/seated.mjs';
import { vignette, disposeTree } from '../room3d-kit/paint.mjs';
import { buildPrivateRoom, PRIVATE_PALETTE } from './room.mjs';
import { PRIVATE_PLACES, PRIVATE_TABLE, PRIVATE_PEOPLE_SCALE } from './places.mjs';
import { privateCast } from './view.mjs';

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

export async function createPrivateScene({ canvas, versions, reducedMotion = false, onLost = () => {} } = {}) {
  const stage = createStage({ canvas, onLost });
  const room = buildPrivateRoom({ seat: SEATED_MEASURES.seat * PRIVATE_PEOPLE_SCALE + SIT.lower });
  const scene = new THREE.Scene(); scene.add(room.group); scene.background = room.background;
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 0.5, 0.05, 20);
  let cast = privateCast({}), figure = null, figureKey = null, dirty = true, last = null, disposed = false;

  /**
   * The camera at this talker's chair: from just behind and above their head (their seated eye, raised to take in the
   * table), looking down across it to the other. The plate's (x, z) is at (-x, z) in the scene (room.mjs).
   */
  function aim() {
    const place = PRIVATE_PLACES[cast.place], [cx, cz] = place.at, f = place.facing, other = PRIVATE_PLACES[cast.place === 'P1' ? 'P2' : 'P1'];
    const x = cx - f * VIEW.back;
    camera.position.set(-x, VIEW.eye, cz);
    camera.lookAt(-(other.at[0] - f * SIT.forward), VIEW.aimAt, other.at[1]);
  }

  async function update(next) {
    if (disposed) return;
    // Who is drawn (view.mjs): the other talker across the table, lit; no one in the Blackout; nothing for anyone else.
    cast = privateCast(next);
    room.setLighting(cast.lighting);
    const other = cast.other?.place ?? null;
    const wanted = cast.other ? `${cast.other.character}/${other}` : null;
    if (wanted !== figureKey) {
      figure?.group.removeFromParent(); figure?.dispose(); figure = null; figureKey = wanted;
      if (wanted) {
        const place = PRIVATE_PLACES[other], character = cast.other.character;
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
      if (!cast.place) { stage.clear(); return true; }
      aim();
      camera.fov = VIEW.fov;
      figure?.face(camera);
      stage.draw(scene, camera, { width, height, dpr }, (ctx, W, H) => vignette(ctx, W, H, PRIVATE_PALETTE.deep, cast.lighting === 'dark' ? 0.7 : 0.3));
      return true;
    },
    /** For tests and the page: this phone's chair, or null where nothing is drawn. */
    get place() { return cast.place; },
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
