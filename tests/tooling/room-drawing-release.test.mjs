import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {readRuntimeArtRelease} from '../../scripts/runtime-art-release.mjs';
import {prepareRoomDrawing, roomDrawingAssetsPlugin, ROOM_ART_VERSION} from '../../scripts/room-drawing-release.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('each of the five rooms serves the exact released lit, foreground and dark pictures', () => {
  const bundle = prepareRoomDrawing(root);
  const css = bundle.bytes.toString('utf8');
  assert.match(css, /^:root\[data-room-art="room-drawing-1\.0\.0"\],/);
  assert.match(css, /:root\[data-room-art="room-drawing-1\.0\.0"\] \[data-crew-art="crew-drawing-1\.0\.0"\] \{/);
  const emitted = new Map([...css.matchAll(/^  (--[\w-]+): url\("data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"\);$/gm)]
    .map(([, property, data]) => [property, Buffer.from(data, 'base64')]));
  const manifest = JSON.parse(readFileSync(new URL('../../design/room-drawing/assets/manifest.json', import.meta.url)));
  const pictures = manifest.assets.filter(picture => picture.room !== 'capsule');
  assert.deepEqual(new Set(pictures.map(picture => picture.room)), new Set(['room-a','room-b','command-room','jail','hospital']));
  assert.equal(emitted.size, 18);
  for (const picture of pictures) {
    const bytes = emitted.get(picture.replaces.cssVariable);
    assert.ok(bytes, picture.path);
    assert.equal(sha(bytes), picture.sha256, picture.path);
  }
  const link = roomDrawingAssetsPlugin(root);
  assert.equal(link.transformIndexHtml('<main id="other"></main>'), undefined);
  assert.equal(link.transformIndexHtml('<div id="planet-root"></div>')[0].attrs.href, bundle.url);
});

test('the explicit successor retains Food, crew and film assets and changes only the five room pictures', () => {
  const options = {engineProfile: 'food-task-1.4'};
  const previous = readHostedArtReleases(root, options);
  const next = readHostedArtReleases(root, {...options, assetManifestVersion: ROOM_ART_VERSION});
  assert.equal(previous.planetArt.manifestVersion, 'design-0.9.0');
  assert.equal(next.planetRelease.assetManifestVersion, ROOM_ART_VERSION);
  assert.deepEqual(next.planetRelease.gameplayPins, previous.planetRelease.gameplayPins);
  const added = prepareRoomDrawing(root);
  assert.deepEqual(next.planetArt.bundles, {...previous.planetArt.bundles, 'room-drawing': {
    url: added.url, sha256: added.sha256, bytes: added.bytes.length,
  }});
  assert.deepEqual(next.planetArt.media, previous.planetArt.media);
  assert.deepEqual(next.planetArt.staticAssets, previous.planetArt.staticAssets);
  assert.deepEqual(readRuntimeArtRelease(root, ROOM_ART_VERSION), next.planetArt);
  assert.throws(() => readHostedArtReleases(root, {assetManifestVersion: ROOM_ART_VERSION}), /Unsupported art/);
  assert.throws(() => readHostedArtReleases(root, {...options, assetManifestVersion: 'design-unknown'}), /Unsupported art/);
});
