// The Food Task's people (design/phone-ui/components/food-people): the figures for the Food builder's 3D page, drawn
// with room people's rig, heads and finish, as layers to rasterize once and move by transforms and picture swaps.
// Checked here: the module graph (its own files and room people's rig only, nothing that needs a document), the two
// cameras from the default layout's numbers, every layer of each place drawn for all nine, each player's own arms,
// and the motion as a pure function of the time and the task's state. How the figures look is reviewed on the
// Lead's sheet; the Food builder's page integrates them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAMERAS, HEAD_FRAMES, LAYERS, VIEW, anchorsOf, drawLayer, layerSvg } from '../../../design/phone-ui/components/food-people/layers.mjs';
import { HEAD, TIMES, poseAt, pressAmount } from '../../../design/phone-ui/components/food-people/motion.mjs';
import { ARMS, ARMS_VIEW, armsAtlas, armsFrameAt, armsSvg, drawArms } from '../../../design/phone-ui/components/food-people/arms.mjs';
import { TONES, inkWeight, lightingFor } from '../../../design/phone-ui/components/food-people/light.mjs';
import { STATIONS, poseOf } from '../../../design/phone-ui/components/food-people/stations.mjs';
import { CAMERAS_WORLD, PEOPLE_WORLD } from '../../../design/phone-ui/components/food-people/world.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/food-people');
const ROOM_PEOPLE = join(REPO, 'design/phone-ui/components/room-people');
const CREW = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'];
const STATION_NAMES = ['panel', 'winch'];

test('the module imports only its own files and room people\'s rig, and needs no document', () => {
  const files = readdirSync(COMPONENT).filter(name => name.endsWith('.mjs'));
  assert.ok(files.length >= 8, 'the module\'s files');
  for (const name of files) {
    const source = readFileSync(join(COMPONENT, name), 'utf8');
    for (const [, spec] of source.matchAll(/(?:from|import)\s+'([^']+)'/g)) {
      assert.ok(spec.startsWith('./') || spec.startsWith('../room-people/'), `${name} imports ${spec}`);
      const target = resolve(COMPONENT, spec);
      const inside = [COMPONENT, ROOM_PEOPLE].some(root => !relative(root, target).startsWith('..'));
      assert.ok(inside, `${name}: ${spec} is outside food-people and room-people`);
    }
    assert.doesNotMatch(source, /\b(document|window)\.\w/, `${name} needs a document`);
  }
});

test('the cameras are the default layout\'s: the cab looks down at the Panel player, the console up at the cab', () => {
  assert.deepEqual(Object.keys(CAMERAS_WORLD).sort(), ['panel', 'winch']);
  assert.equal(PEOPLE_WORLD.panel.seenBy, 'winch');
  assert.equal(PEOPLE_WORLD.winch.seenBy, 'panel');
  const {panel, winch} = CAMERAS;
  assert.ok(panel.pitchDeg > 30 && panel.pitchDeg < 45, `the Panel player seen from above: ${panel.pitchDeg}`);
  assert.ok(winch.pitchDeg < -25 && winch.pitchDeg > -40, `the Winch player seen from below: ${winch.pitchDeg}`);
  for (const camera of [panel, winch]) {
    assert.ok(Math.abs(camera.yawDeg) < 10, `seen nearly from the front: ${camera.yawDeg}`);
    assert.ok(camera.distanceM > 1 && camera.distanceM < 10, `distance ${camera.distanceM}`);
  }
});

test('every layer of each place is drawn in every state for all nine, in one frame', () => {
  for (const station of STATION_NAMES) {
    const names = LAYERS[station].map(layer => layer.name);
    assert.deepEqual(names, ['armF', 'body', 'armN', 'head'], `${station}: back to front`);
    assert.deepEqual([...LAYERS[station].at(-1).frames], [...HEAD_FRAMES]);
    for (const {name, frames} of LAYERS[station]) {
      for (const frame of frames) {
        for (const character of CREW) {
          const {defs, body} = drawLayer({character, station, layer: name, frame});
          const markup = defs + body;
          assert.ok(body.length > 200, `${station} ${name} ${frame} ${character} is drawn`);
          assert.doesNotMatch(markup, /NaN|undefined|Infinity/, `${station} ${name} ${frame} ${character}`);
        }
      }
    }
  }
  const svg = layerSvg({character: 'c6', station: 'panel', layer: 'body', frame: 'rest'}, 300);
  assert.match(svg, new RegExp(`viewBox="${VIEW.box.join(' ')}"`));
  assert.throws(() => drawLayer({character: 'c10', station: 'panel', layer: 'body', frame: 'rest'}), /Not one of the nine/);
  assert.throws(() => drawLayer({character: 'c1', station: 'panel', layer: 'body', frame: 'hold'}), /Not a state/);
});

