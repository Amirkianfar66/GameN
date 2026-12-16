import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, symlinkSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {FOOD_CONSUMER_SOURCE, readFoodConsumerSource, acceptsFoodConsumerSource,
  MATCH_PHONE_CONNECTION_SOURCE, readMatchPhoneConnectionSource} from '../../scripts/food-consumer-source.mjs';
import {FOOD_STATIC_ART} from '../../scripts/food-supply-art.mjs';
import {readRuntimeArtRelease} from '../../scripts/runtime-art-release.mjs';
import {readHostedArtReleases} from '../../scripts/hosted-art-releases.mjs';
import {FOOD_TRANSPORT_SOURCE, HOST_SEAT_SOURCE, HOST_MENU_SOURCE, CHARACTER_DEADLINE_SOURCE, FOOD_START_SOURCE, TURN_NOTIFICATION_SOURCE, LIVE_PHONE_SYNC_SOURCE,
  ROOMS_FOOD_PHONE_SOURCE, FOOD_STATION_SOURCE, FOOD_SEATED_OPENING_SOURCE, FIXED_ROOMS_SOURCE, PRIVATE_ROLE_FILM_RECOVERY_SOURCE} from '../../scripts/match-phone-connection-source.mjs';
import {prototypeReferences, readDrawingPolicy} from '../../design/tools/lib/drawing-port-fence.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const record = JSON.parse(readFileSync(resolve(root, FOOD_CONSUMER_SOURCE)));

function verifyReviewedVisual(connection, path, original) {
  const current = connection.inputs[path];
  assert.ok(current, path);
  if (current.sha256 === original.sha256) {
    assert.deepEqual(current, original, path);
    return;
  }
  const approval = connection.reviewedVisualInputs?.[path];
  assert.ok(approval, `missing reviewed successor for ${path}`);
  assert.deepEqual(approval.previous, original, path);
  assert.deepEqual(approval.current, current, path);
  assert.match(approval.commit, /^[a-f0-9]{40}$/);
  assert.ok(Number.isInteger(approval.pullRequest) && approval.pullRequest > 0);
  assert.deepEqual(connection.evidence[`docs/integration/match-phone-predecessors/${original.sha256}`], original, path);
}

test('the match phone connection accepts its exact same-file predecessors only', () => {
  const source = readFoodConsumerSource(root), connection = readMatchPhoneConnectionSource(root);
  for (const [path, entry] of Object.entries(connection.files)) {
    assert.equal(acceptsFoodConsumerSource(source, path, entry.previous.sha256, entry.sha256), true, path);
    assert.equal(acceptsFoodConsumerSource(source, path, entry.previous.sha256, '0'.repeat(64)), false);
    assert.equal(acceptsFoodConsumerSource(source, path, '0'.repeat(64), entry.sha256), false);
    assert.equal(acceptsFoodConsumerSource(source, path + '.copy', entry.previous.sha256, entry.sha256), false);
    assert.equal(acceptsFoodConsumerSource(structuredClone(source), path, entry.previous.sha256, entry.sha256), false);
  }
});

test('the next-wave phone registration retains the exact Step 1 graphs and consumer history', () => {
  const connection = readMatchPhoneConnectionSource(root);
  const step1 = JSON.parse(readFileSync(resolve(root, connection.parentRegistration.path)));
  for (const [path, entry] of Object.entries(step1.inputs)) {
    assert.ok(Object.hasOwn(connection.inputs, path), path);
    if (path.startsWith('design/phone-ui/components/')) verifyReviewedVisual(connection, path, entry);
  }
  for (const [path, entry] of Object.entries(step1.files)) {
    const current = connection.files[path];
    const accepted = new Set([current.sha256, current.previous.sha256, ...current.earlier.map(prior => prior.sha256)]);
    for (const digest of [entry.sha256, entry.previous.sha256, ...entry.earlier.map(prior => prior.sha256)]) {
      assert.ok(accepted.has(digest), path);
    }
  }
});

