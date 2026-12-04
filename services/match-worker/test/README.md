# Match actor workerd tests

Build the GameN workspaces with Node 22.21.1 and npm 10.9.4. The Worker test bundle imports the same compiled engine, contracts, and game service as the match actor.

Use Miniflare 4.20260515.0 (workerd 1.20260515.1) and esbuild 0.27.7. Install them in a development-only external directory when the workspace does not supply these packages.

```sh
npm run build
GAMEN_WORKER_TEST_DEPENDENCIES=/absolute/path/to/local/test-packages \
  node --test services/match-worker/test/*.test.mjs
```

The test environment uses SQLite-backed Durable Objects, local loopback sockets, a fixed game clock, and disposable persistence directories. The bundle targets Workers without Node compatibility flags. The test Worker entry is confined to this directory.

The authority tests verify duplicate create requests, failed SQL transaction rollback, real local alarm delivery after a process restart, and receipt recovery after a deliberately discarded successful reply. The whole-match test drives the normal authority through admission, role reading, bots, Food delivery and timed return, a human Pass and ballot, and a legal finish. The tests advance the game clock to exercise real due work without waiting through every phase. The journey keeps an invitation open across the public asking cutoff, checks the durable wake, and joins one millisecond before the private answer deadline. When a later Food invitation extends play beyond the public clock, the journey follows the actor's due work within the approved answer window.

The role-reading suite runs the production signed-auth gateway and native sockets for 7, 8, and 9 players. A test-bundle-only actor clock drives exact boundaries and loads a saved flow-3 room through a flow-4 service restart. Firebase key responses are local JWKS fixtures.
