import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants, readFileSync} from 'node:fs';
import {copyFile, lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';

const execute = promisify(execFile);
const digest = data => createHash('sha256').update(data).digest('hex');
export const roleStoryRelease = Object.freeze({
  source: 'a97490cbcadb1e92bcb2876976537ae0f31232ab',
  directory: 'role-films/a97490cb',
  files: 441,
  bytes: 812117279,
  sha256: '7dd782d15c320e9e3e7876e65946ac230743870b4fff42a608c1a79eb2dea113',
});

/** Verify the exact set after the regular Hosting build has scanned its output. */
export function assertRoleStoryExports(files) {
  const rows = files.filter(file => file.path.startsWith('role-films/'))
    .map(({path, bytes, sha256}) => ({path, bytes, sha256}))
    .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  if (rows.length !== roleStoryRelease.files || rows.reduce((sum, file) => sum + file.bytes, 0) !== roleStoryRelease.bytes ||
      digest(JSON.stringify(rows)) !== roleStoryRelease.sha256) {
    throw new Error('Role story exports differ from the approved release ' + roleStoryRelease.source);
  }
}

const catalog = JSON.parse(readFileSync(new URL('../docs/integration/private-role-stories-a97490cb.json', import.meta.url), 'utf8'));
if (!Array.isArray(catalog) || catalog.length !== roleStoryRelease.files ||
    !catalog.every(row => row.path.startsWith(roleStoryRelease.directory + '/'))) throw new Error('Invalid role film catalog');
assertRoleStoryExports(catalog);

async function verifiedInstallation(directory) {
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
  await visit(directory, roleStoryRelease.directory);
  assertRoleStoryExports(rows);
  return rows;
}

/** Materialize the approved private Git objects or reuse a verified export on the same volume. */
export async function installRoleStoryMedia(sourceRepository, output, cachedDirectory) {
  const destination = join(output, roleStoryRelease.directory);
  try { return await verifiedInstallation(destination); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (!sourceRepository && !cachedDirectory) throw new Error('Supply MOTHERSHIP_ROLE_FILM_GIT_DIR or a verified MOTHERSHIP_ROLE_FILM_DIR');
  if (cachedDirectory) await verifiedInstallation(cachedDirectory);
  await mkdir(dirname(destination), {recursive: true});
  const temporary = await mkdtemp(join(dirname(output), '.role-stories-'));
  try {
    for (const row of catalog) {
      const path = row.path.slice(roleStoryRelease.directory.length + 1);
      const file = join(temporary, path);
      await mkdir(dirname(file), {recursive: true});
      if (cachedDirectory) {
        await copyFile(join(cachedDirectory, path), file, constants.COPYFILE_FICLONE);
        continue;
      }
      const blob = roleStoryRelease.source + ':design/film-library/' + path;
      const {stdout: bytes} = await execute('git', ['cat-file', 'blob', blob], {
        cwd: sourceRepository, encoding: 'buffer', maxBuffer: row.bytes + 65536,
      });
      if (bytes.length !== row.bytes || digest(bytes) !== row.sha256) throw new Error('Unapproved film bytes: ' + path);
      await writeFile(file, bytes);
    }
    if (cachedDirectory) await verifiedInstallation(temporary);
    try { await rename(temporary, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      return await verifiedInstallation(destination);
    }
    return catalog.map(row => ({...row}));
  } finally {
    await rm(temporary, {recursive: true, force: true});
  }
}

export function roleStoryRangeHeaders() {
  return catalog.filter(row => row.path.endsWith('.mp4')).map(row => ({
    source: '/' + row.path,
    headers: [{key: 'Cache-Control', value: 'public, max-age=0, s-maxage=600, no-transform'}],
  }));
}
