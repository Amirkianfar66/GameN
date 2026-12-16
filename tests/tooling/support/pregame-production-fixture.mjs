import {cpSync, existsSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {PREGAME_PRODUCTION_DRAWING_POLICY, PHONE_UI_PRODUCTION_DRAWING_POLICY, HOST_ABORT_DRAWING_POLICY, FOOD_SOURCE_DRAWING_POLICY,
  RELEASE_PRESERVATION_DRAWING_POLICY, RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY,
  FOOD_INPUT_CONSUMER_DRAWING_POLICY, MATCH_PHONE_CONNECTION_DRAWING_POLICY, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY,
  FOOD_TRANSPORT_TOOLING, HOST_SEAT_TOOLING, HOST_MENU_TOOLING, CHARACTER_DEADLINE_TOOLING, FOOD_START_TOOLING,
  TURN_NOTIFICATION_TOOLING, LIVE_PHONE_SYNC_TOOLING, CLOUDFLARE_MATCH_TOOLING, ROLE_STORY_TOOLING,
  ROLE_STORY_MOBILE_TOOLING, ROLE_TITLE_FIT_TOOLING, BOARDING_DUSK_TOOLING, SELECTION_TIMING_TOOLING, STAGING_PREGAME_TOOLING, ANIMATION_MUSIC_TOOLING, CINEMATIC_MUSIC_TOOLING, BOARDING_LAST_LIGHT_TOOLING, ENTRY_CONNECTION_TOOLING, MUSIC_CONTINUITY_TOOLING, FOOD_PAINT_TOOLING, CARD_FOOD_TOOLING, CARD_ACTIONS_COMPONENTS_TOOLING, CARD_ACTIONS_ADAPTER_TOOLING, PRIVATE_TALK_RETURN_TOOLING, ROOMS_FOOD_PHONE_TOOLING, FOOD_STATION_TOOLING, FOOD_SEATED_OPENING_TOOLING, FIXED_ROOMS_TOOLING, PRIVATE_ROLE_FILM_RECOVERY_TOOLING} from '../../../design/tools/lib/drawing-port-fence.mjs';
import {PREGAME_PRODUCTION_CONSUMER_APPROVAL, readPregameConsumerApproval} from '../../../scripts/pregame-consumer-approval.mjs';
import {PHONE_UI_CONSUMER_APPROVAL, readPhoneUiConsumerApproval, HOST_ABORT_CONSUMER_APPROVAL,
  readHostAbortConsumerApproval} from '../../../scripts/phone-ui-consumer-approval.mjs';
import {FOOD_CONSUMER_SOURCE, readFoodConsumerSource, MATCH_PHONE_CONNECTION_SOURCE, readMatchPhoneConnectionSource} from '../../../scripts/food-consumer-source.mjs';
import {FOOD_TRANSPORT_SOURCE, HOST_SEAT_SOURCE, HOST_MENU_SOURCE, CHARACTER_DEADLINE_SOURCE, FOOD_START_SOURCE, TURN_NOTIFICATION_SOURCE, LIVE_PHONE_SYNC_SOURCE, CLOUDFLARE_MATCH_SOURCE, ROLE_STORY_SOURCE, BOARDING_DUSK_SOURCE, SELECTION_TIMING_SOURCE, STAGING_PREGAME_SOURCE, ANIMATION_MUSIC_SOURCE, CINEMATIC_MUSIC_SOURCE, BOARDING_LAST_LIGHT_SOURCE, ENTRY_CONNECTION_SOURCE, MUSIC_CONTINUITY_SOURCE, FOOD_PAINT_SOURCE, CARD_FOOD_SOURCE, CARD_ACTIONS_COMPONENTS_SOURCE, CARD_ACTIONS_ADAPTER_SOURCE, PRIVATE_TALK_RETURN_SOURCE, ROOMS_FOOD_PHONE_SOURCE, FOOD_STATION_SOURCE, FOOD_SEATED_OPENING_SOURCE, FIXED_ROOMS_SOURCE, PRIVATE_ROLE_FILM_RECOVERY_SOURCE, STEP1_MATCH_PHONE_CONNECTION_SOURCE} from '../../../scripts/match-phone-connection-source.mjs';
import {RELEASE_PRESERVATION_APPROVAL, readReleasePreservationApproval} from '../../../scripts/release-preservation-consumer.mjs';
import {FOOD_INPUT_CONSUMER_APPROVAL, readFoodInputConsumerApproval} from '../../../scripts/food-input-consumer-approval.mjs';

const matchPhoneToolingRegistrations = [
  FOOD_TRANSPORT_TOOLING, HOST_SEAT_TOOLING, HOST_MENU_TOOLING, CHARACTER_DEADLINE_TOOLING,
  FOOD_START_TOOLING, TURN_NOTIFICATION_TOOLING, LIVE_PHONE_SYNC_TOOLING, CLOUDFLARE_MATCH_TOOLING,
  ROLE_STORY_TOOLING, ROLE_STORY_MOBILE_TOOLING, ROLE_TITLE_FIT_TOOLING, BOARDING_DUSK_TOOLING, SELECTION_TIMING_TOOLING, STAGING_PREGAME_TOOLING, ANIMATION_MUSIC_TOOLING, CINEMATIC_MUSIC_TOOLING, BOARDING_LAST_LIGHT_TOOLING,
  ENTRY_CONNECTION_TOOLING, MUSIC_CONTINUITY_TOOLING, FOOD_PAINT_TOOLING, CARD_FOOD_TOOLING, CARD_ACTIONS_COMPONENTS_TOOLING, CARD_ACTIONS_ADAPTER_TOOLING, PRIVATE_TALK_RETURN_TOOLING, ROOMS_FOOD_PHONE_TOOLING, FOOD_STATION_TOOLING, FOOD_SEATED_OPENING_TOOLING, FIXED_ROOMS_TOOLING, PRIVATE_ROLE_FILM_RECOVERY_TOOLING,
];

/** Copy only actual verified adoption evidence. An absent record creates no acceptance. */
export function pregameProductionFixturePaths(root) {
  const paths = new Set();
  if (existsSync(join(root, PREGAME_PRODUCTION_DRAWING_POLICY))) paths.add(PREGAME_PRODUCTION_DRAWING_POLICY);
  const approval = readPregameConsumerApproval(root);
  if (approval === null) return paths;
  for (const path of [PREGAME_PRODUCTION_CONSUMER_APPROVAL, approval.candidate.path,
    approval.artManifest.path, approval.existingConsumerApproval.path]) paths.add(path);
  for (const [path, entry] of Object.entries(approval.files)) {
    paths.add(path); paths.add(entry.candidateBlob);
    for (const digest of entry.acceptedPreviousHashes) paths.add(`design/releases/historical-blobs/${digest}`);
  }
  for (const reference of [...approval.captureEvidence.reports, ...approval.captureEvidence.files,
    approval.captureEvidence.acceptance]) paths.add(reference.path);
  const phone = readPhoneUiConsumerApproval(root);
  if (phone) {
    paths.add(PHONE_UI_CONSUMER_APPROVAL);
    if (existsSync(join(root, PHONE_UI_PRODUCTION_DRAWING_POLICY))) paths.add(PHONE_UI_PRODUCTION_DRAWING_POLICY);
    for (const [path, entry] of Object.entries(phone.files)) {
      paths.add(path); paths.add(entry.candidateBlob);
      for (const digest of entry.acceptedPreviousHashes) paths.add(`design/releases/historical-blobs/${digest}`);
    }
    for (const reference of [...phone.captureEvidence.reports, ...phone.captureEvidence.files,
      phone.captureEvidence.acceptance]) paths.add(reference.path);
  }
  const abort = readHostAbortConsumerApproval(root);
  if (abort) {
    paths.add(HOST_ABORT_CONSUMER_APPROVAL); paths.add(abort.file.candidateBlob);
    for (const reference of abort.evidence) paths.add(reference.path);
    if (existsSync(join(root, HOST_ABORT_DRAWING_POLICY))) paths.add(HOST_ABORT_DRAWING_POLICY);
  }
  const food = readFoodConsumerSource(root);
  if (food) {
    paths.add(FOOD_CONSUMER_SOURCE); paths.add(FOOD_SOURCE_DRAWING_POLICY);
    for (const reference of [food.parentApproval, food.baseArt, food.closure, food.staticArt]) paths.add(reference.path);
    for (const [path, entry] of Object.entries(food.files)) {
      paths.add(path); paths.add(entry.candidateBlob);
      for (const digest of entry.acceptedPreviousHashes) paths.add(`design/releases/historical-blobs/${digest}`);
    }
    for (const path of Object.keys(food.sourcePins)) paths.add(path);
    for (const digest of Object.values(food.predecessorTooling)) paths.add(`design/releases/historical-blobs/${digest}`);
    const art = JSON.parse(readFileSync(join(root, food.staticArt.path)));
    for (const path of Object.keys(art.inputs)) paths.add(path);
    for (const asset of art.assets) paths.add(asset.source);
  }
  const preservation = readReleasePreservationApproval(root);
  if (preservation) {
    paths.add(RELEASE_PRESERVATION_APPROVAL);
    for (const path of Object.keys(preservation.files)) paths.add(path);
    for (const reference of [...preservation.parents, ...preservation.dependencies, preservation.designerAcceptance,
      preservation.captureReport, ...preservation.captures,
      ...Object.values(preservation.files).flatMap(entry => entry.predecessors)]) paths.add(reference.path);
  }
  const input = readFoodInputConsumerApproval(root);
  if (input) {
    paths.add(FOOD_INPUT_CONSUMER_APPROVAL);
    paths.add(FOOD_INPUT_CONSUMER_DRAWING_POLICY);
    const tooling = JSON.parse(readFileSync(join(root, FOOD_INPUT_CONSUMER_DRAWING_POLICY)));
    for (const path of Object.keys(tooling.requiredFiles)) paths.add(path);
    for (const path of Object.keys(input.files)) paths.add(path);
    for (const reference of [...input.parents, input.designerAcceptance, input.captureReport,
      ...input.captures, ...Object.values(input.files).flatMap(entry => entry.predecessors)]) paths.add(reference.path);
  }
  const connection = readMatchPhoneConnectionSource(root);
  if (connection) {
    paths.add(STEP1_MATCH_PHONE_CONNECTION_SOURCE);
    paths.add(MATCH_PHONE_CONNECTION_DRAWING_POLICY);
    if (connection.parentRegistration) {
      paths.add(MATCH_PHONE_CONNECTION_SOURCE);
      paths.add(MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY);
      for (const registration of matchPhoneToolingRegistrations) {
        if (!existsSync(join(root, registration))) continue;
        paths.add(registration);
        const tooling = JSON.parse(readFileSync(join(root, registration)));
        for (const path of Object.keys(tooling.requiredFiles)) paths.add(path);
      }
      const next = JSON.parse(readFileSync(join(root, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY)));
      for (const path of Object.keys(next.requiredFiles)) paths.add(path);
    }
    const policy = JSON.parse(readFileSync(join(root, MATCH_PHONE_CONNECTION_DRAWING_POLICY)));
    for (const path of [...Object.keys(connection.inputs), ...Object.keys(connection.evidence),
      ...Object.keys(policy.requiredFiles)]) paths.add(path);
    for (const [path, entry] of Object.entries(connection.files)) {
      paths.add(path);
      for (const prior of [entry.previous, ...entry.earlier]) paths.add(prior.path);
    }
  }
  return paths;
}

export function restoreBeforeMatchPhoneConnectionFixture(root, destination) {
  const connection = readMatchPhoneConnectionSource(root);
  if (!connection) return;
  const policy = JSON.parse(readFileSync(join(root, MATCH_PHONE_CONNECTION_DRAWING_POLICY)));
  const restore = (path, blob) => {
    mkdirSync(dirname(join(destination, path)), {recursive: true});
    cpSync(join(root, blob), join(destination, path));
  };
  const step1 = JSON.parse(readFileSync(join(root, STEP1_MATCH_PHONE_CONNECTION_SOURCE)));
  if (connection.parentRegistration) {
    for (const source of [FIXED_ROOMS_SOURCE, PRIVATE_ROLE_FILM_RECOVERY_SOURCE, FOOD_SEATED_OPENING_SOURCE, FOOD_STATION_SOURCE, ROOMS_FOOD_PHONE_SOURCE, PRIVATE_TALK_RETURN_SOURCE, CARD_ACTIONS_ADAPTER_SOURCE, CARD_ACTIONS_COMPONENTS_SOURCE, CARD_FOOD_SOURCE, FOOD_PAINT_SOURCE, MUSIC_CONTINUITY_SOURCE, ENTRY_CONNECTION_SOURCE, BOARDING_LAST_LIGHT_SOURCE, CINEMATIC_MUSIC_SOURCE, ANIMATION_MUSIC_SOURCE, STAGING_PREGAME_SOURCE, SELECTION_TIMING_SOURCE, BOARDING_DUSK_SOURCE, ROLE_STORY_SOURCE, CLOUDFLARE_MATCH_SOURCE, LIVE_PHONE_SYNC_SOURCE, TURN_NOTIFICATION_SOURCE, FOOD_START_SOURCE, CHARACTER_DEADLINE_SOURCE, HOST_MENU_SOURCE, HOST_SEAT_SOURCE, FOOD_TRANSPORT_SOURCE]) {
      if (!existsSync(join(root, source))) continue;
      const transport = JSON.parse(readFileSync(join(root, source)));
      for (const [path, entry] of Object.entries({...transport.files, ...transport.inputs, ...transport.evidenceSuccessors})) {
        restore(path, entry.previous.path);
      }
      for (const path of Object.keys(transport.newInputs ?? {})) {
        rmSync(join(destination, path), {force: true});
      }
      rmSync(join(destination, source), {force: true});
    }
    const lobby = JSON.parse(readFileSync(join(root, MATCH_PHONE_CONNECTION_SOURCE)));
    const next = JSON.parse(readFileSync(join(root, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY)));
    for (const [path, entry] of Object.entries(lobby.files)) {
      if (!Object.hasOwn(step1.files, path)) restore(path, entry.previous.path);
    }
    for (const [path, entry] of Object.entries(next.predecessorTooling)) restore(path, entry.blob);
    for (const path of Object.keys(next.metadataFiles)) {
      if (!Object.hasOwn(policy.metadataFiles, path) && !Object.hasOwn(lobby.files, path)) {
        rmSync(join(destination, path), {force: true});
      }
    }
    for (const path of [MATCH_PHONE_CONNECTION_SOURCE, MATCH_PHONE_NEXT_WAVE_DRAWING_POLICY, ...matchPhoneToolingRegistrations]) {
      rmSync(join(destination, path), {force: true});
    }
  }
  for (const path of [STEP1_MATCH_PHONE_CONNECTION_SOURCE, MATCH_PHONE_CONNECTION_DRAWING_POLICY]) {
    rmSync(join(destination, path), {force: true});
  }
  for (const [path, entry] of Object.entries(step1.files)) restore(path, entry.previous.path);
  for (const [path, entry] of Object.entries(policy.predecessorTooling)) restore(path, entry.blob);
  for (const path of Object.keys(policy.metadataFiles)) {
    if (!Object.hasOwn(step1.files, path)) rmSync(join(destination, path), {force: true});
  }
}

/** Isolate predecessor tests using preserved bytes, never fabricated acceptance. */
export function restoreBeforeFoodFixture(root, destination) {
  restoreBeforeMatchPhoneConnectionFixture(root, destination);
  rmSync(join(destination, FOOD_INPUT_CONSUMER_APPROVAL), {force:true});
  if (existsSync(join(root, FOOD_INPUT_CONSUMER_DRAWING_POLICY))) {
    const tooling = JSON.parse(readFileSync(join(root, FOOD_INPUT_CONSUMER_DRAWING_POLICY)));
    rmSync(join(destination, FOOD_INPUT_CONSUMER_DRAWING_POLICY), {force:true});
    for (const [path, entry] of Object.entries(tooling.predecessorTooling)) {
      const bytes = readFileSync(join(root, entry.blob));
      if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256)
        throw Error(`Historical Food input tooling differs: ${path}`);
      mkdirSync(dirname(join(destination, path)), {recursive:true});
      cpSync(join(root, entry.blob), join(destination, path));
    }
  }
  const food = readFoodConsumerSource(root);
  const preservation = readReleasePreservationApproval(root);
  if (preservation) {
    const phone = readPhoneUiConsumerApproval(root);
    rmSync(join(destination, RELEASE_PRESERVATION_APPROVAL), {force:true});
    for (const path of Object.keys(preservation.files)) {
      const prior = food?.files[path] ?? phone?.files[path];
      if (!prior) throw Error(`Missing actual predecessor: ${path}`);
      mkdirSync(dirname(join(destination, path)), {recursive:true});
      cpSync(join(root, prior.candidateBlob), join(destination, path));
    }
  }
  if (!food) return;
  rmSync(join(destination, RELEASE_PRESERVATION_CONSUMER_DRAWING_POLICY), {force: true});
  if (existsSync(join(root, RELEASE_PRESERVATION_DRAWING_POLICY))) {
    const tooling = JSON.parse(readFileSync(join(root, RELEASE_PRESERVATION_DRAWING_POLICY)));
    rmSync(join(destination, RELEASE_PRESERVATION_DRAWING_POLICY), {force: true});
    for (const [path, entry] of Object.entries(tooling.predecessorTooling)) {
      const source = join(root, entry.blob);
      if (createHash('sha256').update(readFileSync(source)).digest('hex') !== entry.sha256)
        throw Error(`Historical tooling fixture source differs: ${path}`);
      mkdirSync(dirname(join(destination, path)), {recursive: true});
      cpSync(source, join(destination, path));
    }
  }
  for (const path of [FOOD_CONSUMER_SOURCE, FOOD_SOURCE_DRAWING_POLICY]) rmSync(join(destination,path),{force:true});
  for (const [path, entry] of Object.entries(food.files)) {
    if (entry.previousSha256 === null) rmSync(join(destination,path),{force:true});
    else {
      mkdirSync(dirname(join(destination,path)),{recursive:true});
      cpSync(join(root,'design/releases/historical-blobs',entry.previousSha256),join(destination,path));
    }
  }
  for (const [path, digest] of Object.entries(food.predecessorTooling)) {
    mkdirSync(dirname(join(destination,path)),{recursive:true});
    cpSync(join(root,'design/releases/historical-blobs',digest),join(destination,path));
  }
}

