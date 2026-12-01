# Mothership agent collaboration

All new code, documentation, game strings and GitHub work items are in English. Preserve historical source artifacts as evidence.

Start with `CODEX_START_HERE.md`. The user selected `Amirkianfar66/GameN` for Mothership; the current agent allocation is below. `Amirkianfar66/planet-a` is excluded. Use this repository and the actual committed baseline. The destination is settled; do not ask the user to select or create a repository again.

Read `docs/project-context.md`, `docs/architecture/rendering-direction.md`, and your role brief in `agents/` before implementation. Read the applicable rule sources rather than relying on a historical summary.

## Source precedence

1. Latest explicit game-owner decisions recorded in the repository.
2. Confirmed current overlays in `rules/overlays/`.
3. `rules/sources/v2.1-decisions.json` for behavior not superseded by overlays.
4. Architecture recommendations and prototype defaults, which are not game rules.

Do not blindly merge the source JSON files. Superseded mechanics remain present for history, and a layout proposal may contain provisional behavior. A conflict or missing rule belongs in the decision register with evidence.

## Workstreams

The original bootstrap allocation and the current session allocation are recorded in [docs/agent-roster.md](docs/agent-roster.md). Backend/Integration and Frontend currently run in separate Codex chats; Visual and Motion Design and Game Design and Balance use Claude Code. Claude starts with `CLAUDE.md`, which imports this shared instruction file. The first-branch names below are historical launch references, not instructions to restart completed work.

