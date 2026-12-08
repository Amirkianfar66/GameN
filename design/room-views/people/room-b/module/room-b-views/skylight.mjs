// The skylight's sky: the ship's one voyage (the owner, 9 and 10 November 2026) seen through Room B's skylight, on
// the same sky and the same clock as every other room's window (the Lead, 18 November).
//
// Nothing of the voyage is drawn here. The room scene's own ambient source draws it: the stars at three depths, the
// dust, the home world that sinks and rises, and everything the ship passes. That source is held on this page as it
// is in the repository (claude/designer-room-scene at 4955301a), byte for byte. This file only tells it where the
// glass is in a view: the skylight's outline as the Rooms builder gives it, the part of it this phone's stage shows,
// and where the home world, the dust and the bright star lie in that glass. The layer is then cut to the plate's own
// black inside the opening by the room's mask, so the painted bars and the ring stay in front of the sky.
//
// How it reaches the ambient source: that source draws a window only for a room it lists. For the length of one call
// this file gives Room B's entry the skylight as its one window, and puts the entry back as it was. In the component
// the skylight becomes a window in that list, and this borrowing goes.
//
// A view's wall window is mounted the same way (the Lead, 18 November): the same voyage on the same clock, cut to
// the plate's black in its own glass. The room has one home world, and it is the skylight's: the wall window shows
// the stars, the dust and the passers. Its clock runs a fixed time ahead of the skylight's, so that nothing the ship
// passes is ever in both openings at once. (It is the clock that is offset, not the window's place along the ship:
// the ambient source takes no window whose passers would cross past the end of the voyage's loop.)
// Room B, all five views: nothing here is in the repository.

import {AMBIENT_ROOMS, WINDOW_DELAY, SKY, SKY_EPOCH, ambientLayer, windowCrossings} from '../repo/design/phone-ui/components/room-scene/ambient.mjs';

/**
 * A stage is this many sky units wide on either phone: a sky unit is 0.9 px on the 390 px stage. The scale is this
 * page's choice. At it, an opening as wide as the whole stage is still crossed by every passer within the voyage's
 * one loop (the last of them, the two small moons, sets the limit at 456 units).
 */
export const SKY_UNITS_ACROSS = 1300 / 3;
/** The still picture: the loop's start, with the home world at rest in the glass. */
export const SKY_STILL_AT = 0;
/** Room B's window as the room scene lists it: the box its voyage's own places were drawn for. */
const DRAWN_FOR = Object.freeze({x: 382, y: 128, w: 260, h: 124});
/** What the ship passes, in words: for the page's list of moments. */
const PASSER = Object.freeze({comet: 'a comet', giant: 'a ringed gold giant', binary: 'a far double star', teal: 'a teal world, far off', belt: 'a belt of rocks', ringed: 'a ringed cream world', banded: 'a banded giant', moon: 'a grey moon', twins: 'two small moons', rocks: 'tumbling rocks'});

const r1 = n => Math.round(n * 10) / 10;

/** A polygon cut to a box [x0, y0, x1, y1]. */
export function cutTo(poly, [x0, y0, x1, y1]) {
  const across = (a, b, x) => [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])];
  const down = (a, b, y) => [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y];
  const edges = [[p => p[0] >= x0, (a, b) => across(a, b, x0)], [p => p[0] <= x1, (a, b) => across(a, b, x1)], [p => p[1] >= y0, (a, b) => down(a, b, y0)], [p => p[1] <= y1, (a, b) => down(a, b, y1)]];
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

/** A path of absolute points (M, L, C, Z), each point moved by to(x, y). */
const movePath = (d, to) => d.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, x, y) => to(Number(x), Number(y)).map(r1).join(' '));
const pointsOf = d => [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g)].map(m => [Number(m[1]), Number(m[2])]);

/**
 * The voyage as this glass shows it, from Room B's own (base): the same cream world, low in the glass, at the
 * glass's lowest point (low: [x, y]); the same dust clouds and bright star, each at the same place in the glass as
 * in the window they were drawn for, the clouds a little larger in a larger glass. b: the glass's box, sky units.
 */
function voyageFor(base, b, low, homeWorld = true) {
  const place = (x, y) => [b.x + ((x - DRAWN_FOR.x) / DRAWN_FOR.w) * b.w, b.y + ((y - DRAWN_FOR.y) / DRAWN_FOR.h) * b.h];
  const grow = Math.min(1.6, Math.max(1, b.h / DRAWN_FOR.h));
  const cloud = c => {
    const pts = pointsOf(c.d), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const from = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], to = place(...from);
    return {...c, d: movePath(c.d, (x, y) => [to[0] + (x - from[0]) * grow, to[1] + (y - from[1]) * grow])};
  };
  // The home world's limb stands this far into the glass at rest, and sinks to just under the glass's lowest point.
  const rise = Math.min(60, 0.3 * b.h), r = base.home.r;
  return {
    // Without the home world, its disc is kept wholly under the glass: it is never in the opening, at rest or sunk.
    home: homeWorld ? {kind: 'cream', cx: r1(low[0]), cy: r1(low[1] - rise + r), r, sink: Math.round(rise + 24)} : {kind: 'cream', cx: r1(b.x + b.w / 2), cy: r1(b.y + b.h + r + 60), r, sink: 0},
    dust: {tile: Math.round(b.w * 1.15), clouds: base.dust.clouds.map(cloud)},
    sparkle: [...place(base.sparkle[0], base.sparkle[1]).map(r1), base.sparkle[2]],
    glare: base.glare.map(([d, o]) => [movePath(d, place), o]),
  };
}

