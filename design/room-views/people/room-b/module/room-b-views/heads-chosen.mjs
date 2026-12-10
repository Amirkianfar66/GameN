// Heads the owner has chosen beyond the accepted module's (room-b-people/heads.mjs).
//
// Atlas turned away, the "lost profile": the owner's choice of 18 November 2026 ("Turned heads for both", on the
// sheet 1795013521-ea53, relayed by the Lead), for the drawings in which a walker is seen from about 100 to 118
// degrees round. Nearer the front the approved face stays; farther round, the crew's back view.
//
// It is made the way the accepted heads are: every point held in three dimensions (X to the person's right, y down,
// z the way the face looks; the skull's centre at 0,0), turned to the view, and drawn in the vocabulary of the crew's
// own back-of-head drawings. The face, the ear and the small helpers below are the accepted module's own, copied as
// they stand there (that file keeps them to itself, and it is not to change): when this head goes into the
// repository the copies become one shared file, which is the Lead's call.
// Room B, all five views: nothing here is in the repository.

import {ink} from '../room-b-people/lib.mjs';

const {shade} = ink;
const rad = d => (d * Math.PI) / 180;

// ---------- Copied from room-b-people/heads.mjs, unchanged ----------

export function viewOf(turn) {
  const ch = Math.cos(rad(turn)), sh = Math.sin(rad(turn));
  /** P: a point of the head in the picture. toward: how far a point is toward the camera (to order what covers what). */
  return {turn, ch, sh, P: ([X, y, z]) => [X * ch - z * sh, y], toward: ([X, , z]) => X * sh + z * ch};
}

export const oval = (cx, cy, rx, ry, n = 12, lean = 0) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * Math.PI * 2, y = Math.sin(a) * ry;
  return [cx + Math.cos(a) * rx + y * lean, cy + y];
});

/** The face: down the profile from the forehead, under the jaw, and back up in front of the ear and along the hairline. Returns its clip. */
export function face(cv, c, V, {nose = 17} = {}) {
  const pts = [
    [0, -16.8, 9.6], [0, -11.4, 12.9], [0, -6.2, 13.9], [0, -2.6, 12.4], [0, 1.2, 14], [0, 4.4, nose], [0, 5.9, nose - 0.3], [0, 7, 13.2],
    [0, 8.5, 14.1], [0, 10, 12.9], [0, 11.5, 13.7], [0, 13.1, 12.4], [0, 15.6, 13.3], [0, 17.8, 11.4], [0, 18.5, 8.6],
    [3.5, 17.8, 2], [8, 16.2, -5], [10.8, 13, -9], [12.6, 9.4, -7.4], [13.3, 4, -3.6], [13.4, -1.5, -2.2], [13, -6.5, -1.2], [11.6, -12, 1.8], [7, -16.4, 6.4],
  ].map(V.P);
  return cv.form(pts, c.skin, {weight: 1.35, depth: 2.4, seed: 83, tension: 0.72, step: 0.9, wobble: 0.14, hatch: false, grain: false, rim: false});
}

export function ear(cv, c, V, {pearl = true} = {}) {
  const [x, y] = V.P([13.6, 3.4, -7.4]);
  const rx = 3.7 * Math.abs(V.sh) + 1.2 * Math.abs(V.ch), ry = 5.5;
  cv.form(oval(x, y, rx, ry, 10, -0.12), c.skin, {weight: 1.15, depth: 0.9, rim: false, grain: false, hatch: false, seed: 79, wobble: 0.15, step: 0.8});
  // The ear's fold shows from the side; from behind, only the ear's back.
  if (V.ch > -0.45) cv.line([[x - rx * 0.25, y - ry * 0.55], [x + rx * 0.45, y - ry * 0.1], [x - rx * 0.1, y + ry * 0.4]], {weight: 0.65, seed: 17});
  if (pearl) {
    const [px, py] = V.P([14, 10, -7]);
    cv.form(oval(px, py, 2.1, 2.1, 10), '#E8E1D6', {weight: 1, depth: 0.8, rim: false, grain: false, hatch: false, seed: 81, wobble: 0.1, step: 0.7});
  }
}

