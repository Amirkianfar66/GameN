// Runtime source of the room scene's painted path (0.7.0): the painted rooms (0.8.0: room-views-1.1.0, Rooms A and B), one
// view from each player's place, Room B first. The owner approved the painted rooms for the game's room view on 30 November 2026
// (recorded on #280); Room B's five views are the page the owner accepted on 18 November.
//
// A view is a painted plate and the bands lifted from it, drawn far to near with the people between them
// (room-views-room-b.mjs, `order`). Every number is in the plate's pixels: each phone shows the same 854.5 pixels across,
// centred on the same row, so a phone only scales and moves the plate, and the frame never changes while the stage keeps
// its size. The people are not drawn here: each person's place has two slots in the order (the body, and the parts drawn
// in front of the bands that cover it), where the people's own module mounts them.
//
// The sky in the openings is the room scene's own voyage (ambient.mjs, the `windows` option of 0.6.0), placed as the
// accepted page placed it (the people's skylight.mjs, by the Motion & Cinematics builder): the glass cut to the stage,
// the home world low in the skylight, a wall window with no home world and its clock ahead of the skylight's so that
// nothing the ship passes is in both at once, and each cut to the plate's own black by the opening's mask.
//
// With the lights out (0.7.0, my design for the owner's approval): the whole room by the game's night rule
// (lighting.mjs: every colour to the ink-to-steel ramp by the root of its luminance, with a trace of its hue), the
// voyage dimmed by the night rule's space mix, and nobody drawn.
//
// 0.8.0: Room A joins, from the same release (room-views-1.1.0, Rooms A and B; Room B's copies are 1.0.0's byte for
// byte), at Room B's scope: its five views from the players' places A1 to A5, its people in their slots, lights out,
// concealment, reduced motion and a remount. Room A's round window (views B and D) shows the sky as the owner's page of
// 28 November drew it: Room A's own window layer of the voyage (its glass circle, the planet's limb, Room A's clock),
// stretched along the opening's fitted ellipse onto that ellipse and grown to cover the whole opening, then cut to the
// plate's own black by the opening's mask.
//
// It never shows a game fact, takes no taps and loads nothing itself: every picture comes through the CSS property its
// art bundle defines. Every picture is AI-generated (cut from the image tool's room pictures).

import { NIGHT } from '../../../../apps/game/hosted/board-v2-drawing/lighting.mjs';
import { AMBIENT_ROOMS, SKY, WINDOW_DELAY, ambientLayer, windowCrossings } from './ambient.mjs';
import { ROOM_VIEWS_ROOM_A } from './room-views-room-a.mjs';
import { ROOM_VIEWS_RELEASE, ROOM_VIEWS_ROOM_B } from './room-views-room-b.mjs';

// One release draws both rooms (0.8.0): the two rooms' view data must come from it.
if (ROOM_VIEWS_ROOM_A.release !== ROOM_VIEWS_RELEASE || ROOM_VIEWS_ROOM_B.release !== ROOM_VIEWS_RELEASE) {
  throw new Error(`painted rooms: Room A's views are from ${ROOM_VIEWS_ROOM_A.release} and Room B's from ${ROOM_VIEWS_ROOM_B.release}, not one release`);
}
export const PAINTED_RELEASE = ROOM_VIEWS_RELEASE;
/** The painted rooms, by room. */
export const PAINTED_ROOMS = Object.freeze({ 'room-a': ROOM_VIEWS_ROOM_A, 'room-b': ROOM_VIEWS_ROOM_B });
/** Which view a place's own eyes see, from each view's `from`: Room A's places A1 to A5 and Room B's B1 to B5 are views A to E. */
export const VIEW_OF_PLACE = Object.freeze(Object.fromEntries(Object.entries(PAINTED_ROOMS).map(([room, r]) =>
  [room, Object.freeze(Object.fromEntries(Object.entries(r.views).map(([letter, v]) => [v.from, letter])))])));
