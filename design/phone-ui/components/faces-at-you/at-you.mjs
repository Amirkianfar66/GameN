// The crew's approved faces looking at you: a new view of the traced head, 'at-you', beside the crew drawing's own
// 'front', 'down' and 'back' (apps/game/hosted/crew-drawing/head.mjs). The owner's decision of 11 December 2026: the
// person across the Private Room's table sometimes looks at you.
//
// It is the approved 'front' drawing with only the pupils moved. In each traced eye the white is a light path, and
// the iris is the flat dark between the white's edge and the eye's inner corner (one colour, no highlights), so the
// eyes look past you. Here each iris moves to the middle of the eye's opening, the same width and the same traced
// colour, an oval whose top runs on under the upper lid as the traced iris does. The place it leaves becomes white,
// in the white's own traced colour: down to a fine line short of the old dark's far end, and above the iris's waist no
// further out than the far side's white mirrored about the iris's new middle, so the upper lid's line keeps its
// traced width. Nothing else of the face is touched: the approved art is drawn as it is, the same paths in the same
// order, and everything this view adds is clipped to the eye's opening and to the eye the crew drawing's lids close
// over. The crew drawing then lays its own lids over it, so the blink and the lowered lids close the eye exactly as on
// 'front'. Where the traced eye reaches past the lids' eye (each near eye's inner lower corner), the art stays as it
// is, so a closed eye shows there what 'front' shows.
//
// Everything is worked out in code from the traced paths themselves (polygons, M ... l ... z, filled nonzero as the
// crew drawing fills them): each eye is read row by row for its white, the dark beside it and where that dark ends.
// No picture is used. Echo's eyes are behind the visor (the art has no eyes to move), so Echo's 'at-you' is 'front'.
//
// Nothing in apps/game/hosted/crew-drawing changes: this file imports it and draws through its own crewHead, with
// the head's art given by reference (crewHead's art: { ref }).

import { HEADS, headArt, crewHead } from '../../../../apps/game/hosted/crew-drawing/head.mjs';

/** The new view's name, and every view of a traced head with it. */
export const AT_YOU = 'at-you';
export const HEAD_VIEWS = Object.freeze(['front', 'down', 'back', AT_YOU]);

/** How an eye is read, in head units: rows this far apart, read at this step along a row. */
const ROW = 0.04;
const STEP = 0.025;
/** Between the white and the iris, the trace may leave a seam of other colours no wider than this. */
const SEAM = 0.3;
/** How far a row is read either side of the eye's centre, in the eye's half widths. */
const REACH = 1.6;
/** The white laid in the iris's old place stops this short of the dark's far end, a fine line of the old dark. */
const INSET = 0.15;
/** The iris is never wider than this share of the eye's opening (a far eye's dark can run on into the hair). */
const IRIS_SHARE = 0.42;
/** A fleck of other colour this many steps wide inside the dark is carried over. */
const FLECK = 4;
/** A notch in the dark's far end up to twice this tall is mended (head units). */
const MEND = 0.3;
/** A near eye's dark may reach this far past the eye the lids close over and still be the iris alone (head units). */
const SLACK = 0.3;

const r2 = v => Math.round(v * 100) / 100;
const num = v => String(r2(v) + 0);
const median = vs => { const s = [...vs].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** The value met most often in a list (the first met, of equals). */
const mostOf = vs => { const t = new Map(); for (const v of vs) t.set(v, (t.get(v) ?? 0) + 1); return [...t].reduce((p, q) => (q[1] > p[1] ? q : p))[0]; };

// ---------- The traced paths as polygons ----------

/** A traced path's polygons: each subpath 'M x y l dx dy ... z' as its points. */
export function polygonsOf(d) {
  const tokens = d.match(/[MmLlZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const polys = [];
  let cur = null, x = 0, y = 0, rel = false;
  for (let i = 0; i < tokens.length;) {
    const t = tokens[i];
    if (t === 'M' || t === 'm') {
      const nx = +tokens[i + 1], ny = +tokens[i + 2];
      [x, y] = t === 'm' ? [x + nx, y + ny] : [nx, ny];
      cur = [[x, y]]; polys.push(cur); rel = t === 'm'; i += 3;
    } else if (t === 'l' || t === 'L') { rel = t === 'l'; i += 1; }
    else if (t === 'z' || t === 'Z') { i += 1; }
    else {
      const a = +tokens[i], b = +tokens[i + 1];
      [x, y] = rel ? [x + a, y + b] : [a, b];
      cur.push([x, y]); i += 2;
    }
  }
  return polys;
}

const boxOf = polys => polys.flat().reduce(([x0, y0, x1, y1], [x, y]) => [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)], [Infinity, Infinity, -Infinity, -Infinity]);

/** Where the polygons are filled along the level line y, nonzero as SVG fills a path: [from, to] spans, left to right. */
export function spansAt(polys, y) {
  const xs = [];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push([ax + ((y - ay) * (bx - ax)) / (by - ay), by > ay ? 1 : -1]);
    }
  }
  xs.sort((p, q) => p[0] - q[0]);
  const spans = [];
  let wind = 0, from = 0;
  for (const [x, dir] of xs) {
    const was = wind;
    wind += dir;
    if (was === 0 && wind !== 0) from = x;
    else if (was !== 0 && wind === 0) spans.push([from, x]);
  }
  return spans;
}

