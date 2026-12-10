import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {ROOM_VIEWS_ROOM_A} from '../design/phone-ui/components/room-scene/room-views-room-a.mjs';
import {ROOM_VIEWS_ROOM_B} from '../design/phone-ui/components/room-scene/room-views-room-b.mjs';

export const ROOM_VIEWS_RELEASE = 'room-views-1.1.0';
export const ROOM_VIEWS_ADMISSION = 'design/releases/room-views-1.1.0.json';
export const ROOM_VIEWS_ADMISSION_SHA256 = '73ceb337479acc27783c18e3d95de1a48758cbdcf11c7852f89b408dbbac7098';
const fixedRooms = new Set(['command-room', 'hospital', 'jail']);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function checked(root, path, digest) {
  const file = resolve(realpathSync(root), path);
  if (realpathSync(file) !== file) throw Error('Unexpected room art source path: ' + path);
  const bytes = readFileSync(file);
  if (sha(bytes) !== digest) throw Error('Room art differs: ' + path);
  return bytes;
}

function pack(root) {
  const record = JSON.parse(checked(root, ROOM_VIEWS_ADMISSION, ROOM_VIEWS_ADMISSION_SHA256));
  const inventory = JSON.parse(checked(root, record.inventory.path, record.inventory.sha256));
  const judgment = JSON.parse(checked(root, record.check.path, record.check.sha256));
  const room = ROOM_VIEWS_RELEASE;
  if (record.roomDrawing !== room || inventory.release !== room || judgment.release !== room || !judgment.ok ||
      judgment.problems.length || inventory.budgetBytesPerView !== record.budgetBytesPerView) {
    throw Error('Incompatible painted room admission');
  }
  const sources = new Map(), declarations = [], files = [];
  for (const data of [ROOM_VIEWS_ROOM_A, ROOM_VIEWS_ROOM_B]) {
    const rows = inventory.rooms[data.room];
    for (const [view, drawing] of Object.entries(data.views)) {
      const row = rows[view];
      const assets = row.files.filter(asset => !asset.empty);
      if (row.bytes > record.budgetBytesPerView || row.bytes !== record.perView[data.room][view] ||
          assets.length !== drawing.pictures.length) throw Error('Invalid painted view: ' + data.room + '/' + view);
      let total = 0;
      for (const [index, picture] of drawing.pictures.entries()) {
        const asset = assets[index];
        if (picture.file !== asset.copy || picture.bytes !== asset.bytes || picture.sha256 !== asset.sha256 ||
            !/^room-[ab]\/[a-e]\/[\w.-]+\.webp$/.test(picture.file) || !/^--rv-[\w-]+$/.test(picture.property)) {
          throw Error('Room drawing and release disagree: ' + picture.id);
        }
        const bytes = checked(root, dirname(record.inventory.path) + '/' + picture.file, asset.sha256);
        const url = '/art/' + room + '/' + picture.file;
        if (sources.has(url) || bytes.length !== asset.bytes || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
            bytes.toString('ascii', 8, 12) !== 'WEBP') throw Error('Invalid published room copy: ' + url);
        sources.set(url, bytes);
        files.push({url, sha256: asset.sha256, bytes: bytes.length});
        declarations.push(picture.property + ': url("' + url + '");');
        total += bytes.length;
      }
      if (total !== row.bytes) throw Error('Room view byte count differs: ' + data.room + '/' + view);
    }
  }
  if (files.length !== record.fileCount || files.reduce((sum, file) => sum + file.bytes, 0) !== record.totalBytes ||
      judgment.totalBytes !== record.totalBytes) throw Error('Incomplete painted room release');

  // The phone's whole-ship overview keeps the existing 2D board artwork and its target coordinates.
  // The fixed rooms use those same original property names both on the Board and inside a Room.
  const boardOnly = [], sharedFiles = [];
  const previous = JSON.parse(checked(root, record.drawingInventory.path, record.drawingInventory.sha256));
  function sharedPicture(property, path, digest) {
    const bytes = checked(root, path, digest);
    const url = '/art/' + room + '/drawing/' + path.slice(path.lastIndexOf('/') + 1);
    sources.set(url, bytes);
    sharedFiles.push({url, sha256: digest, bytes: bytes.length});
    return property + ': url("' + url + '");';
  }
  for (const asset of previous.assets) {
    if (!fixedRooms.has(asset.room) && !['room-a', 'room-b'].includes(asset.room)) continue;
    const target = fixedRooms.has(asset.room) ? declarations : boardOnly;
    target.push(sharedPicture(asset.replaces.cssVariable, asset.path, asset.sha256));
  }
  for (const [path, digest] of Object.entries(record.fixedExtensions)) {
    const [, id, kind] = /\/([\w-]+)\.(extend(?:-dark)?)\.svg$/.exec(path);
    declarations.push(sharedPicture('--bm-scene-' + id + '-' + kind, path, digest));
  }
  const scope = ':root[data-room-art="' + room + '"]';
  const css = Buffer.from([scope + ',', scope + ' [data-crew-art="crew-drawing-1.0.0"] {',
    ...declarations, '}', scope + ' .bv2-board {', ...boardOnly, '}', ''].join('\n'));
  const sha256 = sha(css);
  const bundle = {url: '/art/room-views.art.' + sha256.slice(0, 10) + '.css', sha256, bytes: css.length};
  sources.set(bundle.url, css);
  return {metadata: {release: room, manifestSha256: record.inventory.sha256, bundle, files, sharedFiles, perView: record.perView}, sources};
}

/** The immutable drawing inventory and the actual files for the exact saved release's Hosting record. */
export function prepareRoomViews(root) {
  return pack(root).metadata;
}

/** Separate same-origin images allow a viewer to transfer only the assets its drawn view actually uses. */
export function roomViewsAssetsPlugin(root) {
  const {metadata, sources} = pack(root);
  return {
    name: 'reviewed-painted-room-views',
    buildStart() {
      for (const [url, source] of sources) this.emitFile({type: 'asset', fileName: url.slice(1), source});
    },
    transformIndexHtml(html) {
      if (!html.includes('id="planet-root"')) return;
      return [{tag: 'link', attrs: {rel: 'stylesheet', href: metadata.bundle.url}, injectTo: 'head'}];
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0];
        const bytes = sources.get(url);
        if (!bytes) return next();
        response.setHeader('content-type', url === metadata.bundle.url ? 'text/css; charset=utf-8' : url.endsWith('.webp') ? 'image/webp' : 'image/svg+xml');
        response.setHeader('x-content-type-options', 'nosniff');
        response.end(bytes);
      });
    },
  };
}