/**
 * The view a viewer with no place in the room is shown: a shared display, or a phone whose player is elsewhere. View A
 * in each room: in Room B, Mira's place, the one the owner saw first, until the owner's call on the display's view; in
 * Room A, the owner's rule (6 December 2026, about 17:33 UTC, recorded on #280; room-views-room-a.mjs `setView`).
 */
export const SET_VIEW = Object.freeze({ 'room-a': ROOM_VIEWS_ROOM_A.setView, 'room-b': 'A' });

/** The painted view a scene draws, or null when this match's art has none for the room (then today's pictures). */
export function paintedView(room, roomArt, view) {
  if (roomArt !== PAINTED_RELEASE) return null;
  const painted = PAINTED_ROOMS[room];
  return painted?.views[view] ?? null;
}

/** 0.8.0: Room A's round window as its own window layer draws it (ambient.mjs ROOM_A): the glass circle the stretch starts from. */
const ROOM_A_GLASS = AMBIENT_ROOMS['room-a'].windows[0];

/** A sky unit, in the plate's pixels: the accepted page's 1300 / 3 units across a stage (the people's skylight.mjs). */
const SKY_UNITS_ACROSS = 1300 / 3;
/** Room B's own window, the box its voyage's places were drawn for (ambient.mjs ROOM_B). */
const DRAWN_FOR = Object.freeze({ x: 382, y: 128, w: 260, h: 124 });
const r1 = n => Math.round(n * 10) / 10;

/**
 * The frame of a painted view on a stage of `size`: CSS pixels per plate pixel (k) and where the plate's top left
 * lies (tx, ty). Every stage shows `camera.across` plate pixels across, centred, with its middle on `camera.middle`.
 */
export function paintedFrame(view, { width, height }) {
  const k = width / view.camera.across;
  return { k, tx: -((1024 - view.camera.across) / 2) * k, ty: height / 2 - view.camera.middle * k };
}

/**
 * Each place this view shows, as a press square in the scene's CSS pixels: centred on the place's press point, its
 * side the place's own (scaled with the plate) and never under 44 px, held inside the panel as the room's squares are.
 * `feet` is where the place's tag hangs from; `outline` is the place's box, where its square must stay.
 */
export function paintedPlaces(view, frame, panel) {
  const at = ([x, y]) => [frame.tx + x * frame.k, frame.ty + y * frame.k];
  return Object.entries(view.places).map(([id, p]) => {
    const side = Math.max(44, p.side * frame.k);
    const [px, py] = at(p.press);
    const left = Math.min(panel.width - side, Math.max(0, px - side / 2));
    const top = Math.min(panel.height - panel.pad - side, Math.max(panel.cap, py - side / 2));
    const box = p.figure ?? [p.head[0] - 2 * p.headR, p.head[1] - p.headR, p.head[0] + 2 * p.headR, p.feet[1]];
    const [x0, y0] = at([box[0], box[1]]), [x1, y1] = at([box[2], box[3]]);
    return { id, left, top, side, press: [px, py], feet: at(p.feet), outline: [x0, y0, x1, y1], frame };
  });
}

/** A polygon cut to a box [x0, y0, x1, y1] (the people's skylight.mjs cutTo). */
function cutTo(poly, [x0, y0, x1, y1]) {
  const across = (a, b, x) => [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])];
  const down = (a, b, y) => [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y];
  const edges = [[p => p[0] >= x0, (a, b) => across(a, b, x0)], [p => p[0] <= x1, (a, b) => across(a, b, x1)],
    [p => p[1] >= y0, (a, b) => down(a, b, y0)], [p => p[1] <= y1, (a, b) => down(a, b, y1)]];
  let out = poly;
  for (const [inside, cut] of edges) {
    const from = out;
    out = [];
    for (let i = 0; i < from.length; i += 1) {
      const a = from[i], b = from[(i + 1) % from.length];
      if (inside(a)) { out.push(a); if (!inside(b)) out.push(cut(a, b)); } else if (inside(b)) out.push(cut(a, b));
    }
  }
  return out;
}
const movePath = (d, to) => d.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, x, y) => to(Number(x), Number(y)).map(r1).join(' '));
const pointsOf = d => [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g)].map(m => [Number(m[1]), Number(m[2])]);

