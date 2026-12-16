// mothership:dev-only
// Exact reviewed drawing derivatives may retain their source version/prose.
// They never authorize prototype imports, unlisted files or self-issued provenance.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync, lstatSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import ts from 'typescript';

export const REVIEWED_DRAWING_PORTS = JSON.parse(readFileSync(new URL('./reviewed-drawing-ports.json', import.meta.url), 'utf8'));
export const contentSha256 = value => createHash('sha256').update(value).digest('hex');
export const CANDIDATE_DRAWING_POLICY = 'design/releases/board-v2-four-drawing-approval.json';
export const PLANET_DRAWING_POLICY = 'design/releases/planet-drawing-approval.json';
export const CREW_DRAWING_POLICY = 'design/releases/crew-drawing-approval.json';
export const CREW_CONSUMER_DRAWING_POLICY = 'design/releases/crew-consumer-drawing-approval.json';
export const PREGAME_DRAWING_POLICY = 'design/releases/pregame-drawing-approval.json';
export const PREGAME_PRODUCTION_DRAWING_POLICY = 'design/releases/pregame-production-drawing-approval.json';
export const PHONE_UI_PRODUCTION_DRAWING_POLICY = 'design/releases/phone-ui-production-drawing-approval.json';
export const HOST_ABORT_DRAWING_POLICY = 'design/releases/host-abort-production-drawing-approval.json';
export const FOOD_SOURCE_DRAWING_POLICY = 'design/releases/food-source-drawing-policy.json';
export const RELEASE_PRESERVATION_DRAWING_POLICY = 'design/releases/release-preservation-tooling-drawing.json';
export const RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY = 'design/releases/release-preservation-consumer-drawing.json';
export const FOOD_INPUT_CONSUMER_DRAWING_POLICY = 'design/releases/food-input-consumer-drawing.json';
export const MATCH_PHONE_CONNECTION_DRAWING_POLICY = 'docs/integration/match-phone-screens-drawing-2026-12-01.json';
export const MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY = 'docs/integration/pregame-lobby-film-drawing-2026-12-03.json';
export const FOOD_TRANSPORT_TOOLING = 'docs/integration/food-coordinator-tooling-2026-12-03.json';
export const HOST_SEAT_TOOLING = 'docs/integration/staging-host-seat-tooling-2026-12-03.json';
const HOST_SEAT_TOOLING_SHA256 = 'a273879deaa66d6182534e314842ef3950d9b1e9039eed5c13504cf163e474f8';
export const HOST_MENU_TOOLING = 'docs/integration/staging-host-menu-tooling-2026-12-03.json';
const HOST_MENU_TOOLING_SHA256 = 'ff34e9183ec332ea5bdec69f15a83b31af017d9726cb407b208fbb3272fdef1d';
export const FOOD_START_TOOLING = 'docs/integration/staging-food-start-tooling-2026-12-04.json';
const FOOD_START_TOOLING_SHA256 = 'e8e57d83ebe7b8391f243ae565ec46dc22d5ca60472c21c9034b6e77cd10e727';
export const TURN_NOTIFICATION_TOOLING = 'docs/integration/staging-turn-notification-tooling-2026-12-04.json';
const TURN_NOTIFICATION_TOOLING_SHA256 = 'f79c7bab4e863688557837612af01b007725f59fbfe949836525f7753a2966f1';
export const LIVE_PHONE_SYNC_TOOLING = 'docs/integration/staging-live-phone-sync-tooling-2026-12-04.json';
const LIVE_PHONE_SYNC_TOOLING_SHA256 = '32d01d4d864d3ad99b2ceb680fde8ec94518b1840d486f2af5117396be9b1730';
export const CLOUDFLARE_MATCH_TOOLING = 'docs/integration/staging-cloudflare-match-tooling-2026-12-04.json';
const CLOUDFLARE_MATCH_TOOLING_SHA256 = '294f781c13c48b0958e50ce4d83df0eac86d0b090f725493ef2711635d9559e9';
export const ROLE_STORY_TOOLING = 'docs/integration/staging-private-role-stories-tooling-2026-12-04.json';
const ROLE_STORY_TOOLING_SHA256 = 'fa9bdab8b9df006ca1cc8b55ba6356ac97de67e36310f91d810c5a792d7c97f5';
export const ROLE_STORY_MOBILE_TOOLING = 'docs/integration/private-role-stories-mobile-playback-tooling.json';
const ROLE_STORY_MOBILE_TOOLING_SHA256 = 'b8a5d6691edc97ef5b797d99d40467a2bfa67c197105e10add7c64e0e21e9e07';
export const ROLE_TITLE_FIT_TOOLING = 'docs/integration/private-role-title-fit-tooling-2026-12-05.json';
const ROLE_TITLE_FIT_TOOLING_SHA256 = '3500385c8a8bab7e6321cd9672cee3ad192d124e9bfae4989e074cd59b5b6877';
export const BOARDING_DUSK_TOOLING = 'docs/integration/boarding-at-dusk-tooling.json';
const BOARDING_DUSK_TOOLING_SHA256 = '1ed0d8829b8e83b9b1894ea500b1826ea2e7e7137587a3963bb3639b7686521f';
export const SELECTION_TIMING_TOOLING = 'docs/integration/boarding-dusk-character-selection-20s-tooling-2026-12-05.json';
const SELECTION_TIMING_TOOLING_SHA256 = '7bd8af7a2b3253948cdb26e2f9013ee9df0a656ec420adc4b6300f98b97d1df3';
export const STAGING_PREGAME_TOOLING = 'docs/integration/staging-pregame-release-tooling-2026-12-05.json';
const STAGING_PREGAME_TOOLING_SHA256 = '902236a606ab0d2bb4fb166eabd73a42707103f9f9ebd0a55a334ffaa52917b2';
export const ANIMATION_MUSIC_TOOLING = 'docs/integration/staging-animation-music-tooling-2026-12-05.json';
const ANIMATION_MUSIC_TOOLING_SHA256 = 'df3baca5171c26bfe9fa69f6c3b3c0a1d9913fb7e094f953837308afbadb8a06';
export const CINEMATIC_MUSIC_TOOLING = 'docs/integration/staging-cinematic-music-tooling-2026-12-05.json';
const CINEMATIC_MUSIC_TOOLING_SHA256 = '3615ad333b50e16f4bf08a90e19ee46c2e3cbe0569bfea1568b7f618699b4063';
export const BOARDING_LAST_LIGHT_TOOLING = 'docs/integration/boarding-at-last-light-tooling.json';
const BOARDING_LAST_LIGHT_TOOLING_SHA256 = '455a98b7adb136e0224410cc76b7aee5f168686877a8f7167c948351575841b8';
export const ENTRY_CONNECTION_TOOLING = 'docs/integration/planet-entry-connection-tooling.json';
const ENTRY_CONNECTION_TOOLING_SHA256 = '89327485ec062f2e973c03877c01431396d28a175a5b2b829764d17fe8f61131';
export const MUSIC_CONTINUITY_TOOLING = 'docs/integration/staging-music-continuity-tooling.json';
const MUSIC_CONTINUITY_TOOLING_SHA256 = 'efc5a75d58c58a6f41cff8e7a5c6056a3c7e70115c0b12f17f77e1702ea42180';
export const FOOD_PAINT_TOOLING = 'docs/integration/staging-food-input-paint-tooling.json';
const FOOD_PAINT_TOOLING_SHA256 = 'ce65298461de3a9f3e6ecc1b5fa87d3f5ec5b89f93ffa1539f63476bf482cd9f';
export const CARD_FOOD_TOOLING = 'docs/integration/staging-card-food-actions-tooling.json';
const CARD_FOOD_TOOLING_SHA256 = '6bb6865dc9f345fc45e3ddb89be0438c526eb0ba130caa7b4f764638978108d8';
export const CARD_ACTIONS_COMPONENTS_TOOLING = 'docs/integration/staging-card-actions-components-tooling.json';
const CARD_ACTIONS_COMPONENTS_TOOLING_SHA256 = 'dba5d67bc397475f49a07c550de6c4a343df3ceedd6295ce935c5af044247ff7';
export const CARD_ACTIONS_ADAPTER_TOOLING = 'docs/integration/staging-card-actions-adapter-tooling.json';
const CARD_ACTIONS_ADAPTER_TOOLING_SHA256 = 'dbabf2688f9cc7ed18deabdbe5d73b7837f7e137c28d3620befabecef81f8e0a';
export const PRIVATE_TALK_RETURN_TOOLING = 'docs/integration/staging-private-talk-return-tooling.json';
const PRIVATE_TALK_RETURN_TOOLING_SHA256 = '6417ec2d9d8792b60a99738d4f46b6e9d2f1e101ccaa88495457a2bff9742f99';
export const ROOMS_FOOD_PHONE_TOOLING = 'docs/integration/staging-rooms-food-phone-tooling.json';
const ROOMS_FOOD_PHONE_TOOLING_SHA256 = '2dc921734fd903972f9c098ceb873ef34d0e768e602de314cd2978d7e7f0846b';
export const FOOD_STATION_TOOLING = 'docs/integration/staging-food-station-tooling.json';
const FOOD_STATION_TOOLING_SHA256 = 'a9d8b5d187490971d541a4c572c9f2efb41d0d1b2ccc43f7551a18d2ce5b8b46';
export const FOOD_SEATED_OPENING_TOOLING = 'docs/integration/food-seated-opening-tooling.json';
const FOOD_SEATED_OPENING_TOOLING_SHA256 = 'a61d7ebf3671b68531636ff6f794f40a0daeee2118146ff0a5772056ee57ca5e';
export const PRIVATE_ROLE_FILM_RECOVERY_TOOLING = 'docs/integration/private-role-film-recovery-tooling.json';
const PRIVATE_ROLE_FILM_RECOVERY_TOOLING_SHA256 = '19e40398bf08952a5b9a961b1f64d9e8a5ebff6ee37f60144977bc46fc60beaf';
export const FIXED_ROOMS_TOOLING = 'docs/integration/staging-fixed-rooms-tooling.json';
const FIXED_ROOMS_TOOLING_SHA256 = '4703f5830c8671a9e8ebda4844f4f391dfcacb3ae77b8212792d84bd9677d8b6';
export const CHARACTER_DEADLINE_TOOLING = 'docs/integration/staging-character-deadline-tooling-2026-12-04.json';
const CHARACTER_DEADLINE_TOOLING_SHA256 = 'de21c82b611cf613b94b3fb337c33166666ccdc2de8b24a822d11668983edeb4';
const FOOD_TRANSPORT_TOOLING_SHA256 = '4fcf10472021083d95a06c61708fea70563297320de0e981de8475508903a696';
const MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY_SHA256 = '77ebcb50a57dfa4a24dfdd34222a196e86b9b2c05b7973203e176a59f28a9fe5';
const MATCH_PHONE_CONNECTION_DRAWING_POLICY_SHA256 = '35ac521fc32ed5d26274d7542e4e356039f20dd05ed0f73f4540125e7033b3d2';
const FOOD_INPUT_CONSUMER_DRAWING_POLICY_SHA256 = '44eea8c37156c2747b2303a19b1202108751085a900c0a9843793e76050f44af';
const RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY_SHA256 = '0878da29213d86870ce2aed24fe01ae2ee6aaf9cb4675788ee399feb0da2629a';
const RELEASE_PRESERVATION_DRAWING_POLICY_SHA256 = '47e0fec753a92d9a14776ad2bed4e9c759d727233b78f8f4211b1af2f7311f03';
const FOOD_SOURCE_DRAWING_POLICY_SHA256 = '7dc8fa97ee1f6ce0647dc842b25a7ec43ba149871bb41821d8c2b1836ea73237';
const HOST_ABORT_DRAWING_POLICY_SHA256 = '375018d9eb9bdb7fb745bde516e712f3c5b7160cc07e9b60f2b311c702eb84c4';
const PHONE_UI_PRODUCTION_DRAWING_POLICY_SHA256 = '1ee59db128b1216e8f39e7b4af5893bcb0d01aff3411ae12504859fc0af21039';
const PREGAME_PRODUCTION_DRAWING_POLICY_SHA256 = '1dafdb0d823f8e561cea94660a02f0cb9a049a92527c92d3f51a2f42e662003b';
const PREGAME_DRAWING_POLICY_SHA256 = 'd93469af3e96ddcd35fa41b650ebc6161b34a396dc68a29610c58ce4697fc60e';
const CREW_CONSUMER_DRAWING_POLICY_SHA256 = 'c7ebfa715d1b197c160156c199c8d90c14276f516b96fd99210cc5bb4a3ef9dc';
const CREW_DRAWING_POLICY_SHA256 = 'f2be8f9c702443effefcbb63fff36aab97f4f4d1bff3c9e13246077c95800f25';
const PLANET_DRAWING_POLICY_SHA256 = '0fc219ac5f1f8598a715c1a35140ff18f04cc6593785329b9219cb3d2478d497';
const CANDIDATE_DRAWING_POLICY_SHA256 = '5ef70aa1da1f78b81ca945485b08083aa70856bb9b482df9b3b4e131c23869a0';

