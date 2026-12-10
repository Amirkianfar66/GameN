import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {ROOM_VIEWS_ROOM_A} from '../../design/phone-ui/components/room-scene/room-views-room-a.mjs';
import {ROOM_VIEWS_ROOM_B} from '../../design/phone-ui/components/room-scene/room-views-room-b.mjs';
import {prepareRoomViews, roomViewsAssetsPlugin} from '../../scripts/room-views-release.mjs';
import {prepareRoomDrawing} from '../../scripts/room-drawing-release.mjs';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {BOARDING_LAST_LIGHT_ART_VERSION, ROOMS_FOOD_ART_VERSION} from '../../scripts/runtime-art-release.mjs';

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
  assert.deepEqual(current.planetRelease.gameplayPins, prior.planetRelease.gameplayPins);
  assert.deepEqual(current.planetArt.boardingMedia, prior.planetArt.boardingMedia);
  assert.deepEqual(current.planetArt.bundles, {...prior.planetArt.bundles, 'room-views': metadata.bundle});
  assert.deepEqual(current.planetArt.staticAssets, [...prior.planetArt.staticAssets, ...metadata.files, ...metadata.sharedFiles]);
  assert.throws(() => readHostedArtReleases(root, {assetManifestVersion: ROOMS_FOOD_ART_VERSION}), /Unsupported art/);
});
