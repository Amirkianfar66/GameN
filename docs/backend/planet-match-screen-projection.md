# Planet match-screen projection

The next match-screen wave uses the office and vote handoffs in [#300](https://github.com/Amirkianfar66/GameN/pull/300) and [#267](https://github.com/Amirkianfar66/GameN/pull/267). The starting commit is `7d18ac0f25d81713b0b000b317f4da36fd016ff2`.

## Read contract

Send `{operation: 'read', matchId, projection: 'match-screens-1'}` for the whole session, including the first read after recovery. Keep the profile fixed for every read that feeds the same controller. A controller treats different content at the same view revision as an inconsistency. Deploy support for this request before enabling it in the client. A plain read returns the existing snapshot shape. Unknown projection names fail request validation.

The request selects a response shape for Planet protocol 3. It does not grant access or set a match option. The session, roles, stored ballots, receipts, publication revisions, engine/ruleset pins and game replay remain as before. Both the normal reader and the Food coordinator honor the same request at their existing authorization boundary.

| Field | Audience and source |
| --- | --- |
| `privateNavigation.next` | Captain and Officer only. The existing route function projects the committed direction during an acknowledgement phase. Null while setting, including after the eligible Officer makes a private tie choice. The existing confirmation offer determines who can acknowledge. |
| `officeNotes` | The current Captain's appointment offer or Officer's block offer only. A map of unavailable seats keyed by seat ID. Appointment codes are `YOUR_SEAT`, `OUT`, `IN_HOSPITAL`, `IN_JAIL` and `INJURED`. Block codes are `OUT` and `BLOCKED_LAST_ROUND`. A living Injured or detained player can be a valid block target. The offer is authoritative. |
| `ballot.runoff`, `ballot.unavailableReasons` | Public during an active ballot. The saved ballot identifies a runoff. Excluded seats get `NOT_IN_RUNOFF` or `NOT_AVAILABLE_NOW` from the saved list of eligible targets. The reasons carry no health, detention, role or ballot detail. |
| `lastTally.needed` | Public for a completed Jail tally with voters. Uses that ballot's original eligible voter count, rounded up from half. Absent for a zero-voter tally and Captain election. Eligible candidates with zero votes remain present in `counts`. |

Map the reason codes to approved copy at the component boundary. Keep audience selection, visibility and freshness checks in the existing controller. The live ballot includes the viewer's own vote only on that player's private snapshot.

## Frontend follow-ups

- The authenticated `NO_INJECTION` rejection is already structured and recoverable through the normal receipt lookup. Expose that code in the patient-only panel model and map it to the approved generic unavailable state. Keep the refusal through duplicate reads at the same revision and clear it when the phase, viewer, relevant draft or visibility changes. The panel needs no pool size, attempted number or correctness detail.
- An accepted command receipt confirms registration. Correlate the live in-memory draft with its exact receipt and use a generic registered state when hard-reload recovery has only receipt identifiers. The authoritative private projection supplies any visible effect. Avoid persisting the command payload to reconstruct that feedback after reload.
- Hacker results already come from `knowledge.scanResults`, `abilities.codeAttempted`, `abilities.shipHackUnlocked`, and the player's current offers. A missed Scan has no detected faction or Code hint. An unsuccessful final Code submission still permits a later Scan if the ordinary rules allow it. Keep Code choices numeric during Blackout, and use private result fields only in the authenticated Hacker's current UI. Exact linkage between a recovered historical receipt and a particular Scan feedback card would require a separately reviewed contract.
