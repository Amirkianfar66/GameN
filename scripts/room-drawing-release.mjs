import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import {resolve} from 'node:path';

export const ROOM_ART_VERSION = 'design-0.10.0';
const release = 'room-drawing-1.0.0';
const assetInventory = 'design/room-drawing/assets/manifest.json';
const inventoryDigest = '9c5257868b8f400ae107e146af6ab4031b05be20005726ef592fb3e837b7815b';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const rooms = new Set(['room-a', 'room-b', 'command-room', 'hospital', 'jail']);

function checkedFile(root, path, digest) {
  const resolved = resolve(realpathSync(root), path);
  if (realpathSync(resolved) !== resolved) throw Error('Room drawing requires a regular source path: ' + path);
  const bytes = readFileSync(resolved);
  if (sha(bytes) !== digest) throw Error('Room drawing content differs: ' + path);
  return bytes;
}

/** One uniform stylesheet. All bytes come directly from the approved static export. */
export function prepareRoomDrawing(root) {
  const inventory = JSON.parse(checkedFile(root, assetInventory, inventoryDigest));
  const assets = inventory.assets.filter(asset => rooms.has(asset.room));
  if (inventory.release !== release || assets.length !== 18) throw Error('Incomplete five-room release');
  const declarations = assets.map(asset => {
    const bytes = checkedFile(root, asset.path, asset.sha256);
    return '  ' + asset.replaces.cssVariable + ': url("data:image/svg+xml;base64,' + bytes.toString('base64') + '");';
  });
  // Crew art also sets the four-bed ward properties on nested roots.
  const scope = ':root[data-room-art="' + release + '"]';
  const css = Buffer.from([scope + ',', scope + ' [data-crew-art="crew-drawing-1.0.0"] {', ...declarations, '}', ''].join('\n'));
  const digest = sha(css);
  return {url: '/art/room-drawing.art.' + digest.slice(0, 10) + '.css', sha256: digest, bytes: css};
}

/** The review and the hosted app use the same generator and uniform preload. */
export function roomDrawingAssetsPlugin(root) {
  const bundle = prepareRoomDrawing(root);
  return {
    name: 'reviewed-five-room-art',
    buildStart() {
      this.emitFile({type: 'asset', fileName: bundle.url.slice(1), source: bundle.bytes});
    },
    transformIndexHtml(html) {
      if (!html.includes('id="planet-root"')) return;
      return [{tag: 'link', attrs: {rel: 'stylesheet', href: bundle.url}, injectTo: 'head'}];
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== bundle.url) return next();
        response.setHeader('content-type', 'text/css; charset=utf-8');
        response.setHeader('x-content-type-options', 'nosniff');
        response.end(bundle.bytes);
      });
    },
  };
}

/** Resolve the immutable Food parent before admitting the additional room bundle. */
export function extendFoodArtWithRooms(root, parent) {
  const path = 'design/releases/' + ROOM_ART_VERSION + '.json';
  const digest = '67de0840002e980262d15d6e5df38fff36ab5004b07ebfff178d62cc8a3bdd49';
  const record = JSON.parse(checkedFile(root, path, digest));
  const art = prepareRoomDrawing(root);
  if (record.parent.version !== parent.manifestVersion || record.parent.sha256 !== parent.manifestSha256 ||
      record.inventory.path !== assetInventory || record.inventory.sha256 !== inventoryDigest ||
      record.roomDrawing !== release || record.bundle.url !== art.url || record.bundle.sha256 !== art.sha256)
    throw Error('Incompatible room art release');
  return Object.freeze({...parent, manifestVersion: ROOM_ART_VERSION, manifestSha256: digest,
    baseManifest: {path: 'design/releases/' + parent.manifestVersion + '.json', sha256: parent.manifestSha256},
    roomDrawing: release, bundles: {...parent.bundles, 'room-drawing': record.bundle}});
}
