// The crew's faces that look at you (design/phone-ui/components/faces-at-you): a new view of the traced head beside
// 'front', 'down' and 'back', for the eight characters whose eyes the art shows. Checked here: the module imports only
// the game's crew drawing and needs no document; the approved art is kept whole, path for path, and only the eyes'
// new white and irises are added, in the art's own colours and inside the eye the lids close over; each iris keeps its
// traced width and sits in the middle of its eye's opening; the lids and the blink are the crew drawing's own; Echo's
// view is Echo's 'front'; the other views are crewHead's as they are. How the faces look is the owner's to approve,
// on the Lead's review page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AT_YOU, HEAD_VIEWS, atYouArt, atYouArtRef, crewHeadView, eyeShapes, eyesOf, polygonsOf, spansAt } from '../../../design/phone-ui/components/faces-at-you/at-you.mjs';
import { HEADS, crewHead, headArt, lidPaths } from '../../../apps/game/hosted/crew-drawing/head.mjs';
import { CREW } from '../../../apps/game/hosted/crew-drawing/crew.mjs';
import { inkCanvas } from '../../../apps/game/hosted/crew-drawing/ink.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/faces-at-you');
const CREW_DRAWING = join(REPO, 'apps/game/hosted/crew-drawing');
const SEEN = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
const SNAPSHOT = JSON.stringify(HEADS);

test('the module imports only the game\'s crew drawing, and needs no document', () => {
  const files = readdirSync(COMPONENT).filter(name => name.endsWith('.mjs'));
  assert.deepEqual(files, ['at-you.mjs']);
  for (const name of files) {
    const source = readFileSync(join(COMPONENT, name), 'utf8');
    for (const [, spec] of source.matchAll(/(?:from|import)\s+'([^']+)'/g)) {
      assert.ok(!relative(CREW_DRAWING, resolve(COMPONENT, spec)).startsWith('..'), `${name} imports ${spec}`);
    }
    assert.doesNotMatch(source, /\b(document|window|fetch)\b\.?\w*\(/, `${name} needs a document or the network`);
  }
});

test('the views: the crew drawing\'s three, and at-you', () => {
  assert.equal(AT_YOU, 'at-you');
  assert.deepEqual(HEAD_VIEWS, ['front', 'down', 'back', 'at-you']);
  assert.ok(Object.isFrozen(HEAD_VIEWS));
  assert.throws(() => crewHeadView(inkCanvas('t0'), CREW.c1, 'sideways'), /Not a view/);
});

test('a traced path is read as its polygons, filled nonzero', () => {
  assert.deepEqual(polygonsOf('M0 0l4 0l0 2l-4 0zM1 0.5l2 0l0 1l-2 0z'), [[[0, 0], [4, 0], [4, 2], [0, 2]], [[1, 0.5], [3, 0.5], [3, 1.5], [1, 1.5]]]);
  // The inner square wound the same way stays filled (nonzero); wound the other way it is a hole.
  assert.deepEqual(spansAt(polygonsOf('M0 0l4 0l0 2l-4 0zM1 0.5l2 0l0 1l-2 0z'), 1), [[0, 4]]);
  assert.deepEqual(spansAt(polygonsOf('M0 0l4 0l0 2l-4 0zM1 0.5l0 1l2 0l0 -1z'), 1), [[0, 1], [3, 4]]);
});

test('each of the eight has two eyes read; Echo, behind the visor, has none', () => {
  for (const id of SEEN) {
    const eyes = eyesOf(id);
    assert.equal(eyes.length, 2, id);
    for (const e of eyes) {
      for (const key of ['wl', 'wr', 'corner', 'width', 'shift', 'centre', 'waist', 'top', 'bottom']) assert.ok(Number.isFinite(e[key]), `${id} eye ${e.index}: ${key}`);
      assert.ok(e.rows.length > 60, `${id} eye ${e.index}: rows read`);
      assert.ok(Object.isFrozen(e));
    }
  }
  assert.deepEqual(eyesOf('c9'), []);
  assert.equal(HEADS.c9.eyes.length, 0);
});

test('each iris keeps its traced width, moves toward the picture\'s right, and sits in the middle of its eye\'s opening', () => {
  for (const id of SEEN) {
    const [far, near] = eyesOf(id);
    for (const e of [far, near]) {
      const where = `${id} eye ${e.index}`;
      assert.ok(e.shift > 0.3, `${where} moves (${e.shift})`);
      assert.ok(e.width > 0.6 && e.width <= e.wl - e.end + 1e-9, `${where}: no wider than the dark it was traced in (${e.width})`);
      assert.ok(Math.abs(e.centre - (e.corner + e.wr) / 2) < 1e-9, `${where}: in the middle of the opening`);
      assert.ok(e.centre - e.width / 2 > e.corner && e.centre + e.width / 2 < e.wr, `${where}: inside the opening`);
      assert.ok(e.top < e.rows[0].y && e.bottom > e.waist, `${where}: from under the upper lid to its lowest point`);
    }
    // A near eye's dark is its iris alone, to the eye's corner; it keeps that width exactly.
    assert.equal(near.whole, true, `${id}'s near eye`);
    assert.ok(Math.abs(near.width - (near.wl - near.corner)) < 1e-9, `${id}'s near eye keeps its width`);
    assert.ok(far.width < near.width, `${id}'s far eye is the narrower`);
  }
});

