// Runtime source of the phone room view's framing (design/phone-ui/components/room-scene), taken from
// the pack's design/phone-ui/prototype/art.mjs on 15 November 2026. At zoom 1 it gives exactly what the
// pack's gives: that file is pinned by the frozen Food release, so it stays as it is, and the room
// scene's test checks that the two agree. 0.3.0 adds the owner's wider zoom. It uses only the game's
// own place tables and rig, already in the hosted graph.

import { slotsOf } from '../../../../apps/game/hosted/board-v2-drawing/slots-four.mjs';
import { pressSide } from '../../../../apps/game/hosted/board-v2-drawing/fit-four.mjs';
import { PRESS, slotGeometry } from '../../../../apps/game/hosted/scene-drawing/frame.mjs';
import { FRAME } from '../../../../apps/game/hosted/scene-drawing/body.mjs';
import { INJURED } from '../../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { FIGURE_EXTENTS, FIGURE_MOTION_REACH } from './figure-extents.mjs';

const [ax, ay] = FRAME.anchor;
export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
/** clamp(), except that a picture smaller than the panel (lo above hi) is centred in it. */
const within = (value, lo, hi) => (lo <= hi ? clamp(value, lo, hi) : (lo + hi) / 2);

/** How far inside the view's side edges a person's press point is kept, in CSS pixels. */
export const EDGE_CLEAR = 48;
/** How far inside the view's edges every present figure's painted outline is kept, in CSS pixels. */
export const FIGURE_CLEAR = 4;
/**
 * The least margin kept round a gesture's measured outline (figure-extents.mjs), in frame units, for
 * the crew's own motion while a figure stands, sits or lies in its place: the head's idle drift and
 * tilt and the hanging hair's swing (crew-drawing/motion.mjs), across and above; its feet do not
 * move. Where a gesture's measured motion reaches further (FIGURE_MOTION_REACH: Mira's or Echo's
 * hair swinging past the pillow of the Jail's cot), that reach is the margin on that side.
 */
export const MOTION_ALLOWANCE = Object.freeze({ x: 8, top: 6, bottom: 0 });

/**
 * A place's painted outline in scene units, [x0, y0, x1, y1]: what its occupant is drawn as there,
 * from the measured extents, with the motion's margin (MOTION_ALLOWANCE, or the gesture's measured
 * reach where it is further), mirrored with the place, and held to the picture's own box (nothing
 * past it can be framed). Standing (sitting, lying) and Injured count as
 * one outline, so an injury never moves the camera; an Eliminated occupant (slot.eliminated) is its
 * place's down pose, which the lit room shows.
 */
export function paintedExtent(slot) {
  const drawn = slot.eliminated && slot.down ? [slot.down] : [slot.gesture, `${slot.gesture}${INJURED}`];
  const boxes = drawn.map(gesture => {
    const box = FIGURE_EXTENTS[gesture];
    if (!box) throw new Error(`No measured extent for ${gesture} (design/tools/phone-ui-figure-extents.mjs)`);
    // A gesture gone still (an Eliminated down pose, +still) does not move: it keeps the allowance alone.
    const [l, t, r, b] = FIGURE_MOTION_REACH[gesture] ?? [0, 0, 0, 0];
    return [box[0] - Math.max(MOTION_ALLOWANCE.x, l), box[1] - Math.max(MOTION_ALLOWANCE.top, t),
      box[2] + Math.max(MOTION_ALLOWANCE.x, r), box[3] + Math.max(MOTION_ALLOWANCE.bottom, b)];
  });
  const fx0 = Math.min(...boxes.map(b => b[0])), fx1 = Math.max(...boxes.map(b => b[2]));
  const fy0 = Math.min(...boxes.map(b => b[1])), fy1 = Math.max(...boxes.map(b => b[3]));
  const s = slot.scale, [x, y] = slot.at;
  const a = x + (fx0 - ax) * s, b = x + (fx1 - ax) * s;
  const [x0, x1] = slot.mirror ? [2 * x - b, 2 * x - a] : [a, b];
  return [Math.max(0, x0), Math.max(0, y + (fy0 - ay) * s), Math.min(1024, x1), Math.min(768, y + (fy1 - ay) * s)];
}