let styled = null;
/** The ambient keyframes, read from the held source and put in the document once. */
export function skyStyles(doc = globalThis.document) {
  if (!styled) {
    styled = fetch(new URL('../repo/design/phone-ui/components/room-scene/ambient.css', import.meta.url))
      .then(answer => { if (!answer.ok) throw new Error(`ambient.css: ${answer.status}`); return answer.text(); })
      .then(css => { const style = doc.createElement('style'); style.dataset.rbSky = ''; style.textContent = css; doc.head.append(style); });
  }
  return styled;
}

/**
 * The sky in a view's skylight. size: the stage, px. glass: the opening's outline on this stage, px (it may run past
 * the stage's edges). mask: {href, left, top, width, height}: the room's mask of the plate's own black inside the
 * opening, placed as the plate is. home: where along the glass's foot the home world's limb stands, as [x, y] on
 * the stage, or null for the glass's lowest point. homeWorld: false for an opening that shows no home world (a wall
 * window: the room's one home world is the skylight's). ahead: seconds this opening's clock runs ahead of the
 * ship's, so it shows each passer that long before an opening on the ship's own clock does.
 * Returns null when no glass shows, or {el, box (the glass that shows, stage px), units (the same in sky units),
 * ahead, moments (what crosses it, and when in the voyage's loop by the ship's clock, seconds), crossings,
 * settle({live, at, now}), ready, dispose()}. It takes no taps and shows no game fact.
 */
export function mountSkylight({size: [W, H], glass, mask, home = null, homeWorld = true, ahead = 0, document: doc = globalThis.document}) {
  const k = W / SKY_UNITS_ACROSS, shows = cutTo(glass, [0, 0, W, H]);
  if (shows.length < 3) return null;
  const xs = shows.map(p => p[0]), ys = shows.map(p => p[1]);
  const box = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs)), Math.ceil(Math.max(...ys))];
  const b = {x: box[0] / k, y: box[1] / k, w: (box[2] - box[0]) / k, h: (box[3] - box[1]) / k};
  const lowest = home ?? shows.reduce((a, p) => (p[1] > a[1] ? p : a));
  const room = AMBIENT_ROOMS['room-b'], was = {...room}, base = room.windows[0].voyage;
  const view = {
    shape: 'path', d: `M${glass.map(p => `${r1(p[0] / k)} ${r1(p[1] / k)}`).join('L')}Z`, box: b,
    voyage: voyageFor(base, b, [lowest[0] / k, lowest[1] / k], homeWorld), delay: WINDOW_DELAY['room-b'],
  };
  let svg;
  try {
    // Room B's entry holds the skylight alone while the ambient source draws it.
    for (const key of Object.keys(room)) if (key !== 'tone') delete room[key];
    room.windows = [view];
    svg = ambientLayer('room-b', {tx: -box[0], ty: -box[1], k});
  } finally {
    for (const key of Object.keys(room)) delete room[key];
    Object.assign(room, was);
  }
  svg.style.zIndex = 'auto';
  svg.dataset.rbSky = 'voyage';
  // The holder is the glass that shows; the mask is laid in it where the plate lies on the stage.
  const el = doc.createElement('div');
  el.dataset.rbSky = '';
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
  // When each passer is in this glass, by the ship's clock: this opening's own clock runs `ahead` of it.
  const round = t => ((t % SKY.period) + SKY.period) % SKY.period;
  const crossings = windowCrossings(b, view.delay).map(c => ({kind: c.kind, from: round(c.from - ahead), to: round(c.to - ahead), lasts: c.to - c.from}));
  const moments = [...(homeWorld ? [{at: SKY_STILL_AT, what: 'the home world, at rest'}] : []), ...crossings.map(c => ({at: Math.round(round(c.from + c.lasts / 2)), what: PASSER[c.kind] ?? c.kind}))];
  return {
    el, box, units: b, ahead, moments, crossings, ready, period: SKY.period,
    /**
     * Live: on the ship's one clock. Otherwise held still at `at` seconds of the voyage's loop. from: runs on from
     * that many seconds into the loop, whatever the clock says (for a measure that must see the same sky each time).
     */
    settle({live = true, at = SKY_STILL_AT, now = Date.now(), from = null} = {}) {
      if (from !== null) live = true;
      const ms = (from !== null ? from * 1000 : live ? now - SKY_EPOCH : at * 1000) + ahead * 1000;
      // Stopped first, then put at its moment: a pause asked of a running animation only takes hold a frame later,
      // and the moment set after it is the one it keeps.
      for (const a of svg.getAnimations({subtree: true})) {
        if (live) a.play(); else a.pause();
        a.currentTime = ms;
      }
    },
    dispose() { el.remove(); },
  };
}

/**
 * A view's openings on the sky as one: the skylight first, then a wall window where the view has one. The moments
 * listed are the skylight's. Returns null with no opening, the one opening alone, or {el (the first's), parts, box,
 * moments, period, ready, settle(), dispose()}.
 */
export function skiesTogether(parts) {
  const live = parts.filter(Boolean);
  if (live.length < 2) return live[0] ?? null;
  return {
    el: live[0].el, parts: live, box: live[0].box, moments: live[0].moments, period: live[0].period,
    ready: Promise.all(live.map(part => part.ready)),
    settle(options) { for (const part of live) part.settle(options); },
    dispose() { for (const part of live) part.dispose(); },
  };
}

/**
 * The least whole number of seconds one opening's clock must run ahead of the other's so that nothing the ship
 * passes is ever in both at once: for each passer, the time it takes to leave the one and wholly enter the other.
 * a, b: the openings' boxes in sky units.
 */
export function clearOfEachOther(a, b) {
  return Math.ceil(Math.max(...SKY.flybys.map(fb => (a.w / 2 + b.w / 2 + 2 * fb.half) / fb.speed)));
}