// ---------- Colour ----------

const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** CIE L* / 100 of an sRGB colour. */
function lightness(hex) {
  const [r, g, b] = rgbOf(hex).map(v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  return (116 * (Y > 216 / 24389 ? Math.cbrt(Y) : (24389 / 27 * Y + 16) / 116) - 16) / 100;
}
const saturation = hex => { const c = rgbOf(hex); return (Math.max(...c) - Math.min(...c)) / (Math.max(...c) || 1); };
/** An eye's white and its shading: light and nearly grey. */
const isWhite = hex => lightness(hex) > 0.7 && saturation(hex) < 0.25;
/** The iris and the lines round the eye. */
const isDark = hex => lightness(hex) < 0.3;

// ---------- Reading a head ----------

const parsed = new Map();
/** A head's paths as polygons, once: [{ fill, polys, box }], in the order they are painted. */
function pathsOf(id) {
  if (!parsed.has(id)) parsed.set(id, HEADS[id].paths.map(([fill, d]) => { const polys = polygonsOf(d); return { fill, polys, box: boxOf(polys) }; }));
  return parsed.get(id);
}

/** The colour painted along the level line y from x0, at each STEP: the last path drawn there, or null. */
function paintRow(paths, y, x0, x1) {
  const n = Math.ceil((x1 - x0) / STEP), row = new Array(n).fill(null);
  for (const { fill, polys, box } of paths) {
    if (y < box[1] || y > box[3] || box[2] < x0 || box[0] > x1) continue;
    for (const [a, b] of spansAt(polys, y)) {
      for (let i = Math.max(0, Math.ceil((a - x0) / STEP - 0.5)), last = Math.min(n - 1, Math.floor((b - x0) / STEP - 0.5)); i <= last; i++) row[i] = fill;
    }
  }
  return row;
}

/**
 * The white of a traced eye ([cx, cy, rx, ry], the eye the crew drawing's lids close over): every light, nearly grey
 * path centred inside the eye, the white and its shading.
 */
function whitesOf(id, [cx, cy, rx, ry]) {
  return pathsOf(id).filter(({ fill, box: [x0, y0, x1, y1] }) => {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return ((mx - cx) / rx) ** 2 + ((my - cy) / ry) ** 2 < 1 && x1 - x0 < 2.2 * rx && y1 - y0 < 2.4 * ry && isWhite(fill);
  });
}

// ---------- An eye ----------

/**
 * Mends a row-by-row edge: an inward notch up to 2 * MEND tall (where a seam of the trace or a fleck broke the
 * dark for a few rows) takes its neighbours' line. Nothing moves outward: the mended edge is never further out than
 * the rows on either side of the notch (a morphological opening of the edge).
 */
function mendEdge(xs) {
  const k = Math.round(MEND / ROW), near = (vs, i, pick) => pick(...vs.slice(Math.max(0, i - k), i + k + 1));
  const low = xs.map((_, i) => near(xs, i, Math.min));
  return low.map((_, i) => near(low, i, Math.max));
}

/** The left edge, at height y, of the eye the crew drawing's lids close over (the ellipse [cx, cy, rx, ry]). */
const eyeLeft = ([cx, cy, rx, ry], y) => cx - rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));

/**
 * One eye of a traced head, read from its paths row by row. Each row: the white as painted ([wl, wr], whatever is
 * drawn over it left out); the dark beside it toward the eye's corner, to its own far end (end, mended); the left edge
 * of the eye the lids close over (inside); and the opening's corner, the nearer of the two. From the middle half of
 * the rows: the iris (its width, the middle of its old place, its colour) and how far it moves for its middle to be
 * the opening's middle (shift). whole: the dark is the iris itself, filling the eye to its corner, as in every near
 * eye; otherwise (a far eye at the face's edge) the dark runs on into the outline, and the iris takes IRIS_SHARE of
 * the opening. centre is the iris's new middle; its oval runs from under the upper lid (top) to its traced lowest
 * point (bottom), widest at waist.
 */