/**
 * The phone room view's framing, for a tall panel (the space between the top bar and the tabs).
 * The game's frameScene() spreads the bay its places are in across the panel's width, which on a
 * portrait phone zooms a landscape room far in and cuts people off at the sides. This uses the
 * smallest scale that still fills the panel with the picture (its inner box), so as much of the
 * room shows as fits without empty bands. Across, it holds the bay's centre, as the game does, and
 * moves only as far as it must to keep everyone present EDGE_CLEAR inside the sides; when they
 * span more than the view, it centres on them. Vertically it keeps frameScene()'s band, from the
 * back row's heads to the front row's press areas under the caption.
 *
 * The owner's decision of 11 November 2026 (T1): nobody present is cut off. Each present figure's
 * whole painted outline (paintedExtent: its measured pixels and the motion's margin) stays at
 * least FIGURE_CLEAR inside the view, and each press area whole; when they cannot, the view zooms
 * out just far enough, and the bands that leaves are the cost. Frontend and Integration found that
 * press areas alone are not enough (#222: A3's reach at the floor hatch was cut in a full Room A).
 * Up and down, the band runs from the top of the back row's outlines to the bottom of the front
 * row's outlines and press areas, over every place, so it does not depend on who is present; it
 * may show the picture's own border (its box past the inner box) where an outline reaches it. The
 * framing depends only on who the lit room already shows, and the game holds it still from
 * lights-out to lights-on (phone-ui.md, the Blackout).
 *
 * Wider (zoom below 1): the owner's "a fifth wider" (11 November 2026, zoom 0.8, with the approved room
 * pictures; room-extension.mjs) takes the filled view's scale times zoom, unless the people present
 * already zoomed it out further, and keeps the rest: everyone whole, every press area whole and clear of
 * the sides. Up and down it may then show `reach` scene units past the picture, where the room's
 * extension continues it. This is ship life's framing (#230, design/ship-life/framing.mjs roomFrame)
 * without its activities and food capsules, which the game does not draw. At zoom 1 nothing changes.
 */
export function phoneFrame(scene, { width, height, cap = 44, pad = 6 }, present = [], { zoom = 1, reach = 0 } = {}) {
  const [ix0, iy0, ix1, iy1] = scene.inner ?? [0, 0, 1024, 768];
  const fill = Math.max(width / (ix1 - ix0), height / (iy1 - iy0));
  let k = fill;
  let cx = (scene.focus[0] + scene.focus[2]) / 2;
  const xs = present.map(slot => slot.pressAt[0]);
  const outlines = present.map(paintedExtent);
  const fx0 = Math.min(...outlines.map(o => o[0])), fx1 = Math.max(...outlines.map(o => o[2]));
  if (present.length) {
    const span = Math.max(...xs) - Math.min(...xs);
    if (span > 0 && span * k + PRESS > width) k = (width - PRESS) / span;
    if ((fx1 - fx0) * k + 2 * FIGURE_CLEAR > width) k = (width - 2 * FIGURE_CLEAR) / (fx1 - fx0);
  }
  // Up and down: every place's outline and press area, whoever is present.
  const geometry = scene.slots.map(slot => ({ g: slotGeometry(slot), o: paintedExtent(slot) }));
  const top = Math.min(...geometry.map(({ g, o }) => Math.min(g.headTop, o[1])));
  const band = kk => Math.max(...geometry.map(({ g, o }) => Math.max(g.press[1] + PRESS / 2 / kk, o[3]))) - top;
  // What the band may never exceed: the panel below FIGURE_CLEAR and above its foot.
  const room = height - pad - FIGURE_CLEAR;
  for (let i = 0; i < 4 && band(k) * k > room; i += 1) k = (room - PRESS / 2) / (band(k) - PRESS / 2 / k);
  // Wider: the filled view's scale times zoom, unless the people already zoomed it out further.
  if (zoom < 1) k = Math.min(k, fill * zoom);
  if (present.length) {
    const half = width / (2 * k);
    const lo = Math.max(Math.max(...xs) + EDGE_CLEAR / k, fx1 + FIGURE_CLEAR / k) - half;
    const hi = Math.min(Math.min(...xs) - EDGE_CLEAR / k, fx0 - FIGURE_CLEAR / k) + half;
    if (lo <= hi) cx = clamp(cx, lo, hi);
    else {
      // Press points that cannot all keep EDGE_CLEAR: the outlines stay whole, centred between them.
      const flo = fx1 + FIGURE_CLEAR / k - half, fhi = fx0 - FIGURE_CLEAR / k + half;
      cx = flo <= fhi ? clamp((Math.min(...xs) + Math.max(...xs)) / 2, flo, fhi) : (fx0 + fx1) / 2;
    }
  }
  // Across, the picture's inner box covers the view, unless an outline needs the picture's own border.
  const [bx0, bx1] = present.length ? [Math.min(ix0, fx0 - FIGURE_CLEAR / k), Math.max(ix1, fx1 + FIGURE_CLEAR / k)] : [ix0, ix1];
  const tx = within(width / 2 - cx * k, width - Math.min(1024, bx1) * k, -Math.max(0, bx0) * k);
  const bottom = top + band(k);
  const avail = height - cap - pad;
  const ty = (bottom - top) * k > avail ? height - pad - bottom * k : cap + (avail - (bottom - top) * k) / 2 - top * k;
  // Held inside the picture (its border where an outline reaches it); a wider view inside the picture
  // and its extension.
  const [by0, by1] = zoom < 1 ? [-reach, 768 + reach] : [Math.max(0, Math.min(iy0, top - FIGURE_CLEAR / k)), Math.min(768, Math.max(iy1, bottom))];
  return { k, tx, ty: within(ty, height - by1 * k, -by0 * k) };
}