/**
 * The voyage as a glass shows it (the people's skylight.mjs voyageFor): Room B's cream world low in the glass, its
 * limb at the glass's lowest point, or, for a wall window, kept wholly under the glass; the dust clouds, the bright
 * star and the glare where they are in the window they were drawn for, the clouds a little larger in a larger glass.
 * b: the glass's box, sky units; low: its lowest point, sky units.
 */
function voyageFor(base, b, low, homeWorld) {
  const place = (x, y) => [b.x + ((x - DRAWN_FOR.x) / DRAWN_FOR.w) * b.w, b.y + ((y - DRAWN_FOR.y) / DRAWN_FOR.h) * b.h];
  const grow = Math.min(1.6, Math.max(1, b.h / DRAWN_FOR.h));
  const cloud = c => {
    const pts = pointsOf(c.d), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const from = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], to = place(...from);
    return { ...c, d: movePath(c.d, (x, y) => [to[0] + (x - from[0]) * grow, to[1] + (y - from[1]) * grow]) };
  };
  const rise = Math.min(60, 0.3 * b.h), r = base.home.r;
  return {
    home: homeWorld ? { kind: 'cream', cx: r1(low[0]), cy: r1(low[1] - rise + r), r, sink: Math.round(rise + 24) }
      : { kind: 'cream', cx: r1(b.x + b.w / 2), cy: r1(b.y + b.h + r + 60), r, sink: 0 },
    dust: { tile: Math.round(b.w * 1.15), clouds: base.dust.clouds.map(cloud) },
    sparkle: [...place(base.sparkle[0], base.sparkle[1]).map(r1), base.sparkle[2]],
    glare: base.glare.map(([d, o]) => [movePath(d, place), o]),
  };
}

/** The least whole seconds one opening's clock runs ahead of another's so no passer is in both at once (skylight.mjs). */
const clearOfEachOther = (a, b) => Math.ceil(Math.max(...SKY.flybys.map(fb => (a.w / 2 + b.w / 2 + 2 * fb.half) / fb.speed)));

/**
 * 0.8.0: Room A's round window as the owner's page of 28 November drew it: Room A's own window layer (ROOM_A_GLASS, at
 * its own pixels) stretched along the opening's fitted ellipse onto that ellipse, a stretch alone so the sky stays
 * upright, and grown by `grow` to cover every point of the opening's outline. `box` is the opening's mask on the stage,
 * where the sky is drawn; `stretch` the CSS matrix that takes the layer's pixels into that box. Null if it does not show.
 */
export function stretchedOpening(name, o, view, frame, { width, height }) {
  const mask = view.pictures.find(p => p.id === o.mask);
  if (!mask) return null;
  const at = ([x, y]) => [frame.tx + x * frame.k, frame.ty + y * frame.k];
  const [x0, y0] = at([mask.box[0], mask.box[1]]), [x1, y1] = at([mask.box[2], mask.box[3]]);
  const box = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(width, Math.ceil(x1)), Math.min(height, Math.ceil(y1))];
  if (box[2] <= box[0] || box[3] <= box[1]) return null;
  const th = (o.ellipse.rotationDeg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
  const a = (o.ellipse.semiAxes[0] * frame.k * o.grow) / ROOM_A_GLASS.r, b = (o.ellipse.semiAxes[1] * frame.k * o.grow) / ROOM_A_GLASS.r;
  const m = [a * c * c + b * s * s, (a - b) * s * c, (a - b) * s * c, a * s * s + b * c * c];
  const [cx, cy] = at(o.ellipse.centre);
  const stretch = [...m, cx - box[0] - (m[0] * ROOM_A_GLASS.cx + m[2] * ROOM_A_GLASS.cy), cy - box[1] - (m[1] * ROOM_A_GLASS.cx + m[3] * ROOM_A_GLASS.cy)];
  return { name, box, homeWorld: false, mask: o.mask, stretch };
}