export function eyeOf(id, index) {
  const eye = HEADS[id]?.eyes?.[index];
  if (!eye) throw new Error(`No eye ${index} in ${id}'s traced head`);
  const [cx, , rx] = eye, whites = whitesOf(id, eye);
  if (!whites.length) throw new Error(`No white found in ${id}'s eye ${index}`);
  const wpolys = whites.flatMap(w => w.polys), [, wy0, , wy1] = boxOf(wpolys);
  const paths = pathsOf(id), x0 = cx - REACH * rx, x1 = cx + REACH * rx, read = [];
  for (let y = wy0 + ROW / 2; y < wy1; y += ROW) {
    const spans = spansAt(wpolys, y);
    if (!spans.length) continue;
    const row = paintRow(paths, y, x0, x1), at = x => Math.floor((x - x0) / STEP);
    const dark = i => i >= 0 && row[i] && isDark(row[i]);
    let i0 = -1, i1 = -1;
    for (let i = Math.max(0, at(spans[0][0])); i <= Math.min(row.length - 1, at(spans[spans.length - 1][1])); i++) {
      if (row[i] && isWhite(row[i])) { if (i0 < 0) i0 = i; i1 = i; }
    }
    if (i0 < 0) continue;
    // Toward the corner: across the trace's seam, then the dark (a fleck of other colour inside it is carried over).
    let i = i0 - 1, seam = 0;
    while (i >= 0 && !dark(i) && seam < SEAM) { i--; seam += STEP; }
    let dl = i0;
    const colours = [];
    while (dark(i)) {
      colours.push(row[i]); dl = i; i--;
      let j = i;
      while (j >= 0 && !dark(j) && i - j < FLECK) j--;
      if (dark(j) && i - j < FLECK) i = j;
    }
    read.push({ y: r2(y), wl: x0 + i0 * STEP, wr: x0 + (i1 + 1) * STEP, dl: x0 + dl * STEP, colours });
  }
  if (read.length < 8) throw new Error(`Too little white read in ${id}'s eye ${index}`);
  const mended = mendEdge(read.map(r => r.dl));
  const rows = read.map((r, k) => {
    const inside = eyeLeft(eye, r.y);
    return { ...r, end: mended[k], inside, corner: Math.max(mended[k], inside) };
  });
  const mid = rows.slice(Math.floor(rows.length / 4), Math.ceil((rows.length * 3) / 4));
  const at = key => median(mid.map(r => r[key]));
  const wl = at('wl'), wr = at('wr'), end = at('end'), corner = at('corner');
  const whole = end >= at('inside') - SLACK && wl - corner <= IRIS_SHARE * (wr - corner);
  const width = whole ? wl - corner : IRIS_SHARE * (wr - corner);
  const centre = (corner + wr) / 2, middle = wl - width / 2, shift = centre - middle;
  // The iris's oval: widest where the white's edge reaches furthest in, its lowest point the lowest row the old iris
  // still lies beside the white, its top under the upper lid.
  const beside = rows.filter(r => r.wl - r.corner >= 0.3 * width);
  const inner = rows.slice(Math.floor(rows.length * 0.2), Math.ceil(rows.length * 0.8));
  const waist = inner.reduce((best, r) => (r.wl > best.wl ? r : best), inner[0]).y;
  const bottom = Math.max(waist + width / 4, (beside.length ? beside[beside.length - 1].y : rows[rows.length - 1].y) + ROW / 2);
  const top = rows[0].y - ROW / 2 - width;
  // The iris's colour is the dark most painted beside the white; the white's, the light most painted in it.
  const iris = mostOf(mid.flatMap(r => r.colours));
  const sclera = mostOf(mid.flatMap(r => paintRow(paths, r.y, r.wl, r.wr).filter(c => c && isWhite(c))));
  return { id, index, eye, whites, rows, wl, wr, end, corner, whole, width, middle, shift, centre, waist, top, bottom, iris, sclera };
}

const cache = new Map();
/** Each eye of a head, read once ([] for Echo, whose eyes are behind the visor). */
export function eyesOf(id) {
  if (!cache.has(id)) cache.set(id, Object.freeze((HEADS[id]?.eyes ?? []).map((_, i) => Object.freeze(eyeOf(id, i)))));
  return cache.get(id);
}

// ---------- The shapes this view adds ----------

/**
 * A shape from rows: for each run of rows open from left to right, its left side down the rows and its right side
 * back up, the first and last rows reaching half a row further, to the edge they were read for. '' if none.
 */
