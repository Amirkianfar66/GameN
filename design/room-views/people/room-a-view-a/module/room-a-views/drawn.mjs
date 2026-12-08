// Room A: what of a walker's drawing the name tags go by, worked out with nothing drawn.
// A visit's tags are planned for the whole visit before its drawings are made, so the plan cannot look at pixels.
// The Lead's rulings of 30 November 2026:
//   - a walker's tag at the feet is placed by the drawn feet: its top is the usual gap below the lowest drawn pixel
//     (low, and each boot's own: boots), worked out from the drawing's skeleton;
//   - a station's tag hides when any pixel of a walker's face is under it, or 1% or more of the walker's head, hair
//     included (head, and its outline as rows: headRows; the face's rows: face; the head's area: headArea);
//   - a station's tag also hides while a walker's drawing lies under a tenth or more of it (rows: the drawing's
//     outline as rows, as it shows in the view, behind whatever stands nearer);
//   - a person who stands up has the walker's tag from the rise's first drawing, so the box the tags use follows the
//     head up from the station's pose (drop).
// The heads' outlines and the drawings' are measured from the drawn pixels of one view's own visits
// (tools/measure-heads.mjs writes measured-heads-<view>.mjs, tools/measure-outlines.mjs measured-outlines-<view>.mjs),
// and the view's stage hands them in: a view's tags go by that view's drawings alone.
// The numbers here are held to the drawn pixels by checks on every drawing of every visit (tools/walker-pixels.mjs,
// tools/tags-over-walker.mjs).
// Room A, views A to E: development files.
import {crew} from '../room-b-people/lib.mjs';
import {skeleton} from '../room-b-people/turn.mjs';
import {VIEW} from '../room-b-people/draw.mjs';
import {STAND} from '../room-b-visit/stand.mjs';
import {carriedBy} from '../room-b-visit/walk.mjs';

const {CREW} = crew;
const rad = a => (a * Math.PI) / 180;
/**
 * The boots' soles, as the crew's figure draws them about the ankle (drawing units, y down): the two lower corners of
 * the sole seen from the side (the toe first, for a boot whose toe points to the picture's left) and from behind.
 */
const SOLE = Object.freeze({side: Object.freeze([[-19.8, 16.8], [8.6, 16.8]]), back: Object.freeze([[-8.6, 16.4], [8.6, 16.4]])});
/**
 * How far the drawn pixels reach below the sole's corners (drawing units): the sole's line and the ink's roughness.
 * By measure it is 0.6 to 3.5 on the three stages; the most is taken, so the lowest drawn pixel is never under it.
 */
export const SOLE_INK = 3.5;
/** Half a boot's width at the ankle (drawing units): a boot reaches this far to each side of its ankle at the least. */
const BOOT_HALF = 9;
/**
 * A head no measure knows: one row that holds every head the view's measure has, either way round (drawing units
 * about the head's point: [top, bottom, left, right]), and at the least a head's usual size. All of it counts as face.
 */
const USUAL = Object.freeze([-45, 25, -30, 30]);
const read = new WeakMap();
/** A view's measured heads, read once: by person and kind, {rows, face, area}, rows as [top, bottom, left, right]. */
function headsOf(heads) {
  if (!heads?.people) return {people: {}, any: {rows: [USUAL], face: [USUAL], area: (USUAL[1] - USUAL[0]) * (USUAL[3] - USUAL[2])}};
  if (!read.has(heads)) {
    const rowsOf = h => (h ? Array.from({length: h.rows.length / 2}, (_, k) => [Math.max(h.top, h.from + k * heads.row), Math.min(h.bottom, h.from + (k + 1) * heads.row), h.rows[2 * k], h.rows[2 * k + 1]]) : []);
    const people = Object.fromEntries(Object.entries(heads.people).map(([id, kinds]) => [id, Object.fromEntries(Object.entries(kinds).map(([kind, h]) => [kind, {rows: rowsOf(h), face: rowsOf(h.face), area: h.area}]))]));
    const all = Object.values(people).flatMap(kinds => Object.values(kinds)).flatMap(h => h.rows).reduce((a, r) => [Math.min(a[0], r[0]), Math.max(a[1], r[1]), Math.min(a[2], r[2], -r[3]), Math.max(a[3], r[3], -r[2])], [...USUAL]);
    read.set(heads, {people, any: {rows: [all], face: [all], area: (all[1] - all[0]) * (all[3] - all[2])}});
  }
  return read.get(heads);
}
const decoded = new WeakMap();
/**
 * A drawing's measured outline, as rows of boxes [left, top, right, bottom] in drawing units from the feet's point
 * (as the stage has them), or null where the view's measure has none for it.
 * The time at the food unit has one outline for the visit's kind ("at-stocked"): the plan numbers those drawings as
 * it makes them, and a number there does not name the same pose on every stage.
 */
function outlineOf(outlines, id, drawing) {
  const key = drawing.replace(/^at-([a-z]+)-\d+$/, 'at-$1'), text = outlines?.people?.[id]?.[key];
  if (text === undefined) return null;
  let mine = decoded.get(outlines);
  if (!mine) decoded.set(outlines, (mine = new Map()));
  const name = `${id} ${key}`;
  if (!mine.has(name)) {
    // Whole numbers from -128 to 127, as text: the first row's place, then left and right for each row down.
    const bytes = Array.from(atob(text), ch => { const v = ch.charCodeAt(0); return v > 127 ? v - 256 : v; }), rows = [];
    for (let i = 1, k = bytes[0]; i + 1 < bytes.length; i += 2, k += 1) if (bytes[i] < bytes[i + 1]) rows.push([bytes[i], k * outlines.row, bytes[i + 1], (k + 1) * outlines.row]);
    mine.set(name, rows);
  }
  return mine.get(name);
}

