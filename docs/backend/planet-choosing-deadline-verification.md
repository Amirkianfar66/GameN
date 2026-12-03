# Choosing deadline recovery

The 3 December staging capture used Hosting `f1f66b11` and API `13dbb6fc`. In five runs, the recorded start of role reading was 1,592–23,975 ms after choosing expired. The first role read followed 955–2,370 ms later. The card rendered 12–35 ms after the response. The capture did not measure per-task enqueue, handler entry, or Firestore commit.

`beginSetup` commits choosing and its deadline job together. The Firestore creation trigger enqueues the job under its stable task ID at the saved `endsAt`. The private task handler calls `runDeadline`, which checks the job and session against the active setup identity and current time. The worker commits the deal, its `PREPARE` journal record, the next reading deadline, and the original job's completion together. Scheduled repair can also process a due job.

An authorized read of an expired choosing phase uses the same transition in its session transaction. Both paths use the winning transaction attempt's server time to start reading. A later delivery retires a superseded choosing job. An unapproved admission can inspect its admission status without advancing setup.

The loopback probe used the Firestore adapter and the normal task enqueuer and handler with simulated queue delivery. At a simulated server time 17,000 ms past cutoff, the worker and foreground-read cases both recorded reading at that time and kept the full 30,000 ms window. The enqueuer used the original cutoff in both cases. When the reads won, the later worker confirmed the old job was superseded. The local queue callback and handler timings characterize this probe only.

## Staging observation

Use one disposable match with two admitted humans. Record the choosing cutoff from its authorized view. Leave the room at choosing until that cutoff, then read from both clients. Capture the first returned reading interval per client, the response's server clock, and each request's round-trip time. Report the offsets from the original cutoff and the interval lengths. Setup flow 3 should give both seats the same start, a 20,000 ms card interval, and a 10,000 ms film interval. Compare a repeat read per seat with its own first response.

For an authorized server-side check of the disposable fixture, the original deadline envelope's Firestore creation timestamp marks the atomic choosing commit. The saved `endsAt` is the intended Cloud Tasks schedule. Use the actual enqueue and task invocation timestamps if the existing logs can correlate that exact delivery. Use the next reading deadline envelope's creation timestamp for the successful deal commit. The reading view's `startedAt` is the winning attempt's clock sample. A stale delivery can update the old job separately, so its completion timestamp alone cannot identify the deal commit. Leave unavailable queue and handler observations blank.

Keep any correlation inside the disposable fixture. Share only relative times, interval lengths, outcome counts, and booleans. Keep task and match identifiers, request payloads, and role content out of the report.
