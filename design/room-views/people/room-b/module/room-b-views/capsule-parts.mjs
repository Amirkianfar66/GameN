// The food capsule's parts that code draws, fitted to the capsule as a view's picture paints it (the Lead, 18
// November: "the light, the unknown shutter, the hatch's opening, the tray, the portion and the wrapper" follow the
// painted hatch and the painted lens, not the sheet's projection).
//
// The room paints the capsule closed, its lens dark. Code lays over it only what changes:
//   the light: stocked, the lens lit warm; empty, nothing (the painted lens is dark glass, unlit); not known, a steel
//     shutter down over the lens. It is neither lit nor dark glass, so not known never looks empty;
//   a visit: the hatch sliding up into the housing (the hatch that moves is the painted one), the dark compartment
//     behind it, the tray with a portion, and the wrapper that goes back on it.
// No number, no word, no team colour (the approved capsule's own rule, design/ship-life/capsule.mjs). The colours are
// the approved capsule's, as the groundwork has them (room-b-visit/capsule.mjs).
// Room B, all five views: nothing here is in the repository.

const SVG = 'http://www.w3.org/2000/svg';
export const STATES = Object.freeze(['stocked', 'empty', 'unknown']);
const GLOW = '#F7DFA3', INSIDE = '#141922', INK = '#1A1420';
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});
const PAPER = Object.freeze({plain: '#F4EBDD', shade: '#E3D6C2', deep: '#CBBBA2'});
/** How far up the hatch goes when it is open, in shares of its own height: its handle stays in sight at the top. */
export const SLIDE = 0.84;
/** Where the painted handle is on the hatch, and the tray in the compartment: shares of the hatch's height from its top. */
export const ON_HATCH = Object.freeze({handle: 0.88, tray: 0.74});
const r2 = n => Math.round(n * 100) / 100;
let mounted = 0;

/**
 * The places on a painted hatch, on whatever stage its corners are given for. hatch: its corners (top left, top
 * right, bottom right, bottom left).
 * Returns {at(u, v), up, slide, handleShut, handleOpen, tray, out}: at(u, v) is the point u across (0 left, 1 right)
 * and v down (0 top, 1 bottom); up is the unit vector the hatch slides along and slide how far; the rest are where a
 * hand goes: the handle shut and open, the portion on the tray, and just outside the opening.
 */
export function hatchPlaces(hatch) {
  const [tl, tr, br, bl] = hatch;
  const at = (u, v) => { const a = [tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u], b = [bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; };
  const top = at(0.5, 0), bottom = at(0.5, 1), tall = Math.hypot(bottom[0] - top[0], bottom[1] - top[1]) || 1;
  const up = [(top[0] - bottom[0]) / tall, (top[1] - bottom[1]) / tall], slide = SLIDE * tall;
  const handleShut = at(0.5, ON_HATCH.handle), wide = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]);
  return {
    at, up, slide, tall, wide, handleShut,
    handleOpen: [handleShut[0] + up[0] * slide, handleShut[1] + up[1] * slide],
    tray: at(0.5, ON_HATCH.tray - 0.11),
    out: [at(0.62, 0.8)[0] + wide * 0.18, at(0.62, 0.8)[1] + tall * 0.06],
  };
}

/**
 * Mounts the capsule's code parts on a stage. size: the stage's [width, height] (px). hatch: the painted hatch's
 * corners on the stage. lens: {x, y, r}: the painted glass. picture: {href, left, top, width, height}: the painted
 * capsule's layer as it lies on the stage; the hatch that slides is cut from it.
 * Returns {el, places, set({state, open, portion, wrapper}), shown, dispose()}: el goes just above the capsule's
 * painted layer. open: 0 shut to 1 open. A portion lies on the tray only in a stocked capsule.
 */
