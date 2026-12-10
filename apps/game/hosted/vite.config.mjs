import { readMatchPhoneConnectionSource } from '../../../scripts/food-consumer-source.mjs';
import { fileURLToPath } from 'node:url';
import { comicAssetsPlugin } from './comic-assets.mjs';
import { planetLibraryAssetsPlugin } from './build/planet-library-art.mjs';
import { crewDrawingAssetsPlugin } from '../../../scripts/crew-drawing-art.mjs';
import { pregameAssetsPlugin } from '../../../scripts/pregame-art-release.mjs';
import { roomDrawingAssetsPlugin } from '../../../scripts/room-drawing-release.mjs';
import { roomViewsAssetsPlugin } from '../../../scripts/room-views-release.mjs';
import { foodSupplyAssetsPlugin } from '../../../scripts/food-supply-art.mjs';
import { pregameMenuMediaPlugin } from '../../../scripts/pregame-menu-media.mjs';
import { planetEntryDocumentPlugin } from '../../../scripts/planet-entry-document.mjs';
import { BOARDING_LAST_LIGHT_ART_VERSION, ROOMS_FOOD_ART_VERSION, readRuntimeArtRelease } from '../../../scripts/runtime-art-release.mjs';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
const matchSource = readMatchPhoneConnectionSource(repositoryRoot);
if (!matchSource) throw new Error('The hosted match requires its reviewed phone components');
const menuFilmFiles = new Set(['design/menu-space-film/runtime/layer.mjs', 'design/menu-space-film/runtime/layer.css']);
const componentFiles = new Set(Object.keys(matchSource.inputs).filter(path =>
  path.startsWith('design/phone-ui/components/') || menuFilmFiles.has(path)));
const boardingRelease = readRuntimeArtRelease(repositoryRoot, BOARDING_LAST_LIGHT_ART_VERSION);
for (const path of boardingRelease.boardingPlayerSources) componentFiles.add(path);
const allowedSources = ['apps/game/hosted/', 'apps/game/dist/', 'packages/contracts/dist/', 'packages/presentation/dist/', 'packages/design-tokens/dist/'];

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: false,
  // All Firebase services must register with the client SDK's one app factory.
  // Admin dependencies can otherwise contribute another hoisted @firebase/app.
  resolve: { dedupe: ['@firebase/app'] },
  plugins: [comicAssetsPlugin(repositoryRoot), planetLibraryAssetsPlugin(repositoryRoot), crewDrawingAssetsPlugin(repositoryRoot), pregameAssetsPlugin(repositoryRoot), foodSupplyAssetsPlugin(repositoryRoot), roomDrawingAssetsPlugin(repositoryRoot), roomViewsAssetsPlugin(repositoryRoot), pregameMenuMediaPlugin(), planetEntryDocumentPlugin(), {
    name: 'hosted-preview-source-boundary',
    transform(_code, id) {
      const path = id.split('?')[0];
      if (!path.startsWith(repositoryRoot) || path.includes('/node_modules/')) return;
      const local = path.slice(repositoryRoot.length);
      if (local === 'apps/game/src/styles/shell.css') return;
      if ((!componentFiles.has(local) && !allowedSources.some(prefix => local.startsWith(prefix)))
        || /(?:^|\/)(?:dev|test|tests|fixtures|reference)(?:\/|\.)/.test(local)
        || local.endsWith('/browser/firebase-transport.js')) {
        throw new Error(`Non-hosted source entered the preview bundle: ${local}`);
      }
    },
  }, {
    name: 'hosted-firebase-app-registry',
    generateBundle(_options, bundle) {
      const modules = new Set(Object.values(bundle).filter(item => item.type === 'chunk').flatMap(chunk => Object.keys(chunk.modules)));
      const registries = [...modules].filter(id => /\/node_modules\/@firebase\/app\/dist\/esm\/index\.esm\.js$/u.test(id));
      if (registries.length !== 1) throw new Error(`Hosted preview requires exactly one Firebase app registry; found ${registries.length}`);
      if (process.env.MOTHERSHIP_PLANET_ASSET_MANIFEST_VERSION !== ROOMS_FOOD_ART_VERSION) return;
      const chunks = Object.values(bundle).filter(item => item.type === 'chunk');
      const app = chunks.find(chunk => Object.keys(chunk.modules).some(id => id.endsWith('/hosted/planet/app.mjs')));
      const entry = chunks.find(chunk => chunk.facadeModuleId?.endsWith('/planet/index.html'));
      const food = chunks.find(chunk => Object.keys(chunk.modules).some(id => id.endsWith('/food-room3d/food-room3d.mjs')));
      const heavy = chunks.filter(chunk => Object.keys(chunk.modules).some(id =>
        id.includes('/node_modules/three/') || id.includes('/components/food-room3d/')));
      if (!entry || !app || !food || !heavy.some(chunk => Object.keys(chunk.modules).some(id => id.includes('/node_modules/three/'))) ||
          !chunks.some(chunk => chunk.dynamicImports.includes(food.fileName)))
        throw Error('The playable 3D Food station must have its own dynamic import.');
      const initial = new Set([entry.fileName, app.fileName]);
      for (const filename of initial) {
        for (const dependency of bundle[filename]?.imports ?? []) initial.add(dependency);
      }
      if (heavy.some(chunk => initial.has(chunk.fileName))) throw Error('The 3D Food renderer entered the ordinary phone load.');
      for (const name of ['food-opening.mjs', 'food-opening-plates.mjs']) {
        const opening = chunks.find(chunk => Object.keys(chunk.modules).some(id => id.endsWith('/food/' + name)));
        if (!opening || !initial.has(opening.fileName)) throw Error('The seated Food opening must be available before the 3D import: ' + name);
      }
    },
  }],
  build: {
    rollupOptions: { input: {
      game: fileURLToPath(new URL('./index.html', import.meta.url)),
      planet: fileURLToPath(new URL('./planet/index.html', import.meta.url)),
      development: fileURLToPath(new URL('./development/index.html', import.meta.url)),
    } },
    target: 'es2022',
    // Runtime art is loaded as unprocessed CSS; preserve individual transform resets.
    cssMinify: false,
    outDir: fileURLToPath(new URL('../../../dist/hosted-preview', import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
  },
};
