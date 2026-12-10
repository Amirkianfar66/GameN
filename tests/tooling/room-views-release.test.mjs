import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {ROOM_VIEWS_ROOM_A} from '../../design/phone-ui/components/room-scene/room-views-room-a.mjs';
import {ROOM_VIEWS_ROOM_B} from '../../design/phone-ui/components/room-scene/room-views-room-b.mjs';
import {prepareRoomViews, roomViewsAssetsPlugin} from '../../scripts/room-views-release.mjs';
import {prepareRoomDrawing} from '../../scripts/room-drawing-release.mjs';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {assertRuntimeArtOutput, BOARDING_LAST_LIGHT_ART_VERSION, ROOMS_FOOD_ART_VERSION} from '../../scripts/runtime-art-release.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = path => readFileSync(new URL('../../' + path, import.meta.url));
const metadata = prepareRoomViews(root);
const plugin = roomViewsAssetsPlugin(root);
const output = new Map();
plugin.buildStart.call({emitFile: ({fileName, source}) => output.set('/' + fileName, source)});
const css = output.get(metadata.bundle.url).toString();

test('the ten views at the drawn CSS properties decode from the exact 91 reviewed files', () => {
  const emitted = new Map(metadata.files.map(f => [f.url, f]));
  assert.equal(emitted.size, 91);
  let total = 0;
  for (const data of [ROOM_VIEWS_ROOM_A, ROOM_VIEWS_ROOM_B]) {
    assert.equal(data.release, metadata.release);
    for (const [view, drawing] of Object.entries(data.views)) {
      let size = 0;
      for (const picture of drawing.pictures) {
        const url = '/art/' + data.release + '/' + picture.file;
        const entry = emitted.get(url), bytes = output.get(url);
        assert.ok(css.includes(picture.property + ': url("' + url + '");'), picture.property);
        assert.equal(sha(bytes), picture.sha256);
        assert.equal(entry.sha256, picture.sha256);
        assert.equal(bytes.length, picture.bytes);
        assert.deepEqual(bytes, source('design/room-views/release/' + data.release + '/' + picture.file));
        size += bytes.length;
      }
      assert.equal(size, metadata.perView[data.room][view]);
      assert.ok(size <= 700_000, data.room + '/' + view);
      total += size;
    }
  }
  assert.equal(total, 5_859_002);
  assert.ok(css.length < 15_000, 'page boot contains URLs; individual WebPs load only when drawn');
  assert.equal(plugin.transformIndexHtml('<div id="planet-root"></div>')[0].attrs.href, metadata.bundle.url);
  assert.equal(plugin.transformIndexHtml('<div id="root"></div>'), undefined);
});

test('drawn Command, Hospital and Jail and the 2D board retain the bytes pinned by room-drawing-1.0.0', () => {
  const previous = prepareRoomDrawing(root);
  const old = JSON.parse(source('design/room-drawing/assets/manifest.json'));
  const [rooms, board] = css.split(':root[data-room-art="room-views-1.1.0"] .bv2-board {');
  assert.ok(rooms.startsWith(':root[data-room-art="room-views-1.1.0"]'));
  for (const asset of old.assets.filter(a => a.room !== 'capsule')) {
    const fixed = !['room-a','room-b'].includes(asset.room);
    const property = asset.replaces.cssVariable;
    assert.ok((fixed ? rooms : board).includes(property + ':'), property);
    if (!fixed) assert.ok(!rooms.includes(property + ':'), 'drawn A/B confined to the Board');
    const url = '/art/room-views-1.1.0/drawing/' + asset.path.split('/').at(-1);
    assert.deepEqual(output.get(url), source(asset.path));
    assert.equal(sha(output.get(url)), asset.sha256);
    assert.ok(previous.bytes.toString().includes(property + ': url("data:image/svg+xml;base64,' + output.get(url).toString('base64')));
  }
  for (const room of ['command-room','hospital','jail']) for (const kind of ['extend','extend-dark']) {
    const file = room + '.' + kind + '.svg';
    const url = '/art/room-views-1.1.0/drawing/' + file;
    assert.ok(rooms.includes('--bm-scene-' + room + '-' + kind + ': url("' + url + '")'));
    assert.deepEqual(output.get(url), source('design/phone-ui/components/room-scene/assets/' + file));
  }
  assert.equal(metadata.sharedFiles.length, 24);
  assert.equal(output.size, 116);
});