/**
 * The openings' sky on this stage: for each opening that shows, its glass cut to the stage, the voyage drawn there
 * (ambientLayer's windows option), and the opening's mask to lay over it. The skylight has the home world; a wall window
 * has none and runs `ahead` seconds before it. Null for an opening that does not show. An opening with a fitted
 * `ellipse` (Room A's round window, 0.8.0) is drawn as its own room's window layer, stretched (stretchedOpening).
 */
export function paintedSkies(view, frame, { width, height }) {
  const base = AMBIENT_ROOMS['room-b'].windows[0].voyage;
  const unit = width / SKY_UNITS_ACROSS;
  const out = [];
  for (const [name, o] of Object.entries(view.glass)) {
    if (o.ellipse) { const s = stretchedOpening(name, o, view, frame, { width, height }); if (s) out.push(s); continue; }
    const onStage = o.glass.map(([x, y]) => [frame.tx + x * frame.k, frame.ty + y * frame.k]);
    const shows = cutTo(onStage, [0, 0, width, height]);
    if (shows.length < 3) continue;
    const xs = shows.map(p => p[0]), ys = shows.map(p => p[1]);
    const box = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs)), Math.ceil(Math.max(...ys))];
    const b = { x: box[0] / unit, y: box[1] / unit, w: (box[2] - box[0]) / unit, h: (box[3] - box[1]) / unit };
    const lowest = shows.reduce((a, p) => (p[1] > a[1] ? p : a));
    const homeWorld = name === 'skylight';
    out.push({ name, box, units: b, homeWorld, mask: o.mask,
      window: { shape: 'path', d: `M${onStage.map(p => `${r1(p[0] / unit)} ${r1(p[1] / unit)}`).join('L')}Z`, box: b,
        voyage: voyageFor(base, b, [lowest[0] / unit, lowest[1] / unit], homeWorld), delay: WINDOW_DELAY['room-b'] } });
  }
  const sky = out.find(s => s.homeWorld);
  for (const s of out) s.ahead = s.homeWorld || !sky || s.stretch ? 0 : clearOfEachOther(sky.units, s.units);
  return { unit, openings: out };
}

