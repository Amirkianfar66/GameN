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
import { partnerMotion, partnerMoves, PARTNER_FRAMES } from './motion.mjs';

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

/**
 * seed: the partner's motion's seed (motion.mjs), chosen on this phone at random when not given. clock: for review
 * captures only, a function giving the time in milliseconds; with it the room does not wake itself, and its host
 * draws each moment.
 */
export async function createPrivateScene({ canvas, versions, reducedMotion = false, onLost = () => {}, seed = null, clock = null } = {}) {
  const stage = createStage({ canvas, onLost });
  const doc = canvas.ownerDocument ?? globalThis.document, win = doc?.defaultView ?? globalThis;
  const now = clock ?? (() => win.performance.now()), wakes = !clock;
  const ownSeed = (seed ?? win.crypto?.getRandomValues?.(new Uint32Array(1))[0] ?? Math.floor(Math.random() * 0x100000000)) >>> 0;
  let reduced = reducedMotion === true, motion = partnerMotion(reduced ? { reduced } : { seed: ownSeed });
  let shownAt = 0, frame = null, size = null, timer = null, request = null, draws = 0;
  const room = buildPrivateRoom({ seat: SEATED_MEASURES.seat * PRIVATE_PEOPLE_SCALE + SIT.lower });
  const scene = new THREE.Scene(); scene.add(room.group); scene.background = room.background;
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 0.5, 0.05, 20);
  let cast = privateCast({}), figure = null, figureKey = null, dirty = true, last = null, disposed = false;

  /** No wake pending. */
  function stop() {
    if (timer !== null) win.clearTimeout(timer);
    if (request !== null) win.cancelAnimationFrame?.(request);
    timer = request = null;
  }
  /**
   * The next wake: when the partner's drawing next changes, on the frame after. None while nothing moves (no partner,
   * the Blackout, reduced motion), while the page is hidden, before the host has drawn once, or with a host's clock.
   */
  function schedule(next) {
    stop();
    if (!wakes || !figure || !size || !partnerMoves(cast, reduced) || !Number.isFinite(next) || doc?.visibilityState === 'hidden') return;
    timer = win.setTimeout(() => {
      timer = null;
      request = (win.requestAnimationFrame ?? (f => win.setTimeout(f, 0)))(() => { request = null; if (!disposed) paint(); });
    }, Math.max(0, next - 8));
  }
  const onVisibility = () => { if (doc.visibilityState === 'hidden') stop(); else if (size && !disposed) paint(); };
  doc?.addEventListener?.('visibilitychange', onVisibility);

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
      figure?.group.removeFromParent(); figure?.dispose(); figure = null; frame = null; figureKey = wanted; stop();
      if (wanted) {
        const place = PRIVATE_PLACES[other], character = cast.other.character;
        // Every drawing the partner's motion shows (motion.mjs), made once at load.
        const drawings = Object.fromEntries(Object.entries(PARTNER_FRAMES).map(([key, f]) => [key, (w, h) => seatedFacingSvg(character, { ...f, prefix: `pr-${other}-${key}`, width: w, height: h })]));
        const made = await createFigure({ character, drawings, scale: PRIVATE_PEOPLE_SCALE, mirror: place.mirror, tint: '#E6E8FF', prefix: `pr-${other}` });
        if (disposed || figureKey !== wanted) { made.dispose(); return; }
        figure = made; frame = 'you'; figure.show(frame); figure.shadow.visible = false; shownAt = now();
        // The other's figure turned toward this phone's camera, standing forward of their chair's middle (plate x, z).
        figure.group.position.set(-(place.at[0] + place.facing * SIT.forward), SIT.lower, place.at[1]); scene.add(figure.group);
      }
    }
    dirty = true;
  }

  /**
   * A frame, if anything has changed: the view, the size, the light, or the partner's drawing at this moment. Then the
   * next wake, if the partner is moving.
   */
  function paint() {
    let next = Infinity;
    if (figure) {
      const m = motion.at(now() - shownAt);
      next = m.next;
      if (m.frame !== frame) { frame = m.frame; figure.show(frame); dirty = true; }
    }
    schedule(next);
    const key = `${size.width}x${size.height}@${size.dpr}`;
    if (!dirty && key === last) return false;
    dirty = false; last = key;
    if (!cast.place) { stage.clear(); return true; }
    aim();
    camera.fov = VIEW.fov;
    figure?.face(camera);
    stage.draw(scene, camera, size, (ctx, W, H) => vignette(ctx, W, H, PRIVATE_PALETTE.deep, cast.lighting === 'dark' ? 0.7 : 0.3));
    draws += 1;
    return true;
  }

  return {
    update,
    /** Draws only when something changed; returns whether it drew. The room then wakes itself while the partner turns. */
    render({ width, height, dpr = 1 }) {
      if (disposed) return false;
      size = { width, height, dpr };
      return paint();
    },
    /** For review: what the room holds and drew (stage.mjs cost). */
    get cost() { return stage.cost(scene); },
    /** For tests and the page: this phone's chair, or null where nothing is drawn. */
    get place() { return cast.place; },
    /** For tests and the page: the other talker, and where they are on the picture (top and foot, 0 to 1 down it). */
    measure() { camera.updateMatrixWorld(); const span = figure?.span(camera); return span ? [{ key: figureKey, span }] : []; },
    /** For tests and the page: the partner's drawing now, and how many frames have been drawn. */
    get motion() { return Object.freeze({ frame, reduced, draws }); },
    /** Reduced motion: the partner holds still, looking at you. Without it, the partner moves again from now. */
    setReducedMotion(next) {
      reduced = next === true;
      motion = partnerMotion(reduced ? { reduced } : { seed: ownSeed });
      shownAt = now();
      if (size && !disposed) paint();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop(); doc?.removeEventListener?.('visibilitychange', onVisibility);
      figure?.dispose(); figure = null;
      disposeTree(scene);
      stage.dispose();
    },
  };
}
