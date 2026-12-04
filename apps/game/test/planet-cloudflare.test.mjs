import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate as flush} from 'node:timers/promises';
import {createCloudflarePlanetAuthority, stagedPlanetRoute} from '../dist/browser/planet-cloudflare.js';
import {readHostedConfiguration} from '../dist/browser/hosted-config.js';

const origin = 'https://planet-staging.example.invalid';
const legacyId = '93b1df8d-fc65-487b-b7ca-e120750c853b';
const roomCode = 'G0AB23';
const matchId = `cf1-${roomCode}-0123456789abcdef0123456789abcdef`;
const digest = '2'.repeat(64);
const startRequest = {operation: 'create', requestId: 'original-open', playerCount: 7};
const passRequest = {operation: 'command', request: {protocolVersion: 3, matchId, phaseId: 'turn-2',
  commandId: 'original-command', command: {type: 'PASS_TURN'}}};
const receipt = {ok: true, serverTimeMs: 2000, result: {receipt: {status: 'accepted'}}};

class Socket extends EventTarget {
  protocol = 'gamen.v1';
  readyState = 0;
  sent = [];
  constructor(url, protocols) { super(); this.url = url; this.protocols = protocols; }
  open() { this.readyState = 1; this.dispatchEvent(new Event('open')); }
  message(data) { this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(data)})); }
  send(text) { this.sent.push(JSON.parse(text)); }
  close(code = 1000) {
    this.readyState = 3;
    const event = new Event('close');
    Object.defineProperty(event, 'code', {value: code});
    this.dispatchEvent(event);
  }
}

function setup(t, respond) {
  let now = 100, uid = 'authorized-phone', sequence = 0;
  const statuses = [], views = [], fetched = [], sockets = [], tokens = [], signedTickets = [], timers = new Map();
  const authority = createCloudflarePlanetAuthority(origin, {
    clock: {now: () => now}, scheduler: {
      setTimeout(fn, delay) { const id = ++sequence; timers.set(id, {fn, at: now + delay}); return id; },
      clearTimeout: id => timers.delete(id),
    },
    currentUid: () => uid,
    async credentials(renew) { tokens.push(renew); return {idToken: 'test-auth', appCheckToken: 'test-app-check'}; },
    async ticketDigest(ticket) { signedTickets.push(ticket); return digest; },
    websocket(url, protocols) { const socket = new Socket(url, protocols); sockets.push(socket); return socket; },
    async fetch(url, options) {
      const request = {url, ...options, body: JSON.parse(options.body)};
      fetched.push(request);
      if (respond) {
        const testResponse = await respond(request, fetched.length);
        if (testResponse) return testResponse;
      }
      return Response.json({ticket: `one-use-${fetched.length}`, expiresAt: 9000, roomCode});
    },
  });
  const observer = new AbortController();
  const watch = (id = matchId) => authority.matchDelivery.watch(id, 'match-screens-1', observer.signal, {
    status: value => statuses.push(value), view: value => views.push(value),
  });
  const jump = async delta => {
    const end = now + delta;
    while (true) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
      await flush();
    }
    now = end;
  };
  t.after(() => authority.dispose());
  return {authority, observer, watch, jump, fetched, statuses, views, sockets, tokens, signedTickets, setUid: next => { uid = next; }};
}

const ready = socket => { socket.open(); socket.message({type: 'ready'}); };
const frame = (revision, id = matchId) => ({type: 'view', revision, serverTimeMs: 2000, snapshot: {matchId: id}});

