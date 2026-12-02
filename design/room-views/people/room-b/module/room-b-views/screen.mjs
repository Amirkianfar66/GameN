// The wall screen's picture: Room B's own atom diagram (the Lead, 18 November), the screen the room already has in
// the game, with an atom whose orbits turn. It has no readable marks and shows no game fact.
//
// Nothing of the diagram is drawn here. The room scene's own ambient source draws it (atomScreen), held on this page
// as it is in the repository (claude/designer-room-scene at 4955301a), byte for byte. This file only tells it where
// the screen is in a view: the four corners of the screen's black face as the room's picture paints it. The layer is
// laid on that face as the camera sees it (a screen on a side wall is seen aslant), and cut to the plate's own black
// by a mask, so the painted frame and its rivets stay in front.
//
// How it reaches the ambient source: as the skylight does (skylight.mjs). That source draws a screen only for a room
// it lists. For the length of one call this file gives Room B's entry this one screen alone, and puts the entry back
// as it was. In the component the screen stays in that list, and this borrowing goes.
// Room B, all five views: nothing here is in the repository.

import {AMBIENT_ROOMS, SKY_EPOCH, ambientLayer} from '../repo/design/phone-ui/components/room-scene/ambient.mjs';
import {skyStyles} from './skylight.mjs';

/**
 * The diagram's own box, in the ambient scene's units: the atom is 48 units across and 43 high, with a short line
 * of readout above it on the left and one below on the right. The box has the painted screen's proportions, so the
 * atom keeps its shape when the box is laid on the screen's face.
 */
export const SCREEN_BOX = Object.freeze({w: 96, h: 58});

/**
 * The matrix that lays a w by h rectangle on four corners ([top left, top right, bottom right, bottom left]), as a
 * CSS matrix3d: straight lines stay straight, so a screen seen aslant shows its picture aslant.
 */
export function layOn(w, h, [p0, p1, p2, p3]) {
  // The corners of the unit square go to p0..p3: the usual two sums and their differences.
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, hh = (dx1 * sy - sx * dy1) / det;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + hh * p3[0], c = p0[0];
  const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + hh * p3[1], f = p0[1];
  // From the unit square to the rectangle's own px: across by 1 / w, down by 1 / h.
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map(n => (Math.abs(n) < 1e-9 ? '0' : Number(n.toFixed(7)))).join(', ')})`;
}

/**
 * The atom diagram on a view's wall screen. face: the four corners of the screen's black face on this stage, px
 * ([top left, top right, bottom right, bottom left]). mask: {href, left, top, width, height}: the mask of the
 * plate's own black in that face, placed as the plate is.
 * Returns {el, box (the face's box, stage px), face, ready, settle({live, now}), dispose()}. Live, its orbits turn on
 * the ship's one clock; held, it is still. It takes no taps.
 */
export function mountAtomScreen({face, mask, document: doc = globalThis.document}) {
  const xs = face.map(p => p[0]), ys = face.map(p => p[1]);
  const box = [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1, Math.ceil(Math.max(...xs)) + 1, Math.ceil(Math.max(...ys)) + 1];
  const room = AMBIENT_ROOMS['room-b'], was = {...room}, own = room.atoms[0], a = {x: own.x, y: own.y, w: SCREEN_BOX.w, h: SCREEN_BOX.h};
  let svg;
  try {
    // Room B's entry holds this screen alone while the ambient source draws it.
    for (const key of Object.keys(room)) if (key !== 'tone') delete room[key];
    room.atoms = [a];
    svg = ambientLayer('room-b', {tx: 0, ty: 0, k: 1});
  } finally {
    for (const key of Object.keys(room)) delete room[key];
    Object.assign(room, was);
  }
  // The layer shows the diagram's box alone, laid on the face.
  svg.setAttribute('viewBox', `${a.x} ${a.y} ${a.w} ${a.h}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.dataset.rbScreen = 'atom';
  Object.assign(svg.style, {left: '0', top: '0', width: `${a.w}px`, height: `${a.h}px`, zIndex: 'auto', transformOrigin: '0 0', transform: layOn(a.w, a.h, face.map(p => [p[0] - box[0], p[1] - box[1]]))});
  const el = doc.createElement('div');
  el.dataset.rbScreen = '';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:absolute;left:${box[0]}px;top:${box[1]}px;width:${box[2] - box[0]}px;height:${box[3] - box[1]}px;overflow:hidden;pointer-events:none;visibility:hidden`;
  el.append(svg);
  const lay = () => {
    const at = `${(mask.left - box[0]).toFixed(2)}px ${(mask.top - box[1]).toFixed(2)}px`, size = `${mask.width}px ${mask.height}px`;
    for (const prefix of ['-webkit-mask', 'mask']) {
      el.style.setProperty(`${prefix}-image`, `url("${mask.href}")`);
      el.style.setProperty(`${prefix}-repeat`, 'no-repeat');
      el.style.setProperty(`${prefix}-position`, at);
      el.style.setProperty(`${prefix}-size`, size);
    }
    el.style.visibility = 'visible';
  };
  const picture = new Image();
  picture.src = mask.href;
  const ready = Promise.all([skyStyles(doc), picture.decode()]).then(lay);
  return {
    el, box, face, ready,
    /** Live: on the ship's one clock. Otherwise still, at the diagram's start. */
    settle({live = true, now = Date.now()} = {}) {
      for (const anim of svg.getAnimations({subtree: true})) {
        if (live) anim.play(); else anim.pause();
        anim.currentTime = live ? now - SKY_EPOCH : 0;
      }
    },
    dispose() { el.remove(); },
  };
}
