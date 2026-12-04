import type {ClockSample} from '../clock/server-clock.js';
import type {ClientPorts} from '../ports.js';
import type {PlanetMatchDelivery, MatchDeliveryStatus} from '../planet/match-delivery.js';
import type {PlanetServiceRequest} from '../planet/request.js';
import {readPlanetServiceAnswer} from '../planet/session.js';

const LEGACY_MATCH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY_ROOM = /^[0-9A-F]{6}$/;
const CLOUDFLARE_MATCH = /^cf1-([G-Z][A-Z0-9]{5})-[0-9a-f]{32}$/;
const CLOUDFLARE_ROOM = /^[G-Z][A-Z0-9]{5}$/;
const FIRST_FRAME_MS = 8_000;
const CONNECT_MS = 10_000;
const COMMAND_MS = 8_000;
const MAX_FRAME = 8 * 1024 * 1024;
const MAX_CALLS = 32;
const MIN_RETRY_MS = 250;
const MAX_RETRY_MS = 4_000;

type WireRecord = Record<string, unknown>;
type MatchRequest = Exclude<PlanetServiceRequest, {operation: 'create' | 'requestAdmission'}>;
export type StagedRequestRoute = 'firebase' | 'gateway' | 'socket';

export function cloudflareRoomCode(matchId: string): string | null {
  return CLOUDFLARE_MATCH.exec(matchId)?.[1] ?? null;
}

function matchIdFor(request: MatchRequest): string {
  return 'matchId' in request ? request.matchId : request.request.matchId;
}

export function stagedPlanetRoute(request: PlanetServiceRequest): StagedRequestRoute {
  if (request.operation === 'create') return 'gateway';
  if (request.operation === 'requestAdmission') {
    if (LEGACY_ROOM.test(request.roomCode)) return 'firebase';
    if (CLOUDFLARE_ROOM.test(request.roomCode)) return 'gateway';
  } else {
    const matchId = matchIdFor(request);
    if (LEGACY_MATCH.test(matchId)) return 'firebase';
    if (cloudflareRoomCode(matchId)) return request.operation === 'redeemRecovery' ? 'gateway' : 'socket';
  }
  throw new Error('Unrecognized Planet authority identifier');
}

const readObject = (value: unknown): WireRecord | null => value !== null && typeof value === 'object' && !Array.isArray(value)
  ? value as WireRecord : null;
const exact = (value: WireRecord, keys: readonly string[]) => Object.keys(value).length === keys.length
  && keys.every(key => Object.hasOwn(value, key));
const stamp = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const unavailable = () => new Error('Cloudflare match authority is unavailable');

class AccessDenied extends Error {}

/** Abort token acquisition immediately while guarding against late SDK completion. */
function abortable<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const stopped = () => reject(signal.reason);
    if (signal.aborted) stopped();
    else signal.addEventListener('abort', stopped, {once: true});
    void work.then(value => {
      signal.removeEventListener('abort', stopped);
      if (!signal.aborted) resolve(value);
    }, reason => {
      signal.removeEventListener('abort', stopped);
      reject(reason);
    });
  });
}

interface CloudflarePorts extends ClientPorts {
  readonly fetch: typeof globalThis.fetch;
  readonly websocket: (url: string, protocols: string[]) => WebSocket;
  ticketDigest(ticket: string): Promise<string>;
  currentUid(): string | null;
  credentials(renew: boolean): Promise<{idToken: string; appCheckToken: string}>;
}
type Receiver = Parameters<PlanetMatchDelivery['watch']>[3];
interface PendingCall {readonly kind: 'clock' | 'reply'; resolve(payload: unknown, arrivedAt: number): void; reject(): void}
interface Channel {
  readonly socket: WebSocket;
  readonly abort: AbortController;
  readonly calls: Map<string, PendingCall>;
  helloSent: boolean;
  ready: boolean;
  sequence: number;
  timer: unknown;
}
interface Scope {
  readonly uid: string;
  readonly matchId: string;
  readonly roomCode: string;
  readonly receive: Receiver;
  readonly signal: AbortSignal;
  readonly stop: () => void;
  attempt: AbortController | null;
  channel: Channel | null;
  retry: unknown;
  retryMs: number;
  denied: boolean;
  renew: boolean;
}

