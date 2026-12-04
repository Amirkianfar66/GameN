# Cloudflare match authority

The staging gateway resolves a verified Firebase UID and the Durable Object before calling this module. Bind one SQLite-backed object per room code. Each new match uses the canonical Planet Food engine on the existing design-0.10.0 and setup-flow-3 pins.

Build the shared workspace before bundling this module. The direct Planet service entry point in `services/game-api/dist/planet-game.js` and the engine and contract imports are portable JavaScript. The Firebase package barrel has separate Firebase and Node dependencies.

## Worker integration

- Resolve Create's trusted `{ matchId, roomCode }` in the gateway and call `actor.request(verifiedUid, request, identity)`. The identity must use `cf1-<ROOMCODE>-<32 lowercase hex>`, with matching room code in `[G-Z][A-Z0-9]{5}`. The worker should bind the object named by that code. A different saved identity yields `NOT_ALLOWED` before a new Create can write. The ordinary receipt path handles retries and changed request fingerprints for the same identity.
- Call `actor.request(verifiedUid, request)` for normal admission, gameplay, heartbeat, reads, and recovery. The supplied UID comes from the gateway's verified identity.
- Forward the object's platform alarm callback to `actor.alarm()`. Call `actor.nextDueAt()` to inspect the earliest durable work. The actor schedules alarms from committed or staged work and uses persisted deadlines and bot wakes following cold start.
- Use `actor.snapshot(uid, matchId, projection?)` to reauthorize each committed push. It projects a saved view without admitting a gameplay read. `onCommit` and `actor.revision` are internal metadata. `snapshotContentKey` computes an async viewer-content digest that omits moving Food clock fields. It is for deduplication within an authorized viewer stream. Assign wire sequencing in the gateway.

Each actor turn buffers the normal service's internal transactions in one mailbox. A single fenced SQLite transaction persists the authority changes, completed work and original receipts. A new wake is durably armed before authority commits, so a failed turn can leave an early wake that rechecks saved state. Publication runs after storage confirmation. The production actor uses no in-process timer, Firestore adapter, or experimental workload.
