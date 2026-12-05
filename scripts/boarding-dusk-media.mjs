import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';

const execute = promisify(execFile);
const digest = value => createHash('sha256').update(value).digest('hex');
const sourceDirectory = 'design/boarding-night-passage/runtime/media';

/** Install only the canonical catalog. Screening copies and editable source art stay outside Hosting. */
export async function installBoardingAtDuskMedia(release, output, repository, mediaDirectory) {
  for (const {path, bytes, sha256} of release.files) {
    const data = mediaDirectory ? await readFile(join(mediaDirectory, path)) :
      (await execute('git', ['cat-file', 'blob', release.sourceCommit + ':' + sourceDirectory + '/' + path], {
        cwd: repository, encoding: 'buffer', maxBuffer: bytes + 65536,
      })).stdout;
    if (data.length !== bytes || digest(data) !== sha256) throw Error('Boarding artwork differs: ' + path);
    const destination = join(output, release.directory, path);
    await mkdir(dirname(destination), {recursive:true});
    await writeFile(destination, data);
  }
}

/** Verify the published directory against the same immutable manifest used during installation. */
export function assertBoardingAtDuskExports(release, files) {
  const installed = files.filter(file => file.path.startsWith('boarding-films/'));
  const expected = new Map(release.files.map(file => [release.directory + '/' + file.path, file]));
  if (installed.length !== expected.size) throw Error('Unexpected boarding artwork inventory');
  for (const file of installed) {
    const entry = expected.get(file.path);
    if (!entry || entry.bytes !== file.bytes || entry.sha256 !== file.sha256) throw Error('Published boarding artwork differs: ' + file.path);
    expected.delete(file.path);
  }
}
