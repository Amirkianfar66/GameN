// The Jail in 3D: Designer's runtime component (design/phone-ui/components/jail-room3d).
//
// One phone's view of the Jail, painted as the Food room is, from that player's own place at eye level. The people in
// it are the game's own crew figures in the prisoner's banded suit, each at their place in that place's pose.
//
//   const room = await createJailRoom3d({ canvas, versions, reducedMotion, onLost });
//   await room.update({ people, self, lighting });   // this phone's public view of the Jail
//   room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
//   room.setReducedMotion(reduced);
//   room.dispose();                                  // frees the GPU's memory; the canvas is left empty
//
// What it reads: who is in the Jail and their public characters and health, each with their place (people: { seat,
// character, slot, health }, as the room scene is given them), which of them is this phone (self), and whether the room
// is lit or in Blackout (lighting: 'lit' | 'dark'). In the Blackout it draws no one: the dark view withholds who is
// there. It reads no role, team, offer or anything private, and it sends nothing. It decides nothing.
//
// It draws into the given 2D canvas with its own WebGL renderer. No WebGL throws from here, and the app keeps its 2D
// room; a lost context calls onLost. It draws a frame only when the view, its size or its light changes, so it costs
// nothing while it shows the same thing and nothing while the page is hidden.

import * as THREE from 'three';
import { skeletonOf, INJURED } from '../../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { outfitFor } from '../../../../apps/game/hosted/crew-runtime.mjs';
import { createStage } from '../room3d-kit/stage.mjs';
import { createFigure, eyeOf } from '../room3d-kit/figures.mjs';
import { vignette, disposeTree } from '../room3d-kit/paint.mjs';
import { buildJail, JAIL_PALETTE, JAIL_PLACES, JAIL_SET_VIEW, JAIL_SIZE } from './room.mjs';

export const JAIL_ROOM3D_VERSION = 'jail-room3d-0.2.0';
/** People are drawn larger than true scale, so that they read on a phone (the Lead, 10 December: up to 1.5). */
export const JAIL_PEOPLE_SCALE = 1.3;
/**
 * A place's view: its height in degrees (narrower than the open front's, so the people across the cell fill more of
 * it), how far behind the head the camera stands, and the height it is aimed at where the others are (the middle of a
 * standing person, so there is less bare floor and ceiling). The open front's view keeps the plate's 70 degrees across.
 */
const PLACE_VIEW = Object.freeze({ fov: 58, back: 0.35, aimAt: 1.1, aimDistance: 4 });
const KEYS = Object.freeze(['people', 'self', 'lighting']);
const PERSON_KEYS = Object.freeze(['seat', 'character', 'slot', 'health']);

const sameSeat = (a, b) => a !== null && a !== undefined && String(a) === String(b);
const toRad = d => (d * Math.PI) / 180;

/** A view's input, checked: only the keys it knows, and of each person only their public facts. */
export function checkJailView(view) {
  for (const key of Object.keys(view ?? {})) if (!KEYS.includes(key)) throw new TypeError(`The Jail's view has no ${key}`);
  const lighting = view?.lighting ?? 'lit';
  if (!['lit', 'dark'].includes(lighting)) throw new TypeError('Lighting is lit or dark');
  const people = (view?.people ?? []).map((p, i) => {
    for (const key of Object.keys(p)) if (!PERSON_KEYS.includes(key)) throw new TypeError(`people[${i}] has no ${key}`);
    return { seat: p.seat, character: p.character, slot: p.slot ?? null, health: p.health ?? 'Healthy' };
  });
  return { people, self: view?.self ?? null, lighting };
}

export async function createJailRoom3d({ canvas, versions, reducedMotion = false, onLost = () => {} } = {}) {
  const stage = createStage({ canvas, onLost });
  const scene = new THREE.Scene(), jail = buildJail();
  scene.add(jail.group); scene.background = jail.background;
  const camera = new THREE.PerspectiveCamera(PLACE_VIEW.fov, 0.5, 0.05, 30);
  const figures = new Map();            // character/pose → a figure, kept while its person is there
  let shown = [];                       // the figures in the room now
  let view = checkJailView({}), placeKey = null, dirty = true, last = null, disposed = false;

  /** The camera at a place: behind its head by a little, at its pose's eye height, looking along its view. */
  function aim() {
    const self = view.people.find(p => sameSeat(p.seat, view.self));
    const place = self && JAIL_PLACES[self.slot] ? JAIL_PLACES[self.slot] : null;
    placeKey = place ? self.slot : 'set';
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
    view = checkJailView(next);
    aim();
    jail.setLighting(view.lighting);
    // Who is drawn: everyone at a place in the lit room, but this phone's own player and anyone eliminated.
    const present = view.lighting === 'dark' ? [] : view.people.filter(p => !sameSeat(p.seat, view.self) && JAIL_PLACES[p.slot] && p.health !== 'Eliminated');
    const wanted = new Map();
    for (const p of present) {
      const place = JAIL_PLACES[p.slot], gesture = p.health === 'Injured' ? `${place.pose}${INJURED}` : place.pose;
      wanted.set(`${p.character}/${gesture}`, { p, place, gesture });
    }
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
      stage.draw(scene, camera, { width, height, dpr }, (ctx, W, H) => vignette(ctx, W, H, JAIL_PALETTE.deep, view.lighting === 'dark' ? 0.7 : 0.45));
      dirty = false; last = size;
      return true;
    },
    /** For tests and the page: the place this phone sees from ('set' for the open front). */
    get place() { return placeKey; },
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
