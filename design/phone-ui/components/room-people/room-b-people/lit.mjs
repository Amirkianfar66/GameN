// The finish for the crew's figures: the room's light on them. A canvas with the same interface as the
// crew's ink canvas (the game's crew-drawing ink.mjs), so every figure the game already draws (any of the
// nine, any pose, any outfit or state) is drawn through it unchanged and comes out lit: three tones for
// each material from the lights, a warm rim on the lamp side, a cool shade on the other, and the ink
// lighter or heavier with distance. Nothing is drawn by hand for a picture: the light is a parameter.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {ink, crew} from './lib.mjs';

const {INK, add, dist, noise, spline, waver, limbOutline} = ink;
const {SUIT} = crew;

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hexOf = v => `#${v.map(n => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
/** A colour moved toward another (k 0..1). */
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hexOf(p.map((v, i) => v + (q[i] - v) * k)); };
/** A colour multiplied by another, as a shade falls on it (k: how much of the shade). */
export const multiply = (a, b, k = 1) => { const p = rgb(a), q = rgb(b); return hexOf(p.map((v, i) => v * (1 - k + (k * q[i]) / 255))); };
const r2 = n => Math.round(n * 100) / 100;

function d1(n) {
  const m = Math.round(n * 10);
  if (m === 0) return '0';
  const a = m < 0 ? -m : m, tenths = a % 10;
  return `${m < 0 ? '-' : ''}${(a - tenths) / 10}${tenths ? `.${tenths}` : ''}`;
}
const pathOf = (poly, closed = true) => {
  let d = 'M';
  for (let i = 0; i < poly.length; i += 1) d += `${i ? 'L' : ''}${d1(poly[i][0])} ${d1(poly[i][1])}`;
  return closed ? `${d}Z` : d;
};
function normals(poly, closed = true) {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i += 1) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sign = closed && area < 0 ? -1 : 1;
  return poly.map((p, i) => {
    const prev = poly[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = poly[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = next[0] - prev[0], dy = next[1] - prev[1], l = Math.hypot(dx, dy) || 1;
    return [(dy / l) * sign, (-dx / l) * sign];
  });
}

/**
 * Where a limb bends, read from its outline alone: the hollow on the inside of the bend. Returns where the hollow
 * is deepest, the way in across the limb from there, how wide the limb is there, and how far it bends (degrees),
 * or null for a limb that is straight. So any limb the crew's code draws, in any pose, can be given its creases.
 */
export function bendOf(poly, {reach = 4, least = 13} = {}) {
  const n = poly.length;
  if (n < 24) return null;
  let area = 0;
  for (let i = 0; i < n; i += 1) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sign = area < 0 ? -1 : 1;
  // How the outline turns at each point, over a few points each way: hollow (inward) turns are positive here.
  const turn = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = poly[(i - reach + n) % n], b = poly[i], c = poly[(i + reach) % n];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    turn[i] = -sign * Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
  }
  let at = 0;
  for (let i = 1; i < n; i += 1) if (turn[i] > turn[at]) at = i;
  if (turn[at] <= 0) return null;
  // The whole hollow: the run of inward turns round the deepest point, stepped by the reach so no turn is counted twice.
  let bend = turn[at];
  for (const dir of [1, -1]) for (let k = reach; k < n / 2; k += reach) { const t = turn[(at + dir * k + n) % n]; if (t <= 0.02) break; bend += t; }
  const degrees = (bend * 180) / Math.PI;
  if (degrees < least) return null;
  const prev = poly[(at - reach + n) % n], next = poly[(at + reach) % n];
  const tx = next[0] - prev[0], ty = next[1] - prev[1], tl = Math.hypot(tx, ty) || 1;
  const inward = [(-ty / tl) * sign, (tx / tl) * sign];
  // Across the limb: the nearest crossing of the outline along the way in.
  const p = poly[at];
  let width = Infinity;
  for (let i = 0; i < n; i += 1) {
    const a = poly[i], b = poly[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1];
    const det = inward[0] * -ey + inward[1] * ex;
    if (Math.abs(det) < 1e-9) continue;
    const dx = a[0] - p[0], dy = a[1] - p[1];
    const t = (dx * -ey + dy * ex) / det, q = (inward[0] * dy - inward[1] * dx) / det;
    if (t > 1 && q >= 0 && q <= 1 && t < width) width = t;
  }
  if (!Number.isFinite(width)) return null;
  return {at: p, inward, width, degrees};
}

/** The room's light on one figure, as the canvas needs it. Directions are in the picture (x right, y down), toward the light. */
export const ROOM_B_LIGHT = Object.freeze({
  /** The light that shapes the forms: its direction in the picture, and how far the tones reach in (0..1). */
  key: {dir: [-0.5, -0.87], amount: 1},
  /** The light from behind that catches an edge, or null. width: the rim's width in drawing units. */
  rim: {dir: [0.8, -0.6], colour: '#EC793C', width: 2.1, amount: 1},
  /** The lamps' warm light, the room's own colour and the cool shade. */
  warm: '#FFE4A8', lightMix: 0.36,
  ambient: '#8A5A8C', ambientMix: 0.09,
  shade: '#63417F', shadeDepth: 0.66,
  /** The ink's colour, and its weight against the crew's (1): thinner far away. inkFrom: the direction the ink is lightest toward (the key's, by default). */
  ink: '#1C1424', weight: 1, inkFrom: null,
  hatch: 0, grain: 0.14,
  /**
   * The light's fall across the whole figure, or null: {lo, hi} the figure's reach along the key light's direction
   * (drawing units, from the far side to the lit side), mid where the tones are their own (0..1), shade and depth
   * for the far side, warm and lift for the lit side. plum and tint: the room's own colour, and how far the far side
   * goes toward it (0..1), so the side away from the lamp is the room's plum and not a neutral dark. It is drawn into
   * the fills themselves, as gradients, so the figure needs no filter for it.
   */
  falloff: null,
  /**
   * The lamp's edge, or null: the ink itself turned warm where an outline faces the lamp. {dir} toward the lamp in
   * the picture; colour for an outline that only glances at the lamp and bright for one full on to it; from and hot,
   * how squarely an outline must face the lamp to take each (0..1); inside, how far the warm reaches in from the
   * form's edge (drawing units); amount (0..1). It has the ink's own footprint outside the form, so a figure's box
   * does not grow.
   */
  edge: null,
  /** The cloth's detail: creases where a limb bends, and stitching on the suit's panels, pads and pockets (0 for none, 1 as drawn). */
  folds: 1, seams: 1,
  /** Hard materials by their fill: how strongly each catches a highlight on its lit edge (0..1). */
  gloss: {},
  glossColour: '#FFF1D2',
  /**
   * The light of something near the figure (a console's screen, an open laptop), or null: {at} where it is in the
   * figure's frame, reach how far it carries (drawing units), colour, width of the lit edge (drawing units) and
   * amount (0..1). Every form within reach takes it on the edge turned to it, less the farther it is. only: just the
   * forms of these fills (skin: a face, hands). near and tint: a form nearer than this takes the colour all over,
   * this much (hands at a screen).
   */
  glow: null,
});

/**
 * A drawing in progress, lit. The same interface as the crew's inkCanvas: form, polyForm, limb, outline,
 * line, flat, raw, mark, uid, def, group, front, hasFront, defs, layer, svg.
 */
export function litCanvas(prefix, light = ROOM_B_LIGHT) {
  const L = {...ROOM_B_LIGHT, ...light};
  const defs = [
    `<pattern id="${prefix}-hatch" width="2.8" height="2.8" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><path d="M0 0V2.8" stroke="${L.ink}" stroke-width="0.62" opacity="${L.hatch}"/></pattern>`,
    `<pattern id="${prefix}-grain" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M1 3l3 -1.3M6.2 8.4l2.6 -1M3 9.6l1.7 -0.7M8 2.4l1.6 -0.8" stroke="${L.ink}" stroke-width="0.4" stroke-linecap="round" opacity="${L.grain}"/></pattern>`,
  ];
  const layers = {body: [], front: []};
  let body = layers.body, count = 0;
  // The figure's plain shape, kept beside the drawing: each form once, with no tone, detail or ink, in the same
  // groups. Shadows and masks are made from it, so they need not draw the whole figure again.
  const shapes = {body: [], front: []};
  let shape = shapes.body;
  const id = kind => `${prefix}-${kind}${(count += 1)}`;
  let marking = null;
  // While set, forms take no lamp's edge: a part that stands in another's shade (see shaded()).
  let lampOff = false;
  const mk = () => (marking ? ` data-crew-${marking.name}="${(marking.k += 1) - 1}"` : '');

  // The frame forms are drawn in. A group turns, mirrors and scales what is inside it; the light is turned back
  // through it, so it falls from the same side of the picture whatever a hand or a boot is turned to.
  const frames = [[1, 0, 0, 1, 0, 0]];
  const times = ([a, b, c, d, e, f], [g, h, i, j, k, l]) => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
  const frameOf = transform => {
    let m = [1, 0, 0, 1, 0, 0];
    for (const [, kind, args] of String(transform ?? '').matchAll(/(translate|rotate|scale|matrix)\(([^)]*)\)/g)) {
      const v = args.split(/[ ,]+/).filter(Boolean).map(Number);
      if (kind === 'translate') m = times(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
      else if (kind === 'rotate') { const t = (v[0] * Math.PI) / 180; m = times(m, [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0]); }
      else if (kind === 'scale') m = times(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
      else m = times(m, [v[0], v[1], v[2], v[3], v[4] ?? 0, v[5] ?? 0]);
    }
    return m;
  };
  /** A point of the current frame in the figure's own frame. */
  const inFigure = ([x, y]) => { const [a, b, c, d, e, f] = frames[frames.length - 1]; return [a * x + c * y + e, b * x + d * y + f]; };
  /** Whether the current frame is turned, mirrored, scaled or moved at all (a plain wrapper group is not). */
  const turned = () => { const [a, b, c, d, e, f] = frames[frames.length - 1]; return a !== 1 || b !== 0 || c !== 0 || d !== 1 || e !== 0 || f !== 0; };

  // The light's fall across the figure, in the fills: a tone is shaded toward the far side and warmed toward the lit
  // side. A form in the figure's own frame is filled with a gradient that spans the figure; a form inside a turned
  // group (a hand, a boot) takes the one tone of where it is.
  const F = L.falloff, kl = Math.hypot(...L.key.dir) || 1, kHat = [L.key.dir[0] / kl, L.key.dir[1] / kl];
  const along = p => clamp01((p[0] * kHat[0] + p[1] * kHat[1] - F.lo) / (F.hi - F.lo));
  const fallen = (tone, t) => {
    if (t >= F.mid) return mix(tone, F.warm, (F.lift * (t - F.mid)) / (1 - F.mid));
    const k = 1 - t / F.mid, shaded = multiply(tone, F.shade, F.depth * k);
    return F.plum ? mix(shaded, F.plum, (F.tint ?? 0) * k) : shaded;
  };
  const spans = new Map();
  const spanned = tone => {
    if (!spans.has(tone)) {
      const gid = id('f');
      defs.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${r2(kHat[0] * F.lo)}" y1="${r2(kHat[1] * F.lo)}" x2="${r2(kHat[0] * F.hi)}" y2="${r2(kHat[1] * F.hi)}"><stop offset="0" stop-color="${fallen(tone, 0)}"/><stop offset="${F.mid}" stop-color="${tone}"/><stop offset="1" stop-color="${fallen(tone, 1)}"/></linearGradient>`);
      spans.set(tone, `url(#${gid})`);
    }
    return spans.get(tone);
  };
  /** A direction of the picture in the current frame's own units: a step of this is one drawing unit in the picture. */
  const local = ([x, y]) => {
    const [a, b, c, d] = frames[frames.length - 1], det = a * d - b * c || 1;
    return [(d * x - c * y) / det, (-b * x + a * y) / det];
  };

  // The head as the owner's art (traced paths) cannot be lit form by form: its group is given a filter instead.
  let pendingHead = null, headDepth = null;
  const headSpan = {from: null, to: null};
  const headFilter = () => {
    // The approved face keeps clear: its edge of shade is narrow and light (L.face: how much of the body's shade it takes).
    const fid = id('hl'), k = local(L.key.dir), soft = L.face ?? 1, sd = 2.2 * L.key.amount * (0.45 + 0.55 * soft);
    const prims = [
      `<feOffset in="SourceAlpha" dx="${r2(k[0] * sd)}" dy="${r2(k[1] * sd)}" result="toKey"/>`,
      '<feComposite in="SourceAlpha" in2="toKey" operator="out" result="far"/>',
      `<feFlood flood-color="${L.shade}" flood-opacity="${r2((0.3 + 0.4 * L.shadeDepth) * soft)}" result="sc"/>`,
      '<feComposite in="sc" in2="far" operator="in" result="shadeEdge"/>',
      '<feBlend in="shadeEdge" in2="SourceGraphic" mode="multiply" result="lit0"/>',
    ];
    // The traced head takes the one tone of where it is in the light's fall across the figure: the cool shade on the
    // far side, the lamps' warmth on the lit side. Both are laid on as a shade is (multiplied), and lightly: a face
    // made brighter whole looks pale, and its own edge of shade does the rest.
    const t = F ? along(inFigure([0, 0])) : null;
    if (t !== null) {
      const far = t < F.mid, amount = far ? 0.7 * F.depth * (1 - t / F.mid) : (0.3 * (t - F.mid)) / (1 - F.mid);
      prims.push(`<feFlood flood-color="${far ? F.shade : F.warm}" flood-opacity="${r2(amount)}" result="fc"/>`, '<feComposite in="fc" in2="SourceAlpha" operator="in" result="fm"/>', '<feBlend in="fm" in2="lit0" mode="multiply" result="lit"/>');
    } else {
      prims.push('<feMerge result="lit"><feMergeNode in="lit0"/></feMerge>');
    }
    if (L.rim) {
      const r = local(L.rim.dir), rw = L.rim.width * 0.9;
      prims.push(`<feOffset in="SourceAlpha" dx="${r2(-r[0] * rw)}" dy="${r2(-r[1] * rw)}" result="fromRim"/>`,
        '<feComposite in="SourceAlpha" in2="fromRim" operator="out" result="edge"/>',
        `<feFlood flood-color="${L.rim.colour}" flood-opacity="${r2(0.9 * L.rim.amount)}" result="rc"/>`,
        '<feComposite in="rc" in2="edge" operator="in" result="rimEdge"/>');
      if (L.edge) {
        // The lamp's edge on the traced head: the same edge again, narrower and in the bright colour, at the very outline.
        prims.push(`<feOffset in="SourceAlpha" dx="${r2(-r[0] * rw * 0.42)}" dy="${r2(-r[1] * rw * 0.42)}" result="fromHot"/>`,
          '<feComposite in="SourceAlpha" in2="fromHot" operator="out" result="hot"/>',
          `<feFlood flood-color="${L.edge.bright}" flood-opacity="${r2(0.92 * L.edge.amount)}" result="hc"/>`,
          '<feComposite in="hc" in2="hot" operator="in" result="hotEdge"/>',
          '<feMerge><feMergeNode in="lit"/><feMergeNode in="rimEdge"/><feMergeNode in="hotEdge"/></feMerge>');
      } else {
        prims.push('<feMerge><feMergeNode in="lit"/><feMergeNode in="rimEdge"/></feMerge>');
      }
    }
    defs.push(`<filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">${prims.join('')}</filter>`);
    return fid;
  };
  const flushHead = traced => {
    if (!pendingHead) return;
    const tag = pendingHead;
    pendingHead = null;
    body.push(traced ? tag.replace('<g', `<g filter="url(#${headFilter()})"`) : tag);
    if (body === layers.body) headSpan.from = body.length - 1;
  };
  const push = svg => { flushHead(false); body.push(svg); };

  const tonesOf = new Map();
  const tones = (fill, shadowTone) => {
    const key = `${fill}|${shadowTone ?? ''}`;
    if (!tonesOf.has(key)) tonesOf.set(key, {
      light: mix(fill, L.warm, L.lightMix),
      mid: mix(fill, L.ambient, L.ambientMix),
      shade: multiply(mix(shadowTone ?? fill, L.shade, 0.16), L.shade, shadowTone ? L.shadeDepth * 0.5 : L.shadeDepth),
      rim: L.rim ? mix(mix(fill, L.rim.colour, 0.74), '#FFFFFF', 0.06) : fill,
    });
    return tonesOf.get(key);
  };

  /** The ink round a closed outline, as its two edges: heavier where it faces away from the key light, mostly outside the fill. */
  const band = (poly, weight, seed) => {
    // The ink's weight has its own direction (inkFrom), so the outlines keep their footprint whichever side the lamp is on.
    const nn = normals(poly), away = local(L.inkFrom ?? L.key.dir).map(n => -n), al = Math.hypot(...away) || 1;
    let s = 0;
    const n = poly.length, outer = new Array(n), inner = new Array(n), w0 = weight * L.weight;
    for (let i = 0; i < n; i += 1) {
      const p = poly[i], q = nn[i];
      if (i) s += Math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]);
      const facing = smooth(((q[0] * away[0] + q[1] * away[1]) / al + 0.35) / 1.2);
      const w = w0 * (0.5 + 0.95 * facing) * (1 + 0.22 * noise(seed + 7, s / 9));
      outer[i] = [p[0] + q[0] * w * 0.7, p[1] + q[1] * w * 0.7];
      inner[i] = [p[0] - q[0] * w * 0.3, p[1] - q[1] * w * 0.3];
    }
    return {outer, inner, nn};
  };
  const ribbon = (poly, weight, seed) => { const {outer, inner} = band(poly, weight, seed); return `${pathOf(outer)}${pathOf(inner.slice().reverse())}`; };
  /**
   * The lamp's edge on an outline: the runs of it that face the lamp, drawn as the ink's own band in the lamp's colours
   * and reaching a little inside the form. where: how far toward the lamp's side of the figure the form is (0..1): the
   * forms nearest the lamp take the bright colour where they face it squarely, the farthest only the plain one.
   */
  const lampEdge = (poly, weight, seed, where = 1) => {
    const E = L.edge;
    if (!E || E.amount <= 0 || poly.length < 8) return '';
    const {outer, nn} = band(poly, weight, seed), n = poly.length, to = local(E.dir), tl = Math.hypot(...to) || 1;
    const [a, b, c, d] = frames[frames.length - 1], inside = E.inside / (Math.sqrt(Math.abs(a * d - b * c)) || 1);
    const face = nn.map(q => (q[0] * to[0] + q[1] * to[1]) / tl);
    const runs = (limit, reach) => {
      const first = face.findIndex(v => v <= limit);
      if (first < 0) return '';
      const out = [];
      let run = [];
      for (let k = 1; k <= n; k += 1) {
        const i = (first + k) % n;
        if (face[i] > limit) run.push(i);
        else if (run.length) { if (run.length > 2) out.push(run); run = []; }
      }
      // Each run as a closed sliver: out along the ink's outer edge, back along a line inside the form that meets it at both ends.
      return out.map(list => {
        const m = list.length, back = list.map((i, k) => { const ease = smooth(Math.min(k, m - 1 - k) / Math.min(4, m / 2)), r = reach * ease; return [poly[i][0] - nn[i][0] * r, poly[i][1] - nn[i][1] * r]; });
        return pathOf([...list.map(i => outer[i]), ...back.reverse()]);
      }).join('');
    };
    const strength = E.amount * (0.6 + 0.4 * where), plain = runs(E.from, inside), hot = where > 0.34 ? runs(E.hot, inside * 0.62) : '';
    return (plain ? `<path d="${plain}" fill="${E.colour}"${strength < 0.995 ? ` opacity="${r2(strength)}"` : ''}/>` : '') + (hot ? `<path d="${hot}" fill="${E.bright}" opacity="${r2(Math.min(1, E.amount * (0.35 + 0.75 * where)))}"/>` : '');
  };
  const brush = (poly, weight, {taper = 'both', seed = 3} = {}) => {
    const nn = normals(poly, false);
    const total = poly.reduce((acc, p, i) => acc + (i ? dist(p, poly[i - 1]) : 0), 0) || 1;
    let s = 0;
    const left = [], right = [];
    poly.forEach((p, i) => {
      if (i) s += dist(p, poly[i - 1]);
      const u = s / total;
      const head = taper === 'end' ? 1 : smooth(u / 0.3), tail = taper === 'start' ? 1 : smooth((1 - u) / 0.3);
      const w = weight * (0.28 + 0.72 * Math.min(head, tail)) * (1 + 0.18 * noise(seed, s / 7));
      left.push(add(p, nn[i], w / 2));
      right.push(add(p, nn[i], -w / 2));
    });
    return pathOf([...left, ...right.reverse()]);
  };

  // The cloth's detail. The crew's drawing gives each kind of form its own seed (figure.mjs): a limb's cloth is drawn
  // first with no ink (33 an arm, 55 a leg) and inked last; its panel, a pad and a pocket each have theirs.
  const LIMB = new Set([33, 55]), PANEL = new Set([34, 36, 56, 58]), STITCHED = new Set([41, 61, 63]);
  let limb = null;
  /** Creases on the inside of a limb's bend: two or three strokes fanning in across it from the hollow, and the shade between them. */
  const creases = poly => {
    const b = L.folds > 0 ? bendOf(poly) : null;
    if (!b) return '';
    const amount = clamp01((b.degrees - 13) / 60) * L.folds, turnBy = (v, deg) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
    const fan = amount > 0.45 ? [[-32, 0.34], [0, 0.5], [28, 0.3]] : [[-22, 0.3], [16, 0.4]];
    const from = add(b.at, b.inward, 0.4), ends = fan.map(([deg, len]) => add(from, turnBy(b.inward, deg), b.width * len * (0.6 + 0.4 * amount)));
    const strokes = ends.map((end, i) => {
      // Each crease bows a little, away from its neighbour.
      const bow = 0.6 * (i - (fan.length - 1) / 2), mid = [(from[0] + end[0]) / 2 + b.inward[1] * bow, (from[1] + end[1]) / 2 - b.inward[0] * bow];
      return `<path d="${brush(spline([from, mid, end], {closed: false, step: 1.2}), (1.1 + 0.5 * amount) * L.weight, {taper: 'end', seed: 91 + i})}" fill="${L.ink}" opacity="${r2(0.42 + 0.26 * amount)}"/>`;
    });
    const wedge = `<path d="${pathOf([from, add(from, turnBy(b.inward, fan[0][0] - 8), b.width * 0.42), add(from, turnBy(b.inward, fan[fan.length - 1][0] + 8), b.width * 0.42)])}" fill="${L.shade}" opacity="${r2(0.2 + 0.22 * amount)}"/>`;
    return wedge + strokes.join('');
  };
  /** Stitching along a form's edge (a panel's seam), or a little inside it (a pad, a pocket). */
  const stitch = (pid, poly, fill, inside) => {
    const tone = mix(multiply(fill, L.shade, 0.5), L.ink, inside ? 0.25 : 0), w = r2(0.5 * L.weight);
    if (!inside) {
      // Beside the seam, on the cloth: the panel's own outline moved out a little (the limb's clip keeps what falls on it).
      const nn = normals(poly);
      return `<path d="${pathOf(poly.map((q, i) => [q[0] + nn[i][0] * 1.5, q[1] + nn[i][1] * 1.5]))}" fill="none" stroke="${mix(SUIT.light, SUIT.dark, 0.62)}" stroke-width="${w}" stroke-dasharray="1.5 1.3" opacity="${r2(0.7 * L.seams)}"/>`;
    }
    let cx = 0, cy = 0;
    for (const [x, y] of poly) { cx += x; cy += y; }
    cx /= poly.length; cy /= poly.length;
    return `<use href="#${pid}" fill="none" stroke="${tone}" stroke-width="${r2(w / 0.74)}" stroke-dasharray="2 1.6" opacity="${r2(0.75 * L.seams)}" transform="translate(${r2(cx)} ${r2(cy)}) scale(0.74) translate(${r2(-cx)} ${r2(-cy)})"/>`;
  };

  const api = {
    prefix,
    light: L,
    form(points, fill, {weight = 2.4, depth = null, tension = 1, wobble = 0.35, seed = 1, rim = true, hatch = true, grain = true, shadowTone = null, step = 2, clip = null, edge = null} = {}) {
      return api.polyForm(waver(spline(points, {tension, step}), seed, wobble), fill, {weight, depth, rim, hatch, grain, shadowTone, seed, clip, edge});
    },
    /**
     * A closed form, lit: the shade on the side away from the key light, the light tone on the side toward it,
     * the material's own tone between, and the rim where the form's edge faces the light behind.
     */
    polyForm(poly, fill, {weight = 2.4, depth = null, rim = true, hatch = true, grain = true, shadowTone = null, seed = 1, clip = null, edge = null} = {}) {
      const pid = id('p'), cid = id('c');
      defs.push(`<path id="${pid}"${mk()} d="${pathOf(poly)}"/>`, `<clipPath id="${cid}"><use href="#${pid}"/></clipPath>`);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of poly) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      const size = Math.min(maxX - minX, maxY - minY);
      const d = depth ?? Math.max(1.2, Math.min(7, size * 0.2));
      const centre = inFigure([(minX + maxX) / 2, (minY + maxY) / 2]);
      // A form takes the lamp's edge when it is a volume of its own (the crew's rim flag), or is marked for it (edge).
      const lamp = !lampOff && (edge ?? rim), G = L.glow && (!L.glow.only || L.glow.only.includes(fill.toUpperCase())) ? L.glow : null;
      const toGlow = G ? [G.at[0] - centre[0], G.at[1] - centre[1]] : null, farGlow = G ? Math.hypot(...toGlow) || 1 : Infinity;
      let t = tones(fill, shadowTone);
      if (G && G.near && farGlow < G.near) {
        // Right at the screen: its colour all over the form, a little.
        const k = (G.tint ?? 0.2) * G.amount * smooth(1.25 - farGlow / G.near);
        t = {light: mix(t.light, G.colour, k), mid: mix(t.mid, G.colour, k), shade: mix(t.shade, G.colour, k * 0.8), rim: t.rim};
      }
      const here = F && turned() ? along(centre) : null;
      const paint = tone => (!F ? tone : here === null ? spanned(tone) : fallen(tone, here));
      const use = (tone, shift = null) => `<use href="#${pid}" fill="${paint(tone)}"${shift ? ` transform="translate(${r2(shift[0])} ${r2(shift[1])})"` : ''}/>`;
      const parts = [];
      if (d > 0 && L.key.amount > 0) {
        const k = local(L.key.dir), sd = d * 1.3 * L.key.amount, hd = Math.min(d * 0.6, 3) * L.key.amount;
        const lit = id('k');
        defs.push(`<clipPath id="${lit}"><use href="#${pid}" transform="translate(${r2(k[0] * sd)} ${r2(k[1] * sd)})"/></clipPath>`);
        // A hard material's highlight: a fine bright line just inside the edge that faces the key light.
        const shine = L.gloss[fill.toUpperCase()] ?? 0;
        const highlight = shine > 0 && size > 5
          ? `<use href="#${pid}" fill="none" stroke="${mix(fill, L.glossColour, 0.35 + 0.5 * shine)}" stroke-width="${r2(0.7 + 0.5 * shine)}" stroke-linejoin="round" transform="translate(${r2(-k[0] * 2)} ${r2(-k[1] * 2)})"/>`
          : '';
        let inner = use(t.shade) + (hatch && L.hatch ? `<use href="#${pid}" fill="url(#${prefix}-hatch)"/>` : '')
          + `<g clip-path="url(#${lit})">${use(t.light)}${use(t.mid, [-k[0] * hd, -k[1] * hd])}${highlight}</g>`;
        if (lamp && L.rim && L.rim.amount > 0) {
          const r = local(L.rim.dir), rw = Math.min(L.rim.width, d * 0.8), band2 = id('r');
          defs.push(`<clipPath id="${band2}"><use href="#${pid}" transform="translate(${r2(-r[0] * rw)} ${r2(-r[1] * rw)})"/></clipPath>`);
          inner = `${use(t.rim)}<g clip-path="url(#${band2})">${inner}</g>`;
        }
        // The light of a screen near the figure: the edge of the form turned to it, less with distance. It is laid
        // into the form like the rim, so it moves with whatever the form is part of and needs no mask or filter.
        if (G && G.amount > 0 && size > 2.4) {
          const near = smooth(1 - farGlow / G.reach) * G.amount;
          if (near > 0.1) {
            const g = local([toGlow[0] / farGlow, toGlow[1] / farGlow]), gw = Math.min(G.width * (0.55 + 0.45 * near), d * 0.9), lit2 = id('g');
            defs.push(`<clipPath id="${lit2}"><use href="#${pid}" transform="translate(${r2(-g[0] * gw)} ${r2(-g[1] * gw)})"/></clipPath>`);
            inner = `<use href="#${pid}" fill="${mix(mix(fill, G.colour, (G.mix ?? 0.2) + 0.62 * near), '#FFFFFF', 0.1 * near)}"/><g clip-path="url(#${lit2})">${inner}</g>`;
          }
        }
        parts.push(`<g clip-path="url(#${cid})">${inner}${grain && L.grain ? `<use href="#${pid}" fill="url(#${prefix}-grain)"/>` : ''}</g>`);
      } else {
        parts.push(use(t.mid));
        if (grain && L.grain) parts.push(`<g clip-path="url(#${cid})"><use href="#${pid}" fill="url(#${prefix}-grain)"/></g>`);
      }
      if (L.seams > 0 && clip && PANEL.has(seed) && fill === SUIT.dark) parts.push(stitch(pid, poly, fill, false));
      if (L.seams > 0 && STITCHED.has(seed) && size > 6) parts.push(`<g clip-path="url(#${cid})">${stitch(pid, poly, fill, true)}</g>`);
      if (weight > 0) parts.push(`<path${mk()} d="${ribbon(poly, weight, seed)}" fill="${L.ink}" fill-rule="evenodd"/>`);
      if (weight > 0 && lamp && !clip && d > 0) parts.push(lampEdge(poly, weight, seed, F ? along(centre) : 1));
      push(clip ? `<g clip-path="url(#${clip})">${parts.join('')}</g>` : parts.join(''));
      if (!clip) shape.push(`<use href="#${pid}"/>`);
      if (weight === 0 && LIMB.has(seed) && fill === SUIT.light) limb = {poly, cid};
      return cid;
    },
    limb(joints, radii, fill, opts = {}) {
      return api.polyForm(waver(limbOutline(joints, radii), opts.seed ?? 5, opts.wobble ?? 0.3), fill, {depth: Math.max(...radii) * 0.62, ...opts});
    },
    outline(poly, weight = 2.4, seed = 1) {
      // A limb is inked last, over its cloth and its panel: its creases go on just before the ink.
      if (limb && limb.poly === poly) {
        const marks = creases(poly);
        if (marks) push(`<g clip-path="url(#${limb.cid})">${marks}</g>`);
        limb = null;
      }
      push(`<path${mk()} d="${ribbon(poly, weight, seed)}" fill="${L.ink}" fill-rule="evenodd"/>`);
      // A limb or the trunk is a volume of its own: its outline takes the lamp's edge.
      if (L.edge && !lampOff) {
        let x = 0, y = 0;
        for (const q of poly) { x += q[0]; y += q[1]; }
        const marks = lampEdge(poly, weight, seed, F ? along(inFigure([x / poly.length, y / poly.length])) : 1);
        if (marks) push(marks);
      }
    },
    line(points, {weight = 1.4, color = INK, taper = 'both', tension = 1, seed = 3, opacity = null} = {}) {
      const poly = points.length > 2 ? spline(points, {closed: false, step: 1.6, tension}) : spline(points, {closed: false, step: 1.6});
      const inked = color === INK;
      push(`<path${mk()} d="${brush(poly, inked ? weight * L.weight : weight, {taper, seed})}" fill="${inked ? L.ink : color}"${opacity === null ? '' : ` opacity="${opacity}"`}/>`);
    },
    flat(points, color, {opacity = null, tension = 1, closed = true} = {}) {
      const d = pathOf(spline(points, {tension, closed}), closed);
      push(`<path${mk()} d="${d}" fill="${color}"${opacity === null ? '' : ` opacity="${opacity}"`}/>`);
      if (closed && opacity === null) shape.push(`<path d="${d}"/>`);
    },
    raw(svg) {
      // A raw group changes the frame for what follows it; the head's group may take the head's filter.
      const opens = (svg.match(/<g\b/g) ?? []).length, closes = (svg.match(/<\/g>/g) ?? []).length;
      if (pendingHead) flushHead(/^<use\b/.test(svg));
      if (/^<g\b[^>]*>$/.test(svg)) {
        shape.push(svg.replace(/ (?:filter|data-crew-[a-z-]+|data-rb-[a-z-]+)="[^"]*"/g, ''));
        frames.push(times(frames[frames.length - 1], frameOf(/transform="([^"]*)"/.exec(svg)?.[1])));
        if (/data-crew-head/.test(svg)) { pendingHead = svg; headDepth = frames.length; return; }
      } else {
        if (svg === '</g>') shape.push(svg);
        for (let i = closes; i < opens; i += 1) frames.push(frames[frames.length - 1]);
        for (let i = opens; i < closes && frames.length > 1; i += 1) frames.pop();
      }
      body.push(svg);
      if (headDepth !== null && frames.length === headDepth - 1) { headDepth = null; if (body === layers.body && headSpan.from !== null) headSpan.to = body.length - 1; }
    },
    mark(name, draw) { const keep = marking; marking = {name, k: 0}; draw(); marking = keep; },
    /** What is drawn while this is set takes no lamp's edge: for a part that stands in another's shade (the leg away from the lamp, beside the other). */
    shaded(flag) { lampOff = Boolean(flag); },
    uid: kind => id(kind),
    def(svg) { defs.push(svg); },
    group(transform, draw) {
      push(`<g transform="${transform}">`);
      shape.push(`<g transform="${transform}">`);
      frames.push(times(frames[frames.length - 1], frameOf(transform)));
      draw();
      frames.pop();
      push('</g>');
      shape.push('</g>');
    },
    front(draw) { flushHead(false); const keep = body, held = shape; body = layers.front; shape = shapes.front; draw(); flushHead(false); body = keep; shape = held; },
    hasFront: () => layers.front.length > 0,
    defs: () => defs.join('').replaceAll(INK, L.ink),
    layer: (name = 'body') => { flushHead(false); return layers[name].join('').replaceAll(INK, L.ink); },
    /** The figure's plain shape (see above), with no colour of its own: whoever uses it gives it one. A traced head is not in it. */
    shape: () => `${shapes.body.join('')}${shapes.front.join('')}`,
    /** The body layer in three: what is drawn before the head, the head's own group, and what is drawn after it. */
    parts() {
      flushHead(false);
      const all = layers.body, {from, to} = headSpan, join = list => list.join('').replaceAll(INK, L.ink);
      return from === null || to === null ? {before: join(all), head: '', after: ''} : {before: join(all.slice(0, from)), head: join(all.slice(from, to + 1)), after: join(all.slice(to + 1))};
    },
    svg({viewBox, layer = 'body', width = null, height = null}) {
      const size = width ? ` width="${width}" height="${height}"` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${size} preserveAspectRatio="xMidYMid meet"><defs>${api.defs()}</defs>${api.layer(layer)}</svg>`;
    },
  };
  return api;
}

/**
 * A light as a camera report gives it for a person (azimuth round them: 0 behind them, +90 at the picture's right,
 * 180 toward the camera; elevation above level; share of all the light) as a direction in the picture and how far
 * behind the person it is (1 fully behind, -1 from the camera's side).
 */
export function lampOf({azimuthDeg, elevationDeg, share = 1}) {
  const a = (azimuthDeg * Math.PI) / 180, e = (elevationDeg * Math.PI) / 180;
  return {dir: [Math.cos(e) * Math.sin(a), -Math.sin(e)], behind: Math.cos(e) * Math.cos(a), share, cot: Math.cos(e) / Math.sin(e), azimuth: a};
}

/**
 * The canvas's light from a person's lamps: the key is all the light that falls on the side we see, taken together;
 * the rim is the lamp most behind them. mirror: the figure is drawn mirrored, so its light is too.
 */
export function lightFrom(lamps, {mirror = false, base = ROOM_B_LIGHT, weight = 1} = {}) {
  const all = lamps.map(lampOf);
  const sum = all.reduce((s, l) => { const seen = Math.max(0.15, 1 - Math.max(0, l.behind)); return [s[0] + l.dir[0] * l.share * seen, s[1] + l.dir[1] * l.share * seen]; }, [0, 0]);
  const len = Math.hypot(...sum) || 1;
  const back = all.filter(l => l.behind > 0.35).sort((p, q) => q.behind * q.share - p.behind * p.share)[0];
  const flip = ([x, y]) => (mirror ? [-x, y] : [x, y]);
  const unit2 = ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  return {
    ...base,
    key: {dir: flip([sum[0] / len, sum[1] / len]), amount: 1},
    rim: back ? {...base.rim, dir: flip(unit2(back.dir)), amount: Math.min(1, 0.55 + back.share * 2.5)} : null,
    weight,
  };
}