/** The night rule for a painted picture, as an SVG filter (lighting.mjs nightFill, on each pixel). */
export function nightFilterMarkup(id) {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const low = hex(NIGHT.low), high = hex(NIGHT.high);
  const linear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  // Over the picture's luma (sRGB): the ramp from LOW to HIGH by the root of the luminance, less the hue trace's gray.
  const table = c => Array.from({ length: 33 }, (_, i) => {
    const l = i / 32, v = low[c] + (high[c] - low[c]) * Math.sqrt(linear(l)) - NIGHT.hue * l;
    return Math.max(0, Math.min(1, v)).toFixed(4);
  }).join(' ');
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feColorMatrix in="SourceGraphic" type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0" result="luma"/>
    <feComponentTransfer in="luma" result="ramp"><feFuncR type="table" tableValues="${table(0)}"/><feFuncG type="table" tableValues="${table(1)}"/><feFuncB type="table" tableValues="${table(2)}"/></feComponentTransfer>
    <feComposite in="ramp" in2="SourceGraphic" operator="arithmetic" k1="0" k2="1" k3="${NIGHT.hue}" k4="0"/>
  </filter>`;
}

/**
 * How a slot is named in the order: a place's body ('B2', 0.8.0 'A2' too) or what is drawn in front of the bands that
 * cover it ('B2 front'). Room A's order names its front parts by their pictures ('front-Atlas-crates'), drawn as bands.
 */
export const slotOf = entry => { const m = /^([AB]\d)( front)?$/.exec(entry); return m ? { place: m[1], part: m[2] ? 'front' : 'body' } : null; };

/** The z-index of the order's i-th entry: 10 apart, over the plate (1), the sky (2), the screen (3) and the extension bands (4). */
export const ORDER_Z = i => 10 + 10 * i;
/** 0.7.1: the z-index of every place's floor slot (a person's shadow): over the plate, the sky and the extension bands, under every band. */
export const FLOOR_Z = 5;

/**
 * 0.8.0: a room's own window layer alone (Room A's), as the owner's page of 28 November drew it: the room's ambient layer
 * at its own pixels, keeping only its defs, the window's keyframes and the window's glass (the monitors, consoles, keys
 * and lights belong to the room's older pictures). Null if the layer is not as expected.
 */
function roomWindowLayer(room, dark) {
  const svg = ambientLayer(room, { tx: 0, ty: 0, k: 1 }, { dark });
  const glass = svg ? [...svg.children].find(n => n.localName === 'g' && /-glass0\)$/.test(n.getAttribute('clip-path') ?? '')) : null;
  const keyframes = glass?.previousElementSibling, defs = svg ? [...svg.children].find(n => n.localName === 'defs') : null;
  if (!glass || !defs || keyframes?.localName !== 'style') return null;
  for (const node of [...svg.children]) if (node !== defs && node !== keyframes && node !== glass) node.remove();
  return svg;
}

/**
 * The painted view's pictures, sky and slots, built in `layers` (the scene's own container) for a frame and a stage.
 * Returns { slots: Map<place, { body, front, floor }>, skies: [svg] } for the scene to keep. `id` makes the filter's id
 * unique. Each place's floor slot (0.7.1) lies under every band, for the shadow the people's module draws there.
 */
export function mountPainted(doc, layers, { room, view, frame, size, dark, id }) {
  const el = (tag, cls) => { const n = doc.createElement(tag); if (cls) n.className = cls; return n; };
  const pictures = new Map(view.pictures.map(p => [p.id, p]));
  const place = (node, [x0, y0, x1, y1], z) => Object.assign(node.style, { left: `${frame.tx + x0 * frame.k}px`, top: `${frame.ty + y0 * frame.k}px`,
    width: `${(x1 - x0) * frame.k}px`, height: `${(y1 - y0) * frame.k}px`, zIndex: String(z) });
  const art = (p, z) => {
    const node = el('span', 'ms-rs-art');
    node.dataset.layer = p.id;
    place(node, p.box, z);
    node.style.backgroundImage = `var(${p.property})`;
    if (dark) node.style.filter = `url(#${id}-night)`;
    layers.append(node);
    return node;
  };
  if (dark) {
    const defs = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    defs.setAttribute('class', 'ms-rs-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.innerHTML = `<defs>${nightFilterMarkup(`${id}-night`)}</defs>`;
    layers.append(defs);
  }
  const plate = view.pictures.find(p => p.kind === 'plate');
  art(plate, 1);
  // A stage taller for its width than the plate (a 20:9 phone) shows past its top and foot: the extension bands continue
  // it there, from its edge into the room's shadow (as 0.3.0's extension continued the approved pictures). Where a
  // window's glass meets the edge, the sky goes on past it (its mask's extension, below) and the band there is a veil of
  // the shadow alone, so the bands are drawn over the sky (4), still under every band of the order (10 and up). Only
  // the edges this stage shows past are drawn, so a phone that shows none loads none.
  const tall = PAINTED_ROOMS[room].plateSize[1];
  const past = { top: frame.ty > 0.5, bottom: frame.ty + tall * frame.k < size.height - 0.5 };
  const shows = p => (p.box[1] < 0 ? past.top : p.box[3] > tall ? past.bottom : true);
  for (const p of view.pictures.filter(q => q.kind === 'extend' && shows(q))) art(p, 4);
  // The sky in each opening that shows, cut to the plate's own black by its mask. Dimmed with the lights out.
  const skies = [];
  const { unit, openings } = paintedSkies(view, frame, size);
  for (const o of openings) {
    const svg = o.stretch ? roomWindowLayer(room, dark) : ambientLayer(room, { tx: -o.box[0], ty: -o.box[1], k: unit }, { dark, windows: [o.window] });
    if (!svg) continue;
    svg.style.zIndex = 'auto';
    if (o.stretch) Object.assign(svg.style, { left: '0px', top: '0px', transformOrigin: '0 0', transform: `matrix(${o.stretch.map(n => Number(n.toFixed(5))).join(', ')})` });
    svg.dataset.ahead = String(o.ahead);
    const holder = el('div', 'ms-rs-sky');
    holder.dataset.opening = o.name;
    Object.assign(holder.style, { left: `${o.box[0]}px`, top: `${o.box[1]}px`, width: `${o.box[2] - o.box[0]}px`, height: `${o.box[3] - o.box[1]}px`, zIndex: '2' });
    // The opening's mask, and its continuation past the plate's top or foot where the glass meets it: layers side by side
    // that never overlap, so the default compositing (add; -webkit: source-over) joins them.
    const masks = [o.mask, `${o.mask}-top`, `${o.mask}-bottom`].map(id => pictures.get(id)).filter(m => m && shows(m));
    if (masks.length) {
      const at = masks.map(m => `${(frame.tx + m.box[0] * frame.k - o.box[0]).toFixed(2)}px ${(frame.ty + m.box[1] * frame.k - o.box[1]).toFixed(2)}px`);
      const wide = masks.map(m => `${((m.box[2] - m.box[0]) * frame.k).toFixed(2)}px ${((m.box[3] - m.box[1]) * frame.k).toFixed(2)}px`);
      for (const prefix of ['-webkit-mask', 'mask']) {
        holder.style.setProperty(`${prefix}-image`, masks.map(m => `var(${m.property})`).join(', '));
        holder.style.setProperty(`${prefix}-repeat`, 'no-repeat');
        holder.style.setProperty(`${prefix}-position`, at.join(', '));
        holder.style.setProperty(`${prefix}-size`, wide.join(', '));
      }
    }
    holder.append(svg);
    layers.append(holder);
    skies.push(svg);
  }
  // Far to near: the bands, and a slot for each person's body and front parts.
  const slots = new Map();
  view.order.forEach((entry, i) => {
    const slot = slotOf(entry);
    if (!slot) { const p = pictures.get(entry); if (p) art(p, ORDER_Z(i)); return; }
    const node = el('div', 'ms-rs-place');
    node.dataset.place = slot.place;
    node.dataset.part = slot.part;
    node.style.zIndex = String(ORDER_Z(i));
    layers.append(node);
    slots.set(slot.place, { ...(slots.get(slot.place) ?? {}), [slot.part]: node });
  });
  // 0.7.1: every place has the same three slots. Where no band covers a person, the order names no front for their
  // place (views A and D have such places): their front lies just over their body, under the order's next entry. And
  // each place's floor, under every band, for its person's shadow.
  const part = (place, name, z) => {
    const node = el('div', 'ms-rs-place');
    node.dataset.place = place;
    node.dataset.part = name;
    node.style.zIndex = String(z);
    layers.append(node);
    return node;
  };
  for (const [place, parts] of slots) {
    const front = parts.front ?? part(place, 'front', Number(parts.body.style.zIndex) + 1);
    slots.set(place, { body: parts.body, front, floor: part(place, 'floor', FLOOR_Z) });
  }
  return { slots, skies };
}
