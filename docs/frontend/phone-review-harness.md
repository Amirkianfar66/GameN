# Native phone review build

Build the candidate's native interface against a separate clean approved-main snapshot. This review build does not grant production source or Designer visual approval.

```sh
git fetch origin main
git worktree add --detach /private/tmp/gamen-phone-review-art origin/main
npm ci
npm run build
GAMEN_PHONE_ART_BASE=/private/tmp/gamen-phone-review-art node node_modules/vite/bin/vite.js build --config apps/game/dev/phone/vite.config.mjs
```

The default output remains `/private/tmp/gamen-phone-preview`, consumed by the comparison tool in PR #223. Existing scenarios, controls and `planetHarness` hooks remain unchanged. `GAMEN_PHONE_BLACKOUT=1` and `GAMEN_PHONE_CONNECTED=1` retain their existing output folders.

The art worktree must be clean and its commit must belong to the candidate repository's fetched `origin/main` history. The harness verifies the four production asset plugins and their transitive JavaScript and JSON imports against that commit. It loads those plugins directly from the art worktree, where they verify the immutable assets, source approvals and native ports. Install the workspace dependencies in the candidate checkout only. The review builds the candidate's native UI and records its inputs separately. Run `npm run check:sources` and the hosted build in the candidate checkout to verify its production source admissions.

`review-provenance.json` records the exact candidate head/modules/review tools, the baseline head and fetched main head, the full asset-tooling closure and generated asset hashes. Keep this file with every comparison. A successful build does not accept existing design differences or close issue #222. For a phone-interface PR, follow the [phone review gate](../../AGENTS.md#phone-interface-specification-and-merge-gate). Capture the changed states at 390 × 844 and 430 × 932. The comparison tool records the staging response headers observed by Chromium in each native result.

Run focused baseline guards with `node --test apps/game/test/phone-review-base.test.mjs`. No physical-phone, Safari, VoiceOver, multiplayer or performance result follows from this synthetic desktop harness.
