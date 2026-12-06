// The heads at the angles the crew has no drawing for yet: Vega, Lyra and Juno from the side (about 55 to 115
// degrees round from their front), Lyra from three-quarter behind (about 120 to 180) and Juno from the front,
// drawn by code in the vocabulary of the crew's own back-of-head drawings
// (the game's crew-drawing head.mjs: inked forms, a bumpy cloud of curls, a bun, a band as a line).
// The owner chose two of them for the one-view test of Room B (18 November 2026): Lyra from behind and Juno
// from the side. The approved three-quarter faces are the owner's own art, traced; these are not that art and
// do not replace it.
//
// The head's frame is the rig's (the skull's centre at 0,0 here; the face toward the picture's left).
// Every point is held in three dimensions (X to the person's right, y down, z the way the face looks)
// and turned to the view, so the same head serves any angle in the range.

import {ink} from './lib.mjs';

const {INK, shade} = ink;
const rad = d => (d * Math.PI) / 180;
const f2 = n => n.toFixed(2);

function viewOf(turn) {
  const ch = Math.cos(rad(turn)), sh = Math.sin(rad(turn));
  /** P: a point of the head in the picture. toward: how far a point is toward the camera (to order what covers what). */
  return {turn, ch, sh, P: ([X, y, z]) => [X * ch - z * sh, y], toward: ([X, , z]) => X * sh + z * ch};
}

/** The convex outline of points in the picture, in order round it. */
function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.slice().reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** n points spaced evenly along a closed outline. */
function along(outline, n) {
  const m = outline.length, lengths = outline.map((p, i) => Math.hypot(outline[(i + 1) % m][0] - p[0], outline[(i + 1) % m][1] - p[1]));
  const total = lengths.reduce((a, b) => a + b, 0), out = [];
  let i = 0, walked = 0;
  for (let k = 0; k < n; k += 1) {
    const at = (k / n) * total;
    while (walked + lengths[i] < at) { walked += lengths[i]; i += 1; }
    const t = lengths[i] ? (at - walked) / lengths[i] : 0, a = outline[i], b = outline[(i + 1) % m];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/**
 * Points over a head of hair: an egg round the skull, from the crown down to the hairline. line gives the hairline's
 * height (y, down) at an angle round the head from the front (0) by a side (90) to the nape (180).
 */
function skullHair(line, {centre = [0, -4, -5], radii = [14.5, 18.8, 18.8]} = {}) {
  const pts = [];
  for (let phi = -180; phi < 180; phi += 12) {
    const end = line(Math.abs(phi)), sp = Math.sin(rad(phi)), cp = Math.cos(rad(phi));
    for (let lat = 90; lat >= -78; lat -= 12) {
      const y = centre[1] - radii[1] * Math.sin(rad(lat));
      if (y >= end) {
        // Low on the head the egg narrows to nothing; the head does not, so the hairline keeps a width there.
        const s = (centre[1] - end) / radii[1], r = Math.max(0.56, Math.sqrt(Math.max(0, 1 - s * s)));
        pts.push([radii[0] * r * sp, end, centre[2] + radii[2] * r * cp]);
        break;
      }
      const ring = Math.cos(rad(lat));
      pts.push([radii[0] * ring * sp, y, centre[2] + radii[2] * ring * cp]);
    }
  }
  return pts;
}
/** A hairline from [angle, height] pairs, straight between them. */
const hairline = pairs => phi => {
  let i = 0;
  while (i < pairs.length - 2 && phi > pairs[i + 1][0]) i += 1;
  const [a0, y0] = pairs[i], [a1, y1] = pairs[i + 1], t = Math.max(0, Math.min(1, (phi - a0) / (a1 - a0)));
  return y0 + (y1 - y0) * t;
};

const bumpy = (cx, cy, rx, ry, n, bump, phase = 0) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * Math.PI * 2 + phase, k = 1 + (i % 2 ? -bump : bump);
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});
const oval = (cx, cy, rx, ry, n = 12, lean = 0) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * Math.PI * 2, y = Math.sin(a) * ry;
  return [cx + Math.cos(a) * rx + y * lean, cy + y];
});

