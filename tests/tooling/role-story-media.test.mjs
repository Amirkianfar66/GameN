import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {assertRoleStoryExports, installRoleStoryMedia, roleStoryRangeHeaders, roleStoryRelease} from '../../scripts/role-story-media.mjs';

const catalogUrl = new URL('../../docs/integration/private-role-stories-a97490cb.json', import.meta.url);
const files = JSON.parse(await readFile(catalogUrl, 'utf8'));

test('the hosted receipt requires every final export and rejects changed or unregistered films', () => {
  const unrelated = {path: 'planet/index.html', bytes: 42, sha256: 'x'};
  assert.doesNotThrow(() => assertRoleStoryExports([unrelated, ...files.toReversed()]));
  assert.throws(() => assertRoleStoryExports(files.slice(1)));
  assert.throws(() => assertRoleStoryExports([files[1], ...files.slice(1)]));
  assert.throws(() => assertRoleStoryExports([{...files[0], sha256: '0'.repeat(64)}, ...files.slice(1)]));
  assert.throws(() => assertRoleStoryExports([...files, {...files[0], path: 'role-films/Watch.html'}]));
  const mp4s = files.filter(row => row.path.endsWith('.mp4'));
  assert.equal(mp4s.length, 13);
  assert.equal(mp4s.filter(row => row.path.includes('/doctor/')).length, 9);
  assert.equal(files.filter(row => row.path.includes('/media/')).length, 427);
  assert.deepEqual(roleStoryRangeHeaders().map(rule => rule.source).sort(), mp4s.map(row => '/' + row.path).sort());
});

test('an unavailable source exposes no partial collection and an existing invalid one fails the check', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'gamen-role-story-gate-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const output = join(directory, 'hosted');
  await assert.rejects(installRoleStoryMedia(undefined, output), /MOTHERSHIP_ROLE_FILM_GIT_DIR/);
  await assert.rejects(installRoleStoryMedia(join(directory, 'missing-git-source'), output));
  assert.deepEqual(await readdir(directory), ['hosted']);
  assert.deepEqual(await readdir(join(output, 'role-films')), []);
  const prior = join(output, roleStoryRelease.directory);
  await mkdir(prior);
  await writeFile(join(prior, 'Watch.html'), 'unapproved');
  await assert.rejects(installRoleStoryMedia(undefined, output), /differ from the approved release/);
});
