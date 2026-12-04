import {PlanetSessionSnapshotSchema, RevisionSchema, TimestampSchema} from '@mothership/contracts';
import type {PlanetSessionSnapshot} from '@mothership/contracts';
import type {ClockSample, ServerClock} from '../clock/server-clock.js';
import type {Scheduler} from '../ports.js';

export type MatchDeliveryStatus = 'firebase' | 'connected' | 'disconnected' | 'denied';
export interface PlanetMatchDelivery {
  watch(matchId: string, projection: 'match-screens-1' | undefined, signal: AbortSignal,
    receive: {status(value: MatchDeliveryStatus): void; view(value: unknown): void}): void;
  clock(matchId: string, signal: AbortSignal): Promise<ClockSample>;
  reconnect(matchId: string): void;
}

interface Binding {readonly matchId: string; readonly uid: string}
interface Frame {readonly snapshot: PlanetSessionSnapshot; readonly serverTimeMs: number}
interface Observation {
  readonly binding: Binding;
  readonly watch: AbortController;
  status: MatchDeliveryStatus | null;
  authority: 'firebase' | 'push' | null;
  sequence: number;
  sample: AbortController | null;
  timer: unknown;
  pending: Frame | null;
}
interface Options {
  readonly binding: () => Binding | null;
  readonly projection: 'match-screens-1' | undefined;
  readonly clock: ServerClock;
  readonly presenceClock: ServerClock;
  readonly scheduler: Scheduler;
  accept(snapshot: PlanetSessionSnapshot, serverTimeMs: number): void;
  unavailable(reason: 'network' | 'authorization' | 'invalid'): void;
  useFirebase(): void;
}

const CLOCK_INTERVAL_MS = 2_500;
const CLOCK_DEADLINE_MS = 4_000;
const sameBinding = (a: Binding | null | undefined, b: Binding | null) => !!a && !!b
  && a.uid === b.uid && a.matchId === b.matchId;

/** Pushed snapshots and the paired server clock are independent of action receipts. */
export function createPlanetMatchObserver(delivery: PlanetMatchDelivery, ports: Options) {
  let observation: Observation | null = null;
  const current = (scope: Observation) => observation === scope && sameBinding(scope.binding, ports.binding());

  function resetClock(scope: Observation) {
    const sample = scope.sample;
    scope.sample = null;
    sample?.abort();
    if (scope.timer !== null) ports.scheduler.clearTimeout(scope.timer);
    scope.timer = null;
    scope.pending = null;
    ports.clock.invalidate();
    ports.presenceClock.invalidate();
  }

  function stop() {
    const scope = observation;
    if (!scope) return;
    observation = null;
    scope.watch.abort();
    if (scope.status !== 'firebase') resetClock(scope);
  }

  function fail(scope: Observation, reason: 'authorization' | 'invalid') {
    if (!current(scope)) return;
    scope.status = 'denied';
    resetClock(scope);
    scope.watch.abort();
    ports.unavailable(reason);
  }

  async function sampleClock(scope: Observation) {
    if (!current(scope) || scope.status !== 'connected') return;
    const request = new AbortController();
    scope.sample = request;
    const timeout = ports.scheduler.setTimeout(() => request.abort(), CLOCK_DEADLINE_MS);
    try {
      const sample = await delivery.clock(scope.binding.matchId, request.signal);
      if (!current(scope) || scope.sample !== request) return;
      request.signal.throwIfAborted();
      ports.clock.addSample(sample);
      ports.presenceClock.addSample(sample);
      if (ports.clock.read().status === 'synced' && scope.pending) {
        const frame = scope.pending;
        scope.pending = null;
        ports.accept(frame.snapshot, frame.serverTimeMs);
      }
      if (current(scope) && scope.status === 'connected') {
        scope.timer = ports.scheduler.setTimeout(() => {
          scope.timer = null;
          void sampleClock(scope);
        }, CLOCK_INTERVAL_MS);
      }
    } catch {
      if (current(scope) && scope.sample === request) {
        scope.status = 'disconnected';
        resetClock(scope);
        ports.unavailable('network');
        delivery.reconnect(scope.binding.matchId);
      }
    } finally {
      ports.scheduler.clearTimeout(timeout);
      if (scope.sample === request) scope.sample = null;
    }
  }

  function receiveView(scope: Observation, raw: unknown) {
    if (!current(scope) || scope.status !== 'connected') return;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) { fail(scope, 'invalid'); return; }
    const frame = raw as {revision?: unknown; serverTimeMs?: unknown; snapshot?: unknown};
    const revision = RevisionSchema.safeParse(frame.revision), serverTime = TimestampSchema.safeParse(frame.serverTimeMs);
    if (!revision.success || !serverTime.success) { fail(scope, 'invalid'); return; }
    if (revision.data <= scope.sequence) return;
    const parsed = PlanetSessionSnapshotSchema.safeParse(frame.snapshot);
    if (!parsed.success || parsed.data.matchId !== scope.binding.matchId) { fail(scope, 'invalid'); return; }
    scope.sequence = revision.data;
    if (ports.clock.read().status === 'synced') ports.accept(parsed.data, serverTime.data);
    else scope.pending = {snapshot: parsed.data, serverTimeMs: serverTime.data};
  }

  function receiveStatus(scope: Observation, status: MatchDeliveryStatus) {
    if (!current(scope) || scope.status === 'denied' || status === scope.status) return;
    if (status === 'denied') { fail(scope, 'authorization'); return; }
    const authority = status === 'firebase' ? 'firebase' : status === 'connected' ? 'push' : null;
    if (authority && scope.authority && authority !== scope.authority || scope.authority === 'firebase') {
      fail(scope, 'invalid');
      return;
    }
    if (authority) scope.authority = authority;
    scope.status = status;
    if (status === 'firebase') { ports.useFirebase(); return; }
    resetClock(scope);
    if (status === 'disconnected') { ports.unavailable('network'); return; }
    scope.sequence = -1;
    void sampleClock(scope);
  }

  function follow() {
    const binding = ports.binding();
    if (sameBinding(observation?.binding, binding)) return;
    stop();
    if (!binding) return;
    const scope: Observation = {binding, watch: new AbortController(), status: null, authority: null, sequence: -1,
      timer: null, sample: null, pending: null};
    observation = scope;
    delivery.watch(binding.matchId, ports.projection, scope.watch.signal, {
      status: status => receiveStatus(scope, status), view: raw => receiveView(scope, raw),
    });
  }

  return {
    follow, stop,
    firebase: () => observation?.status === 'firebase',
    pushed: () => observation?.status === 'connected',
    reject: () => { if (observation) fail(observation, 'invalid'); },
  };
}
