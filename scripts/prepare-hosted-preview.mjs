import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, cp } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import { createHostedPreviewCsp, createHostedPreviewHeaders } from './hosted-preview-policy.mjs';
import { assertStagingMenuMedia, menuMediaRangeHeaders } from './pregame-menu-media.mjs';
import { assertRoleStoryExports, installRoleStoryMedia, roleStoryRangeHeaders, roleStoryRelease } from './role-story-media.mjs';
import { installBoardingMedia, assertBoardingExports, boardingSoundHeaders } from './boarding-dusk-media.mjs';
import { assertRuntimeArtOutput, readRuntimeArtRelease, BOARDING_ART_VERSIONS } from './runtime-art-release.mjs';
import { readHostedArtReleases } from './hosted-art-releases.mjs';
import { readHostedConfiguration } from '../apps/game/dist/browser/hosted-config.js';
import { checkProductionExclusion, workspaceOptions } from '../apps/game/scripts/check-production-exclusion.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = process.argv[2];
if (!configPath || process.argv.length !== 3) throw new Error('Usage: node scripts/prepare-hosted-preview.mjs PUBLIC_CONFIG_JSON');
const config = readHostedConfiguration(JSON.parse(await readFile(resolve(configPath), 'utf8')));
const privateRoleFilms = config.projectId === 'gamen-mothership-staging';
if (config.projectId === 'gamen-mothership-staging' && !config.planetAuthority) {
  throw new Error('Integrated staging requires the registered Cloudflare match authority.');
}
const artReleases = readHostedArtReleases(root, {
  engineProfile: process.env.MOTHERSHIP_PLANET_ENGINE_PROFILE,
  assetManifestVersion: process.env.MOTHERSHIP_PLANET_ASSET_MANIFEST_VERSION,
});
const art = artReleases.rootArt;
await build({ configFile: join(root, 'apps/game/hosted/vite.config.mjs') });
const output = join(root, 'dist/hosted-preview');
for (const release of artReleases.validationReleases) assertRuntimeArtOutput(release, output);
await writeFile(join(output, 'preview-config.json'), JSON.stringify(config, null, 2) + '\n');
const exclusion = checkProductionExclusion(workspaceOptions(root, [output]));
if (exclusion.problems.length) throw new Error(exclusion.problems.join('\n'));
// Studio has its own pinned dependencies and build. It never enters the game bundle.
const studio = join(root, 'tools/design-studio');
execFileSync(process.execPath, [join(studio, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: studio, stdio: 'inherit' });
await cp(join(studio, 'dist/client'), join(output, 'development/design-studio'), { recursive: true });
if (privateRoleFilms) await installRoleStoryMedia(process.env.MOTHERSHIP_ROLE_FILM_GIT_DIR, output, process.env.MOTHERSHIP_ROLE_FILM_DIR);
// Previously created rooms can resume even when the Worker creates rooms on an older art release.
const boarding = artReleases.planetArt.boardingMedia;
const boardingCatalogs = privateRoleFilms ? BOARDING_ART_VERSIONS
  .map(version => readRuntimeArtRelease(root, version).boardingMedia) : boarding ? [boarding] : [];
for (const catalog of boardingCatalogs) {
  const directory = catalog.film === 'boarding-at-dusk-1.0.0' ? process.env.MOTHERSHIP_BOARDING_MEDIA_DIR : process.env.MOTHERSHIP_LAST_LIGHT_MEDIA_DIR;
  await installBoardingMedia(catalog, output, process.env.MOTHERSHIP_BOARDING_GIT_DIR ?? root, directory);
}
const files = [];
async function scan(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isDirectory()) await scan(path);
    else {
      const bytes = await readFile(path);
      files.push({ path: relative(output, path), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
  }
}
await scan(output);
assertStagingMenuMedia(config.projectId, files);
if (privateRoleFilms) assertRoleStoryExports(files);
assertBoardingExports(boardingCatalogs, files);
files.sort((a, b) => a.path.localeCompare(b.path));
const digest = createHash('sha256').update(JSON.stringify(files)).digest('hex');
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const sourceDirty = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim().length > 0;
const release = { kind: 'hosted-playtest-preview', sourceCommit, sourceDirty, projectId: config.projectId,
  assetManifestVersion: art.manifestVersion, artManifestSha256: art.manifestSha256,
  gameplayPins: art.gameplayPins,
  planetRelease: artReleases.planetRelease,
  ...(privateRoleFilms ? {privateRoleFilmRelease: roleStoryRelease} : {}),
  ...(boarding ? {boardingFilmRelease: {film: boarding.film, source: boarding.sourceCommit, directory: boarding.directory,
    files: boarding.files.length, bytes: boarding.totalBytes, sha256: boarding.sha256}} : {}),
  ...(config.planetAuthority ? {planetAuthority: config.planetAuthority} : {}),
  bundleSha256: digest, files };
await writeFile(join(output, 'preview-release.json'), JSON.stringify(release, null, 2) + '\n');
const hosting = { hosting: { site: config.projectId, public: 'hosted-preview',
  ...(privateRoleFilms ? {predeploy: ['node "$RESOURCE_DIR/../../scripts/check-staging-pregame-release.mjs"']} : {}),
  rewrites: [
    { source: '/planet{,/**}', destination: '/planet/index.html' },
    { source: '/development/design-studio/api/**', function: { functionId: 'designStudioApi', region: 'us-central1' } },
    { source: '/development/design-studio{,/**}', destination: '/development/design-studio/index.html' },
  ],
  ignore: ['firebase.json', '**/.*', '**/node_modules/**'],
  headers: [{ source: '**', headers: createHostedPreviewHeaders(config.projectId, config.planetAuthority, {privateRoleFilms}) },
    { source: '/planet{,/**}', headers: [{ key: 'Content-Security-Policy',
      value: createHostedPreviewCsp(config.projectId, config.planetAuthority, {privateRoleFilms, planetEntry: true}) }] },
    ...menuMediaRangeHeaders(files), ...boardingSoundHeaders(boardingCatalogs), ...(privateRoleFilms ? roleStoryRangeHeaders() : [])],
} };
await writeFile(join(root, 'dist/firebase-hosting.json'), JSON.stringify(hosting, null, 2) + '\n');
console.log(JSON.stringify({ ...release, files: files.length, deployment: 'not performed', configFile: 'dist/firebase-hosting.json' }, null, 2));
