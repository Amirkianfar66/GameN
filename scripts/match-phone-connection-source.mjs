// Exact hosted component registrations. Integration reviews these bytes separately from the visual gate.
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync} from 'node:fs';
import {posix, resolve} from 'node:path';

export const STEP1_MATCH_PHONE_CONNECTION_SOURCE = 'docs/integration/match-phone-screens-source-2026-12-01.json';
const STEP1_MATCH_PHONE_CONNECTION_SHA256 = '972e2152e98252b5209eb5b8e87aaeae0cbabd575d0fa72170560852bb9b38ac';
export const MATCH_PHONE_CONNECTION_SOURCE = 'docs/integration/pregame-lobby-film-source-2026-12-03.json';
const MATCH_PHONE_CONNECTION_SHA256 = 'd11cf3fc6db3e56e82980d3d950d3e16ab22d3bf5974e4d0b6310a18e3050043';
export const FOOD_TRANSPORT_SOURCE = 'docs/integration/food-coordinator-client-source-2026-12-03.json';
const FOOD_TRANSPORT_SHA256 = '974afcd5ba1e537702dcf4f10714fb0822580d23aed4931a0bbd8a5bd482812a';
export const HOST_SEAT_SOURCE = 'docs/integration/staging-host-seat-source-2026-12-03.json';
const HOST_SEAT_SHA256 = 'e6a3fe302de947831efa6f395d34abf34f2e02db9c5e1a5e8f56a9d92bc8080f';
export const HOST_MENU_SOURCE = 'docs/integration/staging-host-menu-source-2026-12-03.json';
const HOST_MENU_SHA256 = '0e14ceebeeca161990401fa1598086917304783a97611e1f2440ec47f5f14d8a';
export const CHARACTER_DEADLINE_SOURCE = 'docs/integration/staging-character-deadline-source-2026-12-04.json';
const CHARACTER_DEADLINE_SHA256 = 'a99510324a86fe90782c5c853c830a7a751184adc5fb6dff83b25fd5a4fbc5e5';
export const FOOD_START_SOURCE = 'docs/integration/staging-food-start-source-2026-12-04.json';
const FOOD_START_SHA256 = 'aef9e974cf989f3e410358557fe99c7768dd2d773fea4f6cb3c732c3a2a5456e';
export const TURN_NOTIFICATION_SOURCE = 'docs/integration/staging-turn-notification-source-2026-12-04.json';
const TURN_NOTIFICATION_SHA256 = '4ac308a6002f76acecac5aa8f5a34e3ad95d7d9706945292684ece706efa7d07';
export const LIVE_PHONE_SYNC_SOURCE = 'docs/integration/staging-live-phone-sync-source-2026-12-04.json';
const LIVE_PHONE_SYNC_SHA256 = '166743d98aef9447a15599a0ed7da263aa879897410a28f542d4f5e634c1bf89';
export const CLOUDFLARE_MATCH_SOURCE = 'docs/integration/staging-cloudflare-match-source-2026-12-04.json';
const CLOUDFLARE_MATCH_SHA256 = '9863ac257c0c7eef412c0eefc2ff83a9aac2e14d14437363d78f451cf48152e8';
export const ROLE_STORY_SOURCE = 'docs/integration/staging-private-role-stories-source-2026-12-04.json';
const ROLE_STORY_SHA256 = '2df72455922fa0ec98b356c9117721fecb67363616b106687a1600aef93d1125';
export const BOARDING_DUSK_SOURCE = 'docs/integration/boarding-at-dusk-consumer.json';
const BOARDING_DUSK_SHA256 = '5d70d2a93968871a6ecfe4401d2d8083e22a6fe1904ba1be289e7396f89a77e3';
export const SELECTION_TIMING_SOURCE = 'docs/integration/boarding-dusk-character-selection-20s-source-2026-12-05.json';
const SELECTION_TIMING_SHA256 = '3707eb6fb930e676c782cf99cb011dca025707944bd12b1ce1cee6223a5f32dd';
export const STAGING_PREGAME_SOURCE = 'docs/integration/staging-pregame-release-source-2026-12-05.json';
const STAGING_PREGAME_SHA256 = '001f923d4ddef2352533abbdcc2ba9032fc4bcac2245ec578791ed7fb4891258';
export const ANIMATION_MUSIC_SOURCE = 'docs/integration/staging-animation-music-source-2026-12-05.json';
const ANIMATION_MUSIC_SHA256 = 'd3dd89b9de53dbd80e8791b7f80ff265b236dc6830ee66d95a6b92c2641d0893';
export const CINEMATIC_MUSIC_SOURCE = 'docs/integration/staging-cinematic-music-source-2026-12-05.json';
const CINEMATIC_MUSIC_SHA256 = 'c6317fe23955b05f31417d51855b340c8fc3dee69708e9d620260793b3707c62';
export const BOARDING_LAST_LIGHT_SOURCE = 'docs/integration/boarding-at-last-light-consumer.json';
const BOARDING_LAST_LIGHT_SHA256 = 'ed384c17f96f96f597cf2362ea0864eeef3f41ef103427d04f77a673a08ed6c7';
export const ENTRY_CONNECTION_SOURCE = 'docs/integration/planet-entry-connection-source.json';
const ENTRY_CONNECTION_SHA256 = '5287e431c456bbe9e009a99adb9e93d34b11d5d6d44ef20fcf874cd2e1c41366';
export const MUSIC_CONTINUITY_SOURCE = 'docs/integration/staging-music-continuity-source.json';
const MUSIC_CONTINUITY_SHA256 = '883f130e85a641e47f5a23f2f96fe828fca4344480037da38b6f22246ef2decf';
export const FOOD_PAINT_SOURCE = 'docs/integration/staging-food-input-paint-source.json';
const FOOD_PAINT_SHA256 = 'a1c393296fa184386ecf9b53dc459e5f31349059fa3a81976d419ba2e3a8c227';
export const CARD_FOOD_SOURCE = 'docs/integration/staging-card-food-actions-source.json';
const CARD_FOOD_SHA256 = '24652b82cc0e834f9fdfae4d1469d2a831b01519ba2eac6f6e4cfc4bf2dd770f';
export const CARD_ACTIONS_COMPONENTS_SOURCE = 'docs/integration/staging-card-actions-components-source.json';
const CARD_ACTIONS_COMPONENTS_SHA256 = '31320a739d07ec9d7df781b59efa93c9a5d14602012d4a83c4f07ffe8d1416f5';
export const CARD_ACTIONS_ADAPTER_SOURCE = 'docs/integration/staging-card-actions-adapter-source.json';
const CARD_ACTIONS_ADAPTER_SHA256 = 'aa68b07dba111bbd8db1af7874d8a510636ce8f6406e48761a55fff430f67374';
export const PRIVATE_TALK_RETURN_SOURCE = 'docs/integration/staging-private-talk-return-source.json';
const PRIVATE_TALK_RETURN_SHA256 = 'ac8561d1841c368e5e6a8c983b458be8da5f3b248d4f7c07f5d62ebd2c1d699f';
export const ROOMS_FOOD_PHONE_SOURCE = 'docs/integration/staging-rooms-food-phone-source.json';
const ROOMS_FOOD_PHONE_SHA256 = '3c521356dd1fa118bbee25d2ff61c9eb87222ed61e5b2f980267ecdbedbbbb57';
export const FOOD_STATION_SOURCE = 'docs/integration/staging-food-station-source.json';
const FOOD_STATION_SHA256 = '0e0f2582dee7ac655c8e524ffa25464eb7f2eac9e05498686d3b404624e50646';
export const FOOD_SEATED_OPENING_SOURCE = 'docs/integration/food-seated-opening-source.json';
const FOOD_SEATED_OPENING_SHA256 = '3fa3a6ef74e927b63f3de720244aa127dc821e1cb897ac14b07c2be5f8febcd2';
export const PRIVATE_ROLE_FILM_RECOVERY_SOURCE = 'docs/integration/private-role-film-recovery-source.json';
const PRIVATE_ROLE_FILM_RECOVERY_SHA256 = '4fc09d67f1f941ce097d43782964f76866d02d9251cb51e6e5c1ef855ff53c5c';
export const FIXED_ROOMS_SOURCE = 'docs/integration/staging-fixed-rooms-source.json';
const FIXED_ROOMS_SHA256 = 'f08d259c747e0a5c5de1a3249b4e0cce15e62f7b59115aa63f0ba3f709b52f94';
const verified = new WeakSet();
const sha = value => createHash('sha256').update(value).digest('hex');
const check = (ok, message) => {if (!ok) throw Error(`Food consumer source: ${message}`);};
function read(root, path) {
  check(typeof path === 'string' && path.length > 0 && !path.startsWith('/') && !path.includes('\\') &&
    posix.normalize(path) === path && path !== '.' && !path.startsWith('../'), 'invalid source path');
  let current = resolve(root);
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    current = resolve(current, part);
    const stat = lstatSync(current);
    check(!stat.isSymbolicLink() && (index === parts.length - 1 ? stat.isFile() : stat.isDirectory()),
      `regular file required: ${path}`);
  }
  return readFileSync(current);
}
function pin(root, path, entry, mismatch = 'content differs') {
  check(entry && /^[a-f0-9]{64}$/.test(entry.sha256) && Number.isSafeInteger(entry.bytes) && entry.bytes > 0,
    `invalid identity: ${path}`);
  const bytes = read(root, path);
  check(bytes.length === entry.bytes && sha(bytes) === entry.sha256, `${mismatch}: ${path}`);
  return bytes;
}
function freeze(value) {
  if (value && typeof value === 'object') {for (const child of Object.values(value)) freeze(child); Object.freeze(value);}
  return value;
}