/** The face: down the profile from the forehead, under the jaw, and back up in front of the ear and along the hairline. Returns its clip. */
function face(cv, c, V, {nose = 17} = {}) {
  const pts = [
    [0, -16.8, 9.6], [0, -11.4, 12.9], [0, -6.2, 13.9], [0, -2.6, 12.4], [0, 1.2, 14], [0, 4.4, nose], [0, 5.9, nose - 0.3], [0, 7, 13.2],
    [0, 8.5, 14.1], [0, 10, 12.9], [0, 11.5, 13.7], [0, 13.1, 12.4], [0, 15.6, 13.3], [0, 17.8, 11.4], [0, 18.5, 8.6],
    [3.5, 17.8, 2], [8, 16.2, -5], [10.8, 13, -9], [12.6, 9.4, -7.4], [13.3, 4, -3.6], [13.4, -1.5, -2.2], [13, -6.5, -1.2], [11.6, -12, 1.8], [7, -16.4, 6.4],
  ].map(V.P);
  return cv.form(pts, c.skin, {weight: 1.35, depth: 2.4, seed: 83, tension: 0.72, step: 0.9, wobble: 0.14, hatch: false, grain: false, rim: false});
}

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

function ear(cv, c, V, {pearl = true} = {}) {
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

/** A lens seen at an angle: its rim and a faint glass. */
function lens(cv, [x, y], rx, ry) {
  cv.raw(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="#F4EBDD" fill-opacity="0.16" stroke="#1B1512" stroke-width="1.3"/>`);
}

/** Vega: the afro held back by her band, round glasses, a pearl. */
function vega(cv, c, turn) {
  const V = viewOf(turn), {P, ch, sh} = V;
  const across = az => Math.max(0.16, Math.abs(Math.sin(rad(az)) * sh + Math.cos(rad(az)) * ch));
  if (ch > 0.12) lens(cv, P([-7.9, -2, 13.8]), 7.6 * across(-8), 7.6);
  // The afro: one full cloud, behind the face and over the forehead.
  const A = P([0, -11, -15]);
  cv.form(bumpy(A[0], A[1], 26, 23.5, 28, 0.05, 0.2), c.hair, {weight: 1.7, depth: 4.6, seed: 131, wobble: 0.6, rim: false});
  for (const [dx, dy] of [[-12, -7], [-4, -15], [6, -11], [15, -3], [-13, 7], [-4, 2], [7, 6], [14, 12], [-7, 14], [3, 17], [18, -13], [0, -5], [-19, -14], [-21, -3], [21, 4]]) {
    const x = A[0] + dx, y = A[1] + dy;
    cv.line([[x - 2, y + 1], [x, y - 1.4], [x + 2.2, y + 0.6]], {weight: 0.9, color: c.hairLight, opacity: 0.85, seed: 133});
  }
  const clip = face(cv, c, V);
  features(cv, V, clip, {lash: 0.4, brow: 2.3});
  // The band, from the top of the head down behind the ear.
  const band = [];
  for (let d = -6; d <= 92; d += 10) band.push(P([15.4 * Math.sin(rad(d)), -3.4 - 21.4 * Math.cos(rad(d)), 0.6 - 9.4 * Math.max(0, Math.sin(rad(d)))]));
  cv.line(band, {weight: 4.3, color: shade(c.band, 0.45), taper: 'none', seed: 19});
  cv.line(band.map(([x, y]) => [x - 0.3, y - 0.35]), {weight: 2.9, color: c.band, taper: 'none', seed: 19});
  ear(cv, c, V);
  // The near lens and its arm back to the ear.
  cv.line([[12.6, -4.6, 12.8], [14, -3.6, 3], [14, -2.4, -6.8]].map(P), {weight: 1.25, color: '#1B1512', taper: 'none', seed: 21});
  lens(cv, P([7.9, -2, 13.8]), 7.6 * across(8), 7.6);
}

/** Lyra: from the side, or from three-quarter behind. */
function lyra(cv, c, turn, spec = {}) {
  if (Math.abs(turn) > 118) lyraBack(cv, c, turn, spec);
  else lyraSide(cv, c, turn, spec);
}

/**
 * Lyra's hairline: high over the forehead, down in front of the ear and over it, then down behind it to the nape.
 * (The crew's own straight back view ends the hair at the ears' height and leaves the nape bare. Turned three-quarter
 * away, that much bare skin beside the ear reads as a face with nothing on it, so here the hair reaches the nape.)
 */
const LYRA_HAIRLINE = hairline([[0, -16.6], [40, -14], [72, -8], [98, -2.5], [122, 5.5], [150, 9.6], [180, 10.6]]);
/** Where her bun sits, and how big. */
const BUN = [0, -29.6, -14.5];

/**
 * Lyra from three-quarter behind (about 120 to 180 degrees round): the hair drawn up to the bun, the tie, loose ends at
 * the nape, the ear and its pearl, and past the long lock by her cheek a little of the cheek and jaw. No face shows.
 */
function lyraBack(cv, c, turn) {
  const V = viewOf(turn), {P, ch, sh} = V;
  const tuft = (root, tip, half, seed) => {
    const [r, t] = [root, tip].map(P), n = [-(t[1] - r[1]), t[0] - r[0]], l = Math.hypot(...n) || 1;
    cv.form([[r[0] + (n[0] / l) * half, r[1] + (n[1] / l) * half], t, [r[0] - (n[0] / l) * half, r[1] - (n[1] / l) * half]], c.hair, {weight: 1.1, depth: 0.8, tension: 0.3, rim: false, seed, step: 0.9});
  };
  // The ear on the far side, once she is turned far enough away for it to show past the head.
  if (-sh - 0.18 * ch > -0.05) {
    const [x, y] = P([-13.6, 3.4, -7.4]);
    cv.form(oval(x, y, 3.7 * Math.abs(sh) + 1.2 * Math.abs(ch), 5.5, 10, 0.12), c.skin, {weight: 1.15, depth: 0.9, rim: false, grain: false, hatch: false, seed: 77, wobble: 0.15, step: 0.8});
  }
  // The skin, farthest. While the cheek is still turned to us: the cheek's edge from the temple down to the chin, and
  // the jaw back up to the ear. Turned right away: only the foot of the skull under the hair, as the crew's back view has it.
  if (turn < 156) {
    cv.form([[11.6, -12, 1.8], [10.5, -8, 7.5], [9.5, -3, 9], [10, 2, 8.5], [9, 7, 8], [6.5, 12, 8], [3.5, 16.5, 9], [1, 18.3, 8.6], [4, 17.6, 2], [8, 16.2, -5], [10.8, 13, -9],
      [12.6, 9.4, -7.4], [13.3, 4, -3.6], [13.4, -1.5, -2.2], [13, -6.5, -1.2]].map(P), c.skin, {weight: 1.35, depth: 1.6, seed: 83, tension: 0.72, step: 0.9, wobble: 0.14, hatch: false, grain: false, rim: false});
  } else {
    const foot = [[10.8, 13, -9], [12.6, 9.4, -7.4], [13.3, 4, -3.6], [6, 14.6, -12.5], [0, 15, -13.5], [-6, 14.6, -12.5], [-10.8, 13, -9], [-12.6, 9.4, -7.4], [-13.3, 4, -4.5]].map(P);
    cv.form(along(hull(foot), 14), c.skin, {weight: 1.35, depth: 2, seed: 83, tension: 0.8, step: 0.9, wobble: 0.12, hatch: false, grain: false, rim: false});
  }
  // A wisp of the fringe by the temple: it shows until she is turned right away.
  if (turn < 160) {
    cv.form([[1, -19.2, 9], [6, -17, 11.2], [10, -12.5, 10.4], [12.6, -7.5, 7.6], [13.5, -2.5, 5], [13.8, 3.5, 3.2], [13.8, -2, 1.5], [13.4, -7, 0.5], [12, -12, -2.6], [7, -18.6, 1.6]].map(P),
      c.hair, {weight: 1.1, depth: 0.8, seed: 155, tension: 0.85, rim: false, step: 1});
  }
  // The bun's loose ends, behind it.
  for (const [d, len, half, seed, X] of [[-104, 1.3, 3.6, 207, 0], [-66, 1.22, 3.2, 209, 3], [-30, 1.3, 3.4, 211, -2], [-150, 1.24, 3.4, 213, -4], [168, 1.2, 3, 215, 4]]) {
    tuft([X, BUN[1] + Math.sin(rad(d)) * 6.4, BUN[2] - Math.cos(rad(d)) * 6.4], [X * 1.6, BUN[1] + Math.sin(rad(d)) * 9.8 * len, BUN[2] - Math.cos(rad(d)) * 9.8 * len], half, seed);
  }
  // The hair over the skull, pulled up and back.
  cv.form(along(hull(skullHair(LYRA_HAIRLINE).map(P)), 22), c.hair, {weight: 1.8, depth: 3.8, seed: 151, wobble: 0.35, rim: false, edge: true});
  // Strands drawn up to the bun, as the light catches them.
  for (const [from, mid] of [[[13.6, -1, -7], [10, -14, -11]], [[11, 7, -13.5], [7, -8, -19.5]], [[2, 9.6, -17.5], [1, -5, -23.4]], [[-9, 8.6, -15], [-6, -7, -21]], [[-13.6, 2, -9], [-10, -12, -13]], [[12, -9, 1], [8, -18, -4]]]) {
    cv.line([from, mid, [mid[0] * 0.45, -21.6, mid[2] * 0.5 + BUN[2] * 0.5]].map(P), {weight: 0.8, color: c.hairLight, opacity: 0.8, seed: 27});
  }
  // The tie round the bun's foot, the half of it turned to us.
  const tie = [];
  for (let a = 0; a <= 180; a += 20) {
    const q = rad(a - 90 + (Math.atan2(sh, ch) * 180) / Math.PI);
    tie.push(P([7.6 * Math.sin(q), -22.4 - 1.1 * Math.abs(Math.cos(rad(a))), BUN[2] + 2 + 7.6 * Math.cos(q)]));
  }
  const b2 = P(BUN);
  cv.form(bumpy(b2[0], b2[1], 10.4, 9.4, 14, 0.05, 0.3), c.hair, {weight: 1.6, depth: 3, seed: 153, wobble: 0.55, rim: false, edge: true});
  for (const arc of [[[-4, -31.5, -20], [0, -35.5, -15.5], [4, -33.5, -9.6]], [[-3, -26.5, -20.5], [1, -29.5, -14.5], [5, -27, -9.5]]]) cv.line(arc.map(P), {weight: 0.9, color: c.hairLight, opacity: 0.85, seed: 23});
  cv.line(tie, {weight: 2.5, color: c.band, taper: 'none', seed: 25});
  // Loose ends at the nape, under the hair's edge.
  for (const [X, z, dx, seed] of [[8, -14.4, 1.6, 201], [1.5, -15.6, -0.8, 203], [-7, -14.6, -1.6, 205]]) {
    cv.line([[X, 9, z], [X + dx, 13.6, z + 0.8], [X + dx * 0.4, 16.6, z + 1.8]].map(P), {weight: 0.9, color: c.hair, taper: 'end', seed});
  }
  ear(cv, c, V);
}

/** Lyra from the side: hair drawn up to a bun with its tie, the fringe swept past the temple, a pearl. */
function lyraSide(cv, c, turn) {
  const V = viewOf(turn), {P} = V;
  const tuft = (root, tip, half, seed) => {
    const [r, t] = [root, tip].map(P), n = [-(t[1] - r[1]), t[0] - r[0]], l = Math.hypot(...n) || 1;
    cv.form([[r[0] + (n[0] / l) * half, r[1] + (n[1] / l) * half], t, [r[0] - (n[0] / l) * half, r[1] - (n[1] / l) * half]], c.hair, {weight: 1.1, depth: 0.8, tension: 0.3, rim: false, seed, step: 0.9});
  };
  // Loose ends at the nape and on the bun, behind everything.
  tuft([0, 6, -20], [0, 15.5, -25.5], 3.4, 201);
  tuft([0, 9, -16.5], [0, 18.5, -18.5], 2.8, 203);
  tuft([3, 10.5, -13], [4.5, 18, -12], 2.2, 205);
  const B = [0, -29.6, -14.5];
  for (const [d, len, half, seed] of [[-104, 1.3, 3.6, 207], [-66, 1.22, 3.2, 209], [-30, 1.3, 3.4, 211], [-150, 1.24, 3.4, 213], [168, 1.2, 3, 215]]) {
    tuft([B[0], B[1] + Math.sin(rad(d)) * 6.4, B[2] - Math.cos(rad(d)) * 6.4], [B[0], B[1] + Math.sin(rad(d)) * 9.8 * len, B[2] - Math.cos(rad(d)) * 9.8 * len], half, seed);
  }
  // The hair over the skull, pulled up and back.
  cv.form([[0, -17.6, 10.4], [0, -21.6, 4], [0, -24, -6], [0, -22.4, -15.5], [0, -13, -22.8], [0, -2, -23.6], [0, 7.5, -20], [3, 13, -15], [9, 13.4, -11.5], [11, 8, -5], [8, -2, 4], [4, -12, 8.6]].map(P),
    c.hair, {weight: 1.7, depth: 3.6, seed: 151, wobble: 0.4, rim: false});
  const b2 = P(B);
  cv.form(bumpy(b2[0], b2[1], 10.4, 9.4, 14, 0.05, 0.3), c.hair, {weight: 1.6, depth: 3, seed: 153, wobble: 0.55, rim: false});
  for (const arc of [[[0, -31.5, -20], [0, -35.5, -15.5], [0, -33.5, -9.6]], [[0, -26.5, -20.5], [0, -29.5, -14.5], [0, -27, -9.5]]]) cv.line(arc.map(P), {weight: 0.9, color: c.hairLight, opacity: 0.85, seed: 23});
  // The tie under the bun.
  cv.line([[0, -24.6, -5.4], [0, -21.8, -11.6], [0, -22.6, -20]].map(P), {weight: 2.5, color: c.band, taper: 'none', seed: 25});
  const clip = face(cv, c, V, {nose: 16.6});
  features(cv, V, clip, {lash: 1.7, brow: 1.7});
  // The fringe: a bang lying over the forehead, and the long lock from the parting past the temple to a point by the ear.
  cv.form([[0, -19, 9.6], [-2, -15.5, 12.7], [-3, -7.4, 14.7], [0, -13, 12.3], [1.5, -17.6, 10]].map(P), c.hair, {weight: 1.2, depth: 0.8, seed: 157, tension: 0.6, rim: false, step: 0.9});
  cv.form([[1, -19.2, 9], [6, -17, 11.2], [10, -12.5, 10.4], [12.6, -7.5, 7.6], [13.6, -2, 4.6], [13.9, 4, 1.8], [13.6, 10.5, -1.5], [14, 3.5, -3.2], [13.6, -4, -4], [12, -12, -2.6], [7, -18.6, 1.6]].map(P),
    c.hair, {weight: 1.3, depth: 1.4, seed: 155, tension: 0.85, rim: false, step: 1});
  for (const strand of [[[3, -18.8, 6.6], [9.5, -13.5, 6], [13.2, -5, 1.4], [13.6, 3, -1]], [[0, -22, 1], [0, -23.6, -7]], [[0, -11, -21], [0, -20, -17]], [[9, 3, -15.5], [6, -8, -19.5], [2, -18, -17.6]], [[12, -7, -8.5], [8, -16, -11.5]]]) {
    cv.line(strand.map(P), {weight: 0.8, color: c.hairLight, opacity: 0.8, seed: 27});
  }
  ear(cv, c, V);
}

/**
 * Juno from the front (within about 25 degrees of it): the messy hair, the goggles pushed up, the stubble.
 * spec.pitch above 8: looking down, the lids lowered and the features a little lower on the face.
 */
function juno(cv, c, turn, spec = {}) {
  if (Math.abs(turn) < 40) cv.group('scale(1.12)', () => junoFront(cv, c, turn, spec));
  else cv.group('scale(0.96)', () => junoSide(cv, c, turn, spec));
}

/**
 * One cup of the goggles pushed up on the forehead: a short drum. Its lens looks to the front, a little up and a
 * little out to its own side, as goggles wrap a forehead, so from the side the near lens still shows.
 */
function goggleCup(cv, c, V, side, rimTone) {
  const C = [6.9 * side, -19.6, 12.2], r = 6.3;
  const n = [0.4 * side, -0.4, 0.824], u = [0.9 * side, 0, -0.437 * side * side], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const ring = (k, radius, count = 20) => Array.from({length: count}, (_, i) => {
    const a = (i / count) * Math.PI * 2, p = radius * Math.cos(a), s = radius * Math.sin(a);
    return [C[0] + n[0] * k + u[0] * p + v[0] * s, C[1] + n[1] * k + u[1] * p + v[1] * s, C[2] + n[2] * k + u[2] * p + v[2] * s];
  });
  cv.form(along(hull([...ring(-2.4, r), ...ring(2.8, r)].map(V.P)), 16), rimTone, {weight: 1.4, depth: 1.4, rim: false, grain: false, seed: 44 + side, wobble: 0.12, step: 0.8});
  // The glass, as much as is turned to us, and the light on it.
  const facing = n[0] * V.sh + n[2] * V.ch;
  if (facing > 0.1) {
    const lens = ring(2.9, 4.6).map(V.P), glint = ring(2.95, 3).map(V.P);
    cv.raw(`<path d="M${lens.map(p => `${f2(p[0])} ${f2(p[1])}`).join('L')}Z" fill="${c.lens}"/>`
      + `<path d="M${[glint[11], glint[13], glint[15]].map(p => `${f2(p[0])} ${f2(p[1])}`).join('L')}" fill="none" stroke="#F4EBDD" stroke-width="0.9" stroke-linecap="round" opacity="0.85"/>`);
  }
}

/**
 * Juno from the side (about 55 to 115 degrees round): the messy hair swept back in tufts, the goggles pushed up
 * and their strap round the head, the stubble and the tuft at the chin. spec.pitch above 8: looking down, the lid lowered.
 */
function junoSide(cv, c, turn, spec) {
  const V = viewOf(turn), {P, ch} = V;
  const down = (spec.pitch ?? 0) > 8;
  const dark = shade(c.hair, 0.5), rimTone = shade(c.gear, 0.3);
  if (ch > 0.15) goggleCup(cv, c, V, -1, rimTone);
  // The hair: its tufts standing over the goggles, along the crown and out behind, down to the nape and up behind the ear.
  // Swept back, as the approved drawing has it: short tufts over the forehead, longer ones behind, lying back and down.
  cv.form([[0, -16.5, 11.5], [0, -23, 12], [0, -27.5, 9.5], [0, -29.5, 6], [0, -26, 2.5], [0, -29, -1], [0, -31, -5], [0, -26.5, -7.5], [0, -28.5, -13], [0, -29, -17.5], [0, -23, -16.5],
    [0, -23, -24], [0, -21.5, -29.5], [0, -16, -22.5], [0, -12.5, -29.5], [0, -9, -34.5], [0, -7, -25], [0, -1.5, -30], [0, 2.5, -33.5], [0, 1.5, -23.5], [0, 7.5, -25.5], [0, 11.5, -27.5],
    [0, 8, -19.5], [3, 12, -17], [6, 12.5, -14.5], [10.5, 9.5, -11.5], [12.8, 3, -10.5], [13.6, -4, -8], [13.4, -8, -1], [11, -12, 6.5], [7, -16, 9.5]].map(P), c.hair, {weight: 1.7, depth: 3, seed: 163, tension: 0.6, rim: false, edge: true});
  for (const lock of [[[0, -22, 8], [0, -27, -2]], [[0, -20, 0], [0, -26, -14]], [[0, -16, -8], [0, -20, -24]], [[0, -9, -12], [0, -12, -28]], [[0, -2, -14], [0, -2, -28]], [[0, 4, -14], [0, 8, -24]], [[8, -10, -6], [6, -4, -16]]]) {
    cv.line(lock.map(P), {weight: 0.8, color: c.hairLight, opacity: 0.9, seed: 29});
  }
  const clip = face(cv, c, V, {nose: 17.3});
  // Stubble along the jaw, and the tuft at the chin.
  cv.raw(`<g clip-path="url(#${clip})">`);
  cv.line([[13, 7, -6], [11.5, 12, -2], [8, 15.6, 4], [3.5, 17.6, 9.5]].map(P), {weight: 1.9, color: shade(c.skin, 0.22), taper: 'start', seed: 31});
  for (const [X, y, z] of [[12.4, 9, -4.5], [11.6, 11.4, -2], [10.2, 13.6, 0.6], [8.4, 15, 3.4], [6.2, 16.2, 6], [3.8, 17, 8.6], [8.6, 12.2, 5], [5.6, 13.8, 8.6]]) {
    const [px, py] = P([X, y, z]);
    cv.line([[px, py - 0.9], [px + 0.3, py + 0.9]], {weight: 0.5, color: dark, seed: 33});
  }
  cv.raw('</g>');
  cv.form([[0, 15.6, 13.5], [0, 16.4, 14], [0, 18.4, 12.4], [0, 18.9, 10.6], [1, 17.4, 11], [1.2, 16, 12]].map(P), shade(c.hair, 0.3), {weight: 0.7, depth: 0, rim: false, grain: false, hatch: false, seed: 35, tension: 0.6, step: 0.8});
  features(cv, V, clip, {lash: 0.3, brow: 2.3, browColor: dark, down, lid: spec.live ? c.skin : null});
  // The sideburn in front of the ear, and a tuft of the fringe at the temple under the goggles.
  cv.form([[13.3, -8, -1], [12.9, -7.4, 1.8], [12.6, -0.6, 1], [13.3, -2.4, -1.4]].map(P), c.hair, {weight: 0.7, depth: 0.5, rim: false, seed: 37, tension: 0.5, step: 0.9});
  cv.form([[3, -17.2, 10.4], [7, -15.4, 9.8], [9.6, -11.2, 8.4], [10.8, -13.6, 6.6], [8.4, -17.6, 6.8]].map(P), c.hair, {weight: 0.9, depth: 0.6, rim: false, seed: 39, tension: 0.5, step: 0.9});
  ear(cv, c, V, {pearl: false});
  // The goggles' strap round the head with its buckle, a tuft of hair lying over it, then the near cup.
  const strap = [[12.2, -18.2, 8.8], [14.3, -16.6, 1], [14.5, -15.3, -8], [11, -14.5, -17], [4, -14, -22.4], [0, -13.9, -23.4]];
  if (ch < -0.05) strap.push([-4, -14, -22.4], [-8, -14.3, -19.6]);
  cv.line(strap.map(P), {weight: 3.2, color: rimTone, taper: 'none', seed: 41});
  const [bx, by] = P([14.5, -16.2, -1.5]), [cx2, cy2] = P([14.5, -15.7, -4.5]), slope = (Math.atan2(cy2 - by, cx2 - bx) * 180) / Math.PI;
  cv.raw(`<rect x="-1.5" y="-2" width="3" height="4" rx="0.5" transform="translate(${f2(bx)} ${f2(by)}) rotate(${f2(slope)})" fill="#D38444" stroke="${INK}" stroke-width="0.6"/>`);
  for (const lock of [[[14, -20.5, -7], [14.4, -12.5, -13]], [[12, -19, -15], [12.4, -11.5, -19.5]]]) cv.line(lock.map(P), {weight: 1, color: c.hairLight, opacity: 0.9, seed: 49});
  goggleCup(cv, c, V, 1, rimTone);
}
function junoFront(cv, c, turn, spec) {
  const V = viewOf(turn), {P} = V;
  const down = (spec.pitch ?? 0) > 8, drop = down ? 1.5 : 0;
  const dark = shade(c.hair, 0.5), rimTone = shade(c.gear, 0.3);
  // The hair behind the head: the crew's own back view of this hair gives its outline.
  cv.form([[-14.4, 5], [-15.6, -5], [-20, -8], [-16, -12], [-19.4, -18], [-12.6, -19], [-12, -25.6], [-5, -23], [-1, -28.6], [4, -23.6], [10.6, -26.6], [12, -20], [19, -19.4], [16, -12.6], [20.4, -8.4], [16, -4.6], [15.6, 5], [10, 11], [-10, 11]], c.hair,
    {weight: 1.7, depth: 3, seed: 163, tension: 0.35, rim: false});
  for (const lock of [[[-10, -16], [-14, -21]], [[1, -20], [0, -26]], [[8, -18], [11, -23.6]], [[-16, -8], [-18.6, -8.6]], [[16, -8], [18.8, -8.8]]]) cv.line(lock, {weight: 0.8, color: c.hairLight, opacity: 0.9, seed: 29});
  // Ears, behind the face's edge.
  for (const side of [-1, 1]) {
    const [x, y] = P([13.5 * side, 3.4, -5]);
    cv.form(oval(x, y, 2.3, 4.7, 10), c.skin, {weight: 1.15, depth: 0.8, rim: false, grain: false, hatch: false, seed: 79 + side, wobble: 0.12, step: 0.8});
  }
  const clip = cv.form([[-9, -15.5, 9], [-12.6, -8, 7], [-13, -1, 6], [-12.4, 6, 6], [-10.4, 12.6, 7], [-6, 17.2, 10], [0, 18, 11.4], [6, 17.2, 10], [10.4, 12.6, 7], [12.4, 6, 6], [13, -1, 6], [12.6, -8, 7], [9, -15.5, 9], [0, -17.4, 10]].map(P),
    c.skin, {weight: 1.35, depth: 2.4, seed: 83, tension: 0.85, step: 0.9, wobble: 0.14, hatch: false, grain: false, rim: false});
  cv.raw(`<g clip-path="url(#${clip})">`);
  // Stubble along the jaw and the tuft at the chin.
  for (const side of [-1, 1]) {
    cv.line([[12.2 * side, 7, 6], [10 * side, 12.8, 7.4], [5.6 * side, 16.8, 10]].map(P), {weight: 1.7, color: shade(c.skin, 0.22), taper: 'start', seed: 31});
    for (const [x, y] of [[11.2, 9], [9.4, 12.4], [7, 15], [4.4, 16.4]]) { const [px, py] = P([x * side, y, 8]); cv.line([[px, py - 0.9], [px - 0.3 * side, py + 0.9]], {weight: 0.5, color: dark, seed: 33}); }
  }
  cv.raw('</g>');
  cv.form([[-1.5, 15.6, 11.6], [0, 15.1, 11.8], [1.5, 15.6, 11.6], [1, 17.9, 11.2], [0, 18.5, 11.4], [-1, 17.9, 11.2]].map(P), shade(c.hair, 0.3), {weight: 0.8, depth: 0, rim: false, grain: false, hatch: false, seed: 35, tension: 0.6, step: 0.8});
  // Eyes (lowered when looking down), brows, nose, mouth.
  for (const side of [-1, 1]) {
    const [x, y] = P([7 * side, -1.4 + drop, 10.6]);
    if (down) {
      cv.raw(`<path d="M${f2(x - 3.5)} ${f2(y - 0.5)}Q${f2(x)} ${f2(y + 2.3)} ${f2(x + 3.5)} ${f2(y - 0.5)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`
        + `<path d="M${f2(x + 3.3 * side)} ${f2(y - 0.3)}l${f2(1.1 * side)} ${f2(0.9)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-linecap="round"/>`);
    } else {
      cv.raw(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="3.5" ry="2.9" fill="#FBF1DF"/><ellipse cx="${f2(x)}" cy="${f2(y + 0.2)}" rx="2" ry="2.7" fill="${INK}"/><circle cx="${f2(x - 0.6)}" cy="${f2(y - 1)}" r="0.6" fill="#FBF1DF"/>`
        + `<path d="M${f2(x - 3.7)} ${f2(y - 1)}Q${f2(x)} ${f2(y - 4)} ${f2(x + 3.7)} ${f2(y - 1)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`);
    }
    cv.line([[2.6 * side, -6.4 + drop, 12.4], [7 * side, -8.2 + drop, 11.6], [11.2 * side, -7.2 + drop, 8.6]].map(P), {weight: 2.1, taper: 'end', color: dark, seed: 11});
  }
  cv.line([[0.5, 1 + drop, 13], [1.5, 5.6 + drop, 14.6], [-0.8, 6.8 + drop, 13.6]].map(P), {weight: 0.8, seed: 15});
  cv.line([[-3.2, 11.2 + drop * 0.6, 12], [0, 11.5 + drop * 0.6, 12.4], [3.2, 11.2 + drop * 0.6, 12]].map(P), {weight: 1, seed: 13});
  // Sideburns, the fringe under the goggles, and tufts standing over them.
  for (const side of [-1, 1]) cv.form([[13 * side, -7, 5], [11.4 * side, -5, 7], [12 * side, 1.2, 6], [13.3 * side, -1, 5]].map(P), c.hair, {weight: 0.9, depth: 0.8, rim: false, seed: 37 + side, tension: 0.5, step: 0.9});
  cv.form([[-4.6, -14.6, 11], [-2, -10.4, 12], [-0.4, -13.2, 12], [1.6, -9.6, 12], [3.8, -14.6, 11], [0, -16.6, 11]].map(P), c.hair, {weight: 1.1, depth: 0.8, rim: false, seed: 39, tension: 0.4, step: 0.9});
  // The goggles on the forehead: the strap, then the two lenses.
  cv.line([[-15, -13.4, 0], [-11.6, -17, 8], [0, -19.4, 12.4], [11.6, -17, 8], [15, -13.4, 0]].map(P), {weight: 3.4, color: rimTone, taper: 'none', seed: 41});
  for (const side of [-1, 1]) {
    const [x, y] = P([6.7 * side, -19.4, 12.6]);
    cv.form(oval(x, y, 6.5, 6.2, 14), rimTone, {weight: 1.4, depth: 1.4, rim: false, grain: false, seed: 43 + side, wobble: 0.15, step: 0.8});
    cv.raw(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="4.5" ry="4.2" fill="${c.lens}"/><path d="M${f2(x - 2.8)} ${f2(y - 1.6)}Q${f2(x - 1.4)} ${f2(y - 3.4)} ${f2(x + 1)} ${f2(y - 3.3)}" fill="none" stroke="#F4EBDD" stroke-width="1" stroke-linecap="round" opacity="0.85"/>`);
  }
}

/** The turned heads there are so far, by character id. */
export const TURNED_HEADS = Object.freeze({c1: vega, c3: lyra, c7: juno});
