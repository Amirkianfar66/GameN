import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {assertBoardingAtDuskExports} from '../../scripts/boarding-dusk-media.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('boarding release inherits the complete five-room game and admits only the released WebPs', () => {
  const profile = {engineProfile:'food-task-1.4'};
  const old = readHostedArtReleases(root, {...profile, assetManifestVersion:'design-0.10.0'});
  const next = readHostedArtReleases(root, {...profile, assetManifestVersion:'design-0.10.1'});
  assert.deepEqual(next.planetRelease.gameplayPins, old.planetRelease.gameplayPins);
  assert.equal(next.planetArt.baseManifest.sha256, old.planetArt.manifestSha256);
  for (const key of ['bundles', 'staticAssets', 'media', 'roomDrawing']) assert.deepEqual(next.planetArt[key], old.planetArt[key]);
  assert.equal(old.planetArt.boardingMedia, undefined);
  assert.throws(() => readHostedArtReleases(root, {assetManifestVersion:'design-0.10.1'}), /Unsupported art/);
  const release = next.planetArt.boardingMedia;
  assert.equal(release.film, 'boarding-at-dusk-1.0.0');
  assert.equal(release.files.length, 58);
  assert.equal(release.totalBytes, 25_473_258);
  const published = release.files.map(row => ({...row, path:release.directory + '/' + row.path}));
  assert.doesNotThrow(() => assertBoardingAtDuskExports(release, published));
  assert.throws(() => assertBoardingAtDuskExports(release, published.slice(1)), /inventory/);
  assert.throws(() => assertBoardingAtDuskExports(release, [...published, {path:'boarding-films/review/example.mp4'}]), /inventory/);
  assert.throws(() => assertBoardingAtDuskExports(release, [{...published[0], sha256:'corrupt'}, ...published.slice(1)]), /differs/);
});