export function mountCapsuleParts({size: [W, H], hatch, lens, picture, document: doc = globalThis.document}) {
  const pre = `rbc-${(mounted += 1)}`, places = hatchPlaces(hatch), {at} = places;
  const path = pts => `M${pts.map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z`;
  const quad = (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const whole = path(quad(0, 0, 1, 1)), k = places.tall / 30;
  // The tray across the compartment, and what lies on it.
  const trayL = at(0.05, ON_HATCH.tray), trayR = at(0.95, ON_HATCH.tray);
  const portion = quad(0.2, ON_HATCH.tray - 0.21, 0.8, ON_HATCH.tray - 0.015), band = quad(0.4, ON_HATCH.tray - 0.21, 0.5, ON_HATCH.tray - 0.015);
  const wc = at(0.54, ON_HATCH.tray - 0.1), crumple = [[-5, -3], [0, -5], [5, -2], [4, 3], [-1, 5], [-5, 2]].map(([x, y]) => [wc[0] + x * k * 1.05, wc[1] + y * k * 0.62]);
  // The lens: lit, or shuttered.
  const {x: lx, y: ly, r: lr} = lens, sw = lr * 1.75, sh = lr * 1.3;
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-rb-capsule', '');
  svg.style.cssText = `position:absolute;display:block;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;pointer-events:none;max-width:none;max-height:none`;
  svg.innerHTML = `<defs>`
    + `<clipPath id="${pre}-open"><path d="${whole}"/></clipPath>`
    + `<radialGradient id="${pre}-halo"><stop offset="0" stop-color="${GLOW}" stop-opacity="0.8"/><stop offset="0.3" stop-color="#F2A860" stop-opacity="0.4"/><stop offset="1" stop-color="#EC793C" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${pre}-lit" cx="0.42" cy="0.4" r="0.7"><stop offset="0" stop-color="#FFF6D8"/><stop offset="0.55" stop-color="${GLOW}"/><stop offset="1" stop-color="#F2B56A"/></radialGradient>`
    + `<linearGradient id="${pre}-in" gradientUnits="userSpaceOnUse" x1="${r2(at(0.5, 0)[0])}" y1="${r2(at(0.5, 0)[1])}" x2="${r2(at(0.5, 1)[0])}" y2="${r2(at(0.5, 1)[1])}"><stop offset="0" stop-color="#05040A" stop-opacity="0.85"/><stop offset="0.45" stop-color="#05040A" stop-opacity="0.15"/><stop offset="1" stop-color="#3B2A4A" stop-opacity="0.35"/></linearGradient>`
    + `</defs>`
    // What a visit shows: the compartment, the tray and what lies on it, and the painted hatch on its way up.
    + `<g data-cap="opening" display="none"><g clip-path="url(#${pre}-open)">`
    + `<path d="${whole}" fill="${INSIDE}"/><path d="${whole}" fill="url(#${pre}-in)"/>`
    + `<path d="M${r2(trayL[0])} ${r2(trayL[1] + 0.9 * k)}L${r2(trayR[0])} ${r2(trayR[1] + 0.9 * k)}" stroke="${STEEL.deep}" stroke-width="${r2(2.2 * k)}"/><path d="M${r2(trayL[0])} ${r2(trayL[1])}L${r2(trayR[0])} ${r2(trayR[1])}" stroke="${STEEL.light}" stroke-width="${r2(1.4 * k)}"/>`
    + `<g data-cap="portion"><path d="${path(portion)}" fill="${PAPER.plain}" stroke="${INK}" stroke-width="${r2(0.9 * k)}" stroke-linejoin="round"/><path d="${path(band)}" fill="${STEEL.light}"/></g>`
    + `<g data-cap="wrapper" display="none"><path d="${path(crumple)}" fill="${PAPER.deep}" stroke="${INK}" stroke-width="${r2(0.8 * k)}" stroke-linejoin="round"/><path d="M${r2(wc[0] - 3 * k)} ${r2(wc[1] - 0.4 * k)}L${r2(wc[0] - 0.4 * k)} ${r2(wc[1] + 1 * k)}M${r2(wc[0] + 0.8 * k)} ${r2(wc[1] - 1.8 * k)}L${r2(wc[0] + 2.6 * k)} ${r2(wc[1] + 0.2 * k)}" stroke="#8E7C66" stroke-width="${r2(0.5 * k)}" fill="none"/></g>`
    + `<g data-cap="hatch"><image href="${picture.href}" x="${picture.left}" y="${picture.top}" width="${picture.width}" height="${picture.height}" preserveAspectRatio="none" clip-path="url(#${pre}-open)"/></g>`
    // The housing's own shade on the top of the opening, so the hatch goes up into something.
    + `<path d="${path(quad(0, 0, 1, 0.1))}" fill="#05040A" opacity="0.35"/>`
    + `</g></g>`
    // The light.
    + `<g data-cap-light="stocked"><ellipse cx="${r2(lx)}" cy="${r2(ly)}" rx="${r2(lr * 3.5)}" ry="${r2(lr * 3.3)}" fill="url(#${pre}-halo)"/><circle cx="${r2(lx)}" cy="${r2(ly)}" r="${r2(lr * 0.94)}" fill="url(#${pre}-lit)" stroke="${INK}" stroke-width="${r2(Math.max(0.5, lr * 0.14))}"/><circle cx="${r2(lx - lr * 0.3)}" cy="${r2(ly - lr * 0.32)}" r="${r2(lr * 0.24)}" fill="#fff" opacity="0.8"/></g>`
    + `<g data-cap-light="unknown" display="none"><rect x="${r2(lx - sw)}" y="${r2(ly - sh)}" width="${r2(sw * 2)}" height="${r2(sh * 2)}" rx="${r2(lr * 0.28)}" fill="${STEEL.pale}" stroke="${INK}" stroke-width="${r2(Math.max(0.6, lr * 0.2))}"/>`
    + [-0.42, 0.02, 0.46].map(v => `<path d="M${r2(lx - sw * 0.82)} ${r2(ly + sh * v)}H${r2(lx + sw * 0.82)}" stroke="${STEEL.mid}" stroke-width="${r2(Math.max(0.45, lr * 0.16))}"/>`).join('')
    + [-1, 1].map(side => `<circle cx="${r2(lx + side * sw * 0.78)}" cy="${r2(ly - sh * 0.72)}" r="${r2(Math.max(0.35, lr * 0.11))}" fill="${STEEL.deep}"/>`).join('') + `</g>`;
  const all = selector => [...svg.querySelectorAll(selector)];
  const opening = all('[data-cap="opening"]'), hatchEl = all('[data-cap="hatch"]'), portionEl = all('[data-cap="portion"]'), wrapperEl = all('[data-cap="wrapper"]'), lights = all('[data-cap-light]');
  const show = (els, on) => { for (const el of els) { if (on) el.removeAttribute('display'); else el.setAttribute('display', 'none'); } };
  const now = {state: 'stocked', open: 0, portion: false, wrapper: false};
  function set(next = {}) {
    Object.assign(now, next);
    if (!STATES.includes(now.state)) throw new Error(`A capsule is ${STATES.join(', ')}, not ${now.state}`);
    const open = Math.max(0, Math.min(1, now.open));
    for (const el of lights) show([el], el.getAttribute('data-cap-light') === now.state);
    // Shut, the painting is the capsule: nothing of the opening is drawn.
    show(opening, open > 0.004);
    for (const el of hatchEl) el.setAttribute('transform', `translate(${r2(places.up[0] * places.slide * open)} ${r2(places.up[1] * places.slide * open)})`);
    // A portion lies on the tray only when the capsule is stocked; nothing of the kind shows when it is not known.
    show(portionEl, now.portion && now.state === 'stocked');
    show(wrapperEl, now.wrapper && now.state === 'stocked');
  }
  set();
  return {el: svg, places, set, get shown() { return {...now}; }, dispose() { svg.remove(); }};
}