/** How far a press square keeps from the shell's overlays, in CSS pixels (0.6.0). */
export const OVERLAY_CLEAR = 4;

/**
 * The shell's overlays, and the press squares (0.6.0). The shell lays its own boxes over the room: a
 * choice's bar across the top, the "Other rooms · n" chip at the foot. A press square under one could not
 * be tapped, so it steps clear: the least distance, to OVERLAY_CLEAR from every overlay, still on its own
 * place (its centre inside the place's painted outline, standing or down) and inside the panel, as
 * pressRects() keeps it. Where no such step exists the square stays and is marked `covered`, for Frontend
 * to offer the choice another way (the board's List). A square no overlay meets is the same object.
 * The frame never moves for an overlay: an overlay comes and goes with a choice, and the room (T1) holds
 * its frame while the people it shows stay; only the squares under an overlay step, and step back when it
 * goes. Deterministic: the nearest step, then the higher, then the further left.
 */
export function clearOfOverlays(rects, overlays, { room, roster, frame, bounds }) {
  if (!overlays.length) return rects;
  const slots = new Map(slotsOf(room, roster).map(slot => [slot.id, slot]));
  return rects.map(r => {
    const s = r.side, c = OVERLAY_CLEAR;
    const meets = (left, top) => overlays.some(o => left < o.left + o.width + c && o.left < left + s + c && top < o.top + o.height + c && o.top < top + s + c);
    if (!meets(r.left, r.top)) return r;
    // The place's own outline: given with the square (a painted view's, 0.7.0), or its painted extent in the room's drawing.
    let x0, y0, x1, y1;
    if (r.outline) [x0, y0, x1, y1] = r.outline;
    else {
      const slot = slots.get(r.id);
      const outlines = [paintedExtent({ ...slot, eliminated: false }), ...(slot.down ? [paintedExtent({ ...slot, eliminated: true })] : [])];
      [x0, y0] = [Math.min(...outlines.map(o => o[0])), Math.min(...outlines.map(o => o[1]))].map((v, i) => (i ? frame.ty : frame.tx) + v * frame.k);
      [x1, y1] = [Math.max(...outlines.map(o => o[2])), Math.max(...outlines.map(o => o[3]))].map((v, i) => (i ? frame.ty : frame.tx) + v * frame.k);
    }
    const tops = [r.top, ...overlays.flatMap(o => [o.top - c - s, o.top + o.height + c])];
    const lefts = [r.left, ...overlays.flatMap(o => [o.left - c - s, o.left + o.width + c])];
    let best = null;
    for (const top of tops) for (const left of lefts) {
      if (left < bounds.left || top < bounds.top || left + s > bounds.right || top + s > bounds.bottom) continue;
      const cx = left + s / 2, cy = top + s / 2;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1 || meets(left, top)) continue;
      const d = Math.hypot(left - r.left, top - r.top);
      if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && (top < best.top || (top === best.top && left < best.left)))) best = { d, left, top };
    }
    return best ? { ...r, left: best.left, top: best.top, stepped: true } : { ...r, covered: true };
  });
}

/** Each place's press area in a panel framed by `frame`: fit-four's slotRects(), for any framing. */
export function pressRects(room, roster, panel, frame) {
  const at = ([x, y]) => [frame.tx + x * frame.k, frame.ty + y * frame.k];
  return slotsOf(room, roster).map(slot => {
    const side = pressSide(slot.scale * frame.k);
    const [px, py] = at(slot.pressAt);
    const left = Math.min(panel.width - side, Math.max(0, px - side / 2));
    const top = Math.min(panel.height - panel.pad - side, Math.max(panel.cap, py - side / 2));
    return { id: slot.id, left, top, side, press: [px, py], frame };
  });
}
