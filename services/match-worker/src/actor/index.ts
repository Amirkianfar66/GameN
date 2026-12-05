import {
  IdentifierSchema, PLANET_FOOD_TASK_ENGINE_PROFILE, PLANET_MATCH_SCREEN_PROJECTION,
  PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION, PLANET_TIMED_READING_SETUP_FLOW_VERSION, PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION,
  PlanetServiceRequestSchema, foodTaskRevisionBody, planetRequiresPrivateFilmSetup,
} from '@mothership/contracts';
import type { PlanetPrivateSetupArtVersion, PlanetServiceRequest, PlanetServiceResponse, PlanetSessionSnapshot } from '@mothership/contracts';
import * as engine from '@mothership/engine';
import { createPlanetService } from '../../../game-api/dist/planet-game.js';
import type { PlanetCharacterSelectionMs, PlanetDeadlineJob, PlanetPersistence } from '../../../game-api/dist/planet-game.js';
import { openMatchAuthority } from './storage.js';
import type { MatchDurableStorage } from './storage.js';

export { MatchActorFencedError } from './storage.js';
export type { MatchDurableStorage } from './storage.js';

type Projection = typeof PLANET_MATCH_SCREEN_PROJECTION;
type Source = 'request' | 'deadline' | 'bots';

export interface MatchCreationIdentity {
  readonly matchId: string;
  readonly roomCode: string;
}

export interface MatchActorStorage extends MatchDurableStorage {
  getAlarm(): Promise<number | null>;
  setAlarm(at: number): Promise<void>;
}

export interface MatchActorCommit {
  readonly matchId: string;
  readonly revision: number;
  readonly sessionChanged: boolean;
  readonly source: Source;
  readonly serverTimeMs: number;
}

export interface MatchActorAlarmResult {
  attempted: number;
  advanced: number;
  botInputs: number;
}

export interface MatchActorOptions {
  storage: MatchActorStorage;
  onCommit?: (commit: MatchActorCommit) => void | Promise<void>;
  /** Server-side dependencies. Integration leaves these unset. */
  clock?: () => number;
  randomSamples?: () => number[];
  creationSetupFlowVersion?: typeof PLANET_TIMED_READING_SETUP_FLOW_VERSION | typeof PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION;
  creationArtVersion?: typeof PLANET_ROOM_DRAWING_ART_VERSION | PlanetPrivateSetupArtVersion;
  creationCharacterSelectionMs?: PlanetCharacterSelectionMs;
}

export interface MatchActor {
  readonly matchId: string | null;
  readonly revision: number;
  nextDueAt(): Promise<number | null>;
  request(uid: string, request: PlanetServiceRequest, creation?: MatchCreationIdentity): Promise<PlanetServiceResponse>;
  snapshot(uid: string, matchId: string, projection?: Projection): Promise<PlanetSessionSnapshot | null>;
  alarm(): Promise<MatchActorAlarmResult>;
}

const BOT_WAKE = 'actor/bot-wake';
const MAX_WAKE_TURNS = 16;
const RETRY_MS = 1_000;
const sessionKey = (matchId: string) => 'session/' + matchId;
const canAct = (uid: unknown): uid is string => typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid);
const CREATION_MATCH_ID = /^cf1-([G-Z][A-Z0-9]{5})-[0-9a-f]{32}$/;
const validCreation = (creation: MatchCreationIdentity | undefined): creation is MatchCreationIdentity =>
  !!creation && typeof creation.matchId === 'string' && CREATION_MATCH_ID.exec(creation.matchId)?.[1] === creation.roomCode;

