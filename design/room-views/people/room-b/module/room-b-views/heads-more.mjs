// Heads at an angle the crew has no drawing for, beyond the accepted module's (room-b-people/heads.mjs) and the
// owner's choices (heads-chosen.mjs): Mira from the side. A SKETCH: nothing draws it in full, and it is on no page
// but the sketch sheets. (Atlas turned away was a sketch here until the owner chose it on 18 November.)
// It is made the way the accepted heads are; the copied helpers are heads-chosen.mjs's.
// Room B, all five views: nothing here is in the repository.

import {ink} from '../room-b-people/lib.mjs';
import {viewOf, face, ear, atlas} from './heads-chosen.mjs';

const {INK, shade} = ink;
const rad = d => (d * Math.PI) / 180;
const f2 = n => n.toFixed(2);

/** The near eye as a side view draws it (an almond, the iris at its front, the lid's heavy line and lash), the brow, the nostril and the mouth. */
function features(cv, V, clip, {lash = 0.8, brow = 1.9, browColor = INK, down = false, lid = null} = {}) {
  const az = rad(26), k = Math.max(0, Math.min(1, Math.sin(az) * V.sh + Math.cos(az) * V.ch));
  const [cx, cy0] = V.P([7.8, -2, 10.2]);
  // Looking down: the lid lowered over a narrower eye, a little lower on the face.
  const cy = cy0 + (down ? 0.8 : 0);
  const w = Math.max(3.3, 4.6 * k), h = down ? 2.2 : 3.5, iris = Math.max(1.75, w * 0.55);
  const at = (x, y) => `${f2(cx + x * w)} ${f2(cy + y * h)}`;
  const almond = `M${at(-1, 0.2)}C${at(-1, -0.7)} ${at(-0.3, -1)} ${at(0.35, -0.85)}C${at(0.9, -0.7)} ${at(1.25, -0.2)} ${at(1.3, 0.25)}C${at(0.8, 0.75)} ${at(0.1, 1)} ${at(-0.5, 0.9)}C${at(-0.85, 0.8)} ${at(-1, 0.6)} ${at(-1, 0.2)}Z`;
  const white = cv.uid('eye');
  cv.def(`<clipPath id="${white}"><path d="${almond}"/></clipPath>`);
  cv.raw(`<g clip-path="url(#${clip})"><path d="${almond}" fill="#FBF1DF"/>`
    + `<g clip-path="url(#${white})"><ellipse cx="${f2(cx - w + iris + 0.1)}" cy="${f2(cy + 0.1)}" rx="${f2(iris)}" ry="${f2(h * 0.96)}" fill="${INK}"/>`
    + `<circle cx="${f2(cx - w + iris * 0.7)}" cy="${f2(cy - h * 0.45)}" r="${f2(0.5 + 0.25 * k)}" fill="#FBF1DF"/></g>`
    + `<path d="M${at(-1.08, -0.1)}C${at(-1, -0.85)} ${at(-0.3, -1.14)} ${at(0.4, -0.97)}C${at(0.95, -0.82)} ${at(1.3, -0.32)} ${f2(cx + 1.5 * w + lash)} ${f2(cy - lash * 0.5)}" fill="none" stroke="${INK}" stroke-width="${down ? 1.7 : 1.35}" stroke-linecap="round"/>`
    + `<path d="M${at(-0.6, 0.98)}Q${at(0.3, 1.06)} ${at(1.2, 0.42)}" fill="none" stroke="${INK}" stroke-width="0.5" stroke-linecap="round"/>`
    // A live head's lid, shut: the eye covered in the skin's colour and the lashes along its lower edge. A frame shows it for a blink.
    + (lid ? `<g data-rb-lid="" opacity="0"><path d="${almond}" fill="${lid}"/><path d="M${at(-1.05, 0.3)}Q${at(0.1, 1.12)} ${at(1.3, 0.3)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/></g>` : ''));
  const b = [[2.4, -8.3, 13.4], [7.5, -9.6, 11.4], [11.8, -7.6, 6.6]].map(V.P);
  if (b[2][0] - b[0][0] < 7) { b[1] = [b[0][0] + 3.4, b[1][1]]; b[2] = [b[0][0] + 7, b[2][1]]; }
  cv.line(b, {weight: brow, taper: 'end', seed: 11, color: browColor});
  cv.line([[0, 9.9, 13.1], [3, 9.8, 12], [6, 9.5, 10.2]].map(V.P), {weight: 0.95, taper: 'end', seed: 13});
  cv.line([[1.4, 5.5, 14.4], [3, 6.5, 13.2]].map(V.P), {weight: 0.6, seed: 15});
  cv.raw('</g>');
}

// ---------- New: Mira from the side ----------