/** One browser socket for the active authenticated Planet match, with independently settled original calls. */
export function createCloudflarePlanetAuthority(origin: string, ports: CloudflarePorts) {
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin) throw unavailable();
  const socketOrigin = `wss://${url.host}`;
  const {scheduler, clock} = ports;
  let current: Scope | null = null, ordinal = 0, online = true, disposed = false;
  const active = (scope: Scope) => !disposed && online && current === scope && !scope.signal.aborted
    && !scope.denied && ports.currentUid() === scope.uid;

  async function post(path: '/v1/request' | '/v1/access', body: unknown, uid: string, signal: AbortSignal, renew = false) {
    const check = () => {
      signal.throwIfAborted();
      if (disposed || ports.currentUid() !== uid) throw unavailable();
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      check();
      const {idToken, appCheckToken} = await abortable(signal, ports.credentials(renew || attempt === 1));
      check();
      if (!idToken || !appCheckToken) throw unavailable();
      const response = await ports.fetch(`${origin}${path}`, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
        headers: {'content-type': 'application/json', authorization: `Bearer ${idToken}`, 'X-Firebase-AppCheck': appCheckToken},
        body: JSON.stringify(body),
      });
      check();
      if (response.redirected) throw unavailable();
      if (path === '/v1/access' && response.status === 403) {
        void response.body?.cancel().catch(() => {});
        throw new AccessDenied();
      }
      if (response.status === 401 && attempt === 0 && !renew) {
        void response.body?.cancel().catch(() => {});
        continue;
      }
      const text = await abortable(signal, response.text());
      check();
      if (text.length > MAX_FRAME) throw unavailable();
      return {accepted: response.ok, payload: JSON.parse(text) as unknown};
    }
    throw unavailable();
  }

  async function gatewayRequest(request: PlanetServiceRequest): Promise<unknown> {
    const uid = ports.currentUid();
    if (!uid || stagedPlanetRoute(request) !== 'gateway') throw unavailable();
    const lifetime = new AbortController();
    const timer = scheduler.setTimeout(() => lifetime.abort(), CONNECT_MS);
    try {
      const {accepted, payload} = await post('/v1/request', request, uid, lifetime.signal);
      const answer = readPlanetServiceAnswer(payload);
      if (!answer || answer.ok && !accepted) throw unavailable();
      if (answer.ok) {
        const result = readObject(answer.result);
        const matchId = typeof result?.matchId === 'string' ? result.matchId : '';
        const roomCode = cloudflareRoomCode(matchId);
        if (!roomCode || request.operation === 'create' && result?.roomCode !== roomCode ||
          request.operation === 'requestAdmission' && request.roomCode !== roomCode ||
          request.operation === 'redeemRecovery' && request.matchId !== matchId) throw unavailable();
      }
      return payload;
    } finally { scheduler.clearTimeout(timer); }
  }

  function clearTimer(channel: Channel) {
    if (channel.timer !== null) scheduler.clearTimeout(channel.timer);
    channel.timer = null;
  }

  function closeChannel(scope: Scope) {
    const channel = scope.channel;
    if (!channel) return;
    scope.channel = null;
    channel.abort.abort();
    clearTimer(channel);
    for (const call of channel.calls.values()) call.reject();
    if (channel.socket.readyState < 2) channel.socket.close();
  }

  function cancelAttempt(scope: Scope) {
    scope.attempt?.abort();
    scope.attempt = null;
    if (scope.retry !== null) scheduler.clearTimeout(scope.retry);
    scope.retry = null;
  }

  function stop(scope: Scope) {
    if (current !== scope) return;
    current = null;
    scope.signal.removeEventListener('abort', scope.stop);
    cancelAttempt(scope);
    closeChannel(scope);
  }

  function retry(scope: Scope) {
    if (!active(scope) || scope.retry !== null || scope.attempt || scope.channel) return;
    scope.retry = scheduler.setTimeout(() => {
      scope.retry = null;
      void start(scope);
    }, scope.retryMs);
    scope.retryMs = Math.min(scope.retryMs * 2, MAX_RETRY_MS);
  }

  function disconnect(scope: Scope, denied = false) {
    if (current !== scope) return;
    if (denied) scope.denied = true;
    cancelAttempt(scope);
    closeChannel(scope);
    scope.receive.status(denied ? 'denied' : 'disconnected');
    if (!denied) retry(scope);
  }

  function attach(scope: Scope, initialTicket: string, digest: string) {
    const socket = ports.websocket(`${socketOrigin}/v1/rooms/${scope.roomCode}`, ['gamen.v1', `gamen.bind.${digest}`]);
    const channel: Channel = {socket, calls: new Map(), abort: new AbortController(), helloSent: false,
      ready: false, sequence: -1, timer: null};
    scope.channel = channel;
    let ticket: string | null = initialTicket;
    const listener = {signal: channel.abort.signal};
    const accepts = () => active(scope) && scope.channel === channel;
    channel.timer = scheduler.setTimeout(() => disconnect(scope), CONNECT_MS);

    socket.addEventListener('open', () => {
      if (!accepts() || !ticket || channel.helloSent) return;
      if (socket.protocol !== 'gamen.v1') { disconnect(scope, true); return; }
      const hello = JSON.stringify({type: 'hello', ticket});
      ticket = null;
      channel.helloSent = true;
      try { socket.send(hello); } catch { disconnect(scope); }
    }, listener);
    socket.addEventListener('close', event => {
      if (!accepts()) return;
      if (event.code === 4001) scope.renew = true;
      disconnect(scope, event.code === 4003);
    }, listener);
    socket.addEventListener('message', event => {
      const arrivedAt = clock.now();
      if (!accepts()) return;
      if (typeof event.data !== 'string' || event.data.length > MAX_FRAME) { disconnect(scope, true); return; }
      let raw: WireRecord | null;
      try { raw = readObject(JSON.parse(event.data)); } catch { raw = null; }
      if (!raw) { disconnect(scope, true); return; }
      if (!channel.ready) {
        if (!channel.helloSent || raw.type !== 'ready' || !exact(raw, ['type'])) { disconnect(scope, true); return; }
        clearTimer(channel);
        channel.ready = true;
        try { socket.send(JSON.stringify({type: 'observe', matchId: scope.matchId})); }
        catch { disconnect(scope); return; }
        channel.timer = scheduler.setTimeout(() => disconnect(scope), FIRST_FRAME_MS);
        scope.receive.status('connected');
        return;
      }
      if (raw.type === 'view') {
        if (!exact(raw, ['type', 'revision', 'serverTimeMs', 'snapshot']) || !stamp(raw.revision)
          || !stamp(raw.serverTimeMs) || readObject(raw.snapshot)?.matchId !== scope.matchId) { disconnect(scope, true); return; }
        if (raw.revision <= channel.sequence) return;
        channel.sequence = raw.revision;
        clearTimer(channel);
        scope.retryMs = MIN_RETRY_MS;
        scope.receive.view({revision: raw.revision, serverTimeMs: raw.serverTimeMs, snapshot: raw.snapshot});
        return;
      }
      if (typeof raw.id !== 'string') return;
      const call = channel.calls.get(raw.id);
      if (!call || call.kind !== raw.type) return;
      if (raw.type === 'reply' && exact(raw, ['type', 'id', 'response']) && readPlanetServiceAnswer(raw.response)) {
        call.resolve(raw.response, arrivedAt);
      } else if (raw.type === 'clock' && exact(raw, ['type', 'id', 'receivedAt', 'serverTimeMs']) && stamp(raw.receivedAt)
        && stamp(raw.serverTimeMs) && raw.receivedAt <= raw.serverTimeMs) {
        call.resolve({serverReceivedAtMs: raw.receivedAt, serverTimeMs: raw.serverTimeMs}, arrivedAt);
      }
    }, listener);
  }

  async function start(scope: Scope) {
    if (!active(scope) || scope.attempt || scope.channel) return;
    const attempt = new AbortController();
    scope.attempt = attempt;
    const timer = scheduler.setTimeout(() => attempt.abort(), CONNECT_MS);
    try {
      const {accepted, payload} = await post('/v1/access', {matchId: scope.matchId, projection: 'match-screens-1'},
        scope.uid, attempt.signal, scope.renew);
      if (!active(scope) || scope.attempt !== attempt) return;
      attempt.signal.throwIfAborted();
      const grant = readObject(payload);
      if (!accepted || !grant || !exact(grant, ['ticket', 'expiresAt', 'roomCode']) || grant.roomCode !== scope.roomCode ||
        !stamp(grant.expiresAt) || typeof grant.ticket !== 'string' || grant.ticket.length < 1 || grant.ticket.length > 4096) throw unavailable();
      const digest = await abortable(attempt.signal, ports.ticketDigest(grant.ticket));
      if (!active(scope) || scope.attempt !== attempt) return;
      attempt.signal.throwIfAborted();
      if (!/^[0-9a-f]{64}$/.test(digest)) throw unavailable();
      scope.renew = false;
      attach(scope, grant.ticket, digest);
    } catch (reason) {
      if (active(scope) && scope.attempt === attempt) disconnect(scope, reason instanceof AccessDenied);
    } finally {
      scheduler.clearTimeout(timer);
      if (scope.attempt === attempt) scope.attempt = null;
    }
  }

  const watch: PlanetMatchDelivery['watch'] = (matchId, _projection, signal, receive) => {
    if (current) stop(current);
    if (disposed || signal.aborted) return;
    if (LEGACY_MATCH.test(matchId)) { receive.status('firebase'); return; }
    const uid = ports.currentUid(), roomCode = cloudflareRoomCode(matchId);
    if (!uid || !roomCode) { receive.status('denied'); return; }
    const scope: Scope = {uid, matchId, roomCode, receive, signal, stop: () => stop(scope),
      attempt: null, channel: null, retry: null, retryMs: MIN_RETRY_MS, denied: false, renew: false};
    current = scope;
    signal.addEventListener('abort', scope.stop, {once: true});
    if (online) void start(scope);
    else receive.status('disconnected');
  };

  function call(matchId: string, request: PlanetServiceRequest | null, signal?: AbortSignal): Promise<unknown> {
    const scope = current, channel = scope?.channel;
    const release = request?.operation === 'foodCommand' && request.request.command.type === 'TASK_PRESS'
      && request.request.command.input.kind === 'HOLD' && request.request.command.input.edge === 'UP';
    const callLimit = !request || release ? MAX_CALLS : MAX_CALLS - 2;
    if (!scope || !channel || !active(scope) || scope.matchId !== matchId || !channel.ready || signal?.aborted ||
      channel.socket.readyState !== 1 || channel.calls.size >= callLimit || ordinal >= Number.MAX_SAFE_INTEGER) return Promise.reject(unavailable());
    const id = `q-${++ordinal}`;
    const requestedAt = clock.now();
    return new Promise((resolve, reject) => {
      const finish = (ok: boolean, value?: unknown) => {
        if (!channel.calls.delete(id)) return;
        scheduler.clearTimeout(timer);
        signal?.removeEventListener('abort', failed);
        if (ok) resolve(value); else reject(unavailable());
      };
      const failed = () => finish(false);
      const timer = scheduler.setTimeout(failed, COMMAND_MS);
      channel.calls.set(id, {kind: request ? 'reply' : 'clock', reject: failed, resolve(payload, arrivedAt) {
        const sample = payload as Pick<ClockSample, 'serverReceivedAtMs' | 'serverTimeMs'>;
        finish(true, request ? payload : {...sample, requestedAt, receivedAt: arrivedAt});
      }});
      signal?.addEventListener('abort', failed, {once: true});
      try { channel.socket.send(JSON.stringify(request ? {type: 'call', id, request} : {type: 'clock', id})); }
      catch { failed(); disconnect(scope); }
    });
  }

  const matchDelivery: PlanetMatchDelivery = {
    watch,
    clock(matchId, signal) { return call(matchId, null, signal) as Promise<ClockSample>; },
    reconnect(matchId) { if (current?.matchId === matchId && !current.denied) disconnect(current); },
  };
  return {
    matchDelivery, gatewayRequest,
    command(request: PlanetServiceRequest, signal?: AbortSignal): Promise<unknown> {
      if (request.operation === 'create' || request.operation === 'requestAdmission' || request.operation === 'read' ||
        stagedPlanetRoute(request) !== 'socket') return Promise.reject(unavailable());
      return call(matchIdFor(request), request, signal);
    },
    network(available: boolean) {
      if (disposed || online === available) return;
      online = available;
      if (!current || current.denied) return;
      if (available) retry(current);
      else disconnect(current);
    },
    dispose() { disposed = true; if (current) stop(current); },
  };
}
