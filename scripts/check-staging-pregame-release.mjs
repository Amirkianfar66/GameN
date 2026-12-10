import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {planetBoardingFilmRelease} from '../packages/contracts/dist/index.js';
import {assertBoardingExports} from './boarding-dusk-media.mjs';
import {assertRoleStoryExports, roleStoryRelease} from './role-story-media.mjs';
import {assertStagingMenuMedia} from './pregame-menu-media.mjs';
import {assertPlanetEntryDocument} from './planet-entry-document.mjs';
import {readMatchPhoneConnectionSource} from './match-phone-connection-source.mjs';
import {assertRuntimeArtOutput, readRuntimeArtRelease, BOARDING_ART_VERSIONS, ROOMS_FOOD_ART_VERSION} from './runtime-art-release.mjs';

const staging = 'gamen-mothership-staging';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

export function assertPreparedBoardingScore(files, approved) {
  const scores = files.filter(({path}) => /^assets\/boarding-last-light-[\w-]+\.flac$/u.test(path));
  if (!approved || scores.length !== 1 || scores[0].sha256 !== approved.sha256 || scores[0].bytes !== approved.bytes)
    throw Error('Staging requires the exact prepared Boarding at Last Light audio file.');
}

/** Verify the film actually selected for a new room as well as the media retained for existing rooms. */
export function assertStagingPregameRelease(release, workerVars, boarding, catalogs = [boarding]) {
  if (release.projectId !== staging || workerVars.FIREBASE_PROJECT_ID !== staging || release.sourceDirty !== false)
    throw Error('A clean GameN staging release is required.');
  const planet = release.planetRelease;
  if (planet?.assetManifestVersion !== workerVars.NEW_MATCH_ART_VERSION)
    throw Error('Hosting and the staging Worker select different artwork for new rooms.');
  const versions = {...planet.gameplayPins, assetManifestVersion: planet.assetManifestVersion};
  const film = planetBoardingFilmRelease(versions, 4);
  if (!boarding || !film || film !== boarding.film || release.boardingFilmRelease?.source !== boarding.sourceCommit ||
      release.boardingFilmRelease.directory !== boarding.directory || release.boardingFilmRelease.film !== film)
    throw Error('The saved staging release must select its packaged boarding film.');
  if (release.privateRoleFilmRelease?.source !== roleStoryRelease.source ||
      release.privateRoleFilmRelease.directory !== roleStoryRelease.directory)
    throw Error('The active private role film library differs from the reviewed release.');
  assertStagingMenuMedia(staging, release.files);
  assertRoleStoryExports(release.files);
  if (!catalogs.some(catalog => catalog?.film === film) || !catalogs.some(catalog => catalog?.film === 'boarding-at-dusk-1.0.0'))
    throw Error('The saved-room boarding catalog must be included.');
  assertBoardingExports(catalogs, release.files);
}

async function checkArtifact(directory, release) {
  if (hash(JSON.stringify(release.files)) !== release.bundleSha256) throw Error('Invalid Hosting manifest digest.');
  const expected = new Map(release.files.map(row => [row.path, row]));
  async function visit(relative) {
    for (const entry of await readdir(join(directory, relative), {withFileTypes: true})) {
      const file = relative + entry.name;
      if (entry.isDirectory()) { await visit(file + '/'); continue; }
      if (!entry.isFile()) throw Error('Unreviewed Hosting entry: ' + file);
      if (file === 'preview-release.json') continue;
      const row = expected.get(file);
      if (!row) throw Error('Unreviewed Hosting file: ' + file);
      const bytes = await readFile(join(directory, file));
      if (bytes.length !== row.bytes || hash(bytes) !== row.sha256) throw Error('Hosting file changed: ' + file);
      expected.delete(file);
    }
  }
  await visit('');
  if (expected.size) throw Error('Missing Hosting file: ' + expected.keys().next().value);
}

/** Refuse a stale branch even if its own CI and files are internally consistent. */
export function checkStagingAncestry(live, candidate, isAncestor) {
  if (live.projectId !== staging || ![live.sourceCommit, candidate.sourceCommit].every(s => /^[0-9a-f]{40}$/.test(s)) ||
      !isAncestor(live.sourceCommit, candidate.sourceCommit))
    throw Error('The candidate must include the release currently serving regular staging. Merge that source and rebuild.');
}

async function checkBeforePublishing() {
  const directory = join(root, 'dist/hosted-preview');
  const release = await readJson(join(directory, 'preview-release.json'));
  const worker = await readJson(join(root, 'services/match-worker/wrangler.jsonc'));
  const art = readRuntimeArtRelease(root, worker.vars.NEW_MATCH_ART_VERSION);
  const catalogs = BOARDING_ART_VERSIONS.map(version => readRuntimeArtRelease(root, version).boardingMedia);
  assertStagingPregameRelease(release, worker.vars, art.boardingMedia, catalogs);
  if (art.manifestVersion === ROOMS_FOOD_ART_VERSION) {
    const planet = release.planetRelease;
    if (planet.artManifestSha256 !== art.manifestSha256 || planet.roomDrawing !== art.roomDrawing ||
        planet.foodSurface !== art.foodSurface || planet.seatedOpeningSha256 !== art.seatedOpeningSha256)
      throw Error('Staging selects a different Food or room release.');
    assertRuntimeArtOutput(art, directory);
    const prefix = 'art/' + art.roomDrawing + '/';
    const expected = new Set(art.staticAssets.map(file => file.url.slice(1)).filter(path => path.startsWith(prefix)));
    const published = release.files.filter(file => file.path.startsWith(prefix));
    if (published.length !== expected.size || published.some(file => !expected.has(file.path)))
      throw Error('The published room pictures differ from the admitted inventory.');
  }
  if (release.boardingFilmRelease.film === 'boarding-at-last-light-1.0.0') {
    const sources = readMatchPhoneConnectionSource(root);
    assertPreparedBoardingScore(release.files, sources?.inputs['apps/game/hosted/planet/boarding-last-light.flac']);
  }
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim();
  if (git('rev-parse', 'HEAD') !== release.sourceCommit || git('status', '--porcelain'))
    throw Error('Rebuild staging from this clean checkout before publishing.');
  await checkArtifact(directory, release);
  const {hosting} = await readJson(join(root, 'dist/firebase-hosting.json'));
  const entryPolicy = hosting.headers.find(rule => rule.source === '/planet{,/**}')
    ?.headers.find(header => header.key === 'Content-Security-Policy');
  assertPlanetEntryDocument(await readFile(join(directory, 'planet/index.html'), 'utf8'), entryPolicy?.value);
  const response = await fetch('https://gamen-mothership-staging.web.app/preview-release.json', {
    cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('Could not verify the current staging release, HTTP ' + response.status);
  checkStagingAncestry(await response.json(), release, (previous, next) => {
    try { git('merge-base', '--is-ancestor', previous, next); return true; }
    catch (error) { if (error.status === 1) return false; throw error; }
  });
  console.log('Verified staging ancestry, complete Hosting artifact, new-room boarding, private role films and menu.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await checkBeforePublishing();
