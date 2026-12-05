# Planet successor staging release

Integration issue: [#185](https://github.com/Amirkianfar66/GameN/issues/185). This is a release procedure, not a claim of deployment or activation.

## Version and publication boundary

New matches use protocol 3 / `planet-game-1.1.0` / `in-person-planet-private-feedback-2026-11-06`, authority hash `4a1fc0e0dc21255253e31ae46e6042f9bd71e3fdec0f82f8a79b3ce213d01bfa`. New artwork is `design-0.6.0`, adopted from the exact Designer PR #184 head `0fb17a35c4b2fdd3418c9ffb575dbd4a7d0d9878` through the immutable 18-file Integration approval. The unpublished candidate registry is finalized with reviewed consumer hashes before its first publication. Its original Frontend proposal remains evidence.

The playable successor is `/planet/`. The existing root protocol-2 game and `/development/design-studio/` remain available. Existing games retain their saved rules, role assignment and artwork; Studio edits do not activate or migrate games. No optional Original Powers or online voice service is enabled.

Only approved runtime art enters Hosting. Review videos, synthetic review pages and stills are excluded. Withdrawn EJECT video/poster files stay excluded. Rescue retains the visible patient figure. Supply remains static inventory without a server-authorized delivery marker. These are deliberate approved fallbacks, not missing publication of the Designer repository.

## Required checks before publication

Use Node 22.21.1 and npm 10.9.4. On the final clean committed candidate:

1. Run `npm run verify`, browser dependency/exclusion checks, and both legacy and Planet `package:backend -- --verify-install` variants.
2. Run required Backend and Frontend emulator suites. Include actual `planetApi`, private Tasks/Firestore workers, 7/8/9 setup and requester-bound admission/recovery. Complete native player/host/display service acceptance with no synthetic snapshots. Record individual evidence and any transient failures; passing emulators are not evidence of live IAM or real-device behavior.
3. Review the exact PR head and require every CI gate. Record the source commit and manifest/artifact hashes. Never publish an unreviewed dirty build.
4. Build combined Hosting with `node scripts/prepare-hosted-preview.mjs PUBLIC_CONFIG_JSON`. This checks legacy and Planet CSS/media hashes, includes the independently built Studio and preserves its API rewrite. The public Firebase configuration contains no credentials; do not commit account tokens, service account files or test match payloads.

### Main menu in the integrated playtest

Set `MOTHERSHIP_PREGAME_MEDIA_DIR` to the private directory containing the approved Night Passage video and poster and the Cold Wake soundtrack. The hosted builder enables playback when that directory is supplied and verifies the hashes of all three exports. The staging packager checks the emitted files before writing the release receipt. Keep the original media outside Git.

Open `/planet/` in a fresh player session. Verify the two-second title, advancing background film, and soundtrack playback after a tap if the browser requires one. Toggle the music icon, check the saved preference on reload, and confirm the poster appears under Reduce Motion. Record this on the existing pre-game delivery issue alongside the staging release identity.

On the published origin, request bytes 0–1 and a second range from the middle of both versioned streams. Each response must be HTTP 206 with the matching `Content-Range` and body length. For example, `curl -sS --range 0-1 -D - -o /dev/null https://gamen-mothership-staging.web.app/menu-film/480b53fb/night-passage.mp4` should return two bytes. Firebase Hosting needs a cacheable response to deliver these ranges. Only the exact reviewed movie and soundtrack receive this header.

Check visible movement across consecutive frames of the menu. A foreground asteroid should cross the ship with motion enabled, and the same view should stay still with Reduce Motion. Include an Apple playback check when verifying media delivery.

### Boarding at Dusk

The `design-0.10.1` presentation uses the existing Food rules and setup flow 4. Set `MOTHERSHIP_PLANET_ASSET_MANIFEST_VERSION=design-0.10.1` for the integrated Hosting build. Supply `MOTHERSHIP_BOARDING_GIT_DIR` pointing to the Git repository containing Animator commit `79d8e3a0cc02b67e23a900e8350d4ec05f6f7aa1`, or `MOTHERSHIP_BOARDING_MEDIA_DIR` pointing to its compact export. The packager verifies all 58 WebPs against the canonical inventory. The integrated staging build also packages Dusk when creation selects an older release, so saved Dusk rooms can resume. Supply the approved menu media and private role-story media in the same build. The walking performances use Carnegie Mellon Graphics Lab Motion Capture Database subject 07, trial 01, funded by NSF EIA-0196217.

Publish the compatible Hosting build before activating `NEW_MATCH_ART_VERSION=design-0.10.1` on the staging Worker. Compare a newly created room and a saved older room through Ready and boarding. Check the actual first seat's close-up on both phone and display, then the transition to Round 1 at the server deadline. To revert creation, keep the compatible client and Worker and select `design-0.10.0` for new rooms. The agreed scope, integrated review and deployment receipt belong to [#375](https://github.com/Amirkianfar66/GameN/issues/375).

The regular staging Hosting predeploy checks the candidate against the currently served source, the Worker’s configured new-room art and both film inventories. Build from the current staging commit and include each approved successor. Use the same candidate for the host lobby, the private film, the boarding film on phone and display, and Round 1. Check Bots above Seats with working controls and the private film with its readable closing title. Record both deployed revisions and the fresh-room result in the existing delivery items. [Host lobby](https://github.com/Amirkianfar66/GameN/issues/379) · [Role titles](https://github.com/Amirkianfar66/GameN/pull/378)

## Isolated Backend deployment

`node scripts/package-backend.mjs --planet --verify-install` creates `dist/backend-planet`, Firebase codebase `mothership-planet`. Its five exports are `planetApi`, `planetDeadlineTask`, `planetDispatchDeadline`, `planetRunBots` and `planetRepairDeadlines`. Its isolated entrypoint excludes legacy endpoints and Designer fixtures.

Target only `gamen-mothership-staging`, using the already authorized publishing account. Set the generated artifact environment, not tracked source:

- `MOTHERSHIP_PLANET_CREATION_ENABLED=false` during initial worker verification.
- `MOTHERSHIP_PLANET_ASSET_MANIFEST_VERSION=design-0.6.0`.
- `MOTHERSHIP_ALLOWED_ORIGINS=["https://gamen-mothership-staging.web.app"]`.

Deploy only that Functions codebase. Preserve `mothership-v1`, Studio, existing database rules/indexes, Auth settings and unrelated resources. Do not use a project-wide `--force` deletion or change endpoint privacy.

Verify the deployed runtime identity before granting any access. Expected existing staging identity is `742846764120-compute@developer.gserviceaccount.com`. The specific new queue needs `roles/cloudtasks.enqueuer` for this runtime identity; the private task service needs `roles/run.invoker` for its task identity. Bindings must be scoped to queue `projects/gamen-mothership-staging/locations/us-central1/queues/planetDeadlineTask` and service `projects/gamen-mothership-staging/locations/us-central1/services/planetdeadlinetask`. Check these bindings after every Functions deployment, including the final creation-enable update; the CLI can replace endpoint/queue policies. Preserve other policy bindings/etag and read back the result. No public task invoker is permitted. Verify Eventarc delivery and the one-minute repair scheduler, without expanding unrelated access.

Publish the reviewed Hosting artifact and enable Planet creation only once client and private worker configuration are ready. Verify the authenticated hosted API with actual App Check, automatic setup/deadline progression, admitted display isolation and recovery. Clean up only the synthetic smoke session through its authorized host abort; never reset user games.

## Recovery and limits

If new-match creation is unhealthy, disable only `MOTHERSHIP_PLANET_CREATION_ENABLED`; this does not disable saved sessions or migrate their tuples. Hosting can restore the previous recorded release. Do not remove or downgrade workers required by saved Planet games. Preserve logs/artifact hashes without storing tokens or private role payloads.

Desktop browser emulation is not physical-phone, Safari, screen-reader, network-load or human social-deduction evidence. List those limits explicitly in the release receipt. A staging playtest is not a claim that the game is balanced.