const standing = new Map();
/** Where a person's neck is when they stand, in the room's units: the pose every walk starts and ends in. */
function standingNeck(id) {
  if (!standing.has(id)) standing.set(id, carriedBy(CREW[id], {...STAND}).neck);
  return standing.get(id);
}

/**
 * id: the walker. entry: one drawing of a walk's plan or of a rise (walker.mjs), with its view worked out (entry.v).
 * heads: the view's measured heads (HEADS_MEASURED of its measured-heads file), or nothing. outlines: the view's
 * measured outlines (OUTLINES_MEASURED), or nothing.
 * Returns, in drawing units from the feet's point (the figure's anchor), as the stage has them (x to the stage's
 * right, y down; the figure is mirrored about its anchor):
 *   low:   the lowest drawn pixel, below the feet's point;
 *   boots: the two boots, each {x: its ankle, left, right: how far its sole reaches, low: its own lowest drawn pixel};
 *   drop:  how far the neck is under where it is when the person stands (0 for anyone walking or standing): the box
 *          the tags use is lower by this while someone gets up or settles;
 *   head:  the head's box, [left, top, right, bottom];
 *   headRows: the head's outline as rows, each a box [left, top, right, bottom], top to bottom;
 *   face:  the face's rows, the same way (none for a head seen from behind);
 *   headArea: the drawn head's area (units, squared; the least it has);
 *   rows:  the whole drawing's outline as rows of boxes, as it shows in the view, or null where it is not measured.
 */
export function drawnOf(id, entry, heads = null, outlines = null) {
  const sk = skeleton(entry.v.pose, entry.v.view), [ax, ay] = VIEW.anchor;
  let low = -Infinity;
  const boots = [];
  for (const side of ['N', 'F']) {
    const a = sk[`a${side}`], foot = sk[`foot${side}`] ?? {};
    if (foot.type === 'none') { low = Math.max(low, a[1]); boots.push({x: ax - a[0], left: ax - a[0] - BOOT_HALF, right: ax - a[0] + BOOT_HALF, low: a[1] - ay}); continue; }
    // As turn.mjs draws the boot: seen from behind when the person is nearly end-on, else from the side, its toe
    // the way the person faces; turned about the ankle by the foot's own angle.
    const view = foot.view ?? (Math.abs(sk.cam.s) < 0.4 ? 'back' : 'side'), dir = foot.dir ?? (sk.cam.s >= 0 ? -1 : 1), t = rad(foot.angle ?? 0);
    let own = -Infinity, x0 = a[0] - BOOT_HALF, x1 = a[0] + BOOT_HALF;
    for (const [x, y] of SOLE[view === 'back' ? 'back' : 'side']) {
      const along = view === 'back' ? x : x * -dir, px = a[0] + along * Math.cos(t) - y * Math.sin(t);
      own = Math.max(own, a[1] + along * Math.sin(t) + y * Math.cos(t));
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
    }
    low = Math.max(low, own);
    boots.push({x: ax - a[0], left: ax - x1, right: ax - x0, low: own + SOLE_INK - ay});
  }
  const drop = entry.kind === 'rise' ? Math.max(0, sk.neck[1] - entry.v.view.p2(standingNeck(id))[1]) : 0;
  const h = entry.v.pose.head ?? {}, turned = h.kind === 'turned', kind = turned ? 'turned' : (h.view ?? 'front');
  const known = headsOf(heads), mine = known.people[id]?.[kind] ?? known.any, flip = turned ? sk.headTurn < -30 : Boolean(sk.headFlip);
  const hx = ax - sk.head[0], hy = sk.head[1] - ay;
  const on = ([top, bottom, left, right]) => (flip ? [hx - right, hy + top, hx - left, hy + bottom] : [hx + left, hy + top, hx + right, hy + bottom]);
  const headRows = mine.rows.map(on);
  const head = headRows.reduce((all, r) => [Math.min(all[0], r[0]), Math.min(all[1], r[1]), Math.max(all[2], r[2]), Math.max(all[3], r[3])]);
  return {low: low + SOLE_INK - ay, boots, drop, head, headRows, face: mine.face.map(on), headArea: mine.area, rows: outlineOf(outlines, id, entry.key)};
}

/**
 * The same on a stage: placed is where the drawing stands there ({feet, unit}: walker.mjs placeOn).
 * Returns {low, boots, drop, head, headRows, face, headArea, rows} in the stage's px, with unit, and the numbers the
 * tags' even move is worked out in, in drawing units from the feet's point (lowU: each boot's low is in boots[i].lowU;
 * headTopU: the head's highest drawn pixel).
 */
export function drawnOn(id, entry, placed, heads = null, outlines = null) {
  const d = drawnOf(id, entry, heads, outlines), u = placed.unit, [x, y] = placed.feet, on = b => [x + b[0] * u, y + b[1] * u, x + b[2] * u, y + b[3] * u];
  return {
    unit: u, low: y + d.low * u, lowU: d.low, drop: d.drop * u, head: on(d.head), headTopU: d.head[1], headRows: d.headRows.map(on), face: d.face.map(on), headArea: d.headArea * u * u,
    boots: d.boots.map(b => ({x: x + b.x * u, left: x + b.left * u, right: x + b.right * u, low: y + b.low * u, lowU: b.low})),
    rows: d.rows ? d.rows.map(on) : null,
  };
}
