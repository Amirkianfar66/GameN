// The workstation's monitors in Room A's painted views (B, C and D): the room scene's own monitor marks, laid on
// each screen's painted black face and cut to its fitted shape. It is decoration: lines with no letters, a cursor and
// a small trace. It has no readable mark, shows no game fact and is the same on every phone.
//
// What is drawn is today's Room A monitor as the room scene draws it (ambient.mjs, monitorScreen), without its pale
// screen: three lines that retype, a cursor that blinks, a trace that scrolls in the lower right, and the glare
// across the top left corner. The painted black face is the screen, as on the Command Room's consoles (the Lead,
// 30 November 2026): the lines and the cursor are Room A's light blue, the trace its middle blue, the glare fainter.
// The proportions are today's, taken from that drawing's own numbers, but for one: the second line ends before the
// trace's box, which today's crosses. The motion is the room scene's own stylesheet (ambient.css), read as it is in
// the repository: this file adds no keyframes. Nothing here changes the ambient source's list of rooms, and nothing
// is read from it.
//
// A screen is given by the four corners of its black face on the stage, as the Rooms builder's screens file has
// them (top left, top right, bottom right, bottom left). A screen seen aslant shows its marks aslant: each mark is
// placed across and down the face between those corners.
// Lights out, a monitor is off: nothing is drawn and the painted black shows.
// Room A, views B to E: development files.

/** Room A's light and middle blues and the board's paper, as the room scene's Room A has them (ambient.mjs: ROOM_A.tone, PAPER). */
export const MONITOR_TONE = Object.freeze({pale: '#A9CAEB', light: '#5C92CC', paper: '#F4EBDD'});
/** Today's two monitors are out of step by this much (ambient.mjs, ROOM_A.monitors: phase), seconds. */
export const MONITOR_PHASES = Object.freeze([0, 2.7]);
/** The ship's one clock starts here (ambient.mjs, SKY_EPOCH). */
export const SHIP_EPOCH = Date.UTC(2026, 10, 1);

// Today's monitor is 66 by 48 with a screen 54 by 36 inside it. Each mark's place across (u) and down (v) that
// screen, 0 to 1, from the drawing's own numbers.
// The second line is today's but for its end: today's runs to 0.842, across the trace's box; this one stops before it.
const LINES = Object.freeze([[0.278, 0.647], [0.556, 0.52], [0.833, 0.439]]);   // [v, where the line ends]; all start at u 0.111
const LINE_FROM = 0.111, LINE_WIDE = 3 / 36;
const CURSOR = Object.freeze({u: [0.513, 0.587], v: [0.722, 0.944]});
const CHART = Object.freeze({u: [0.598, 0.889], v: [0.333, 0.944], base: 0.833, step: 7 / 54, rise: [3 / 36, 11 / 36, 6 / 36, 9 / 36], points: 13, period: 28 / 54, wide: 2.5 / 36});
const GLARE = Object.freeze({u: 0.402, v: 0.633, opacity: 0.18});   // today's glare is 0.45, over a pale screen
/**
 * The part of its box the trace's own line can reach, across and down the screen ([u0, v0, u1, v1]): from its highest
 * peak to its lowest dip, with the line's width. The box itself is taller: nothing is drawn in its top quarter.
 */
export const TRACE_REACH = Object.freeze([CHART.u[0], CHART.base - Math.max(...CHART.rise) - CHART.wide / 2, CHART.u[1], CHART.base - Math.min(...CHART.rise) + CHART.wide / 2]);

const SVG = 'http://www.w3.org/2000/svg';
const r2 = n => Math.round(n * 100) / 100;
/** The point u across and v down a four-cornered face. */
const within = ([tl, tr, br, bl]) => (u, v) => {
  const a = [tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u], b = [bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u];
  return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
};
const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const points = list => list.map(p => `${r2(p[0])},${r2(p[1])}`).join(' ');

/**
 * One monitor's marks, as SVG markup in the stage's px. corners: the face's four corners; phase: seconds out of step.
 * Returns {markup, marks: {lines, cursor, chart, glare} (each mark's own outline or ends, for the checks)}.
 */