test('one hosted build retains both reviewed phone component sets and their exact consumer predecessors', () => {
  const connection = readMatchPhoneConnectionSource(root);
  const policy = readDrawingPolicy(root);
  assert.deepEqual(connection.reviewedCandidates.map(candidate => candidate.pr), [340, 341]);
  for (const {source, drawing} of connection.reviewedCandidates) {
    assert.ok(Object.hasOwn(connection.evidence, source));
    assert.ok(Object.hasOwn(connection.evidence, drawing));
    const candidate = JSON.parse(readFileSync(resolve(root, source)));
    for (const [path, original] of Object.entries(candidate.inputs)) {
      assert.ok(Object.hasOwn(connection.inputs, path), path);
      if (path.startsWith('design/phone-ui/components/')) verifyReviewedVisual(connection, path, original);
    }
    for (const [path, original] of Object.entries(candidate.files)) {
      const current = connection.files[path];
      const history = new Set([current.sha256, current.previous.sha256, ...current.earlier.map(entry => entry.sha256)]);
      for (const entry of [original, original.previous, ...original.earlier]) assert.ok(history.has(entry.sha256), path);
    }
  }
  for (const drawing of ['end-scene/arrival-art.mjs', 'ship-travel/ship-art.mjs', 'role-stage/role-card.mjs', 'role-stage/role-card.css']) {
    const path = 'design/phone-ui/components/' + drawing;
    assert.equal(policy.requiredFiles[path], connection.inputs[path].sha256, path);
  }
});

test('the Food station retains its preceding phone and admits both shared icon imports by exact path', () => {
  const connection = readMatchPhoneConnectionSource(root);
  const policy = readDrawingPolicy(root);
  const source = JSON.parse(readFileSync(resolve(root, FOOD_STATION_SOURCE)));
  const parent = JSON.parse(readFileSync(resolve(root, ROOMS_FOOD_PHONE_SOURCE)));
  assert.equal(source.parentSha256, connection.evidence[ROOMS_FOOD_PHONE_SOURCE].sha256);
  const components = 'design/phone-ui/components/';
  const surface = components + 'food/food.mjs';
  const {sha256, bytes} = parent.inputs[surface];
  verifyReviewedVisual(connection, surface, {sha256, bytes});
  assert.deepEqual(source.iconImports.map(({from, to}) => [from, to]), [
    [components + 'food/food-ui.mjs', components + 'icon-paint.mjs'],
    [components + 'icon-paint.mjs', components + 'icons.mjs'],
  ]);
  for (const {from, specifier, to, sha256} of source.iconImports) {
    assert.equal(resolve(dirname(resolve(root, from)), specifier), resolve(root, to));
    assert.ok(readFileSync(resolve(root, from), 'utf8').includes("'" + specifier + "'"));
    assert.equal(connection.inputs[to].sha256, sha256);
    assert.equal(policy.requiredFiles[to], sha256);
  }
  const timing = 'apps/game/hosted/planet/food-surface-timing.mjs';
  const opening = JSON.parse(readFileSync(resolve(root, FOOD_SEATED_OPENING_SOURCE)));
  assert.equal(opening.parentSha256, connection.evidence[FOOD_STATION_SOURCE].sha256);
  assert.equal(opening.inputs[timing].previous.sha256, source.newInputs[timing].sha256);
  assert.equal(policy.ports[timing].sourceRegistration, FOOD_SEATED_OPENING_SOURCE);
  assert.equal(policy.ports[timing].sha256, connection.inputs[timing].sha256);
  assert.equal(connection.inputs[components + 'food/sources.json'], undefined);
});

