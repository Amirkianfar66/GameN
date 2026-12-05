import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants, readFileSync} from 'node:fs';
import {copyFile, link, lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {basename, dirname, join, resolve} from 'node:path';
import {promisify} from 'node:util';

const execute = promisify(execFile);
const digest = data => createHash('sha256').update(data).digest('hex');
const originalRelease = Object.freeze({
  source: 'a97490cbcadb1e92bcb2876976537ae0f31232ab',
  directory: 'role-films/a97490cb',
  files: 441,
  bytes: 812117279,
  sha256: '7dd782d15c320e9e3e7876e65946ac230743870b4fff42a608c1a79eb2dea113',
});

const originalCatalog = JSON.parse(readFileSync(new URL('../docs/integration/private-role-stories-a97490cb.json', import.meta.url), 'utf8'));
const correction = JSON.parse(readFileSync(new URL('../docs/integration/private-role-title-046e71dc.json', import.meta.url), 'utf8'));
export const roleStoryRelease = Object.freeze(correction.release);
if (correction.baseSource !== originalRelease.source) throw new Error('Invalid title correction base');

const originalPrefix = originalRelease.directory + '/';
const correctedCatalog = originalCatalog.map(row => {
  const path = row.path.slice(originalPrefix.length);
  const media = correction.files[path] ?? row;
  return {path: roleStoryRelease.directory + '/' + path, bytes: media.bytes, sha256: media.sha256};
});
const libraries = [
  {release: originalRelease, catalog: originalCatalog},
  {release: roleStoryRelease, catalog: correctedCatalog},
];

function assertLibrary(release, files) {
  const rows = files.map(({path, bytes, sha256}) => ({path, bytes, sha256}))
    .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  if (rows.length !== release.files || rows.reduce((sum, file) => sum + file.bytes, 0) !== release.bytes ||
      digest(JSON.stringify(rows)) !== release.sha256) {
    throw new Error('Role story exports differ from the approved release ' + release.source);
  }
}

/** Already-open phones can still request the original URLs after a Hosting rollout. */
export function assertRoleStoryExports(files) {
  const media = files.filter(file => file.path.startsWith('role-films/'));
  if (media.length !== originalRelease.files + roleStoryRelease.files) throw new Error('Unexpected role story export set');
  for (const {release} of libraries) {
    assertLibrary(release, media.filter(row => row.path.startsWith(release.directory + '/')));
  }
}
assertRoleStoryExports([...originalCatalog, ...correctedCatalog]);

async function verifiedInstallation(directory, release) {
  const rows = [];
  async function visit(path, prefix) {
    for (const entry of await readdir(path, {withFileTypes: true})) {
      const file = join(path, entry.name);
      const name = prefix + '/' + entry.name;
      if (entry.isDirectory()) await visit(file, name);
      else if (entry.isFile()) {
        const bytes = await readFile(file);
        rows.push({path: name, bytes: bytes.length, sha256: digest(bytes)});
      } else throw new Error('Unexpected non-file in role film release: ' + name);
    }
  }
  if (!(await lstat(directory)).isDirectory()) throw new Error('Invalid role film release directory');
  await visit(directory, release.directory);
  assertLibrary(release, rows);
  return rows;
}

async function installed(directory, release) {
  try { await lstat(directory); }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  await verifiedInstallation(directory, release);
  return true;
}

async function installLibrary({release, catalog}, sourceRepository, output, cachedDirectory) {
  const destination = join(output, release.directory);
  if (await installed(destination, release)) return;
  if (!sourceRepository && !cachedDirectory) throw new Error('Supply MOTHERSHIP_ROLE_FILM_GIT_DIR or a verified MOTHERSHIP_ROLE_FILM_DIR for ' + release.source);
  await mkdir(dirname(destination), {recursive: true});
  const temporary = await mkdtemp(join(dirname(destination), '.role-stories-'));
  try {
    for (const row of catalog) {
      const path = row.path.slice(release.directory.length + 1);
      const file = join(temporary, path);
      await mkdir(dirname(file), {recursive: true});
      if (release === roleStoryRelease && !Object.hasOwn(correction.files, path)) {
        const original = join(output, originalRelease.directory, path);
        // Both immutable URLs belong to this one artifact. Share their file data on disk.
        try { await link(original, file); }
        catch (error) {
          if (!['EPERM','ENOTSUP','ENOSYS','EXDEV'].includes(error.code)) throw error;
          await copyFile(original, file, constants.COPYFILE_FICLONE);
        }
        continue;
      }
      if (cachedDirectory) {
        await copyFile(join(cachedDirectory, path), file, constants.COPYFILE_FICLONE);
        continue;
      }
      const blob = release.source + ':design/film-library/' + path;
      const {stdout: bytes} = await execute('git', ['cat-file', 'blob', blob], {
        cwd: sourceRepository, encoding: 'buffer', maxBuffer: row.bytes + 65536,
      });
      if (bytes.length !== row.bytes || digest(bytes) !== row.sha256) throw new Error('Unapproved film bytes: ' + path);
      await writeFile(file, bytes);
    }
    await verifiedInstallation(temporary, release);
    try { await rename(temporary, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      await verifiedInstallation(destination, release);
    }
  } finally {
    await rm(temporary, {recursive: true, force: true});
  }
}

/** A cache may name a verified release; look beside it for the other immutable library. */
export async function installRoleStoryMedia(sourceRepository, output, cachedDirectory) {
  const caches = new Map();
  if (cachedDirectory) {
    const sample = 'media/i-end.js';
    const hash = digest(await readFile(join(cachedDirectory, sample)));
    const supplied = libraries.find(({release, catalog}) => catalog.some(row =>
      row.path === release.directory + '/' + sample && row.sha256 === hash));
    if (!supplied) throw new Error('Unrecognized role story cache');
    await verifiedInstallation(cachedDirectory, supplied.release);
    caches.set(supplied.release, cachedDirectory);
    const other = libraries.find(library => library !== supplied);
    const sibling = join(dirname(resolve(cachedDirectory)), basename(other.release.directory));
    if (resolve(sibling) !== resolve(cachedDirectory) && await installed(sibling, other.release)) caches.set(other.release, sibling);
  }
  for (const library of libraries) {
    await installLibrary(library, sourceRepository, output, caches.get(library.release));
  }
  return [...originalCatalog, ...correctedCatalog].map(row => ({...row}));
}

export function roleStoryRangeHeaders() {
  return [...originalCatalog, ...correctedCatalog].filter(row => row.path.endsWith('.mp4')).map(row => ({
    source: '/' + row.path,
    headers: [{key: 'Cache-Control', value: 'public, max-age=0, s-maxage=600, no-transform'}],
  }));
}