// ---------- Atlas turned away (lost profile) ----------

/**
 * Atlas from the side and a little behind (about 95 to 125 degrees round): the "lost profile". His short dark crop
 * with the quiff standing over the forehead, cut close down the back of the head to the nape and round the ear; the
 * ear; the line of the brow, the cheek and the square jaw; the tip of the nose and the near end of his moustache
 * showing past the cheek. Almost no eye: turned this far, only its outer corner shows.
 */
export function atlas(cv, c, turn) {
  const V = viewOf(turn), {P} = V;
  const dark = shade(c.hair, 0.35);
  // The hair, behind everything: the quiff over the forehead, the crown, close down the back of the head to the
  // nape, up behind the ear, over it, and down in front of it as a sideburn cut square, then up the temple.
  cv.form([[0, -16.6, 11.8], [0, -21, 15.4], [0, -26.4, 14.6], [0, -29.8, 9.4], [0, -29, 2], [0, -26.8, -6], [0, -23.6, -13.4], [0, -17.8, -19], [0, -9.8, -21.8], [0, -1.8, -21.2],
    [0, 5, -18.4], [3.5, 8, -15.2], [7.5, 8.4, -12.4], [11, 5.8, -10.6], [12.8, 1, -9.8], [13.6, -4.4, -7.4], [13.6, -7.6, -2.6], [13.4, -1.2, -1.8], [13, 0.6, 1],
    [12.8, -6.4, 3.4], [11.4, -12.4, 6.2], [7.2, -16, 9.8]].map(P),
    c.hair, {weight: 1.8, depth: 3.2, seed: 97, tension: 0.7, wobble: 0.3, rim: false, edge: true});
  // The comb's lines: up and back through the quiff, and down the back of the head.
  for (const lock of [[[0, -19.5, 13], [0, -26.5, 10.5], [0, -27.6, 3]], [[4, -18, 10.5], [5, -24.5, 6], [4, -25.5, -2]], [[0, -24.5, -7], [0, -19.5, -15.5]], [[6, -19, -4], [7, -11, -13]], [[0, -11, -19.4], [0, -2.5, -19]]]) {
    cv.line(lock.map(P), {weight: 0.8, color: c.hairLight, opacity: 0.85, seed: 99});
  }
  const clip = face(cv, c, V, {nose: 17.4});
  // Turned this far the face is all but lost: the end of the heavy brow, the eye as no more than its lashes at the
  // edge of the cheek, and the corner of the mouth. No white of the eye shows.
  cv.raw(`<g clip-path="url(#${clip})">`);
  cv.line([[3.6, -8.4, 13.2], [7.6, -9.8, 11.2], [11.6, -7.8, 6.8]].map(P), {weight: 2.7, taper: 'end', seed: 11, color: dark});
  cv.line([[5, -2.4, 12.6], [7.6, -3.2, 11.2], [10, -2.2, 9]].map(P), {weight: 1.3, taper: 'end', seed: 13});
  cv.line([[5.6, -1.2, 12.2], [7.6, -0.8, 11]].map(P), {weight: 0.6, seed: 15});
  cv.line([[0, 11.6, 13.6], [2.6, 11.5, 12.6]].map(P), {weight: 0.8, taper: 'end', seed: 17});
  cv.raw('</g>');
  // The moustache: its near half along the upper lip, its end turned up on the cheek.
  cv.form([[0, 8, 14.9], [3, 7.7, 14.2], [7, 8, 12.2], [10.4, 7, 9.4], [11.9, 5.2, 6.8], [11.5, 7.9, 7.4], [9.6, 9.5, 9.6], [6.5, 10.3, 11.8], [3, 10.3, 13.4], [0, 9.9, 14.3]].map(P), c.hair,
    {weight: 0.9, depth: 0.5, rim: false, grain: false, hatch: false, seed: 101, tension: 0.6, step: 0.8});
  ear(cv, c, V, {pearl: false});
}

/** The chosen heads, by character id: to be passed to drawTurned beside the accepted TURNED_HEADS. */
export const CHOSEN_HEADS = Object.freeze({c4: atlas});