test('a changed component, adapter, predecessor, report or registration invalidates the match phone connection', t => {
  const folder = mkdtempSync(resolve(tmpdir(), 'gamen-pregame-connection-'));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  assert.equal(readMatchPhoneConnectionSource(folder), null);
  const connection = readMatchPhoneConnectionSource(root);
  const paths = new Set([MATCH_PHONE_CONNECTION_SOURCE, connection.parentRegistration.path, ...Object.keys(connection.inputs),
    ...Object.keys(connection.evidence), ...Object.keys(connection.files)]);
  for (const entry of Object.values(connection.files)) {
    for (const prior of [entry.previous, ...entry.earlier]) paths.add(prior.path);
  }
  for (const path of paths) {
    mkdirSync(dirname(resolve(folder, path)), {recursive:true});
    writeFileSync(resolve(folder, path), readFileSync(resolve(root, path)));
  }
  assert.deepEqual(readMatchPhoneConnectionSource(folder), connection);
  for (const path of ['design/phone-ui/components/room-scene/ambient.mjs', 'apps/game/hosted/planet/app.mjs',
    'apps/game/src/planet/food.ts', 'infra/firebase/src/planet-runtime.ts', FOOD_TRANSPORT_SOURCE, HOST_SEAT_SOURCE,
    FOOD_STATION_SOURCE, FOOD_SEATED_OPENING_SOURCE, 'apps/game/hosted/planet/food-surface-timing.mjs',
    'design/phone-ui/components/food/food-opening-plates.mjs',
    FIXED_ROOMS_SOURCE, PRIVATE_ROLE_FILM_RECOVERY_SOURCE, 'design/phone-ui/components/role-stage/role-stage.css',
    'design/phone-ui/components/role-stage/role-stage.mjs', 'apps/game/hosted/planet/role-story.mjs',
    CHARACTER_DEADLINE_SOURCE, FOOD_START_SOURCE, TURN_NOTIFICATION_SOURCE, LIVE_PHONE_SYNC_SOURCE, 'apps/game/hosted/planet/food-render.mjs',
    'apps/game/hosted/planet/food-scene.mjs', 'apps/game/hosted/planet/food-timing.mjs',
    'docs/integration/staging-food-input-paint-source.json',
    'apps/game/hosted/planet/pregame-input.mjs', 'apps/game/src/planet/session.ts',
    connection.files['apps/game/src/planet/session.ts'].previous.path,
    HOST_MENU_SOURCE, 'apps/game/src/planet/controller.ts', connection.files['apps/game/src/planet/controller.ts'].previous.path,
    'apps/game/hosted/planet/pregame-screens.mjs', 'packages/contracts/src/planet-service.ts', 'services/game-api/src/planet-game.ts',
    connection.files['apps/game/hosted/planet/render.mjs'].previous.path,
    'design/phone-ui/review/room-connection/check.json', connection.parentRegistration.path, MATCH_PHONE_CONNECTION_SOURCE]) {
    const original = readFileSync(resolve(folder, path));
    writeFileSync(resolve(folder, path), Buffer.concat([original, Buffer.from('\n')]));
    assert.throws(() => readMatchPhoneConnectionSource(folder), /differs/, path);
    writeFileSync(resolve(folder, path), original);
  }
});
function fixture(t) {
  const folder = mkdtempSync(resolve(tmpdir(), 'gamen-food-consumer-'));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  const art = JSON.parse(readFileSync(resolve(root, FOOD_STATIC_ART)));
  const paths = [FOOD_CONSUMER_SOURCE, ...[record.parentApproval, record.baseArt, record.closure, record.staticArt].map(r => r.path),
    ...Object.keys(record.sourcePins), ...Object.keys(art.inputs), ...art.assets.map(a => a.source)];
  for (const [path, entry] of Object.entries(record.files))
    paths.push(path, entry.candidateBlob, ...entry.acceptedPreviousHashes.map(h => `design/releases/historical-blobs/${h}`));
  for (const path of new Set(paths)) {
    mkdirSync(dirname(resolve(folder, path)), {recursive:true});
    // Exercise the original record without silently inheriting a later native correction.
    writeFileSync(resolve(folder, path), readFileSync(resolve(root, record.files[path]?.candidateBlob ?? path)));
  }
  return folder;
}