/**
 * Mira from the side (about 55 to 115 degrees round): her long hair as the approved drawing has it on the side it
 * shows. It is parted high, swept over the temple and behind the ear, and falls full and long behind the neck to the
 * shoulders; a pointed lock lies in front of the ear, and the fringe goes across the forehead to her far side.
 * spec.pitch above 8: looking down, the lid lowered.
 */
function mira(cv, c, turn, spec = {}) {
  const V = viewOf(turn), {P} = V;
  const down = (spec.pitch ?? 0) > 8;
  const dark = shade(c.hair, 0.42);
  // The hair behind everything: over the skull, down the back of the head and long behind the neck, flaring at its ends.
  cv.form([[0, -17.4, 10.6], [0, -23.6, 9.4], [0, -28.2, 4.4], [0, -30.2, -3.6], [0, -28.8, -12.5], [0, -23.4, -20.6], [0, -14, -25.6], [0, -3, -27.2], [0, 7, -26.4], [0, 16, -25.2],
    [0, 25, -26.4], [0, 32.5, -29.4], [0, 38.6, -27.6], [0, 39.4, -21.4], [3, 35, -15.8], [5, 28, -11.6], [7, 20.5, -9.6], [9, 13.4, -9.4], [11.6, 7.6, -9.2], [13.2, 0, -6.4],
    [13.4, -6, -2.4], [11.6, -12, 1.8], [7, -16.4, 6.4]].map(P), c.hair, {weight: 1.8, depth: 4, seed: 73, tension: 0.7, wobble: 0.45, rim: false, edge: true});
  // Its darker underside behind the neck, as the approved drawing has it.
  cv.form([[5, 13.6, -9.6], [3.5, 21, -10.4], [2, 29, -13.2], [1, 35.4, -17.4], [0, 38.2, -22.6], [0, 33, -21], [1, 25.5, -16.6], [2.5, 18, -13.6]].map(P), dark, {weight: 0, depth: 0, seed: 75, tension: 0.7, rim: false, grain: false, hatch: false});
  for (const strand of [[[0, -25.5, -4], [0, -22, -15], [0, -12, -22.5]], [[0, -8, -23.6], [0, 6, -23], [0, 20, -22.4], [0, 31, -25.6]], [[2, -2, -17], [2, 12, -18], [1, 26, -19.4]], [[4, 2, -12.4], [4, 14, -13.4], [3, 24, -14.6]], [[0, -27.6, 2], [0, -26.4, -8]]]) {
    cv.line(strand.map(P), {weight: 0.85, color: c.hairLight, opacity: 0.85, seed: 77});
  }
  const clip = face(cv, c, V, {nose: 16.3});
  features(cv, V, clip, {lash: 1.5, brow: 2.3, browColor: dark, down, lid: spec.live ? c.skin : null});
  // The fringe, across the forehead to her far side: from the parting down to a point over the far brow.
  cv.form([[1.5, -20.6, 9.2], [-1.5, -18.2, 12.4], [-4, -13.6, 14.6], [-5, -9.4, 15.4], [-3, -12.4, 13.6], [0, -15.8, 12.2], [2.6, -18.6, 10.4]].map(P), c.hair, {weight: 1.2, depth: 0.8, seed: 157, tension: 0.6, rim: false, step: 0.9});
  // The sweep from the parting over the temple and back behind the ear, and its pointed lock in front of the ear.
  cv.form([[1, -21.6, 8.4], [6, -19.6, 10.4], [10, -15, 9.8], [12.6, -9.6, 7.4], [13.6, -4, 4.4], [13.9, 2, 1.6], [13.7, 8.6, -0.6], [14, 2.6, -2.6], [14.2, -3, -4.6],
    [14.4, -1, -9], [14.2, 6, -11.4], [13.2, 11.4, -11.2], [13.6, 4, -13.6], [13.4, -5, -13], [12.4, -13, -9], [9.4, -20, -4], [5, -23.6, 2]].map(P), c.hair, {weight: 1.3, depth: 1.4, seed: 155, tension: 0.8, rim: false, step: 1});
  for (const strand of [[[3, -21.4, 6.4], [9.4, -16, 6.6], [13, -8, 3], [13.8, 0, 0.4]], [[6, -21.6, 0], [11.6, -14, -4], [13.8, -5, -8]], [[9, -19, -6], [13, -9, -11]]]) {
    cv.line(strand.map(P), {weight: 0.8, color: c.hairLight, opacity: 0.85, seed: 27});
  }
  ear(cv, c, V, {pearl: false});
}

/** The sketched heads, by character id, with the chosen one beside them: for the sketch sheets' tools. */
export const SKETCHED_HEADS = Object.freeze({c8: mira, c4: atlas});
