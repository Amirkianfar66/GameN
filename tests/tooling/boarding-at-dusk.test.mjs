import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {assertBoardingAtDuskExports, assertBoardingExports, boardingSoundHeaders} from '../../scripts/boarding-dusk-media.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('Last Light staging includes exactly one immutable copy of its prepared mix', async () => {
  const {assertPreparedBoardingScore} = await import('../../scripts/check-staging-pregame-release.mjs');
  const approved = {bytes: 10, sha256: 'a'.repeat(64)};
  const file = {...approved, path: 'assets/boarding-last-light-example.flac'};
  assert.doesNotThrow(() => assertPreparedBoardingScore([file], approved));
  for (const files of [[], [file, {...file, path: 'assets/boarding-last-light-duplicate.flac'}],
    [{...file, bytes: 11}], [{...file, sha256: 'b'.repeat(64)}]]) {
    assert.throws(() => assertPreparedBoardingScore(files, approved), /prepared Boarding/);
  }
});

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

test('regular staging refuses a split boarding/role release or a branch missing the live source', async () => {
  const {assertStagingPregameRelease, checkStagingAncestry} = await import('../../scripts/check-staging-pregame-release.mjs');
  const {roleStoryRelease} = await import('../../scripts/role-story-media.mjs');
  const projectId = 'gamen-mothership-staging';
  const next = readHostedArtReleases(root, {engineProfile:'food-task-1.4', assetManifestVersion:'design-0.10.1'});
  const boarding = next.planetArt.boardingMedia;
  const worker = {FIREBASE_PROJECT_ID:projectId, NEW_MATCH_ART_VERSION:next.planetRelease.assetManifestVersion};
  const release = {projectId, sourceDirty:false, planetRelease:next.planetRelease, privateRoleFilmRelease:roleStoryRelease,
    boardingFilmRelease:{film:boarding.film, directory:boarding.directory, source:boarding.sourceCommit}, files:[]};
  const previous = {...worker, NEW_MATCH_ART_VERSION:'design-0.10.0'};
  assert.throws(() => assertStagingPregameRelease(release, previous, boarding), /different artwork/);
  assert.throws(() => assertStagingPregameRelease({...release, boardingFilmRelease:null}, worker, boarding), /packaged boarding/);
  assert.throws(() => assertStagingPregameRelease({...release, privateRoleFilmRelease:{source:'a97490cb'}}, worker, boarding), /private role film/);
  const live = {projectId, sourceCommit:'a'.repeat(40)}, candidate = {sourceCommit:'b'.repeat(40)};
  assert.throws(() => checkStagingAncestry(live, candidate, () => false), /include the release/);
  assert.doesNotThrow(() => checkStagingAncestry(live, candidate, (a,b) => a === live.sourceCommit && b === candidate.sourceCommit));
});

test('Last Light carries its own mix and preserves the exact Dusk files for saved rooms', () => {
  const profile = {engineProfile: 'food-task-1.4'};
  const dusk = readHostedArtReleases(root, {...profile, assetManifestVersion: 'design-0.10.1'}).planetArt;
  const next = readHostedArtReleases(root, {...profile, assetManifestVersion: 'design-0.10.2'}).planetArt;
  assert.equal(next.baseManifest.sha256, dusk.manifestSha256);
  for (const key of ['gameplayPins', 'bundles', 'staticAssets', 'media', 'roomDrawing']) assert.deepEqual(next[key], dusk[key]);
  for (const path of dusk.boardingPlayerSources) assert.ok(next.boardingPlayerSources.includes(path));
  assert.equal(next.boardingMedia.film, 'boarding-at-last-light-1.0.0');
  const catalogs = [dusk.boardingMedia, next.boardingMedia];
  const rows = catalogs.flatMap(catalog => catalog.files.map(file => ({...file, path: catalog.directory + '/' + file.path})));
  const mix = next.boardingMedia.directory + '/boarding.m4a';
  assert.deepEqual(boardingSoundHeaders(catalogs).map(rule => rule.source), ['/' + mix]);
  assert.doesNotThrow(() => assertBoardingExports(catalogs, rows));
  for (const exclude of [file => file.path === mix, file => file.path.startsWith(dusk.boardingMedia.directory + '/')]) {
    assert.throws(() => assertBoardingExports(catalogs, rows.filter(file => !exclude(file))), /inventory/);
  }
  assert.throws(() => assertBoardingExports(catalogs, [...rows, {path: 'boarding-films/review/boarding-9.mp4'}]), /inventory/);
});