test('Food registration preserves defaults; explicit selection requires native acceptance', t => {
  const source = readFoodConsumerSource(root);
  assert.equal(Object.keys(source.files).length, 30);
  assert.equal(source.status, 'reviewed-source-candidate');
  const food = readRuntimeArtRelease(root, 'design-0.9.0');
  assert.equal(food.staticAssets.length, 37);
  assert.equal(food.gameplayPins.engineVersion, 'planet-game-1.4.0');
  assert.equal(readHostedArtReleases(root).planetRelease.assetManifestVersion, 'design-0.8.0');
  // Source registration by itself still cannot select Food. This fixture has
  // the registered sources but deliberately omits the independent acceptance.
  assert.throws(() => readHostedArtReleases(fixture(t), {engineProfile:'food-task-1.4'}), /requires the reviewed production consumer/);
  const selected = readHostedArtReleases(root, {engineProfile:'food-task-1.4'});
  assert.equal(selected.planetRelease.assetManifestVersion, 'design-0.9.0');
  assert.equal(selected.planetRelease.gameplayPins.engineVersion, 'planet-game-1.4.0');
  assert.equal(selected.planetRelease.selectionScope, 'new-matches-only');
});

test('only a verified record can accept an exact path, predecessor and current hash', () => {
  const source = readFoodConsumerSource(root), path = 'apps/game/hosted/planet/app.mjs', entry = source.files[path];
  assert.ok(entry.acceptedPreviousHashes.length > 0);
  const previous = entry.acceptedPreviousHashes[0];
  assert.equal(acceptsFoodConsumerSource(source, path, previous, entry.sha256), true);
  assert.equal(acceptsFoodConsumerSource(structuredClone(source), path, previous, entry.sha256), false);
  assert.equal(acceptsFoodConsumerSource(source, path+'x', previous, entry.sha256), false);
  assert.equal(acceptsFoodConsumerSource(source, path, '0'.repeat(64), entry.sha256), false);
  assert.equal(acceptsFoodConsumerSource(source, path, previous, '0'.repeat(64)), false);
});

test('changing a registered source cannot be authorized by editing its record too', t => {
  const folder = fixture(t), candidate = structuredClone(record);
  const path = 'apps/game/hosted/planet/food-app.mjs';
  writeFileSync(resolve(folder, path), 'export const bypass = true;');
  assert.throws(() => readFoodConsumerSource(folder), /content differs/);
  candidate.files[path].bytes = 32;
  writeFileSync(resolve(folder, FOOD_CONSUMER_SOURCE), JSON.stringify(candidate));
  assert.throws(() => readFoodConsumerSource(folder), /independent registration hash differs/);
});

test('current bytes cannot be substituted by a symlink or omit preserved predecessor evidence', t => {
  const folder = fixture(t), path = 'apps/game/src/planet/session.ts';
  unlinkSync(resolve(folder, path)); symlinkSync(resolve(root, path), resolve(folder, path));
  assert.throws(() => readFoodConsumerSource(folder), /regular file required/);
  unlinkSync(resolve(folder, path)); writeFileSync(resolve(folder, path), readFileSync(resolve(root, record.files[path].candidateBlob)));
  const previous = record.files[path].acceptedPreviousHashes[0];
  writeFileSync(resolve(folder, `design/releases/historical-blobs/${previous}`), 'replacement');
  assert.throws(() => readFoodConsumerSource(folder), /previous content differs/);
});

test('historical checkouts without Food registration remain readable; prototype imports stay forbidden', t => {
  const folder = mkdtempSync(resolve(tmpdir(), 'gamen-no-food-')); t.after(() => rmSync(folder,{recursive:true,force:true}));
  assert.equal(readFoodConsumerSource(folder), null);
  for (const path of ['design/food-supply/task.mjs', 'design/food-supply/phone.mjs', 'design/phone-ui/prototype/fixtures.mjs'])
    assert.deepEqual(prototypeReferences('probe.mjs', `import '/${path}';`), ['/'+path]);
});
