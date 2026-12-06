// For the measures (it runs in the page): a walker's head drawn again with no light on it, in the crew's plain ink,
// alone, in the walker's own place on the stage. It is how the face is told from the hair.
// The approved faces are traced drawings: a few hundred flat shapes, with no word on which is skin. Each shape is
// classed by its own colour against the crew's skin colour for that person: skin is a shape of the skin's own hue,
// no more vivid than it, and not much darker or lighter (the limits are SKIN, below). The head is then drawn with
// every skin shape in one flat colour and everything else in another, so a capture says where the skin shows. The
// face is taken as the skin and what lies between the skin in a row (eyes, brows, mouth, glasses). A head seen from
// behind shows no face.
// Room A, views A to E: development files.
import {ink, crew} from '../page/people/room-b-people/lib.mjs';
import {drawTurned, skeleton} from '../page/people/room-b-people/turn.mjs';
import {TURNED_HEADS} from '../page/people/room-b-people/heads.mjs';
import {CHOSEN_HEADS} from '../page/people/room-b-views/heads-chosen.mjs';
import {VIEW} from '../page/people/room-b-people/draw.mjs';

let made = 0;
/** The kind of head a drawing has, and whether it is drawn the other way round: as the tags' outlines are kept (drawn.mjs). */
export function headKindOf(entry) {
  const h = entry.v.pose.head ?? {}, sk = skeleton(entry.v.pose, entry.v.view), turned = h.kind === 'turned';
  return {kind: turned ? 'turned' : (h.view ?? 'front'), flip: turned ? sk.headTurn < -30 : Boolean(sk.headFlip), head: sk.head};
}
/**
 * A shape counts as skin when its colour, against the person's own skin colour (OKLCH): is within hue degrees of its
 * hue; is at least chromaLeast as vivid and at most chromaOver more vivid than it (a headband of the same hue is
 * more vivid; hair and its lights are duller); and is no more than darker below, or lighter above, its lightness.
 */
export const SKIN = Object.freeze({hue: 12, chromaLeast: 0.07, chromaOver: 0.012, darker: 0.2, lighter: 0.06});
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function oklch(hex) {
  const n = parseInt(hex.slice(1), 16), r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360};
}
export function isSkin(hex, skinHex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return false;
  const c = oklch(hex), s = oklch(skinHex), dh = Math.abs(((c.h - s.h + 540) % 360) - 180);
  return dh <= SKIN.hue && c.C >= SKIN.chromaLeast && c.C <= s.C + SKIN.chromaOver && c.L >= s.L - SKIN.darker && c.L <= s.L + SKIN.lighter;
}
function draw(walker, entry) {
  const cv = ink.inkCanvas(`plain-${walker.id}-${(made += 1)}`);
  drawTurned(cv, crew.CREW[walker.id], entry.v.pose, entry.v.view, {heads: {...TURNED_HEADS, ...CHOSEN_HEADS, ...(entry.heads ?? {})}, props: entry.props ?? {}, live: true, only: ['head']});
  const twin = walker.figure.cloneNode(false);
  twin.removeAttribute('data-rb-walker');
  twin.setAttribute('data-ra-plain-head', walker.id);
  twin.innerHTML = `<defs>${cv.defs()}</defs><g transform="${VIEW.mirror}">${cv.layer('body')}</g>`;
  twin.style.display = 'block';
  twin.style.visibility = 'visible';
  return twin;
}
/**
 * walker: a mounted walker (walker.mjs), showing entry. Returns an element like the walker's own figure, in the same
 * place, holding only the head in plain ink; the caller puts it on the stage and takes it off again.
 */
export const plainHead = (walker, entry) => draw(walker, entry);
/** The two flat colours of skinHead: skin, and everything else. */
export const FLAT = Object.freeze({skin: '#00FF00', rest: '#FF00FF'});
/**
 * The same head with every skin shape in FLAT.skin and everything else in FLAT.rest, with no shading, pattern or
 * see-through left: in a capture, a pixel that is FLAT.skin is skin that shows.
 */
export function skinHead(walker, entry) {
  const twin = draw(walker, entry), skin = crew.CREW[walker.id].skin;
  for (const el of twin.querySelectorAll('*')) {
    if (el.closest('clipPath, mask')) continue;
    for (const name of ['opacity', 'fill-opacity', 'stroke-opacity', 'filter']) el.removeAttribute(name);
    const fill = el.getAttribute('fill'), stroke = el.getAttribute('stroke');
    // A pattern over a shape (hatching, grain) is left out: the shape under it has its own colour.
    if (fill && /^url\(/.test(fill)) el.setAttribute('fill', 'none');
    else if (fill && fill !== 'none') el.setAttribute('fill', isSkin(fill, skin) ? FLAT.skin : FLAT.rest);
    else if (!fill && ['path', 'rect', 'circle', 'ellipse', 'polygon'].includes(el.tagName) && !el.closest('defs')) el.setAttribute('fill', FLAT.rest);
    if (stroke && stroke !== 'none') el.setAttribute('stroke', FLAT.rest);
  }
  return twin;
}