/** Restore the actual prior consumer in a temporary fixture, not a synthetic approval. */
export function restoreHistoricalPregameFixture(root, destination) {
  restoreBeforeFoodFixture(root, destination);
  const phone = readPhoneUiConsumerApproval(root);
  if (!phone) return;
  for (const path of [PHONE_UI_CONSUMER_APPROVAL, PHONE_UI_PRODUCTION_DRAWING_POLICY,
    HOST_ABORT_CONSUMER_APPROVAL, HOST_ABORT_DRAWING_POLICY])
    rmSync(join(destination, path), {force: true});
  const restore = (path, digest) => {
    const source = join(root, 'design/releases/historical-blobs', digest);
    if (createHash('sha256').update(readFileSync(source)).digest('hex') !== digest)
      throw Error(`Historical fixture source differs: ${path}`);
    mkdirSync(dirname(join(destination, path)), {recursive: true});
    cpSync(source, join(destination, path));
  };
  for (const [path, entry] of Object.entries(phone.files)) {
    if (entry.previousSha256 === null) rmSync(join(destination, path), {force: true});
    else restore(path, entry.previousSha256);
  }
  const policy = JSON.parse(readFileSync(join(root, PREGAME_PRODUCTION_DRAWING_POLICY)));
  for (const [path, digest] of Object.entries(policy.requiredFiles)) {
    if (path.startsWith('scripts/') && existsSync(join(destination, path)) &&
      createHash('sha256').update(readFileSync(join(destination, path))).digest('hex') !== digest)
      restore(path, digest);
  }
}