function shapeOf(rows, left, right) {
  const runs = [];
  let run = null;
  for (const r of rows) {
    const a = left(r), b = right(r);
    if (a < b) { if (!run) runs.push(run = []); run.push([r.y, a, b]); }
    else run = null;
  }
  return runs.filter(rn => rn.length >= 2).map(rn => {
    const [y0, a0, b0] = rn[0], [y1, a1, b1] = rn[rn.length - 1];
    const ends = [[y0 - ROW / 2, a0, b0], ...rn, [y1 + ROW / 2, a1, b1]];
    const pts = [...ends.map(([y, a]) => [a, y]), ...ends.slice().reverse().map(([y, , b]) => [b, y])];
    return `M${pts.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}Z`;
  }).join('');
}

/**
 * Where the white laid in the iris's old place starts on a row: a fine line short of the opening's corner, and above
 * the iris's waist (or anywhere in an eye whose dark runs on past the iris) no further out than the far white
 * mirrored about the iris's new middle, so the upper lid's line and the eye's outline keep their traced width. Only
 * on rows where the white meets the iris: under the upper lid's line, where the white begins further in, nothing is
 * laid (from is then past the white's edge).
 */
const whiteFrom = e => r => {
  if (r.wl > e.wl + e.width / 4) return Infinity;
  return e.whole && r.y > e.waist ? r.corner + INSET : Math.max(2 * e.centre - r.wr, r.corner + INSET);
};

const shapes = new Map();
/**
 * The shapes of one eye of the view: the white laid in the iris's old place (from whiteFrom to the white as painted),
 * the eye's opening (that and the white as painted), and the iris at its new place, an oval of its old width, its
 * top half under the upper lid and its lower half down to its traced lowest point.
 */
export function eyeShapes(e) {
  if (!shapes.has(e)) {
    const from = whiteFrom(e), a = e.width / 2, c = e.centre, up = e.waist - e.top, down = e.bottom - e.waist;
    shapes.set(e, Object.freeze({
      white: shapeOf(e.rows, from, r => r.wl),
      opening: shapeOf(e.rows, r => Math.min(r.wl, from(r)), r => r.wr),
      iris: `M${num(c - a)} ${num(e.waist)}A${num(a)} ${num(up)} 0 0 1 ${num(c + a)} ${num(e.waist)}A${num(a)} ${num(down)} 0 0 1 ${num(c - a)} ${num(e.waist)}Z`,
    }));
  }
  return shapes.get(e);
}

// ---------- The art ----------

/**
 * The 'at-you' art of a head, as defs: the approved art (headArt, unchanged, the same paths in the same order) under
 * the id artId, with each eye's new parts after it, clipped to the eye's opening and to the eye the lids close over:
 * the white laid in the iris's old place, and the iris at the opening's middle in its own traced colour. The traced
 * irises are flat, one colour, with no highlights to move. For crewHead's art: { ref }, artId is ref + '-' + the id.
 */
export function atYouArt(id, artId) {
  if (!HEADS[id]) throw new Error(`Not one of the crew's heads: ${id}`);
  const art = headArt(id, artId);
  if (!art.endsWith('</g>')) throw new Error(`The crew drawing's art for ${id} is not one group`);
  let clips = '', eyes = '';
  eyesOf(id).forEach((e, i) => {
    const s = eyeShapes(e), open = `${artId}-open${i}`, lid = `${artId}-eye${i}`, [cx, cy, rx, ry] = e.eye;
    clips += `<clipPath id="${open}"><path d="${s.opening}"/></clipPath><clipPath id="${lid}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>`;
    eyes += `<g clip-path="url(#${lid})"><g clip-path="url(#${open})"><path d="${s.white}" fill="${e.sclera}"/><path d="${s.iris}" fill="${e.iris}"/></g></g>`;
  });
  return `${clips}${art.slice(0, -4)}${eyes}</g>`;
}

/**
 * Defines a head's 'at-you' art on an ink canvas and returns crewHead's art option for it ({ ref }): for a figure
 * drawn by the room people's rig, pass it as drawTurned's art with the head's view 'front'.
 */
export function atYouArtRef(cv, id) {
  const ref = cv.uid('at-you');
  cv.def(atYouArt(id, `${ref}-${id}`));
  return { ref };
}

/**
 * A traced head in any of HEAD_VIEWS, as crewHead draws the others (cv: the crew's ink canvas; c: the character;
 * motion: { blink, sway, lift }; opts: crewHead's). 'at-you' is the 'front' drawing on the view's art; Echo's is
 * Echo's 'front', as the art has no eyes to move.
 */
export function crewHeadView(cv, c, view = 'front', motion = {}, opts = {}) {
  if (!HEAD_VIEWS.includes(view)) throw new Error(`Not a view of the crew's heads: ${view}`);
  if (view !== AT_YOU) return crewHead(cv, c, view, motion, opts);
  if (!HEADS[c.id]?.eyes?.length) return crewHead(cv, c, 'front', motion, opts);
  return crewHead(cv, c, 'front', motion, { ...opts, art: atYouArtRef(cv, c.id) });
}