test('hosted config preserves the existing Firebase fields and strictly bounds the optional match origin', () => {
  const legacy = {projectId: 'gamen-preview', apiKey: 'abcdefghijklmnopqrst', appId: '1:123456:web:abcd', messagingSenderId: '123456',
    authDomain: 'gamen-preview.firebaseapp.com', pageOrigin: 'https://gamen-preview.web.app', recaptchaEnterpriseSiteKey: 'abcdefghijklmnopqrst'};
  assert.deepEqual(readHostedConfiguration(legacy), legacy);
  const projectId = 'gamen-mothership-staging';
  const staging = {...legacy, projectId, authDomain: `${projectId}.firebaseapp.com`, pageOrigin: `https://${projectId}.web.app`};
  const worker = 'https://gamen-match-staging.local-test.workers.dev';
  const config = readHostedConfiguration({...staging, planetAuthority: {version: 'cloudflare-1', origin: worker}});
  assert.equal(config.planetAuthority.origin, worker);
  assert.equal(Object.isFrozen(config.planetAuthority), true);
  for (const bad of [origin, worker + '/', worker + '?ticket=x', worker + ':443', worker + '.invalid',
    'https://unrelated.local-test.workers.dev', 'http://worker.invalid', 'https://user@worker.invalid']) {
    assert.throws(() => readHostedConfiguration({...staging, planetAuthority: {version: 'cloudflare-1', origin: bad}}));
  }
  assert.throws(() => readHostedConfiguration({...staging, planetAuthority: {version: 'cloudflare-1', origin: worker, secret: 'unexpected'}}));
  assert.throws(() => readHostedConfiguration({...legacy, planetAuthority: {version: 'cloudflare-1', origin: worker}}));
});

test('every configured create uses the Worker and only the historical namespaces use Firebase', async t => {
  assert.equal(stagedPlanetRoute(startRequest), 'gateway');
  assert.equal(stagedPlanetRoute({operation: 'requestAdmission', roomCode: 'AB19F0'}), 'firebase');
  assert.equal(stagedPlanetRoute({operation: 'requestAdmission', roomCode}), 'gateway');
  assert.equal(stagedPlanetRoute({operation: 'read', matchId: legacyId}), 'firebase');
  assert.equal(stagedPlanetRoute({operation: 'redeemRecovery', matchId}), 'gateway');
  assert.equal(stagedPlanetRoute(passRequest), 'socket');
  assert.throws(() => stagedPlanetRoute({operation: 'read', matchId: 'fake-old-format'}));
  assert.throws(() => stagedPlanetRoute({operation: 'requestAdmission', roomCode: 'AF1Z00'}));
  const x = setup(t, () => Response.json({ok: true, serverTimeMs: 2000, result: {matchId: legacyId, roomCode: 'A0A010'}}));
  x.watch(legacyId);
  assert.deepEqual(x.statuses, ['firebase']);
  assert.equal(x.fetched.length, 0);
  await assert.rejects(() => x.authority.gatewayRequest(startRequest));
  assert.deepEqual(x.fetched.map(entry => entry.url), [`${origin}/v1/request`]);
  assert.deepEqual(x.fetched[0].body, startRequest);
});

test('auth and App Check travel in access headers, one exact ticket in hello, and the room sends ordered views', async t => {
  const x = setup(t);
  x.watch(); await flush();
  const socket = x.sockets[0];
  assert.deepEqual(x.fetched[0].body, {matchId, projection: 'match-screens-1'});
  assert.deepEqual(x.fetched[0].headers, {'content-type': 'application/json', authorization: 'Bearer test-auth', 'X-Firebase-AppCheck': 'test-app-check'});
  assert.equal(x.fetched[0].url, `${origin}/v1/access`);
  assert.equal(x.fetched[0].redirect, 'error');
  assert.equal(socket.url, `wss://planet-staging.example.invalid/v1/rooms/${roomCode}`);
  assert.deepEqual(socket.protocols, ['gamen.v1', `gamen.bind.${digest}`]);
  assert.deepEqual(x.signedTickets, ['one-use-1']);
  await assert.rejects(() => x.authority.command(passRequest));
  socket.open();
  assert.deepEqual(socket.sent, [{type: 'hello', ticket: 'one-use-1'}]);
  socket.message({type: 'ready'});
  assert.deepEqual(x.statuses, ['connected']);
  assert.deepEqual(socket.sent[1], {type: 'observe', matchId});
  socket.message(frame(1)); socket.message(frame(3)); socket.message(frame(2)); socket.message(frame(3));
  assert.deepEqual(x.views.map(view => view.revision), [1, 3]);
  socket.message(frame(4, legacyId));
  await x.jump(12000);
  assert.deepEqual(x.statuses, ['connected', 'denied']);
  assert.equal(x.sockets.length, 1);
});