| Agent | Runner | Proposed implementation ownership | First branch |
| --- | --- | --- | --- |
| Backend and Integration | Codex Astra | `services/game-api/`, `packages/engine/`, `infra/firebase/`, `docs/backend/` | `agent/backend-foundation` |
| Frontend | Codex | `apps/game/`, `packages/presentation/`, `docs/frontend/` | `agent/frontend-tabletop` |
| Pre-game Screen Designer | Codex | Canonical pre-game screens, film placement, Settings and Host controls | [Screen handover in #311](https://github.com/Amirkianfar66/GameN/issues/311) |
| Pre-game Animator | Codex | Brand intro, private role films and crew boarding, including reduced-motion variants | [Film handover in #311](https://github.com/Amirkianfar66/GameN/issues/311#issuecomment-6978411308) |
| Visual and Motion Designer | Claude Code | Shared visual system and in-game components in `design/`, `packages/design-tokens/` and `docs/design/` | `agent/designer-art-direction` |
| Game Design and Balance | Claude Code | `tools/balance/`, `tests/scenarios/`, `docs/balance/` | `agent/game-balance-baseline` |

Shared files (`packages/contracts/`, canonical rule definitions, root manifests/lockfiles, CI and architecture decisions) are owned by Codex Astra in its integration role. Shared contracts still require review by affected roles. Propose cross-boundary changes explicitly and integrate them through a focused PR; do not let several agents rewrite the same files concurrently.

## Visual implementation ownership

The owner's **14 November 2026** decision establishes [one canonical visual source](docs/architecture/visual-component-ownership.md): Designer owns reusable visual components, layout/styles, artwork, responsive composition and motion; Frontend owns authorized-data adapters, user intent, screen lifecycle, accessibility behavior and runtime performance. Backend owns gameplay authority; Integration coordinates the interface, versioned adoption and technical review.

The owner strengthened this agreement on 14 November after the live staging review: Designer builds each visual component once, in `design/`; Frontend consumes that runtime-safe component directly and does not rebuild, restyle or copy it. If it does not fit, Frontend asks Designer to change the canonical source. Agree inputs, events, audiences and lifecycle before implementation. Ordinary bundling is allowed; a second maintained or generated source copy in Frontend is not. Existing pinned historical releases remain intact. Dev-only prototypes and synthetic fixtures remain excluded from production. Frontend owns data, actions, navigation, accessibility behavior and performance, including which screen owns the bars and input.

The owner's 15 November clarification makes Designer accountable for delivering the working, reusable visual component and its assets, not only sheets, screenshots or a stand-alone prototype for Frontend to recreate. Designer's handoff names the importable source and inputs/callbacks; the preview uses that same source. Frontend confirms it can be connected to the real app and reports missing inputs or source changes to Designer. Visual comparisons verify the integrated component; they are not a workflow for repeatedly repairing an independently rebuilt interface.

The owner's **17 November** clarification also assigns specifically named game-side visual mounts to Designer, with Frontend reviewing those connections. Visual and animation code remains Designer-owned. Name one implementation owner and the exact files for each connection; Frontend continues to own authorized-data adapters, requests, navigation, recovery, accessibility behavior and performance. See the [assigned-connections agreement](docs/architecture/visual-component-ownership.md#assigned-game-side-connections-owner-clarification-17-november-2026) and [seven-room production brief](docs/architecture/room-scene-production-brief-2026-11-17.md).

Integrate one representative state early, then extend it. The phone visual merge gate below remains unchanged. Apply this workflow without adding a rewrite to the frozen Food release; existing pinned releases and historical source artifacts remain intact.

This dated ownership agreement supersedes conflicting handoff wording in the original `agents/` briefs, which remain byte-preserved under `docs/bootstrap-source-lock.json` as historical evidence.

### Pre-game and global interface — 18 November 2026

The Pre-game Screen Designer and Pre-game Animator work in separate Codex chats under Integration and collaborate with the existing Frontend agent. The Screen Designer owns each canonical screen and its composition, including the shared role card used in the match, Settings and Host controls wherever they open. The Animator owns the canonical films and their playback interfaces. Frontend connects both to authorized data, commands, navigation and recovery. Frontend also owns accessibility behavior, runtime performance and the Round 1 stamp mount. The stamp artwork belongs to the Claude Designer team. Continue the existing components, films and PRs. The preview and game consume the same visual source. [Owner handover and PR map](https://github.com/Amirkianfar66/GameN/issues/311) · [Film production and privacy](https://github.com/Amirkianfar66/GameN/issues/311#issuecomment-6978411308)

Use the characters, rooms and style exactly as Designer releases them. Take a proposed change to their look to the Lead Designer first. The owner approves the look, and each pre-game screen PR requires the Lead Designer's explicit visual acceptance of the integrated result in that PR before merge. The Claude Designer team comprises the **Lead, Bars & Icons, Rooms, In-game animation and Gameplay UI**. Codex consumes their shared kit, shell, bars, icons, tokens and release assets as released. The detailed ownership and file boundaries are in the [agent roster](docs/agent-roster.md#current-allocation).

## Collaboration protocol

- Use one issue per concrete deliverable and one branch/PR per independently reviewable change.
- Use separate worktrees when agents work concurrently. Never switch a shared checkout's branch underneath another agent.
- Pin the base commit and ruleset reference in each task. Rebase after shared contract changes.
- Define a minimal command/projection contract first. Frontend and Designer can use clearly labeled fixtures while Backend builds it.
- Backend implements rules; Game Balance audits them and proposes changes. A balance hypothesis is not permission to change canon.
- Every PR states the problem, behavior changed, tests/evidence, dependencies, unresolved decisions, and rule-version impact.
- Link the existing feature issue and intended release in each PR. Integration owns its progression from Approved through Deployed, including explicit approved exclusions and live delivery evidence; a merged design or green test is not delivery. Use the [existing visual ownership and delivery agreement](docs/architecture/visual-component-ownership.md#track-delivery-through-the-playable-release), not a competing ledger or policy.
- Gate merge on required checks and integration review. Protected-branch configuration is a repository setting; this file does not enforce it by itself.
- Do not deploy cloud resources, spend money, publish assets publicly, or expand repository access solely because a task brief exists. Follow the user's actual authorization.
- Never commit credentials, service-account files, session cookies, private match payloads, or production exports.
- Do not claim that screenshots, performance targets or a simulation prove multiplayer correctness or human social-deduction balance.

Agents are task roles, not GitHub user accounts. Use real GitHub assignees only when their identities are known and assignment is authorized.

## Phone interface specification and merge gate

The owner's **11 November 2026** decision in [docs/design/owner-decisions.md](docs/design/owner-decisions.md#11-november-2026-the-build-follows-the-pack) makes the phone design pack the specification, not an optional reference. Follow [the sheets](design/phone-ui/review/sheets/), [phone-ui.md](docs/design/phone-ui.md), and [the handoff](docs/design/phone-ui-handoff.md) for layout, controls, words and behavior. [Issue #222](https://github.com/Amirkianfar66/GameN/issues/222) is the prioritized native-interface fix list. Different fixture names, player counts and device data do not require pixel-identical screenshots.

**Integration must not merge a PR that changes the phone interface without Designer's explicit visual approval in that PR.** This includes phone layout, controls, wording, interaction states, motion and adopted artwork, whether the change is in Frontend or a shared dependency. CI passing, owner approval of the source artwork, an old review, or Integration's technical review does not substitute for Designer's review of the implemented interface.

Before merge:

1. List the affected part IDs from `node design/tools/phone-ui-native-compare.mjs --list`, and the corresponding sheet/state. Use [the comparison tool](docs/design/phone-ui-native-compare.md) from PR #223 to put the pack beside the PR's native build. Include `compare.json` and harness provenance identifying the design, candidate and artwork commits. The candidate must represent the PR being merged; disclose dirty or mismatched inputs rather than calling them approval evidence.
2. Attach the changed states at **390 × 844** and **430 × 932**, the two current iPhone development presets. Capture the deployed candidate or a harness using the exact production response headers, including Content Security Policy; record the URL, candidate and artwork identities, header values/hash and any harness differences. A header-free harness is not release evidence. Broader viewport coverage, including routine 320 × 568 captures, is deferred by the owner; preserve existing accessibility and reduced-motion support. Supply a reproducible supplemental comparison for missing states, and motion/reduced-motion evidence when motion changes. A capture error, historical `same`/`close` finding or a tool run alone is not acceptance.
3. Obtain a PR comment or review from the Visual and Motion Designer that explicitly accepts the affected parts and identifies the reviewed candidate commit and comparison evidence. If later changes affect those parts or their rendered dependencies, refresh the evidence and obtain renewed approval. For unrelated later edits, Integration records why the approved rendered inputs remain unchanged.
4. A departure from a sheet needs **both Designer's agreement and the owner's explicit approval before implementation**. Record the exact sheet/state, proposed departure, reason, both approval references, scope and date in [docs/design/owner-decisions.md](docs/design/owner-decisions.md). A rule, privacy, contract, accessibility or platform conflict is raised with Designer in #222; it is not permission to silently substitute another interface or alter gameplay. Existing authoritative rules and disclosure limits remain in force until an owner-approved specification change resolves the conflict.
5. Verify that the preview and the playable screen consume the canonical component. Codex maintains the pre-game components under the 18 November assignment and consumes Designer's shared parts as released. In-game components follow the Designer ownership agreement. Account for every relevant owner-approved visual deliverable: included with evidence, or explicitly deferred/excluded by an owner decision. A narrower implementation scope is not permission to silently omit approved work.
6. Integration verifies the approval and any exception record, then the existing required checks and technical review. Source-only design proposals, review tooling and documentation that do not change the playable phone interface may be marked not applicable with a concrete explanation; their merge does not approve or activate a native interface.

The PR template records this gate. It is a required human merge review, not a claim that CI or GitHub branch protection can identify the Designer's agent role. Do not infer a Designer approval from a GitHub username shared by several agents.

The already-approved T1–T3 are not open questions: fill the room between the bars and zoom out only enough for the visible crowd, freezing framing and targets from lights-out to lights-on; keep Cancel in the targeting bar; show all of the viewer's role-action tiles, enable only server offers, and use the server's unavailable reason or **Not available now**. Never derive an unavailable reason from gameplay rules on the phone. T1 supersedes #208's geometry-only framing.

## Historical bootstrap delivery status

The following records the initial bootstrap scope, not current game readiness. Bootstrap is complete; do not rerun it. Use the current task's pinned base, reviewed contracts and release evidence for subsequent work.

The source/context transfer is imported into `Amirkianfar66/GameN` on `main`. GitHub Issues track the bootstrap and four implementation workstreams. The bootstrap adds the eight workspace shells and draft shared contracts; it does not implement the production game or create background agents. Its contract and review/merge gate are in `docs/integration-baseline.md`. The existing Canvas/facilitator source remains under `reference/design-canvas/`.

Preserve `reference/design-canvas/` as a source snapshot. Keep its platform-specific code, dependencies and configuration outside the new workspace and CI globs. It is not the production Firebase runtime. The live Canvas database is not included; see `reference/README.md`.

Run bootstrap #1 once in Codex Astra before the four implementation tasks. After review and merge, record the actual resulting baseline commit, then run Backend #2 in Codex Astra and #3/#4/#5 in separate Claude Code sessions from it. Shared files are changed by the integration owner. Reuse completed work and do not ask the user to choose the destination type again.

## Workspace checks established by bootstrap #1

Use Node `22.21.1` and npm `10.9.4` at the repository root. Run `npm ci`, `npm run typecheck`, `npm run test:contracts`, and `npm run build`; `npm run verify` combines toolchain, workspace/source integrity, typecheck, build and all bootstrap tests. `npm run clean` removes only generated workspace outputs. Actual results and limits are in `docs/bootstrap-verification.md`; setup/maintenance instructions are in `docs/development.md`.

The root build produces package JavaScript/declarations, not a playable game or deployed backend. Keep all production tool globs on the explicit workspace list. Reference integrity checks may read Canvas bytes without installing/running its historical stack. `@mothership/contracts/fixtures` is test/development-only, excluded from the normal package export and runtime import allowlist. Any future development harness must verify fixture code is absent from production bundles.