test('the published match selects both painted Rooms and 3D Food and retains its saved boarding and gameplay', () => {
  const options = {engineProfile: 'food-task-1.4'};
  const prior = readHostedArtReleases(root, {...options, assetManifestVersion: BOARDING_LAST_LIGHT_ART_VERSION});
  const current = readHostedArtReleases(root, {...options, assetManifestVersion: ROOMS_FOOD_ART_VERSION});
  assert.equal(current.planetRelease.roomDrawing, metadata.release);
  assert.equal(current.planetRelease.foodSurface, 'food-0.2.2');
  assert.equal(prior.planetRelease.foodSurface, undefined);
  const bytes = source('design/releases/food-seated-opening.json');
  assert.equal(current.planetRelease.seatedOpeningSha256, sha(bytes));
  assert.equal(prior.planetRelease.seatedOpeningSha256, undefined);
  const opening = JSON.parse(bytes);
  const original = JSON.parse(source('design/releases/design-0.10.3.json'));
  assert.equal(opening.parentSha256, current.planetRelease.artManifestSha256);
  for (const [path, change] of Object.entries(opening.replacements)) {
    assert.equal(change.previousSha256, original.foodFiles[path]);
    assert.equal(sha(source('docs/integration/match-phone-predecessors/' + change.previousSha256)), change.previousSha256);
    assert.equal(sha(source(path)), change.sha256);
  }
  for (const [path, digest] of Object.entries(opening.additions)) {
    assert.equal(original.foodFiles[path], undefined);
    assert.equal(sha(source(path)), digest);
  }
  assert.deepEqual(current.planetRelease.gameplayPins, prior.planetRelease.gameplayPins);
  assert.deepEqual(current.planetArt.boardingMedia, prior.planetArt.boardingMedia);
  assert.deepEqual(current.planetArt.bundles, {...prior.planetArt.bundles, 'room-views': metadata.bundle});
  assert.deepEqual(current.planetArt.staticAssets, [...prior.planetArt.staticAssets, ...metadata.files, ...metadata.sharedFiles]);
  assert.throws(() => readHostedArtReleases(root, {assetManifestVersion: ROOMS_FOOD_ART_VERSION}), /Unsupported art/);
});

test('the published Food opening requires both seats’ inline buffers in one client chunk', t => {
  const directory = mkdtempSync(join(tmpdir(), 'gamen-seated-food-'));
  t.after(() => rmSync(directory, {force: true, recursive: true}));
  const assets = join(directory, 'assets');
  mkdirSync(assets);
  const {plates} = JSON.parse(source('design/releases/food-seated-opening.json'));
  const manifest = {bundles: {}, seatedOpeningPlates: plates};
  const module = source('design/phone-ui/components/food/food-opening-plates.mjs').toString();
  const chunk = join(assets, 'phone.js');
  const withoutPanel = module.split(/\bpanel:\s*\{/)[0];
  assert.ok(withoutPanel.length && withoutPanel.length < module.length);
  writeFileSync(chunk, withoutPanel);
  assert.throws(() => assertRuntimeArtOutput(manifest, directory), /missing a seated Food camera/);
  const swappedSeats = module.replace(/\b(winch|panel)(?=:\s*\{)/g, seat => seat === 'winch' ? 'panel' : 'winch');
  writeFileSync(chunk, swappedSeats);
  assert.throws(() => assertRuntimeArtOutput(manifest, directory), /missing a seated Food camera/);
  writeFileSync(chunk, module);
  assert.equal(assertRuntimeArtOutput(manifest, directory), 0);
});