test('clock replies are scoped and a pending command keeps its original identity across a disconnect', async t => {
  const x = setup(t);
  x.watch(); await flush();
  const first = x.sockets[0]; ready(first); first.message(frame(1));
  const original = x.authority.command(passRequest);
  const pendingCommand = first.sent.at(-1);
  const clockReply = x.authority.matchDelivery.clock(matchId, new AbortController().signal);
  const pendingClock = first.sent.at(-1);
  first.message({type: 'reply', id: pendingClock.id, response: receipt});
  first.message({type: 'clock', id: pendingClock.id, receivedAt: 1999, serverTimeMs: 2000});
  assert.deepEqual(await clockReply, {requestedAt: 100, receivedAt: 100, serverReceivedAtMs: 1999, serverTimeMs: 2000});
  const rejected = assert.rejects(original);
  first.close(4001);
  await rejected;
  assert.deepEqual(x.statuses, ['connected', 'disconnected']);
  await x.jump(250);
  const second = x.sockets[1]; ready(second); second.message(frame(1));
  assert.deepEqual(x.tokens, [false, true]);
  assert.deepEqual(second.sent.map(message => message.type), ['hello', 'observe']);
  first.message(frame(10));
  assert.equal(x.views.length, 2);
  const retried = x.authority.command(passRequest);
  const retryPacket = second.sent.at(-1);
  assert.notEqual(retryPacket.id, pendingCommand.id);
  assert.deepEqual(retryPacket.request, pendingCommand.request);
  second.message({type: 'reply', id: retryPacket.id, response: receipt});
  second.message({type: 'reply', id: retryPacket.id, response: {ok: true, serverTimeMs: 2000, result: {ignored: true}}});
  assert.deepEqual(await retried, receipt);
  second.close(4003);
  await x.jump(12000);
  assert.equal(x.statuses.at(-1), 'denied');
  assert.equal(x.sockets.length, 2);
});

test('a reconnect or a network fault cannot reuse an old socket or start a Firebase round trip', async t => {
  const x = setup(t, (_request, n) => n === 1 ? Response.json({ticket: 'wrong-scope', roomCode: 'G0A999', expiresAt: 9000}) : undefined);
  x.watch(); await flush();
  assert.equal(x.sockets.length, 0);
  assert.deepEqual(x.statuses, ['disconnected']);
  await x.jump(250);
  assert.equal(x.sockets.length, 1);
  ready(x.sockets[0]);
  x.authority.network(false);
  await x.jump(10000);
  assert.equal(x.sockets.length, 1);
  x.authority.network(true);
  await x.jump(1000);
  assert.equal(x.sockets.length, 2);
  x.observer.abort();
  await x.jump(10000);
  assert.equal(x.sockets.length, 2);
  assert.ok(x.fetched.every(entry => entry.url === `${origin}/v1/access`));
});

test('403 and legacy-namespace mismatches never try the socket, and 401 renews once before attach', async t => {
  const denied = setup(t, () => new Response(null, {status: 403}));
  denied.watch(); await flush(); await denied.jump(12000);
  assert.deepEqual(denied.statuses, ['denied']);
  assert.equal(denied.fetched.length, 1);
  assert.equal(denied.sockets.length, 0);
  const renewed = setup(t, (_request, n) => n === 1 ? new Response(null, {status: 401}) : undefined);
  renewed.watch(); await flush();
  assert.deepEqual(renewed.tokens, [false, true]);
  assert.equal(renewed.sockets.length, 1);
  renewed.setUid('different-account');
  renewed.sockets[0].open();
  assert.deepEqual(renewed.sockets[0].sent, []);
});
