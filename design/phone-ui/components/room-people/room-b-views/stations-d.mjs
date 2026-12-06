// The three people of Atlas's view of Room B (view D) at their stations, as station.mjs draws and mounts a person:
// Mira reading her tablet with her approved face (the Lead's choice, 18 November: no new head angle), Lyra typing,
// seen from behind, and Vega with the test tube held up to the lamp at her right. Each is the pose of people-d.mjs
// without its stand-in blocks: the room paints the furniture.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {PEOPLE, SCREEN} from '../room-b-people/poses.mjs';
import {REPORT_D, seenInD, miraApproved, lyraBehind, vegaFront, tablet, tubeIn} from './people-d.mjs';

const TAU = Math.PI * 2;
const without = (pose, drop) => ({...pose, order: pose.order.filter(part => !drop.includes(part))});

/** The soft shadow under a hand that rests on a bench, so the hand lies on it (the accepted module's, for either side). */
export function restOf(side) {
  return (cv, c, sk) => {
    if (!cv.light) return;
    const w = sk[`w${side}`], e = sk[`e${side}`], l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, at = [w[0] + ((w[0] - e[0]) / l) * 11, w[1] + ((w[1] - e[1]) / l) * 11];
    const id = cv.uid('rest');
    cv.def(`<radialGradient id="${id}"><stop offset="0" stop-color="#1A0C2A" stop-opacity="0.55"/><stop offset="0.6" stop-color="#1A0C2A" stop-opacity="0.22"/><stop offset="1" stop-color="#1A0C2A" stop-opacity="0"/></radialGradient>`);
    cv.raw(`<ellipse cx="${(at[0] - 2.5).toFixed(1)}" cy="${(at[1] + 1.5).toFixed(1)}" rx="10" ry="12.5" fill="url(#${id})"/>`);
  };
}

/** Mira reads: now and then her near hand moves along the glass and taps, and her head follows it a little. */
export function miraWork({T, r, parts, drift, sk, f3, stepped, working}) {
  const t = sk.pose.tablet, a = sk.scene.p2(t.at), b = sk.scene.p2([t.at[0] + t.up[0] * 10, t.at[1] + t.up[1] * 10, t.at[2] + t.up[2] * 10]);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, along = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const w = working(T, 37, [-3.2, -1.2, 0.6, 2.6], 1700), at = stepped(r * w.at, 0.1), tap = stepped(r * w.tap * 0.8, 0.1);
  parts.handN = `translate(${f3(along[0] * at - along[1] * tap)} ${f3(along[1] * at + along[0] * tap)})`;
  drift.tilt += r * 0.7 * Math.sin((TAU * T) / 6100);
}

/** Lyra types: each hand goes across the glass and taps (the accepted module's own motion for her). */
export function lyraWork({T, r, up, parts, drift, sk, f3, stepped, unit2, working}) {
  for (const [side, seed, step] of [['N', 19, 610], ['F', 23, 520]]) {
    const w = working(T, seed, [-2.4, -1, 0.5, 1.9], step), s = sk[`s${side}`], along = unit2(sk[`e${side}`], sk[`w${side}`]);
    const press = stepped(r * w.tap * 0.9, 0.1);
    parts[`arm${side}`] = `${up} rotate(${f3(stepped(r * w.at, 0.1))} ${f3(s[0])} ${f3(s[1])})`;
    parts[`hand${side}`] = `translate(${f3(press * along[0])} ${f3(press * along[1])})`;
  }
  drift.tilt += r * 0.8 * Math.sin((TAU * T) / 2700);
}

/** Vega turns the tube about the fist that holds it, and her head follows it; her other hand stays on the bench. */
export function vegaWork({T, r, rise, up, parts, drift, sk, f3, stepped, unit2}) {
  const turn = t2 => r * 7.5 * Math.sin((TAU * t2) / 5200) * (0.62 + 0.38 * Math.sin((TAU * t2) / 17000 + 1));
  const a = stepped(turn(T), 0.25), along = unit2(sk.eF, sk.wF), fist = [sk.wF[0] + along[0] * 4.4, sk.wF[1] + along[1] * 4.4];
  const about = `rotate(${f3(a)} ${f3(fist[0])} ${f3(fist[1])})`;
  parts.handF = about;
  parts.tubeFar = `${up} ${about}`;
  parts.handN = `translate(0 ${f3(rise)})`;
  drift.tilt += 0.16 * turn(Math.max(0, T - 320));
}

const seen = id => { const s = seenInD(id); return {angle: s.angle, distance: s.distance, off: s.off}; };

/** The three at their stations, by the crew's ids. */
export const STATIONS_D = Object.freeze({
  c8: Object.freeze({
    id: 'c8', name: 'Mira', key: 'mira-tablet', title: 'Reading her tablet', ...seen('c8'), weight: 1,
    pose: without(miraApproved.pose, ['consoleA']), props: {tablet},
    lamps: REPORT_D.c8.lamps, edge: {band: 2.5, inside: 1.3}, face: true, depthM: REPORT_D.c8.depthM, breathMs: 4500,
    /** The tablet's glass: a little of its light on her hands and what is close to it. */
    glow: {at3: miraApproved.pose.tablet.at, reach: 70, colour: SCREEN, width: 2.4, amount: 0.9, skin: true, mix: 0.3, near: 34, tint: 0.3},
    work: miraWork,
  }),
  c3: Object.freeze({
    id: 'c3', name: 'Lyra', key: 'lyra-behind', title: 'Typing, eyes on the console', ...seen('c3'), weight: 0.95,
    pose: without(lyraBehind.pose, ['consoleC']), props: {},
    lamps: REPORT_D.c3.lamps, glow: PEOPLE.c3.glow, edge: {band: 3, inside: 1.7}, face: false, depthM: REPORT_D.c3.depthM, breathMs: 3900,
    work: lyraWork,
  }),
  c1: Object.freeze({
    id: 'c1', name: 'Vega', key: 'vega-front', title: 'The test tube held up to the lamp', ...seen('c1'), weight: 0.93,
    pose: (() => { const p = without(vegaFront.pose, ['benchE']); return {...p, order: [...p.order.filter(part => part !== 'armN'), 'restNear', 'armN']}; })(),
    props: {tubeFar: tubeIn('F'), restNear: restOf('N')},
    /** Her bench stands between her and Atlas: the arm whose hand is on it is drawn again over the bench. */
    front: ['restNear', 'armN'],
    lamps: REPORT_D.c1.lamps, glow: null, edge: {band: 3.2, inside: 1.85}, face: true, depthM: REPORT_D.c1.depthM, breathMs: 4300,
    work: vegaWork,
  }),
});
/** Far to near from Atlas's place: the order the room draws them in. */
export const STATIONS_D_ORDER = Object.freeze(['c1', 'c3', 'c8']);
