import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {assertRoleStoryExports, installRoleStoryMedia, roleStoryRangeHeaders, roleStoryRelease} from '../../scripts/role-story-media.mjs';

const catalogUrl = new URL('../../docs/integration/private-role-stories-a97490cb.json', import.meta.url);
const original = JSON.parse(await readFile(catalogUrl, 'utf8'));
const correction = JSON.parse(await readFile(new URL('../../docs/integration/private-role-title-046e71dc.json', import.meta.url), 'utf8'));
const corrected = original.map(row => {
  const key = row.path.slice('role-films/a97490cb/'.length);
  return {...row, ...correction.files[key], path: roleStoryRelease.directory + '/' + key};
});
const files = [...original, ...corrected];

test('the hosted receipt requires every final export and rejects changed or unregistered films', () => {
  const unrelated = {path: 'planet/index.html', bytes: 42, sha256: 'x'};
  assert.doesNotThrow(() => assertRoleStoryExports([unrelated, ...files.toReversed()]));
  assert.throws(() => assertRoleStoryExports(files.slice(1)));
  assert.throws(() => assertRoleStoryExports([files[1], ...files.slice(1)]));
  assert.throws(() => assertRoleStoryExports([{...files[0], sha256: '0'.repeat(64)}, ...files.slice(1)]));
  assert.throws(() => assertRoleStoryExports([...files, {...files[0], path: 'role-films/Watch.html'}]));
  assert.throws(() => assertRoleStoryExports(original));
  assert.throws(() => assertRoleStoryExports(corrected));
  assert.deepEqual(corrected.filter((row, i) => row.sha256 !== original[i].sha256)
    .map(row => row.path.slice(roleStoryRelease.directory.length + 1)).sort(), [
    'media/i-end.js', 'media/rv-title-hacker.js', 'media/rv-title-red-disabler.js', 'media/rv-title-undercover.js',
    'private/alien.mp4', 'private/blue-disabler.mp4', 'private/engineer.mp4', 'private/supplier.mp4',
  ]);
  const i = corrected.findIndex(row => row.path.endsWith('/private/engineer.mp4'));
  assert.throws(() => assertRoleStoryExports([...original, ...corrected.with(i, {...corrected[i], sha256: original[i].sha256})]));
  const mp4s = files.filter(row => row.path.endsWith('.mp4'));
  assert.equal(mp4s.length, 26);
  assert.equal(mp4s.filter(row => row.path.includes('/doctor/')).length, 18);
  assert.equal(files.filter(row => row.path.includes('/media/')).length, 854);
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
  const prior = join(output, 'role-films/a97490cb');
  await mkdir(prior);
  await writeFile(join(prior, 'Watch.html'), 'unapproved');
  await assert.rejects(installRoleStoryMedia(undefined, output), /differ from the approved release/);
});