test('the approved art is kept whole, and only the eyes\' new white and irises are added, in the art\'s own colours', () => {
  for (const id of SEEN) {
    const art = atYouArt(id, 'x'), approved = headArt(id, 'x');
    const at = art.indexOf(approved.slice(0, -4));
    assert.ok(at > 0, `${id}: the approved art is inside, path for path`);
    const before = art.slice(0, at), after = art.slice(at + approved.length - 4);
    assert.match(before, /^(<clipPath id="x-(open|eye)\d"><(path|ellipse) [^>]+\/><\/clipPath>)+$/, `${id}: only clips before it`);
    const added = after.match(/<path d="[^"]+" fill="(#[0-9A-F]{6})"\/>/g).map(p => p.match(/fill="([^"]+)"/)[1]);
    assert.equal(added.length, 4, `${id}: a white and an iris for each eye`);
    const own = new Set(HEADS[id].paths.map(([fill]) => fill));
    for (const fill of added) assert.ok(own.has(fill), `${id}: ${fill} is one of the art's own colours`);
    assert.ok(after.endsWith('</g></g></g>'), id);
    assert.equal(atYouArt(id, 'x'), art, `${id}: the same art every time`);
  }
  assert.equal(JSON.stringify(HEADS), SNAPSHOT, 'the crew drawing\'s heads are not changed');
});

test('everything added lies inside the eye the crew drawing\'s lids close over', () => {
  for (const id of SEEN) {
    const art = atYouArt(id, 'x');
    HEADS[id].eyes.forEach(([cx, cy, rx, ry], i) => {
      assert.ok(art.includes(`<clipPath id="x-eye${i}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>`), `${id} eye ${i}: the lids' own ellipse`);
      assert.ok(art.includes(`<g clip-path="url(#x-eye${i})"><g clip-path="url(#x-open${i})">`), `${id} eye ${i}: drawn inside it and the opening`);
    });
    for (const e of eyesOf(id)) {
      const { white, opening, iris } = eyeShapes(e);
      for (const d of [white, opening, iris]) assert.match(d, /^M-?\d/, `${id} eye ${e.index}: a shape`);
      assert.doesNotMatch(white + opening + iris, /NaN|Infinity/, `${id} eye ${e.index}: numbers`);
      // The white laid in the iris's old place is between the eye's corner and the white as painted.
      const [cx, , rx] = e.eye;
      for (const [x] of polygonsOf(white).flat()) assert.ok(x >= cx - rx - 1e-6 && x <= e.wr + 1e-6, `${id} eye ${e.index}: ${x}`);
    }
  }
});

test('the at-you view is the crew drawing\'s front on the new art: its lids, its blink and its lowered lids', () => {
  for (const id of SEEN) {
    for (const blink of [0, 0.5, 1]) {
      const a = inkCanvas('t'), b = inkCanvas('t');
      crewHeadView(a, CREW[id], 'at-you', { blink });
      crewHead(b, CREW[id], 'front', { blink });
      const ref = /<use href="#(t-at-you\d+-c\d)"\/>/.exec(a.layer())?.[1];
      assert.ok(ref, `${id}: the view's art by reference`);
      assert.ok(a.defs().includes(`<g id="${ref}">`), `${id}: the view's art defined on the canvas`);
      // The same lids over it as over 'front': at a blink they close the same eyes the same way.
      const lids = layer => layer.match(/<path d="[^"]+" fill="#[0-9A-F]{6}"\/><path d="[^"]+" fill="none" stroke[^>]+\/>/g) ?? [];
      assert.equal(lids(a.layer()).length, blink > 0 ? 2 : 0, `${id}: two lids at a blink, none open`);
      assert.deepEqual(lids(a.layer()), lids(b.layer()), `${id} at blink ${blink}`);
      if (blink > 0) for (const { lid } of lidPaths(id, blink)) assert.ok(a.layer().includes(lid), `${id}: the crew drawing's lid at ${blink}`);
    }
  }
});

test('the other views are crewHead\'s own, and Echo\'s at-you is Echo\'s front', () => {
  for (const id of [...SEEN, 'c9']) {
    for (const view of ['front', 'down', 'back']) {
      const a = inkCanvas('t'), b = inkCanvas('t');
      crewHeadView(a, CREW[id], view, { blink: 0.25 });
      crewHead(b, CREW[id], view, { blink: 0.25 });
      assert.equal(a.svg({ viewBox: '-40 -45 80 80' }), b.svg({ viewBox: '-40 -45 80 80' }), `${id} ${view}`);
    }
  }
  const a = inkCanvas('t'), b = inkCanvas('t');
  crewHeadView(a, CREW.c9, 'at-you', { blink: 0.5 });
  crewHead(b, CREW.c9, 'front', { blink: 0.5 });
  assert.equal(a.svg({ viewBox: '-40 -45 80 80' }), b.svg({ viewBox: '-40 -45 80 80' }));
});

test('a figure drawn by reference takes the view\'s art for its head', () => {
  const cv = inkCanvas('fig');
  const art = atYouArtRef(cv, 'c3');
  assert.match(art.ref, /^fig-at-you\d+$/);
  assert.ok(cv.defs().includes(`<g id="${art.ref}-c3">`));
  crewHead(cv, CREW.c3, 'front', {}, { art });
  assert.ok(cv.layer().includes(`<use href="#${art.ref}-c3"/>`));
});