export function monitorMarkup(id, corners, phase = 0) {
  const at = within(corners), high = far(at(0.5, 0), at(0.5, 1)), T = MONITOR_TONE;
  const lines = LINES.map(([v, to], k) => {
    const a = at(LINE_FROM, v), b = at(to, v), len = r2(far(a, b));
    return {a, b, markup: `<path class="amb-type" style="--len:${len}px;--d:${r2(-phase - k * 0.45)}s" d="M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}" stroke="${T.pale}" stroke-width="${r2(Math.max(1, high * LINE_WIDE))}" stroke-linecap="round" stroke-dasharray="${len} ${len}"/>`};
  });
  const cursor = [at(CURSOR.u[0], CURSOR.v[0]), at(CURSOR.u[1], CURSOR.v[0]), at(CURSOR.u[1], CURSOR.v[1]), at(CURSOR.u[0], CURSOR.v[1])];
  // The trace: drawn in a frame of its own that lies along the screen at the chart's place, so that the room scene's
  // scroll (a move along that frame's x) runs along the screen and not along the stage.
  const c = CHART, o = at(c.u[0], c.base), along = at(c.u[1], c.base), up = at(c.u[0], c.base - 1 / 3);
  const wide = far(o, along), ex = [(along[0] - o[0]) / wide, (along[1] - o[1]) / wide], tall = far(o, up) * 3, ey = [((up[0] - o[0]) * 3) / tall, ((up[1] - o[1]) * 3) / tall];
  const unit = wide / (c.u[1] - c.u[0]), step = c.step * unit, period = c.period * unit;
  const zig = Array.from({length: c.points}, (_, k) => `${k ? 'L' : 'M'}${r2(k * step)} ${r2(c.rise[k % 4] * tall)}`).join('');
  const chart = [at(c.u[0], c.v[0]), at(c.u[1], c.v[0]), at(c.u[1], c.v[1]), at(c.u[0], c.v[1])];
  const glare = [at(0, 0), at(GLARE.u, 0), at(0, GLARE.v)];
  const markup = `<clipPath id="${id}"><polygon points="${points(corners)}"/></clipPath><clipPath id="${id}-chart"><polygon points="${points(chart)}"/></clipPath>`
    + `<g clip-path="url(#${id})">${lines.map(l => l.markup).join('')}`
    + `<polygon class="amb-cursor" style="--d:${r2(-phase)}s" points="${points(cursor)}" fill="${T.pale}"/>`
    + `<g clip-path="url(#${id}-chart)"><g transform="matrix(${r2(ex[0] * 1000) / 1000} ${r2(ex[1] * 1000) / 1000} ${r2(ey[0] * 1000) / 1000} ${r2(ey[1] * 1000) / 1000} ${r2(o[0])} ${r2(o[1])})">`
    + `<g class="amb-trace" style="--dx:-${r2(period)}px;--d:${r2(-phase)}s"><path d="${zig}" fill="none" stroke="${T.light}" stroke-width="${r2(Math.max(1, high * c.wide))}" stroke-linecap="round" stroke-linejoin="round"/></g></g></g>`
    + `<polygon points="${points(glare)}" fill="${T.paper}" opacity="${GLARE.opacity}"/></g>`;
  return {markup, marks: {lines: lines.map(l => [l.a, l.b]), cursor, chart, glare}};
}

/**
 * How clear each line is of the trace's box on a screen that is `wide` by `high` (any unit): a line's own box, with
 * its round ends and its width, against the box. Returns [{line, clear}]: clear is the gap in that unit, and is under 0
 * where they overlap.
 */
export function linesClearOfTrace(wide = 1, high = 1) {
  const half = LINE_WIDE / 2, cap = (half * high) / wide;   // a round end reaches half the line's width along the line
  return LINES.map(([v, to], line) => {
    const box = [LINE_FROM - cap, v - half, to + cap, v + half];
    const dx = Math.max(CHART.u[0] - box[2], box[0] - CHART.u[1], 0), dy = Math.max(CHART.v[0] - box[3], box[1] - CHART.v[1], 0);
    const inside = box[2] > CHART.u[0] && box[0] < CHART.u[1] && box[3] > CHART.v[0] && box[1] < CHART.v[1];
    return {line, clear: inside ? -Math.min((box[2] - CHART.u[0]) * wide, (box[3] - CHART.v[0]) * high) : Math.hypot(dx * wide, dy * high)};
  });
}

let made = 0, styled = null;
/** The room scene's own stylesheet, put into the page once: its text is the repository's, as it is. */
export function monitorStyles(doc = globalThis.document) {
  if (!styled) {
    styled = fetch(new URL('../repo/design/phone-ui/components/room-scene/ambient.css', import.meta.url))
      .then(answer => { if (!answer.ok) throw new Error(`ambient.css: ${answer.status}`); return answer.text(); })
      .then(text => {
        if (!doc.querySelector('style[data-ra-ambient]') && !doc.querySelector('style[data-rb-sky]')) {
          const el = doc.createElement('style');
          el.dataset.raAmbient = '';
          el.textContent = text;
          doc.head.append(el);
        }
      });
  }
  return styled;
}

/**
 * The monitors of a view on a stage. size: the stage, px; screens: [{name, corners}] as the view's scene file has
 * them for the phone, far to near as listed; dark: lights out.
 * Returns {el, screens (each with its marks), ready, settle({live, now}), dispose()}. Live, the marks run on the
 * ship's one clock; held, the picture is still, with every line whole. It takes no taps.
 */
export function mountMonitors({size: [W, H], screens, dark = false, document: doc = globalThis.document}) {
  const svg = doc.createElementNS(SVG, 'svg'), id = `ra-mon${(made += 1)}`;
  svg.setAttribute('class', 'amb');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.dataset.raMonitors = '';
  Object.assign(svg.style, {position: 'absolute', left: '0', top: '0', width: `${W}px`, height: `${H}px`, overflow: 'hidden', pointerEvents: 'none'});
  const drawn = dark ? [] : screens.map((s, i) => ({name: s.name, corners: s.corners, ...monitorMarkup(`${id}-${i}`, s.corners, MONITOR_PHASES[i % MONITOR_PHASES.length])}));
  svg.innerHTML = drawn.map((d, i) => `<g data-ra-monitor="${screens[i].name}">${d.markup}</g>`).join('');
  let state = {live: false, now: SHIP_EPOCH};
  const settle = ({live = false, now = Date.now()} = {}) => {
    state = {live, now};
    for (const anim of svg.getAnimations({subtree: true})) {
      if (live) anim.play(); else anim.pause();
      anim.currentTime = live ? now - SHIP_EPOCH : 0;
    }
  };
  // Until the stylesheet is in, nothing moves; once it is, the marks take the state that was last asked for.
  const ready = monitorStyles(doc).then(() => settle(state));
  return {el: svg, screens: drawn.map(d => ({name: d.name, corners: d.corners, marks: d.marks})), ready, settle, dispose() { svg.remove(); }};
}
