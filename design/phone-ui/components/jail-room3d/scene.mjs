// The Jail in 3D, its Three.js scene: loaded on demand by the entry (jail-room3d.mjs) once WebGL is known to be there.
// What is drawn, and from where, is view.mjs's; this module paints it.

import * as THREE from 'three';
import { skeletonOf } from '../../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { outfitFor } from '../../../../apps/game/hosted/crew-runtime.mjs';
import { createStage } from '../room3d-kit/stage.mjs';
import { createFigure, eyeOf } from '../room3d-kit/figures.mjs';
import { vignette, disposeTree } from '../room3d-kit/paint.mjs';
import { buildJail, JAIL_PALETTE } from './room.mjs';
import { JAIL_PLACES, JAIL_SET_VIEW, JAIL_SIZE, JAIL_PEOPLE_SCALE } from './places.mjs';
import { jailCast } from './view.mjs';

/**
 * A place's view: its height in degrees (narrower than the open front's, so the people across the cell fill more of
 * it), how far behind the head the camera stands, and the height it is aimed at where the others are (the middle of a
 * standing person, so there is less bare floor and ceiling). The open front's view is JAIL_SET_VIEW's.
 */
const PLACE_VIEW = Object.freeze({ fov: 58, back: 0.35, aimAt: 1.1, aimDistance: 4 });
const toRad = d => (d * Math.PI) / 180;

export async function createJailScene({ canvas, versions, reducedMotion = false, onLost = () => {} } = {}) {
  const stage = createStage({ canvas, onLost });
  const scene = new THREE.Scene(), jail = buildJail();
  scene.add(jail.group); scene.background = jail.background;
  const camera = new THREE.PerspectiveCamera(PLACE_VIEW.fov, 0.5, 0.05, 30);
  const figures = new Map();            // character/pose → a figure, kept while its person is there
  let shown = [];                       // the figures in the room now
  let cast = jailCast({}), dirty = true, last = null, disposed = false;

  /** The camera at this phone's place: behind its head by a little, at its pose's eye height, looking along its view. */
  function aim() {
    const place = cast.place === 'set' ? null : JAIL_PLACES[cast.place];
    const at = place ? place.at : JAIL_SET_VIEW.at, look = toRad(place ? place.look : JAIL_SET_VIEW.look);
    // A place's eye is its pose's at true size: the people round it are drawn larger, and seen a little from below.
    const eye = place ? eyeOf(skeletonOf(place.pose)) + 0.05 : JAIL_SET_VIEW.eye;
    const dir = [Math.cos(look), Math.sin(look)], back = place ? PLACE_VIEW.back : 0;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    // Kept off the walls, and well off the back wall, so that a place by it does not see the wall edge-on.
    const x = clamp(at[0] - dir[0] * back, -JAIL_SIZE.W / 2 + 0.12, JAIL_SIZE.W / 2 - 0.12), z = clamp(at[1] - dir[1] * back, 0.05, JAIL_SIZE.D - (place ? 0.8 : 0.12));
    const ahead = place ? PLACE_VIEW.aimDistance : 4, aimY = place ? PLACE_VIEW.aimAt : eye - Math.tan(toRad(JAIL_SET_VIEW.down)) * 4;
    // The plate's (x, z) is at (-x, z) in the scene (room.mjs).
    camera.position.set(-x, eye, z);
    camera.lookAt(-(x + dir[0] * ahead), aimY, z + dir[1] * ahead);
    return place;
  }
  /** The figure of a character in a pose, drawn once and kept. */
  async function figureOf(character, gesture) {
    const key = `${character}/${gesture}`;
    if (!figures.has(key)) {
      const promise = createFigure({ character, poses: { [gesture]: skeletonOf(gesture) }, outfit: outfitFor('Jail'), versions, scale: JAIL_PEOPLE_SCALE, tint: '#FFE4DC', prefix: `jl-${character}` }).then(f => { f.show(gesture); promise.done = f; return f; });
      figures.set(key, promise);
    }
    return figures.get(key);
  }

  async function update(next) {
    if (disposed) return;
    // Who is drawn, and from where (view.mjs): everyone else at a place in the lit room but anyone eliminated; no one
    // in the Blackout.
    cast = jailCast(next);
    aim();
    jail.setLighting(cast.lighting);
    const wanted = new Map();
    for (const p of cast.drawn) wanted.set(`${p.character}/${p.gesture}`, { p, place: JAIL_PLACES[p.slot], gesture: p.gesture });
    const loaded = await Promise.all([...wanted.values()].map(async w => ({ ...w, figure: await figureOf(w.p.character, w.gesture) })));
    if (disposed) return;
    for (const [key, promise] of figures) {
      const f = await promise;
      if (!wanted.has(key)) { f.group.removeFromParent(); f.dispose(); figures.delete(key); }
    }
    // A person stands at their place; someone on the bench is drawn just in front of its edge, so they sit on it: the
    // lap on the seat, the shins and boots in front of it on the floor.
    for (const { place, figure } of loaded) {
      const [px, pz] = place.sits ?? place.at;
      figure.group.position.set(-px, 0, pz);
      if (!figure.group.parent) scene.add(figure.group);
    }
    shown = loaded.map(l => l.figure);
    dirty = true;
  }

  return {
    update,
    render({ width, height, dpr = 1 }) {
      if (disposed) return false;
      const size = `${width}x${height}@${dpr}`;
      if (!dirty && size === last) return false;
      const place = aim();
      camera.fov = place ? PLACE_VIEW.fov : (2 * Math.atan(Math.tan(toRad(JAIL_SET_VIEW.across / 2)) / (width / height)) * 180) / Math.PI;
      // Each person's drawing turns to face this phone's camera (about the vertical only).
      for (const f of shown) f.face(camera);
      stage.draw(scene, camera, { width, height, dpr }, (ctx, W, H) => vignette(ctx, W, H, JAIL_PALETTE.deep, cast.lighting === 'dark' ? 0.7 : 0.45));
      dirty = false; last = size;
      return true;
    },
    /** For review: what the room holds and drew (stage.mjs cost). */
    get cost() { return stage.cost(scene); },
    /** For tests and the page: the place this phone sees from ('set' for the open front). */
    get place() { return cast.place; },
    /** For tests and the page: each person drawn, and where they are on the picture (top and foot, 0 to 1 down it). */
    measure() {
      camera.updateMatrixWorld();
      return [...figures.entries()].filter(([, p]) => p.done && p.done.group.parent).map(([key, p]) => ({ key, span: p.done.span(camera) })).filter(m => m.span);
    },
    setReducedMotion() { /* the Jail has no motion of its own yet: nothing to reduce */ },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const promise of figures.values()) promise.then(f => f.dispose());
      figures.clear();
      disposeTree(scene);
      stage.dispose();
    },
  };
}
