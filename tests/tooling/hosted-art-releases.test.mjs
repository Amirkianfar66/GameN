import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {readPregameConsumerApproval} from '../../scripts/pregame-consumer-approval.mjs';
import {assertRuntimeArtOutput, readRuntimeArtRelease, RUNTIME_ART_VERSION,
  CANONICAL_FOOD_ART_VERSION} from '../../scripts/runtime-art-release.mjs';
import {roomDrawingAssetsPlugin, ROOM_ART_VERSION} from '../../scripts/room-drawing-release.mjs';
import {comicAssetsPlugin} from '../../apps/game/hosted/comic-assets.mjs';
import {planetLibraryAssetsPlugin} from '../../apps/game/hosted/build/planet-library-art.mjs';
import {crewDrawingAssetsPlugin} from '../../scripts/crew-drawing-art.mjs';
import {pregameAssetsPlugin} from '../../scripts/pregame-art-release.mjs';
import {foodSupplyAssetsPlugin} from '../../scripts/food-supply-art.mjs';
import {PLANET_PHONE_ENGINE_PROFILE, PLANET_PHONE_OFFER_PINS,
  PLANET_BLACKOUT_ENGINE_PROFILE, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_ENGINE_PROFILE,
  planetCanPlayFilm} from '../../packages/contracts/dist/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

// Final-adoption integration cases: use only the actual reviewed production record.
// This file belongs in the final-adoption PR after that record has been accepted.
test('verified final adoption reports08 while retaining the root V1 identity and historical validation', () => {
  assert.notEqual(process.env.MOTHERSHIP_PREGAME_CONSUMER_REVIEW, '1', 'production verification must not use local-review mode');
  assert.ok(readPregameConsumerApproval(root), 'the actual final approval is required; no synthetic acceptance');
  const releases = readHostedArtReleases(root);
  assert.equal(RUNTIME_ART_VERSION, 'design-0.5.0');
  assert.equal(releases.rootArt.manifestVersion, RUNTIME_ART_VERSION);
  assert.equal(releases.planetArt.manifestVersion, 'design-0.8.0');
  assert.deepEqual(releases.validationReleases.map(release => release.manifestVersion),
    ['design-0.5.0', 'design-0.6.0', 'design-0.7.0', 'design-0.8.0']);
  assert.deepEqual(releases.planetRelease, {entryPath: '/planet/', assetManifestVersion: 'design-0.8.0',
    artManifestSha256: releases.planetArt.manifestSha256, gameplayPins: releases.planetArt.gameplayPins});
});

test('explicit new-match metadata uses the reviewed gameplay tuple without changing artwork or historical defaults', () => {
  const historical = readHostedArtReleases(root);
  for (const [engineProfile, pins] of [[PLANET_PHONE_ENGINE_PROFILE, PLANET_PHONE_OFFER_PINS],
    [PLANET_BLACKOUT_ENGINE_PROFILE, PLANET_BLACKOUT_PINS]]) {
    const selected = readHostedArtReleases(root, {engineProfile});
    assert.deepEqual(selected.planetRelease.gameplayPins, pins);
    assert.equal(selected.planetRelease.creationProfile, engineProfile);
    assert.equal(selected.planetRelease.selectionScope, 'new-matches-only');
    assert.deepEqual(selected.planetArt, historical.planetArt);
    assert.deepEqual(selected.rootArt, historical.rootArt);
    assert.deepEqual(selected.validationReleases, historical.validationReleases);
  }
  assert.equal(readHostedArtReleases(root).planetRelease.gameplayPins.engineVersion, 'planet-game-1.1.0');
  for (const engineProfile of ['', 'planet-game-1.3.0', 'blackout-before-vote-1.4'])
    assert.throws(() => readHostedArtReleases(root, {engineProfile}), /Unsupported Planet creation profile/);
});

test('real emitted output retains all27 Planet assets for06,07 and08 and rejects damage to each release', t => {
  const releases = readHostedArtReleases(root), output = mkdtempSync(join(tmpdir(), 'gamen-hosted-art-release-'));
  t.after(() => rmSync(output, {recursive: true, force: true}));
  const context = {emitFile(file) {
    const path = join(output, file.fileName); mkdirSync(dirname(path), {recursive: true}); writeFileSync(path, file.source);
  }};
  for (const plugin of [comicAssetsPlugin(root), planetLibraryAssetsPlugin(root), crewDrawingAssetsPlugin(root), pregameAssetsPlugin(root)])
    plugin.buildStart.call(context);
  for (const release of releases.validationReleases) {
    assert.equal(assertRuntimeArtOutput(release, output), release === releases.rootArt ? 9 : 27);
    const path = join(output, release.bundles['public-board'].url.slice(1)), previous = readFileSync(path);
    writeFileSync(path, 'truncated');
    assert.throws(() => assertRuntimeArtOutput(release, output), /published output differs: public-board/);
    writeFileSync(path, previous);
  }
});

test('the explicitly selected Food release retains admitted films and the complete inherited output', t => {
  const releases = readHostedArtReleases(root, {engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE});
  const versions = {...releases.planetRelease.gameplayPins, assetManifestVersion: releases.planetRelease.assetManifestVersion};
  assert.equal(versions.assetManifestVersion, 'design-0.9.0');
  assert.equal(planetCanPlayFilm(versions, 3, 'role'), true);
  assert.equal(planetCanPlayFilm(versions, 3, 'boarding'), true);
  const output = mkdtempSync(join(tmpdir(), 'gamen-hosted-food-art-'));
  t.after(() => rmSync(output, {recursive:true, force:true}));
  const context = {emitFile(file) {
    const path = join(output, file.fileName); mkdirSync(dirname(path), {recursive:true}); writeFileSync(path, file.source);
  }};
  for (const plugin of [comicAssetsPlugin(root), planetLibraryAssetsPlugin(root), crewDrawingAssetsPlugin(root),
    pregameAssetsPlugin(root), foodSupplyAssetsPlugin(root), roomDrawingAssetsPlugin(root)]) plugin.buildStart.call(context);
  assert.deepEqual(releases.validationReleases.map(r => r.manifestVersion),
    ['design-0.5.0', 'design-0.6.0', 'design-0.7.0', 'design-0.8.0', 'design-0.9.0']);
  for (const release of releases.validationReleases) assert.ok(assertRuntimeArtOutput(release, output) > 0);
  const rooms = readRuntimeArtRelease(root, ROOM_ART_VERSION);
  const combined = readRuntimeArtRelease(root, CANONICAL_FOOD_ART_VERSION);
  assert.deepEqual(combined.baseManifest, {
    path: 'design/releases/' + ROOM_ART_VERSION + '.json', sha256: rooms.manifestSha256,
  });
  assert.deepEqual(combined.gameplayPins, releases.planetArt.gameplayPins);
  assert.equal(combined.roomDrawing, 'room-drawing-1.0.0');
  assert.equal(combined.foodSurface.id, 'food-0.1.0');
  assert.equal(Object.keys(combined.foodSurface.sources).length, 17);
  assert.deepEqual(combined.bundles, rooms.bundles);
  assert.deepEqual(combined.staticAssets, rooms.staticAssets);
  assert.equal(assertRuntimeArtOutput(combined, output), assertRuntimeArtOutput(rooms, output));
  // Emitted assets and admission are build evidence; the native playback check is separate.
});