// Absence means a historical-only checkout. A present supplement must match the
// independently reviewed bytes; neither malformed data nor changed hashes fall back.
export function readDrawingPolicy(root) {
  let bytes;
  try { bytes = readFileSync(resolve(root, CANDIDATE_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return REVIEWED_DRAWING_PORTS; throw error; }
  if (contentSha256(bytes) !== CANDIDATE_DRAWING_POLICY_SHA256) throw Error('Candidate drawing approval content hash differs');
  const supplement = JSON.parse(bytes);
  if (contentSha256(readFileSync(resolve(root, 'design/tools/lib/reviewed-drawing-ports.json'))) !== supplement.historicalPolicySha256) {
    throw Error('Historical drawing approval content hash differs');
  }
  const policy = { ...REVIEWED_DRAWING_PORTS, requiredFiles: supplement.requiredFiles, abilityProseFiles: supplement.abilityProseFiles };
  for (const key of ['ports', 'metadataFiles', 'buildFiles', 'sourceHashes']) policy[key] = { ...policy[key], ...supplement[key] };
  let planetBytes;
  try { planetBytes = readFileSync(resolve(root, PLANET_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (contentSha256(planetBytes) !== PLANET_DRAWING_POLICY_SHA256) throw Error('Planet drawing approval content hash differs');
  const planet = JSON.parse(planetBytes);
  if (planet.parentApprovalSha256 !== CANDIDATE_DRAWING_POLICY_SHA256) throw Error('Planet drawing parent approval differs');
  for (const key of ['metadataFiles', 'buildFiles']) policy[key] = { ...policy[key], ...planet[key] };
  let crewBytes;
  try { crewBytes = readFileSync(resolve(root, CREW_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (contentSha256(crewBytes) !== CREW_DRAWING_POLICY_SHA256) throw Error('Crew drawing approval content hash differs');
  const crew = JSON.parse(crewBytes);
  if (crew.parentApprovalSha256 !== PLANET_DRAWING_POLICY_SHA256) throw Error('Crew drawing parent approval differs');
  for (const key of ['ports', 'sourceHashes', 'requiredFiles', 'metadataFiles', 'buildFiles']) policy[key] = { ...policy[key], ...crew[key] };
  let consumerBytes;
  try { consumerBytes = readFileSync(resolve(root, CREW_CONSUMER_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (contentSha256(consumerBytes) !== CREW_CONSUMER_DRAWING_POLICY_SHA256) throw Error('Crew consumer drawing approval content hash differs');
  const consumer = JSON.parse(consumerBytes);
  if (consumer.parentApprovalSha256 !== CREW_DRAWING_POLICY_SHA256) throw Error('Crew consumer drawing parent approval differs');
  for (const key of ['buildFiles', 'metadataFiles', 'requiredFiles']) policy[key] = { ...policy[key], ...consumer[key] };
  let pregameBytes;
  try { pregameBytes = readFileSync(resolve(root, PREGAME_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (contentSha256(pregameBytes) !== PREGAME_DRAWING_POLICY_SHA256) throw Error('Pregame drawing approval content hash differs');
  const pregame = JSON.parse(pregameBytes);
  if (pregame.parentApprovalSha256 !== CREW_CONSUMER_DRAWING_POLICY_SHA256) throw Error('Pregame drawing parent approval differs');
  for (const key of ['ports', 'sourceHashes', 'requiredFiles', 'metadataFiles', 'buildFiles']) policy[key] = { ...policy[key], ...pregame[key] };
  let productionStat;
  try { productionStat = lstatSync(resolve(root, PREGAME_PRODUCTION_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (productionStat.isSymbolicLink() || !productionStat.isFile()) throw Error('Pregame production drawing approval must be a regular file');
  const productionBytes = readFileSync(resolve(root, PREGAME_PRODUCTION_DRAWING_POLICY));
  if (contentSha256(productionBytes) !== PREGAME_PRODUCTION_DRAWING_POLICY_SHA256) throw Error('Pregame production drawing approval content hash differs');
  const production = JSON.parse(productionBytes);
  if (production.parentApprovalSha256 !== PREGAME_DRAWING_POLICY_SHA256) throw Error('Pregame production drawing parent differs');
  for (const key of ['requiredFiles', 'metadataFiles', 'buildFiles']) policy[key] = { ...policy[key], ...production[key] };
  policy.productionConsumerApproval = true;
  let phoneStat;
  try { phoneStat = lstatSync(resolve(root, PHONE_UI_PRODUCTION_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (phoneStat.isSymbolicLink() || !phoneStat.isFile()) throw Error('Phone UI drawing approval must be a regular file');
  const phoneBytes = readFileSync(resolve(root, PHONE_UI_PRODUCTION_DRAWING_POLICY));
  if (contentSha256(phoneBytes) !== PHONE_UI_PRODUCTION_DRAWING_POLICY_SHA256) throw Error('Phone UI drawing approval content hash differs');
  const phone = JSON.parse(phoneBytes);
  if (phone.schema !== 'mothership.phone-ui-production-drawing-approval/1' ||
    phone.parentApprovalSha256 !== PREGAME_PRODUCTION_DRAWING_POLICY_SHA256) throw Error('Phone UI drawing parent differs');
  // This native consumer supplement cannot add a drawing port or change source pins.
  for (const key of ['requiredFiles', 'metadataFiles', 'buildFiles']) policy[key] = { ...policy[key], ...phone[key] };
  let abortStat;
  try { abortStat = lstatSync(resolve(root, HOST_ABORT_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (abortStat.isSymbolicLink() || !abortStat.isFile()) throw Error('Host confirmation drawing approval must be a regular file');
  const abortBytes = readFileSync(resolve(root, HOST_ABORT_DRAWING_POLICY));
  if (contentSha256(abortBytes) !== HOST_ABORT_DRAWING_POLICY_SHA256) throw Error('Host confirmation drawing approval content hash differs');
  const abort = JSON.parse(abortBytes);
  if (abort.schema !== 'mothership.host-abort-production-drawing-approval/1' ||
    abort.parentApprovalSha256 !== PHONE_UI_PRODUCTION_DRAWING_POLICY_SHA256)
    throw Error('Host confirmation drawing parent differs');
  // Only exact input hashes are extended. Artwork, ports, styles and metadata stay frozen.
  policy.requiredFiles = { ...policy.requiredFiles, ...abort.requiredFiles };
  let foodStat;
  try { foodStat = lstatSync(resolve(root, FOOD_SOURCE_DRAWING_POLICY)); }
  catch (error) { if (error.code === 'ENOENT') return policy; throw error; }
  if (foodStat.isSymbolicLink() || !foodStat.isFile()) throw Error('Food drawing policy must be a regular file');
  const foodBytes = readFileSync(resolve(root, FOOD_SOURCE_DRAWING_POLICY));
  if (contentSha256(foodBytes) !== FOOD_SOURCE_DRAWING_POLICY_SHA256) throw Error('Food drawing policy content hash differs');
  const food = JSON.parse(foodBytes);
  if (food.schema !== 'mothership.food-source-drawing-policy/1' || food.status !== 'technical-source-registration' ||
    food.parentApprovalSha256 !== HOST_ABORT_DRAWING_POLICY_SHA256) throw Error('Food drawing policy parent differs');
  for (const key of ['ports', 'requiredFiles', 'sourceHashes', 'buildFiles']) policy[key] = { ...policy[key], ...food[key] };
  const toolingLoaded = applyToolingSupplement(root, policy, RELEASE_PRESERVATION_DRAWING_POLICY,
    RELEASE_PRESERVATION_DRAWING_POLICY_SHA256, FOOD_SOURCE_DRAWING_POLICY_SHA256,
    'mothership.release-preservation-tooling-drawing/1');
  const consumerLoaded = applyToolingSupplement(root, policy, RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY,
    RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY_SHA256, RELEASE_PRESERVATION_DRAWING_POLICY_SHA256,
    'mothership.release-preservation-consumer-drawing/1');
  if (consumerLoaded && !toolingLoaded) throw Error('Release preservation consumer drawing parent is missing');
  const foodInputLoaded = applyToolingSupplement(root, policy, FOOD_INPUT_CONSUMER_DRAWING_POLICY,
    FOOD_INPUT_CONSUMER_DRAWING_POLICY_SHA256, RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY_SHA256,
    'mothership.food-input-consumer-drawing/1');
  if (foodInputLoaded && !consumerLoaded) throw Error('Food input consumer drawing parent is missing');
  const connection = applyToolingSupplement(root, policy, MATCH_PHONE_CONNECTION_DRAWING_POLICY,
    MATCH_PHONE_CONNECTION_DRAWING_POLICY_SHA256, FOOD_INPUT_CONSUMER_DRAWING_POLICY_SHA256,
    'mothership.match-phone-connection-drawing/1');
  if (connection) {
    if (!foodInputLoaded) throw Error('Match phone connection drawing parent is missing');
    // The exact hosted adapters may import only the named canonical component sources.
    // The historical drawing ports and their source identities remain independently checked.
    policy.metadataFiles = { ...policy.metadataFiles, ...connection.metadataFiles };
    policy.buildFiles = { ...policy.buildFiles, ...connection.buildFiles };
  }
  const next = applyToolingSupplement(root, policy, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY,
    MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY_SHA256, MATCH_PHONE_CONNECTION_DRAWING_POLICY_SHA256,
    'mothership.match-phone-next-wave-drawing/1');
  if (next) {
    if (!connection) throw Error('Next-wave phone drawing parent is missing');
    policy.metadataFiles = { ...policy.metadataFiles, ...next.metadataFiles };
    // A named successor may update a registered builder's bytes while retaining its full dependency fence.
    for (const [path, digest] of Object.entries(next.buildHashes ?? {})) {
      if (!Object.hasOwn(policy.buildFiles, path) || !/^[a-f0-9]{64}$/.test(digest))
        throw Error('A next-wave drawing builder needs an existing registration and an exact hash');
      policy.buildFiles[path] = {...policy.buildFiles[path], sha256: digest};
    }
  }
  const transport = applyToolingSupplement(root, policy, FOOD_TRANSPORT_TOOLING,
    FOOD_TRANSPORT_TOOLING_SHA256, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY_SHA256, 'mothership.food-transport-tooling/1');
  if (transport && !next) throw Error('Food transport tooling requires its registered match client');
  const hostSeat = applyToolingSupplement(root, policy, HOST_SEAT_TOOLING, HOST_SEAT_TOOLING_SHA256,
    FOOD_TRANSPORT_TOOLING_SHA256, 'mothership.host-seat-tooling/1');
  if (hostSeat) {
    if (!transport) throw Error('Host seat requires the staging Food tooling');
    for (const [path, digest] of Object.entries(hostSeat.metadataHashes)) {
      if (!Object.hasOwn(policy.metadataFiles, path) || !/^[a-f0-9]{64}$/.test(digest))
        throw Error('Host seat requires a registered phone adapter and exact source hash');
      policy.metadataFiles[path] = {...policy.metadataFiles[path], sha256: digest};
    }
  }
  const hostMenu = applyToolingSupplement(root, policy, HOST_MENU_TOOLING, HOST_MENU_TOOLING_SHA256,
    HOST_SEAT_TOOLING_SHA256, 'mothership.host-menu-tooling/1');
  if (hostMenu && !hostSeat) throw Error('Host menu requires the playing host tooling');
  const characterDeadline = applyToolingSupplement(root, policy, CHARACTER_DEADLINE_TOOLING, CHARACTER_DEADLINE_TOOLING_SHA256,
    HOST_MENU_TOOLING_SHA256, 'mothership.character-deadline-tooling/1');
  if (characterDeadline) {
    if (!hostMenu) throw Error('Character deadline requires the playing host menu tooling');
    policy.metadataFiles = {...policy.metadataFiles, ...characterDeadline.metadataFiles};
  }
  const foodStart = applyToolingSupplement(root, policy, FOOD_START_TOOLING, FOOD_START_TOOLING_SHA256,
    CHARACTER_DEADLINE_TOOLING_SHA256, 'mothership.food-start-tooling/1');
  if (foodStart && !characterDeadline) throw Error('Food startup requires the character deadline tooling');
  const turnNotification = applyToolingSupplement(root, policy, TURN_NOTIFICATION_TOOLING, TURN_NOTIFICATION_TOOLING_SHA256,
    FOOD_START_TOOLING_SHA256, 'mothership.turn-notification-tooling/1');
  if (turnNotification && !foodStart) throw Error('Turn notification requires the Food startup tooling');
  const livePhone = applyToolingSupplement(root, policy, LIVE_PHONE_SYNC_TOOLING, LIVE_PHONE_SYNC_TOOLING_SHA256,
    TURN_NOTIFICATION_TOOLING_SHA256, 'mothership.live-phone-sync-tooling/1');
  if (livePhone) {
    const path = 'apps/game/hosted/planet/food-render.mjs';
    const {previousSha256, sha256, sourceCommit, sourceRegistration} = livePhone.foodControlPort;
    if (!turnNotification || policy.ports[path]?.sha256 !== previousSha256 || livePhone.requiredFiles[path] !== sha256)
      throw Error('Food control feedback requires the registered predecessor and the exact successor');
    policy.ports[path] = {...policy.ports[path], sha256, sourceCommit, sourceRegistration};
  }
  const cloudflare = applyToolingSupplement(root, policy, CLOUDFLARE_MATCH_TOOLING, CLOUDFLARE_MATCH_TOOLING_SHA256,
    LIVE_PHONE_SYNC_TOOLING_SHA256, 'mothership.cloudflare-match-tooling/1');
  if (cloudflare && !livePhone) throw Error('Cloudflare matches require the live phone tooling');
  const stories = applyToolingSupplement(root, policy, ROLE_STORY_TOOLING, ROLE_STORY_TOOLING_SHA256,
    CLOUDFLARE_MATCH_TOOLING_SHA256, 'mothership.private-role-stories-tooling/1');
  if (stories) {
    if (!cloudflare) throw Error('Private role stories require the Cloudflare match tooling');
    for (const [path, sha256] of Object.entries(stories.metadataHashes)) {
      if (!Object.hasOwn(policy.metadataFiles, path) || stories.requiredFiles[path] !== sha256)
        throw Error('Private film adapter must have an existing metadata registration and a required hash');
      policy.metadataFiles[path] = {...policy.metadataFiles[path], sha256};
    }
  }
  const mobilePlayback = applyToolingSupplement(root, policy, ROLE_STORY_MOBILE_TOOLING, ROLE_STORY_MOBILE_TOOLING_SHA256,
    ROLE_STORY_TOOLING_SHA256, 'mothership.private-role-stories-mobile-playback/1');
  if (mobilePlayback && !stories) throw Error('Mobile role playback requires the private role stories registration');
  const titleFit = applyToolingSupplement(root, policy, ROLE_TITLE_FIT_TOOLING, ROLE_TITLE_FIT_TOOLING_SHA256,
    ROLE_STORY_MOBILE_TOOLING_SHA256, 'mothership.private-role-title-fit/1');
  if (titleFit && !mobilePlayback) throw Error('Role title correction requires the mobile film player');
  const dusk = applyToolingSupplement(root, policy, BOARDING_DUSK_TOOLING, BOARDING_DUSK_TOOLING_SHA256,
    ROLE_STORY_MOBILE_TOOLING_SHA256, 'mothership.boarding-at-dusk-tooling/1');
  if (dusk) {
    if (!mobilePlayback) throw Error('Boarding at Dusk requires the mobile role playback registration');
    applyHostedBuilder(policy, dusk);
    for (const [path, sha256] of Object.entries(dusk.metadataHashes)) {
      if (!Object.hasOwn(policy.metadataFiles, path) || dusk.requiredFiles[path] !== sha256)
        throw Error('Boarding at Dusk requires an existing phone adapter and its registered hash');
      policy.metadataFiles[path] = {...policy.metadataFiles[path], sha256};
    }
  }
  const timing = applyToolingSupplement(root, policy, SELECTION_TIMING_TOOLING, SELECTION_TIMING_TOOLING_SHA256,
    BOARDING_DUSK_TOOLING_SHA256, 'mothership.boarding-dusk-character-selection-20s-tooling/1');
  if (timing && !dusk) throw Error('Character selection timing requires its parent tooling');
  const stagedPregame = applyToolingSupplement(root, policy, STAGING_PREGAME_TOOLING, STAGING_PREGAME_TOOLING_SHA256,
    SELECTION_TIMING_TOOLING_SHA256, 'mothership.staging-pregame-release-tooling/1');
  if (stagedPregame && (!timing || !titleFit)) throw Error('The staging lobby requires the combined timing, boarding and role title release');
  const music = applyToolingSupplement(root, policy, ANIMATION_MUSIC_TOOLING, ANIMATION_MUSIC_TOOLING_SHA256,
    STAGING_PREGAME_TOOLING_SHA256, 'mothership.staging-animation-music-tooling/1');
  if (music) {
    if (!stagedPregame) throw Error('Animation music requires the cumulative staging release');
    applyAdapterMetadata(policy, music);
    for (const [path, {previousSha256, sha256, sourceCommit, sourceRegistration}] of Object.entries(music.foodPorts)) {
      if (policy.ports[path]?.sha256 !== previousSha256 || music.requiredFiles[path] !== sha256)
        throw Error('Food music controls require their exact registered predecessor and successor');
      policy.ports[path] = {...policy.ports[path], sha256, sourceCommit, sourceRegistration};
    }
  }
  const cues = applyToolingSupplement(root, policy, CINEMATIC_MUSIC_TOOLING, CINEMATIC_MUSIC_TOOLING_SHA256,
    ANIMATION_MUSIC_TOOLING_SHA256, 'mothership.staging-cinematic-music-tooling/1');
  if (cues) {
    if (!music) throw Error('Cinematic music requires its staging audio predecessor');
    applyAdapterMetadata(policy, cues);
  }
  const lastLight = applyToolingSupplement(root, policy, BOARDING_LAST_LIGHT_TOOLING, BOARDING_LAST_LIGHT_TOOLING_SHA256,
    CINEMATIC_MUSIC_TOOLING_SHA256, 'mothership.boarding-at-last-light-tooling/1');
  if (lastLight) {
    if (!cues) throw Error('Boarding at Last Light requires the cinematic music registration');
    applyHostedBuilder(policy, lastLight);
    applyAdapterMetadata(policy, lastLight);
  }
  const entry = applyToolingSupplement(root, policy, ENTRY_CONNECTION_TOOLING, ENTRY_CONNECTION_TOOLING_SHA256,
    BOARDING_LAST_LIGHT_TOOLING_SHA256, 'mothership.planet-entry-connection-tooling/1');
  if (entry) {
    if (!lastLight) throw Error('The entry screen requires the Last Light release');
    applyHostedBuilder(policy, entry);
    applyAdapterMetadata(policy, entry);
    const main = 'apps/game/hosted/planet/main.mjs';
    const sha256 = entry.requiredFiles[main];
    if (!/^[a-f0-9]{64}$/.test(sha256) || Object.hasOwn(policy.metadataFiles, main))
      throw Error('The entry module requires its own registered hash');
    policy.metadataFiles[main] = {sha256, permittedLiterals: [
      '../../../../design/phone-ui/components/entry-connection/entry-connection.mjs',
    ]};
  }
  const continuity = applyToolingSupplement(root, policy, MUSIC_CONTINUITY_TOOLING, MUSIC_CONTINUITY_TOOLING_SHA256,
    ENTRY_CONNECTION_TOOLING_SHA256, 'mothership.staging-music-continuity-tooling/1');
  if (continuity) {
    if (!entry) throw Error('Continuous playback requires the silent entry screen tooling');
    applyAdapterMetadata(policy, continuity);
  }
  const foodPaint = applyToolingSupplement(root, policy, FOOD_PAINT_TOOLING, FOOD_PAINT_TOOLING_SHA256,
    MUSIC_CONTINUITY_TOOLING_SHA256, 'mothership.staging-food-input-paint-tooling/1');
  if (foodPaint) {
    if (!continuity) throw Error('Food input and painting require the current staging audio tooling');
    for (const [path, {previousSha256, sha256}] of Object.entries(foodPaint.foodPorts)) {
      const prior = policy.ports[path];
      if ((prior?.sha256 ?? null) !== previousSha256 || foodPaint.requiredFiles[path] !== sha256)
        throw Error('Food painting requires each exact registered predecessor and successor');
      policy.ports[path] = {...prior, sha256, sourceCommit: foodPaint.runtimeSource,
        sourceRegistration: 'docs/integration/staging-food-input-paint-source.json', permittedLiterals: prior?.permittedLiterals ?? []};
    }
  }
  const cardFood = applyToolingSupplement(root, policy, CARD_FOOD_TOOLING, CARD_FOOD_TOOLING_SHA256,
    FOOD_PAINT_TOOLING_SHA256, 'mothership.staging-card-food-actions-tooling/1');
  if (cardFood) {
    if (!foodPaint) throw Error('Card and Food Task navigation require the staging Food input tooling');
    applyAdapterMetadata(policy, cardFood);
    for (const [path, {previousSha256, sha256}] of Object.entries(cardFood.foodPorts)) {
      const prior = policy.ports[path];
      if (!prior || prior.sha256 !== previousSha256 || cardFood.requiredFiles[path] !== sha256)
        throw Error('Food Task navigation requires its registered Food port predecessor');
      policy.ports[path] = {...prior, sha256, sourceCommit:cardFood.runtimeSource,
        sourceRegistration:'docs/integration/staging-card-food-actions-source.json'};
    }
  }
  const cardActions = applyToolingSupplement(root, policy, CARD_ACTIONS_COMPONENTS_TOOLING, CARD_ACTIONS_COMPONENTS_TOOLING_SHA256,
    CARD_FOOD_TOOLING_SHA256, 'mothership.staging-card-actions-components-tooling/1');
  if (cardActions && !cardFood) throw Error('The reviewed Card and Actions components require the registered Card and Food navigation');
  const cardAdapter = applyToolingSupplement(root, policy, CARD_ACTIONS_ADAPTER_TOOLING, CARD_ACTIONS_ADAPTER_TOOLING_SHA256,
    CARD_ACTIONS_COMPONENTS_TOOLING_SHA256, 'mothership.staging-card-actions-adapter-tooling/1');
  if (cardAdapter) {
    if (!cardActions) throw Error('The integrated Card and Actions adapter requires the reviewed components');
    applyAdapterMetadata(policy, cardAdapter);
  }
  const talkReturn = applyToolingSupplement(root, policy, PRIVATE_TALK_RETURN_TOOLING, PRIVATE_TALK_RETURN_TOOLING_SHA256,
    CARD_ACTIONS_ADAPTER_TOOLING_SHA256, 'mothership.staging-private-talk-return-tooling/1');
  if (talkReturn) {
    if (!cardAdapter) throw Error('Private Talk return requires the integrated Card and Actions adapter tooling');
    applyAdapterMetadata(policy, talkReturn);
  }
  const stagedPhone = applyToolingSupplement(root, policy, ROOMS_FOOD_PHONE_TOOLING, ROOMS_FOOD_PHONE_TOOLING_SHA256,
    PRIVATE_TALK_RETURN_TOOLING_SHA256, 'mothership.staging-rooms-food-phone-tooling/1');
  if (stagedPhone) {
    if (!talkReturn) throw Error('Rooms A and B and the Food Task require the reviewed Private Talk phone tooling');
    applyReviewedPhoneAdapters(policy, stagedPhone, 'docs/integration/staging-rooms-food-phone-source.json');
  }
  const foodStation = applyToolingSupplement(root, policy, FOOD_STATION_TOOLING, FOOD_STATION_TOOLING_SHA256,
    ROOMS_FOOD_PHONE_TOOLING_SHA256, 'mothership.staging-food-station-tooling/1');
  if (foodStation) {
    if (!stagedPhone) throw Error('The Food station requires the registered Rooms and Food tooling');
    verifyArchivedTooling(foodStation, stagedPhone.requiredFiles);
    applyReviewedPhoneAdapters(policy, foodStation, 'docs/integration/staging-food-station-source.json');
  }
  const originalStationFiles = policy.requiredFiles;
  const seatedOpening = applyToolingSupplement(root, policy, FOOD_SEATED_OPENING_TOOLING, FOOD_SEATED_OPENING_TOOLING_SHA256,
    FOOD_STATION_TOOLING_SHA256, 'mothership.food-seated-opening-tooling/1');
  if (seatedOpening) {
    if (!foodStation) throw Error('The seated Food opening requires the original station tooling');
    verifyArchivedTooling(seatedOpening, originalStationFiles);
    applyReviewedPhoneAdapters(policy, seatedOpening, 'docs/integration/food-seated-opening-source.json');
  }
  const openingFiles = policy.requiredFiles;
  const roleRecovery = applyToolingSupplement(root, policy, PRIVATE_ROLE_FILM_RECOVERY_TOOLING, PRIVATE_ROLE_FILM_RECOVERY_TOOLING_SHA256,
    FOOD_SEATED_OPENING_TOOLING_SHA256, 'mothership.private-role-film-recovery-tooling/1');
  if (roleRecovery) {
    if (!seatedOpening) throw Error('Role film recovery requires the seated Food opening tooling');
    verifyArchivedTooling(roleRecovery, openingFiles);
    applyReviewedPhoneAdapters(policy, roleRecovery, 'docs/integration/private-role-film-recovery-source.json');
  }
  const priorRoomFiles = policy.requiredFiles;
  const fixedRooms = applyToolingSupplement(root, policy, FIXED_ROOMS_TOOLING, FIXED_ROOMS_TOOLING_SHA256,
    PRIVATE_ROLE_FILM_RECOVERY_TOOLING_SHA256, 'mothership.staging-fixed-rooms-tooling/1');
  if (fixedRooms) {
    if (!roleRecovery) throw Error('Fixed rooms require the private role film recovery tooling');
    verifyArchivedTooling(fixedRooms, priorRoomFiles);
    applyReviewedPhoneAdapters(policy, fixedRooms, 'docs/integration/staging-fixed-rooms-source.json');
  }
  return policy;
}

function verifyArchivedTooling(record, priorFiles) {
  for (const [path, previous] of Object.entries(record.integrityPredecessors)) {
    if (previous.sha256 !== priorFiles[path] ||
        previous.path !== 'docs/integration/match-phone-predecessors/' + previous.sha256 ||
        record.requiredFiles[previous.path] !== previous.sha256)
      throw Error('The Food station requires the exact archived tooling input: ' + path);
  }
}

function applyReviewedPhoneAdapters(policy, record, sourceRegistration) {
  if (record.hostedBuilderUpdated) applyHostedBuilder(policy, record);
  for (const [area, entries] of [['ports', record.ports], ['metadataFiles', record.metadata]]) {
    for (const [path, change] of Object.entries(entries)) {
      const previous = policy[area][path];
      if ((previous?.sha256 ?? null) !== change.previousSha256 || record.requiredFiles[path] !== change.sha256)
        throw Error('The staging phone adapter differs from its registered predecessor or successor: ' + path);
      const imports = change.imports ?? [];
      for (const specifier of imports) {
        const target = posix.normalize(posix.join(posix.dirname(path), specifier));
        if (!specifier.startsWith('.') || !target.startsWith('design/phone-ui/components/') || !record.requiredFiles[target])
          throw Error('The staging phone must reference an exact registered component: ' + path);
      }
      policy[area][path] = {...previous, sha256: change.sha256,
        permittedLiterals: [...new Set([...(previous?.permittedLiterals ?? []), ...imports])],
        ...(area === 'ports' ? {sourceCommit: record.runtimeSource, sourceRegistration} : {})};
    }
  }
}

function applyHostedBuilder(policy, record) {
  const builder = 'apps/game/hosted/vite.config.mjs';
  const sha256 = record.requiredFiles[builder];
  if (!Object.hasOwn(policy.buildFiles, builder) || !/^[a-f0-9]{64}$/.test(sha256))
    throw Error('The hosted builder requires its registered hash');
  policy.buildFiles[builder] = {...policy.buildFiles[builder], sha256};
}

function applyAdapterMetadata(policy, record) {
  for (const [path, sha256] of Object.entries(record.metadataHashes)) {
    if (!Object.hasOwn(policy.metadataFiles, path) || record.requiredFiles[path] !== sha256)
      throw Error('Playback requires the registered adapter and its approved hash');
    policy.metadataFiles[path] = {...policy.metadataFiles[path], sha256};
  }
}

// Tooling follow-ups retain every historical art/port/style pin. Only exact
// required inputs and named build dependencies can change in this supplement.
function applyToolingSupplement(root, policy, path, expected, parent, schema) {
  let stat;
  try { stat = lstatSync(resolve(root, path)); }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  if (stat.isSymbolicLink() || !stat.isFile()) throw Error('Release preservation drawing approval must be a regular file');
  const bytes = readFileSync(resolve(root, path));
  if (contentSha256(bytes) !== expected) throw Error('Release preservation drawing approval content hash differs');
  const supplement = JSON.parse(bytes);
  if (supplement.schema !== schema || supplement.status !== 'technical-source-registration' ||
    supplement.parentApprovalSha256 !== parent) throw Error('Release preservation drawing parent differs');
  policy.requiredFiles = { ...policy.requiredFiles, ...supplement.requiredFiles, [path]: expected };
  for (const [buildPath, assetHashes] of Object.entries(supplement.buildAssetHashes ?? {})) {
    const build = policy.buildFiles[buildPath];
    if (!build) throw Error('Release preservation cannot add a build adapter');
    policy.buildFiles[buildPath] = { ...build, assetHashes: { ...build.assetHashes, ...assetHashes } };
  }
  return supplement;
}
const DRAWING_DIRECTORIES = ['apps/game/hosted/scene-drawing/', 'apps/game/hosted/board-v2-drawing/', 'apps/game/hosted/crew-drawing/', 'apps/game/hosted/pregame-films/'];
const isFoodDrawingPath = path => /^apps\/game\/hosted\/planet\/food(?:-|\.)/.test(path);
const DIRECTORIES = ['apps/game/src', 'apps/game/hosted', 'packages/presentation/src'];

function normalize(value) {
  for (let i = 0; i < 2; i++) { try { value = decodeURIComponent(value); } catch { break; } }
  return value.replaceAll('\\', '/').replace(/\/+/g, '/').toLowerCase();
}
const prototypeLocation = value => /(?:^|\/)(?:board-motion|phone-feedback|phone-kit|board-v2)(?:\/|$)/.test(normalize(value))
  || /(?:^|\/)design\/(?:pregame-films|food-supply|phone-ui)(?:\/|$)/.test(normalize(value));
function staticString(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isParenthesizedExpression(node)) return staticString(node.expression);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = staticString(node.left), right = staticString(node.right);
    return left !== null && right !== null ? left + right : null;
  }
  if (ts.isTemplateExpression(node)) {
    let value = node.head.text;
    for (const span of node.templateSpans) {
      const part = staticString(span.expression);
      if (part === null) return null;
      value += part + span.literal.text;
    }
    return value;
  }
  return null;
}

/** Includes imports, URLs, fetches and stored path references; never executes a module. */
function staticReferences(path, content, location, nonJsPattern) {
  const references = new Set();
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.JS);
  const visit = node => {
    const value = staticString(node);
    if (value !== null && location(value)) references.add(value);
    ts.forEachChild(node, visit);
  };
  visit(source);
  // Non-JavaScript resources still cannot name the prototype. JS comments in an
  // exact port are historical prose, not imports; unknown prose remains refused below.
  if (!/\.[cm]?[jt]sx?$/.test(path)) {
    for (const match of content.matchAll(nonJsPattern)) references.add(match[0]);
  }
  return [...references];
}

export function prototypeReferences(path, content) {
  return staticReferences(path, content, prototypeLocation, /(?:(?:design[\\/])?(?:board-motion|phone-feedback|phone-kit|board-v2)|design[\\/](?:pregame-films|food-supply|phone-ui))[\\/][\w./%\\-]*/gi);
}
export function abilityPrototypeReferences(path, content) {
  return staticReferences(path, content, value => /(?:^|\/)design\/abilities(?:\/|$)/.test(normalize(value)), /design[\\/]abilities[\\/][\w./%\\-]*/gi);
}
export function reviewedAbilityProse(policy, path, content) {
  const named = path === 'apps/game/hosted/board-v2-drawing/lighting.mjs' || policy.abilityProseFiles?.includes(path);
  return Boolean(named && policy.ports[path]?.sha256 === contentSha256(content) && abilityPrototypeReferences(path, content).length === 0);
}

export async function productionDrawingProblems(root) {
  root = resolve(root);
  const problems = [], files = [];
  let policy, acceptsCandidate = () => false, acceptsProduction = () => false;
  try {
    policy = readDrawingPolicy(root);
    if (policy.productionConsumerApproval) {
      const { readPregameProductionConsumerApproval, acceptsPregameProductionFile } = await import('../../../scripts/pregame-consumer-approval.mjs');
      const production = readPregameProductionConsumerApproval(root);
      if (!production) throw Error('Required production consumer approval is missing');
      acceptsProduction = (path, expected, actual) => acceptsPregameProductionFile(production, path, expected, actual);
    }
    if (process.env.MOTHERSHIP_PREGAME_CONSUMER_REVIEW === '1') {
      const { readPregameConsumerCandidate, acceptsPregameCandidateFile } = await import('../../../scripts/pregame-consumer-candidate.mjs');
      const candidate = readPregameConsumerCandidate(root);
      acceptsCandidate = (path, expected, actual) => acceptsPregameCandidateFile(candidate, path, expected, actual);
    }
  } catch (error) { return [error.message]; }
  const acceptedHash = (path, expected, actual) => expected === actual || acceptsProduction(path, expected, actual) || acceptsCandidate(path, expected, actual);
  const read = path => readFile(resolve(root, path));
  for (const [path, expected] of Object.entries(policy.requiredFiles ?? {})) {
    const bytes = await read(path).catch(() => null);
    if (bytes === null || !acceptedHash(path, expected, contentSha256(bytes))) problems.push(`${path}: required candidate drawing input differs`);
  }
  for (const directory of DIRECTORIES) {
    const entries = await readdir(resolve(root, directory), { withFileTypes: true, recursive: true }).catch(() => []);
    for (const entry of entries) {
      const path = `${entry.parentPath ?? entry.path}/${entry.name}`.replace(`${root}/`, '');
      if (entry.isSymbolicLink() && (isFoodDrawingPath(path) || DRAWING_DIRECTORIES.some(directory => path === directory.slice(0, -1) || path.startsWith(directory))))
        problems.push(`${path}: symlink in the adopted drawing ports`);
      if (entry.isFile()) files.push(path);
    }
  }
  let usesDrawingPorts = false;
  for (const path of files.sort()) {
    const bytes = await read(path), content = bytes.toString('utf8'), hash = contentSha256(bytes);
    const port = policy.ports[path], style = policy.styles[path], build = policy.buildFiles[path], metadata = policy.metadataFiles?.[path];
    const reviewedPort = port?.sha256 === hash, reviewedStyle = style?.sha256 === hash, reviewedBuild = build?.sha256 === hash;
    const reviewedMetadata = metadata && acceptedHash(path, metadata.sha256, hash);
    const drawingPath = isFoodDrawingPath(path) || DRAWING_DIRECTORIES.some(directory => path.startsWith(directory));
    if (drawingPath) {
      usesDrawingPorts = true;
      if (!port) problems.push(`${path}: unreviewed file in the adopted drawing ports`);
      else if (!reviewedPort) problems.push(`${path}: reviewed drawing port content hash differs`);
    }
    if (port && !drawingPath && !reviewedPort) problems.push(`${path}: reviewed drawing port content hash differs`);
    if (style && !reviewedStyle) problems.push(`${path}: reviewed drawing stylesheet content hash differs`);
    if (metadata && !reviewedMetadata) problems.push(`${path}: reviewed native metadata file content hash differs`);
    if (build && !reviewedBuild) problems.push(`${path}: reviewed build adapter content hash differs`);
    if (reviewedStyle) {
      const source = await read(style.source).catch(() => null);
      if (source === null || contentSha256(source) !== style.sourceSha256) problems.push(`${path}: corrected stylesheet source hash differs from ${style.sourceCommit}`);
    }
    if (reviewedBuild) {
      for (const [asset, expected] of Object.entries(build.assetHashes)) {
        const actual = await read(asset).catch(() => null);
        if (actual === null || contentSha256(actual) !== expected) problems.push(`${path}: reviewed build asset input differs: ${asset}`);
      }
    }
    // These are exact literal values at exact reviewed file hashes. Moving the
    // file or changing even one byte loses the exception. They permit native
    // data attributes and retained explanatory text, never arbitrary paths.
    const permitted = new Set([
      ...(reviewedBuild ? build.permittedLiterals : []),
      ...(reviewedPort ? port.permittedLiterals ?? [] : []),
      ...(reviewedMetadata ? metadata.permittedLiterals : []),
    ].map(normalize));
    const forbidden = prototypeReferences(path, content).filter(value => !permitted.has(normalize(value)));
    if (forbidden.length || (content.toLowerCase().includes('board-motion') && !reviewedPort && !reviewedStyle && !reviewedBuild)) {
      const family = forbidden.map(value => normalize(value).match(/(?:^|\/)(phone-feedback|phone-kit|board-v2|board-motion|pregame-films)(?:\/|$)/)?.[1]).find(Boolean) ?? 'board-motion';
      problems.push(`${path}: production code refers to the ${family} prototype`);
    }
    if ((content.includes('design/abilities') || abilityPrototypeReferences(path, content).length)
      && !reviewedAbilityProse(policy, path, content)) problems.push(`${path}: production code refers to the ability-art prototype`);
  }
  if (usesDrawingPorts) {
    for (const [source, expected] of Object.entries(policy.sourceHashes)) {
      const actual = await read(source).catch(() => null);
      if (actual === null || contentSha256(actual) !== expected) problems.push(`${source}: frozen drawing source hash differs from ${policy.sourceCommit}`);
    }
  }
  return problems;
}