test('each place has its poses, and a pose is a fresh copy', () => {
  assert.deepEqual([...STATIONS.panel.presses], ['release', 'lock']);
  assert.deepEqual([...STATIONS.winch.presses], ['hold']);
  const a = poseOf('panel', 'rest'), b = poseOf('panel', 'rest');
  assert.deepEqual(a, b);
  a.neck[0] += 10;
  assert.notDeepEqual(a, poseOf('panel', 'rest'));
  assert.throws(() => poseOf('panel', 'dance'), /Not a pose/);
});

test('each player\'s own arms are drawn for all nine in every state', () => {
  for (const station of STATION_NAMES) {
    for (const frame of ARMS[station]) {
      for (const character of CREW) {
        const svg = armsSvg({character, station, frame}, 200);
        assert.match(svg, new RegExp(`viewBox="${ARMS_VIEW.box.join(' ')}"`));
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${station} ${frame} ${character}`);
      }
    }
  }
});

test('the motion is a pure function of the time and the state', () => {
  const anchors = anchorsOf('panel');
  const state = {look: {turn: 0.5, up: 0.4}, press: {kind: 'release', down: 2000, up: 2100}, overhead: 5000};
  for (const t of [0, 1234, 2050, 5100, 9000]) {
    const one = poseAt({character: 'c6', station: 'panel', anchors, t, state});
    const two = poseAt({character: 'c6', station: 'panel', anchors, t, state: structuredClone(state)});
    assert.deepEqual(one, two, `the same moment at ${t}`);
    assert.ok(Math.abs(one.layers.head.rotate) <= HEAD.tilt + HEAD.turn + 6, `the head turns a little at ${t}`);
  }
  assert.equal(poseAt({character: 'c6', station: 'panel', anchors, t: 2050, state}).layers.armN.frame, 'reach', 'Release and Lock: the same reach');
});

test('after contact no body is drawn, and reduced motion holds the pose', () => {
  const panel = anchorsOf('panel'), winch = anchorsOf('winch');
  assert.equal(poseAt({character: 'c1', station: 'panel', anchors: panel, t: 1300, state: {fall: 1000, contact: 1300}}).visible, false);
  assert.equal(poseAt({character: 'c2', station: 'winch', anchors: winch, t: 800, state: {enter: 500, contact: 700}}).visible, false);
  const held = t => poseAt({character: 'c2', station: 'winch', anchors: winch, t, state: {look: {turn: 1, up: 1}}, reducedMotion: true});
  assert.deepEqual(held(400), held(6400));
  const pressed = poseAt({character: 'c2', station: 'winch', anchors: winch, t: 900, state: {press: {kind: 'hold', down: 500, up: null}}, reducedMotion: true});
  assert.equal(pressed.layers.armN.frame, 'hold', 'a press still shows');
});

test('the component sits beside room people and is documented', () => {
  assert.ok(readFileSync(join(REPO, 'docs/design/components/food-people.md'), 'utf8').includes('food-people'));
  assert.equal(dirname(COMPONENT), dirname(ROOM_PEOPLE));
});

test('a press moves only when it happens: in over 50 ms, back over 200 ms', () => {
  const hold = {kind: 'hold', down: 1000, up: 2000};
  assert.equal(pressAmount(hold, 999), 0);
  assert.equal(pressAmount(hold, 1000 + TIMES.snap / 2), 0.5);
  assert.equal(pressAmount(hold, 1000 + TIMES.snap), 1);
  assert.equal(pressAmount(hold, 2000 + TIMES.back / 2), 0.5);
  assert.equal(pressAmount(hold, 2000 + TIMES.back), 0);
  assert.equal(pressAmount({kind: 'hold', down: 0, up: null}, 99999), 1, 'held while up is null');
  assert.equal(pressAmount(hold, 1010, true), 1, 'reduced motion: in at once');
  assert.deepEqual([5, 20, 40].map(t => armsFrameAt({station: 'winch', t, press: {kind: 'hold', down: 0, up: null}})), ['rest', 'hold-in', 'hold']);
  assert.equal(armsFrameAt({station: 'panel', t: 60, press: {kind: 'lock', down: 0, up: 100}}), 'lock');
  assert.equal(armsFrameAt({station: 'panel', t: 60, press: {kind: 'hold', down: 0, up: null}}), 'rest');
});

test('the brace starts when the drop or the lock is shown, is whole by 120 ms, and puts the forearms before the face', () => {
  const panel = anchorsOf('panel'), winch = anchorsOf('winch');
  const at = (station, anchors, t, state, reducedMotion = false) => poseAt({character: 'c1', station, anchors, t, state, reducedMotion});
  assert.equal(at('panel', panel, 999, {fall: 1000}).layers.armN.frame, 'rest', 'never before');
  assert.equal(at('panel', panel, 1030, {fall: 1000}).layers.armN.frame, 'brace-in');
  const whole = at('panel', panel, 1000 + TIMES.brace, {fall: 1000});
  assert.equal(whole.layers.armN.frame, 'brace');
  assert.equal(whole.layers.head.frame, 'shut');
  assert.deepEqual(whole.order, ['armF', 'body', 'head', 'armN'], 'the near forearm over the head');
  assert.equal(at('panel', panel, 1000, {fall: 1000}, true).layers.armN.frame, 'brace', 'reduced motion cuts to it');
  assert.equal(at('panel', panel, 2000, {fall: 1000, caught: 1500}).layers.armN.frame, 'rest', 'the brake caught: out of it');
  const hana = at('winch', winch, 1200, {lock: 1000});
  assert.equal(hana.layers.body.frame, 'brace');
  assert.deepEqual(hana.order, ['body', 'head', 'armF', 'armN'], 'both forearms over the head');
});

test('the flinch lifts the shoulders and steps back; the relief drops them', () => {
  const panel = anchorsOf('panel');
  const flinch = poseAt({character: 'c6', station: 'panel', anchors: panel, t: 1200, state: {overhead: 1000}});
  assert.equal(flinch.layers.body.frame, 'shrug');
  assert.ok(flinch.step < 0, 'half a step back');
  const rest = poseAt({character: 'c6', station: 'panel', anchors: panel, t: 1200, state: {}});
  const relief = poseAt({character: 'c6', station: 'panel', anchors: panel, t: 1400, state: {delivered: 1000}});
  assert.ok(relief.layers.armN.y > rest.layers.armN.y, 'the shoulders drop');
});

test('the light is room people\'s, with Room B\'s own values in the bay and the ink thinner with distance', () => {
  assert.deepEqual([TONES.bay.plum, TONES.bay.lamp, TONES.bay.lampBright, TONES.bay.shade], ['#673B65', '#EC793C', '#FCE3A0', '#5E3A6E']);
  assert.equal(inkWeight(2.924), 0.94);
  assert.equal(inkWeight(3.739), 0.9);
  const sk = {neck: [60, 110], pelvis: [60, 150], headC: [60, 85]};
  const bay = lightingFor('bay', 'c1', sk), cab = lightingFor('cab', 'c1', sk);
  assert.equal(bay.rim.colour, '#EC793C');
  assert.equal(cab.rim.colour, '#E8962A', 'the cab from its orange frame');
  assert.ok(bay.key.dir[0] < 0, 'the lamp side: the picture\'s right once mirrored');
});

test('the own arms are one atlas each, and the hands go to the anchors passed in', () => {
  for (const station of STATION_NAMES) {
    const {svg, cells} = armsAtlas({character: 'c9', station, cellPx: 100});
    assert.deepEqual(Object.keys(cells), [...ARMS[station]]);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
  const today = drawArms({character: 'c1', station: 'panel', frame: 'release'}).body;
  const moved = drawArms({character: 'c1', station: 'panel', frame: 'release', anchors: {release: [58, 50]}}).body;
  assert.notEqual(today, moved);
});