/** The transport uses this private digest only to suppress clock-only pushes. */
export async function snapshotContentKey(snapshot: PlanetSessionSnapshot | null): Promise<string | null> {
  if (snapshot === null) return null;
  const content = {
    ...snapshot,
    foodPublicView: snapshot.foodPublicView && foodTaskRevisionBody(snapshot.foodPublicView),
    foodPlayerView: snapshot.foodPlayerView && foodTaskRevisionBody(snapshot.foodPlayerView),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(content));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

interface SessionStatus {
  readonly status: PlanetSessionSnapshot['status'];
  readonly roomCode: string;
}

export async function openMatchActor({
  storage, onCommit, clock = Date.now, randomSamples, creationSetupFlowVersion = PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION,
  creationCharacterSelectionMs = 30_000,
  creationArtVersion = creationSetupFlowVersion === PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION ? PLANET_BOARDING_DUSK_ART_VERSION : PLANET_ROOM_DRAWING_ART_VERSION,
}: MatchActorOptions): Promise<MatchActor> {
  if (creationArtVersion !== PLANET_ROOM_DRAWING_ART_VERSION && !planetRequiresPrivateFilmSetup(creationArtVersion))
    throw new Error('Unsupported Worker creation art release');
  const authority = openMatchAuthority(storage);
  let tail = Promise.resolve<void>(undefined);
  const ordered = <T>(run: () => Promise<T>): Promise<T> => {
    const next = tail.then(run);
    tail = next.then(() => undefined, () => undefined);
    return next;
  };

  function now(): number {
    const observed = clock();
    if (!Number.isSafeInteger(observed) || observed < 0) throw new Error('Invalid match clock');
    return Math.max(authority.head.clockMs, observed);
  }
  const failure = (code: Extract<PlanetServiceResponse, { ok: false }>['error']['code']): PlanetServiceResponse =>
    ({ ok: false, serverTimeMs: now(), error: { code } });

  function service(store: PlanetPersistence, at: number, creationIdentity?: MatchCreationIdentity) {
    return createPlanetService({
      store, engine, clock: () => at, creationIdentity, randomSamples,
      engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE,
      assetManifestVersion: creationArtVersion,
      setupFlowVersion: creationSetupFlowVersion,
      creationCharacterSelectionMs,
    });
  }

  type Frame = ReturnType<typeof authority.turn>;
  type Service = ReturnType<typeof service>;
  type Wake = { at: number; job: PlanetDeadlineJob | null };

  function nextWake(frame: Frame, matchId: string | null): Wake | null {
    if (matchId === null) return null;
    const session = frame.get<SessionStatus>(sessionKey(matchId));
    if (!session || !['choosing', 'reading', 'boarding', 'running'].includes(session.status)) return null;
    const bots = session.status === 'running' ? frame.get<number>(BOT_WAKE) : null;
    let next: Wake | null = bots === null ? null : { at: bots, job: null };
    for (const job of frame.pendingDeadlines()) {
      if (job.matchId !== matchId) continue;
      const at = Math.max(job.endsAt, job.nextAttemptAt);
      if (!next || at < next.at || at === next.at && next.job && job.taskId < next.job.taskId) next = { at, job };
    }
    return next;
  }

  async function ensureWake(at: number): Promise<void> {
    authority.assertOwner();
    const current = await storage.getAlarm();
    if (current !== null && current <= at) return;
    await storage.setAlarm(at);
    await storage.sync();
    authority.assertOwner();
  }

  async function setBotWake(frame: Frame, at: number | null): Promise<void> {
    await frame.store.transaction(async tx => {
      if (at === null) tx.delete(BOT_WAKE);
      else tx.set(BOT_WAKE, at);
    });
  }

  function publish(event: MatchActorCommit): void {
    try { void Promise.resolve(onCommit?.(Object.freeze(event))).catch(() => undefined); }
    catch { /* Notification delivery is independent of the committed authority. */ }
  }

  async function turn<T>(
    source: Source,
    run: (service: Service, frame: Frame, at: number) => Promise<{ value: T; discard?: boolean; matchId?: string }>,
    creation?: MatchCreationIdentity,
  ): Promise<T> {
    authority.assertOwner();
    const at = now();
    const frame = authority.turn();
    const result = await run(service(frame.store, at, creation), frame, at);
    if (result.discard) return result.value;
    const matchId = result.matchId ?? authority.head.matchId;
    if (matchId !== null) {
      // Pre-arm any newly introduced deadline before the one authority commit.
      // An interrupted turn may leave an early wake, which rechecks saved state.
      const wake = nextWake(frame, matchId);
      if (wake) await ensureWake(wake.at);
    }
    const commit = frame.commit({ matchId, clockMs: at });
    if (commit && matchId !== null) {
      await storage.sync();
      authority.assertOwner();
      publish({ ...commit, matchId, source, serverTimeMs: at });
    }
    return result.value;
  }

  const actor: MatchActor = {
    get matchId() { return authority.head.matchId; },
    get revision() { return authority.head.revision; },

    nextDueAt() {
      return ordered(async () => {
        authority.assertOwner();
        return nextWake(authority.turn(), authority.head.matchId)?.at ?? null;
      });
    },

    async request(uid, input, creation) {
      if (!canAct(uid)) return failure('UNAUTHENTICATED');
      const parsed = PlanetServiceRequestSchema.safeParse(input);
      if (!parsed.success) return failure('INVALID_REQUEST');
      const request = parsed.data;
      if (request.operation === 'create' ? !validCreation(creation) : creation !== undefined)
        return failure('INVALID_REQUEST');

      return ordered(async () => {
        authority.assertOwner();
        const matchId = authority.head.matchId;
        if (creation && matchId !== null && (matchId !== creation.matchId
          || authority.get<SessionStatus>(sessionKey(matchId))?.roomCode !== creation.roomCode)) return failure('NOT_ALLOWED');
        return turn('request', async (planet, frame, at) => {
          const value = await planet.handle(uid, request);
          if (!value.ok && value.error.code === 'UNAVAILABLE') return { value, discard: true };
          if (creation && value.ok) {
            const result = value.result as Partial<MatchCreationIdentity> | null;
            if (result?.matchId !== creation.matchId || result.roomCode !== creation.roomCode)
              throw new Error('Match creation identity mismatch');
            return { value, matchId: creation.matchId };
          }
          if (matchId !== null && frame.changed(sessionKey(matchId))
            && frame.get<SessionStatus>(sessionKey(matchId))?.status === 'running') await setBotWake(frame, at);
          return { value };
        }, creation);
      });
    },

    snapshot(uid, matchId, projection) {
      if (!canAct(uid) || !IdentifierSchema.safeParse(matchId).success
        || projection !== undefined && projection !== PLANET_MATCH_SCREEN_PROJECTION) return Promise.resolve(null);
      return ordered(async () => {
        authority.assertOwner();
        if (matchId !== authority.head.matchId) return null;
        return service(authority.turn().store, now()).readCommittedSnapshot(uid, matchId, projection);
      });
    },

    alarm() {
      return ordered(async () => {
        authority.assertOwner();
        const counts: MatchActorAlarmResult = { attempted: 0, advanced: 0, botInputs: 0 };
        const matchId = authority.head.matchId;
        if (matchId === null) return counts;
        for (let n = 0; n < MAX_WAKE_TURNS; n++) {
          const wake = nextWake(authority.turn(), matchId);
          const at = now();
          if (!wake || wake.at > at) break;
          // The currently firing alarm cannot act as coverage for this turn.
          // Keep a durable recovery wake even if the request dies before commit.
          await ensureWake(at + RETRY_MS);
          counts.attempted++;
          if (wake.job === null) {
            const bots = await turn('bots', async (planet, frame) => {
              const value = await planet.runBots(matchId);
              await setBotWake(frame, null);
              return { value };
            });
            counts.botInputs += bots.accepted;
          } else {
            const job = wake.job;
            const result = await turn('deadline', async (planet, frame, time) => {
              const value = await planet.runDeadline(job);
              const pending = frame.get<PlanetDeadlineJob>('deadline/' + job.taskId);
              if (pending && pending.status !== 'complete') {
                await frame.store.transaction(async tx => {
                  tx.set('deadline/' + job.taskId, { ...pending, nextAttemptAt: time + (value.retryAfterMs ?? RETRY_MS) });
                });
              }
              if (job.kind === 'setup' && value.status === 'advanced'
                && frame.get<SessionStatus>(sessionKey(matchId))?.status === 'running') await setBotWake(frame, time);
              return { value };
            });
            if (result.status === 'advanced') counts.advanced++;
          }
        }
        const next = nextWake(authority.turn(), matchId);
        if (next) await ensureWake(next.at);
        return counts;
      });
    },
  };
  const wake = nextWake(authority.turn(), authority.head.matchId);
  if (wake) await ensureWake(wake.at);
  return actor;
}
