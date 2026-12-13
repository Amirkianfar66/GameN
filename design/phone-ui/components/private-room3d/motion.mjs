// The partner across the table, alive (the owner, 11 December 2026: "sometimes the person look at you and sometimes
// rotate, this feels more alive"). At irregular moments, every few seconds, the partner turns away to the side or down
// to the table, and back to you; looking at you is the most common. A turn is a head-and-shoulders turn: the body's
// angle eases with the head over a fraction of a second, through drawings made in between, never a pop.
//
// No Three.js here, and nothing of the game: the motion is a pure function of the time since the partner was shown and
// a seed chosen on this phone. It is only for life, local to each phone, and never reads a role, side, claim or
// anything private: it is given nothing to read. With reduced motion the partner holds still, looking at you.

/**
 * The partner's drawings, each the room people's seated pose (room3d-kit/seated.mjs) at an angle round their front,
 * with a head and a tilt. 'you' looks at you: the approved face with Motion & Cinematics' eyes that look at you
 * (atYou; approved by the owner on 13 December 2026; Echo keeps the approved face). 'away' is turned to the side with
 * the approved face, its eyes to the side; 'down' looks down to the table (the approved eyes-down view). The others
 * are the drawings in between, with the approved faces.
 */
export const PARTNER_FRAMES = Object.freeze({
  you: Object.freeze({ angle: 35, head: 'front', tilt: 2, atYou: true }),
  away1: Object.freeze({ angle: 41, head: 'front', tilt: 1.6 }),
  away2: Object.freeze({ angle: 48, head: 'front', tilt: 1.1 }),
  away3: Object.freeze({ angle: 55, head: 'front', tilt: 0.6 }),
  away4: Object.freeze({ angle: 61, head: 'front', tilt: 0.2 }),
  away: Object.freeze({ angle: 66, head: 'front', tilt: 0 }),
  down1: Object.freeze({ angle: 34, head: 'front', tilt: 4 }),
  down2: Object.freeze({ angle: 33, head: 'down', tilt: 6 }),
  down: Object.freeze({ angle: 32, head: 'down', tilt: 8 }),
});
/** The drawings a turn passes through, from 'you' to each look (and back the other way). */
export const PARTNER_TURNS = Object.freeze({
  away: Object.freeze(['you', 'away1', 'away2', 'away3', 'away4', 'away']),
  down: Object.freeze(['you', 'down1', 'down2', 'down']),
});
/**
 * The timing, in milliseconds: how long a turn takes, and how long each look is held (between the two bounds, chosen
 * at random each time). The first hold is shorter, so the partner moves soon after the room opens.
 */
export const PARTNER_TIMING = Object.freeze({
  turn: Object.freeze({ away: 440, down: 380 }),
  hold: Object.freeze({ you: Object.freeze([2600, 6400]), away: Object.freeze([1300, 2600]), down: Object.freeze([1100, 2200]) }),
  first: Object.freeze([1400, 3600]),
  /** Of the glances, how many go away to the side; the rest go down to the table. */
  awayShare: 0.55,
});
const OPTIONS = Object.freeze(['seed', 'reduced']);
const smooth = t => t * t * (3 - 2 * t);
/** The ease undone: the progress at which smooth() reaches y. */
const unsmooth = y => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);

/** A small seeded generator (mulberry32): the same seed, the same moments. */
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The partner's motion: { at(ms) } gives, for a time since the partner was shown, the drawing to show (frame), whether
 * a turn is under way (moving), and how many milliseconds until the drawing changes (next: Infinity when it never
 * will). Only seed (an unsigned 32-bit number chosen on this phone) and reduced are read; any other option is refused
 * by name, its value never read.
 */
export function partnerMotion(options = {}) {
  for (const key of Object.keys(options)) if (!OPTIONS.includes(key)) throw new TypeError(`The partner's motion has no ${key}`);
  const reduced = options.reduced === true;
  if (reduced) return Object.freeze({ reduced, at: () => Object.freeze({ frame: 'you', moving: false, next: Infinity }) });
  const seed = Number(options.seed);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xFFFFFFFF) throw new TypeError('The seed is an unsigned 32-bit integer');
  const random = generator(seed), between = ([lo, hi]) => lo + random() * (hi - lo);
  // The segments, laid end to end from 0: { from, to, kind: 'hold' | 'turn', look, back }. Extended as time goes on.
  const segments = [];
  let end = 0;
  const add = (kind, look, duration, back = false) => { segments.push(Object.freeze({ from: end, to: end + duration, kind, look, back })); end += duration; };
  add('hold', 'you', between(PARTNER_TIMING.first));
  const extend = t => {
    while (end <= t) {
      const look = random() < PARTNER_TIMING.awayShare ? 'away' : 'down';
      add('turn', look, PARTNER_TIMING.turn[look]);
      add('hold', look, between(PARTNER_TIMING.hold[look]));
      add('turn', look, PARTNER_TIMING.turn[look], true);
      add('hold', 'you', between(PARTNER_TIMING.hold.you));
    }
  };
  /** The segment at a time (found by halves: the list only grows at its end). */
  const segmentAt = t => {
    extend(t);
    let lo = 0, hi = segments.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (segments[mid].to <= t) lo = mid + 1; else hi = mid; }
    return segments[lo];
  };
  /** The drawing at a time: a hold's look, or a turn's eased step through the drawings in between. */
  const frameAt = t => {
    const s = segmentAt(t);
    if (s.kind === 'hold') return s.look;
    const path = s.back ? [...PARTNER_TURNS[s.look]].reverse() : PARTNER_TURNS[s.look], steps = path.length - 1;
    return path[Math.min(steps, Math.round(smooth((t - s.from) / (s.to - s.from)) * steps))];
  };
  return Object.freeze({
    reduced,
    at(ms) {
      const t = Math.max(0, Number(ms) || 0), frame = frameAt(t), moving = segmentAt(t).kind === 'turn';
      // The next change of drawing: a hold is crossed at once; in a turn, the moment its eased step moves on (a turn's
      // first and last steps show the look it leaves and the look it reaches, so a change is inside a turn, not at its
      // edge).
      let u = t;
      for (;;) {
        const s = segmentAt(u);
        if (s.kind === 'hold') u = s.to;
        else {
          const steps = PARTNER_TURNS[s.look].length - 1, k = Math.min(steps, Math.round(smooth((u - s.from) / (s.to - s.from)) * steps));
          u = Math.max(u + 1e-6, k < steps ? s.from + unsmooth((k + 0.5) / steps) * (s.to - s.from) + 1e-6 : s.to);
        }
        if (frameAt(u) !== frame) break;
      }
      return Object.freeze({ frame, moving, next: u - t });
    },
  });
}

/** Whether the partner moves at all: only where one is drawn (a talker's phone, lit), and not with reduced motion. */
export const partnerMoves = (cast, reduced) => Boolean(cast?.other) && !reduced;