function exists(root, path) {
  try { lstatSync(resolve(root, path)); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

// Apply each change to its exact predecessor before validating the final staging build.
function applySourceSupplement(root, record, source, digest, schema, parentDigest) {
  if (!exists(root, source)) return false;
  const bytes = read(root, source);
  check(sha(bytes) === digest, 'source supplement registration hash differs');
  const supplement = JSON.parse(bytes);
  check(supplement.schema === schema && supplement.parentSha256 === parentDigest, 'source supplement parent differs');
  for (const [path, entry] of Object.entries(supplement.files)) {
    const prior = record.files[path];
    if (prior) check(entry.previous.sha256 === prior.sha256, `Food transport predecessor differs: ${path}`);
    record.files[path] = {...entry, earlier: [...entry.earlier, ...(prior ? [prior.previous, ...prior.earlier] : [])]};
  }
  for (const [path, {previous, ...current}] of Object.entries(supplement.inputs)) {
    const prior = record.inputs[path];
    if (prior) check(prior.sha256 === previous.sha256 && prior.bytes === previous.bytes, `source predecessor differs: ${path}`);
    else check(supplement.addedInputs?.includes(path), `unregistered source input: ${path}`);
    check(previous.path === `docs/integration/match-phone-predecessors/${previous.sha256}`,
      `Food transport input predecessor differs: ${path}`);
    record.evidence[previous.path] = {sha256: previous.sha256, bytes: previous.bytes};
    record.inputs[path] = current;
    const review = supplement.reviewedVisualInputs?.[path];
    if (review) {
      check(prior && path.startsWith('design/phone-ui/components/'), 'visual successor must have a canonical predecessor');
      record.reviewedVisualInputs[path] = {...review, previous: record.reviewedVisualInputs[path]?.previous ?? prior, current};
    }
  }
  for (const [path, entry] of Object.entries(supplement.newInputs ?? {})) {
    check(!Object.hasOwn(record.inputs, path), `existing source input requires its predecessor: ${path}`);
    record.inputs[path] = entry;
  }
  for (const [path, {previous, ...current}] of Object.entries(supplement.evidenceSuccessors ?? {})) {
    const prior = record.evidence[path];
    check(source === ROOMS_FOOD_PHONE_SOURCE &&
      ['design/phone-ui/review/room-connection/check.json', 'design/phone-ui/review/room-connection/compare.json'].includes(path) &&
      prior?.sha256 === previous.sha256 && prior.bytes === previous.bytes &&
      previous.path === 'docs/integration/match-phone-predecessors/' + previous.sha256,
      'Room comparison evidence predecessor differs: ' + path);
    record.evidence[previous.path] = prior;
    record.evidence[path] = current;
  }
  record.evidence[source] = {bytes: bytes.length, sha256: digest};
  return true;
}

export function readMatchPhoneConnectionSource(root) {
  const successor = exists(root, MATCH_PHONE_CONNECTION_SOURCE);
  const registration = successor ? MATCH_PHONE_CONNECTION_SOURCE : STEP1_MATCH_PHONE_CONNECTION_SOURCE;
  if (!exists(root, registration)) return null;
  const bytes = read(root, registration);
  const expected = successor ? MATCH_PHONE_CONNECTION_SHA256 : STEP1_MATCH_PHONE_CONNECTION_SHA256;
  check(sha(bytes) === expected, 'match phone registration hash differs');
  const record = JSON.parse(bytes);
  check(record.schema === 'mothership.match-phone-connection-source/1' && record.status === 'technical-source-registration',
    'invalid match phone registration');
  if (successor) {
    const parent = record.parentRegistration;
    check(parent?.path === STEP1_MATCH_PHONE_CONNECTION_SOURCE && parent.sha256 === STEP1_MATCH_PHONE_CONNECTION_SHA256,
      'match phone registration parent differs');
    pin(root, parent.path, parent);
    const hasTransport = applySourceSupplement(root, record, FOOD_TRANSPORT_SOURCE, FOOD_TRANSPORT_SHA256,
      'mothership.food-transport-source/1', MATCH_PHONE_CONNECTION_SHA256);
    if (exists(root, HOST_SEAT_SOURCE)) {
      check(hasTransport, 'host seat requires the staging Food transport registration');
      applySourceSupplement(root, record, HOST_SEAT_SOURCE, HOST_SEAT_SHA256, 'mothership.host-seat-source/1', FOOD_TRANSPORT_SHA256);
    }
    if (exists(root, HOST_MENU_SOURCE)) {
      check(exists(root, HOST_SEAT_SOURCE), 'host menu requires the playing host registration');
      applySourceSupplement(root, record, HOST_MENU_SOURCE, HOST_MENU_SHA256, 'mothership.host-menu-source/1', HOST_SEAT_SHA256);
    }
    if (exists(root, CHARACTER_DEADLINE_SOURCE)) {
      check(exists(root, HOST_MENU_SOURCE), 'Character deadline requires the playing host menu registration');
      applySourceSupplement(root, record, CHARACTER_DEADLINE_SOURCE, CHARACTER_DEADLINE_SHA256,
        'mothership.character-deadline-source/1', HOST_MENU_SHA256);
    }
    if (exists(root, FOOD_START_SOURCE)) {
      check(exists(root, CHARACTER_DEADLINE_SOURCE), 'Food startup requires the character deadline registration');
      applySourceSupplement(root, record, FOOD_START_SOURCE, FOOD_START_SHA256,
        'mothership.food-start-source/1', CHARACTER_DEADLINE_SHA256);
    }
    if (exists(root, TURN_NOTIFICATION_SOURCE)) {
      check(exists(root, FOOD_START_SOURCE), 'Turn notification requires the Food startup registration');
      applySourceSupplement(root, record, TURN_NOTIFICATION_SOURCE, TURN_NOTIFICATION_SHA256,
        'mothership.turn-notification-source/1', FOOD_START_SHA256);
    }
    if (exists(root, LIVE_PHONE_SYNC_SOURCE)) {
      check(exists(root, TURN_NOTIFICATION_SOURCE), 'Live phone sync requires the turn notification registration');
      applySourceSupplement(root, record, LIVE_PHONE_SYNC_SOURCE, LIVE_PHONE_SYNC_SHA256,
        'mothership.live-phone-sync-source/1', TURN_NOTIFICATION_SHA256);
    }
    if (exists(root, CLOUDFLARE_MATCH_SOURCE)) {
      check(exists(root, LIVE_PHONE_SYNC_SOURCE), 'Cloudflare matches require the live phone source registration');
      applySourceSupplement(root, record, CLOUDFLARE_MATCH_SOURCE, CLOUDFLARE_MATCH_SHA256,
        'mothership.cloudflare-match-source/1', LIVE_PHONE_SYNC_SHA256);
    }
    if (exists(root, ROLE_STORY_SOURCE)) {
      check(exists(root, CLOUDFLARE_MATCH_SOURCE), 'Private role stories require the Cloudflare match registration');
      applySourceSupplement(root, record, ROLE_STORY_SOURCE, ROLE_STORY_SHA256,
        'mothership.private-role-stories-source/1', CLOUDFLARE_MATCH_SHA256);
    }
    if (exists(root, BOARDING_DUSK_SOURCE)) {
      check(exists(root, ROLE_STORY_SOURCE), 'Boarding at Dusk requires the private role stories registration');
      applySourceSupplement(root, record, BOARDING_DUSK_SOURCE, BOARDING_DUSK_SHA256,
        'mothership.boarding-at-dusk-source/1', ROLE_STORY_SHA256);
    }
    if (exists(root, SELECTION_TIMING_SOURCE)) {
      check(exists(root, BOARDING_DUSK_SOURCE), 'Character selection timing requires its parent registration');
      applySourceSupplement(root, record, SELECTION_TIMING_SOURCE, SELECTION_TIMING_SHA256,
        'mothership.boarding-dusk-character-selection-20s-source/1', BOARDING_DUSK_SHA256);
    }
    if (exists(root, STAGING_PREGAME_SOURCE)) {
      check(exists(root, SELECTION_TIMING_SOURCE), 'The host lobby requires its parent release');
      applySourceSupplement(root, record, STAGING_PREGAME_SOURCE, STAGING_PREGAME_SHA256,
        'mothership.staging-pregame-release-source/1', SELECTION_TIMING_SHA256);
    }
    if (exists(root, ANIMATION_MUSIC_SOURCE)) {
      check(exists(root, STAGING_PREGAME_SOURCE), 'Animation music requires the cumulative staging pre-game release');
      applySourceSupplement(root, record, ANIMATION_MUSIC_SOURCE, ANIMATION_MUSIC_SHA256,
        'mothership.staging-animation-music-source/1', STAGING_PREGAME_SHA256);
    }
    if (exists(root, CINEMATIC_MUSIC_SOURCE)) {
      check(exists(root, ANIMATION_MUSIC_SOURCE), 'Cinematic music requires the preceding staging audio release');
      applySourceSupplement(root, record, CINEMATIC_MUSIC_SOURCE, CINEMATIC_MUSIC_SHA256,
        'mothership.staging-cinematic-music-source/1', ANIMATION_MUSIC_SHA256);
    }
    if (exists(root, BOARDING_LAST_LIGHT_SOURCE)) {
      check(exists(root, CINEMATIC_MUSIC_SOURCE), 'Boarding at Last Light requires the cinematic music registration');
      applySourceSupplement(root, record, BOARDING_LAST_LIGHT_SOURCE, BOARDING_LAST_LIGHT_SHA256,
        'mothership.boarding-at-last-light-source/1', CINEMATIC_MUSIC_SHA256);
    }
    if (exists(root, ENTRY_CONNECTION_SOURCE)) {
      check(exists(root, BOARDING_LAST_LIGHT_SOURCE), 'The entry screen requires the deployed Last Light release');
      applySourceSupplement(root, record, ENTRY_CONNECTION_SOURCE, ENTRY_CONNECTION_SHA256,
        'mothership.planet-entry-connection-source/1', BOARDING_LAST_LIGHT_SHA256);
    }
    if (exists(root, MUSIC_CONTINUITY_SOURCE)) {
      check(exists(root, ENTRY_CONNECTION_SOURCE), 'Continuous playback requires the silent entry screen registration');
      applySourceSupplement(root, record, MUSIC_CONTINUITY_SOURCE, MUSIC_CONTINUITY_SHA256,
        'mothership.staging-music-continuity-source/1', ENTRY_CONNECTION_SHA256);
    }
    if (exists(root, FOOD_PAINT_SOURCE)) {
      check(exists(root, MUSIC_CONTINUITY_SOURCE), 'Food input and painting require the current staging audio release');
      applySourceSupplement(root, record, FOOD_PAINT_SOURCE, FOOD_PAINT_SHA256,
        'mothership.staging-food-input-paint-source/1', MUSIC_CONTINUITY_SHA256);
    }
    if (exists(root, CARD_FOOD_SOURCE)) {
      check(exists(root, FOOD_PAINT_SOURCE), 'Card and Food Task navigation require the staging Food input release');
      applySourceSupplement(root, record, CARD_FOOD_SOURCE, CARD_FOOD_SHA256,
        'mothership.staging-card-food-actions-source/1', FOOD_PAINT_SHA256);
    }
    if (exists(root, CARD_ACTIONS_COMPONENTS_SOURCE)) {
      check(exists(root, CARD_FOOD_SOURCE), 'The reviewed Card and Actions components require the registered Card and Food navigation');
      applySourceSupplement(root, record, CARD_ACTIONS_COMPONENTS_SOURCE, CARD_ACTIONS_COMPONENTS_SHA256,
        'mothership.staging-card-actions-components-source/1', CARD_FOOD_SHA256);
    }
    if (exists(root, CARD_ACTIONS_ADAPTER_SOURCE)) {
      check(exists(root, CARD_ACTIONS_COMPONENTS_SOURCE), 'The integrated Card and Actions adapter requires the reviewed components');
      applySourceSupplement(root, record, CARD_ACTIONS_ADAPTER_SOURCE, CARD_ACTIONS_ADAPTER_SHA256,
        'mothership.staging-card-actions-adapter-source/1', CARD_ACTIONS_COMPONENTS_SHA256);
    }
    if (exists(root, PRIVATE_TALK_RETURN_SOURCE)) {
      check(exists(root, CARD_ACTIONS_ADAPTER_SOURCE), 'Private Talk return requires the integrated Card and Actions adapter');
      applySourceSupplement(root, record, PRIVATE_TALK_RETURN_SOURCE, PRIVATE_TALK_RETURN_SHA256,
        'mothership.staging-private-talk-return-source/1', CARD_ACTIONS_ADAPTER_SHA256);
    }
    if (exists(root, ROOMS_FOOD_PHONE_SOURCE)) {
      check(exists(root, PRIVATE_TALK_RETURN_SOURCE), 'Rooms A and B and the Food Task require the reviewed Private Talk phone');
      applySourceSupplement(root, record, ROOMS_FOOD_PHONE_SOURCE, ROOMS_FOOD_PHONE_SHA256,
        'mothership.staging-rooms-food-phone-source/1', PRIVATE_TALK_RETURN_SHA256);
    }
    if (exists(root, FOOD_STATION_SOURCE)) {
      check(exists(root, ROOMS_FOOD_PHONE_SOURCE), 'The Food station requires the registered Rooms and Food release');
      applySourceSupplement(root, record, FOOD_STATION_SOURCE, FOOD_STATION_SHA256,
        'mothership.staging-food-station-source/1', ROOMS_FOOD_PHONE_SHA256);
    }
    if (exists(root, FOOD_SEATED_OPENING_SOURCE)) {
      check(exists(root, FOOD_STATION_SOURCE), 'The seated Food opening requires its original station');
      applySourceSupplement(root, record, FOOD_SEATED_OPENING_SOURCE, FOOD_SEATED_OPENING_SHA256,
        'mothership.food-seated-opening-source/1', FOOD_STATION_SHA256);
    }
    if (exists(root, PRIVATE_ROLE_FILM_RECOVERY_SOURCE)) {
      check(exists(root, FOOD_SEATED_OPENING_SOURCE), 'Role film recovery requires the seated Food opening registration');
      applySourceSupplement(root, record, PRIVATE_ROLE_FILM_RECOVERY_SOURCE, PRIVATE_ROLE_FILM_RECOVERY_SHA256,
        'mothership.private-role-film-recovery-source/1', FOOD_SEATED_OPENING_SHA256);
    }
    if (exists(root, FIXED_ROOMS_SOURCE)) {
      check(exists(root, PRIVATE_ROLE_FILM_RECOVERY_SOURCE), 'Fixed rooms require the private role film recovery registration');
      applySourceSupplement(root, record, FIXED_ROOMS_SOURCE, FIXED_ROOMS_SHA256,
        'mothership.staging-fixed-rooms-source/1', PRIVATE_ROLE_FILM_RECOVERY_SHA256);
    }
  }
  for (const [path, entry] of Object.entries(record.files)) {
    pin(root, path, entry);
    for (const prior of [entry.previous, ...entry.earlier]) {
      check(prior.path === `docs/integration/match-phone-predecessors/${prior.sha256}` ||
        ['candidate', 'historical'].some(kind => prior.path === `design/releases/${kind}-blobs/${prior.sha256}`),
        `invalid match phone predecessor: ${path}`);
      pin(root, prior.path, prior, 'previous content differs');
    }
  }
  for (const group of [record.inputs, record.evidence]) {
    for (const [path, entry] of Object.entries(group)) pin(root, path, entry);
  }
  freeze(record); verified.add(record); return record;
}

export function acceptsMatchPhoneConnectionSource(record, path, expected, actual) {
  if (!record || !verified.has(record) || !Object.hasOwn(record.files, path)) return false;
  const entry = record.files[path];
  return actual === entry.sha256 && (entry.previous.sha256 === expected || entry.earlier.some(prior => prior.sha256 === expected));
}
