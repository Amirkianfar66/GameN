import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const { vars: config } = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
const worker = fileURLToPath(new URL('../src/worker.mjs', import.meta.url));
const actor = fileURLToPath(new URL('../src/actor/index.ts', import.meta.url));
const initialTime = 1_800_000_000_000;
const scripts = new Map();
const profiles = {
  current: { artVersion: 'design-0.10.2' },
  oldBoarding: { artVersion: 'design-0.10.0' },
  dusk: { artVersion: 'design-0.10.1' },
  flow3: { artVersion: 'design-0.10.0', selectionMs: 30_000, setupFlowVersion: 3 },
  paintedRooms: { artVersion: 'design-0.10.3' },
};

// The production gateway, authentication and socket handlers run unchanged.
// Only this test bundle can control the authority clock through a local DO stub.
function bundle(setupFlowVersion) {
  if (!scripts.has(setupFlowVersion)) {
    const creationOptions = setupFlowVersion === undefined ? {} : { creationSetupFlowVersion: setupFlowVersion };
    const source = `
      import gateway, { MatchSession as ProductionMatchSession } from './worker.mjs';
      import { setFixtureTime } from 'match-test:reading-clock';
      export class MatchSession extends ProductionMatchSession {
        async advanceFixture(at) {
          await this.ready;
          setFixtureTime(this.ctx.storage, at);
          await this.alarm();
        }
      }
      export default gateway;
    `;
    scripts.set(setupFlowVersion, build({
      stdin: { contents: source, resolveDir: dirname(worker) },
      format: 'esm', target: 'es2022', platform: 'browser', bundle: true, write: false,
      external: ['node:*', 'cloudflare:workers'],
      plugins: [{
        name: 'role-reading-clock',
        setup(builder) {
          builder.onResolve({ filter: /^(match-test:reading-clock|\.\/actor\/index\.ts)$/ }, args => {
            if (args.path === 'match-test:reading-clock' || args.importer === worker) {
              return { path: 'clock', namespace: 'match-test' };
            }
          });
          builder.onLoad({ filter: /^clock$/, namespace: 'match-test' }, () => ({
            contents: `
              import { openMatchActor as productionOpen } from ${JSON.stringify(actor)};
              export { snapshotContentKey } from ${JSON.stringify(actor)};
              const clocks = new WeakMap();
              export function setFixtureTime(storage, at) { clocks.set(storage, at); }
              export function openMatchActor(options) {
                return productionOpen({
                  ...options,
                  clock: () => clocks.get(options.storage) ?? ${initialTime},
                  randomSamples: () => Array(64).fill(0.999999),
                  ...${JSON.stringify(creationOptions)},
                });
              }
            `,
            resolveDir: dirname(actor),
          }));
        },
      }],
    }).then(result => result.outputFiles[0].text));
  }
  return scripts.get(setupFlowVersion);
}

export async function makeRoleReadingFixture(t, creationProfile = 'current') {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const keyId = 'local-reading-key';
  const jwks = { keys: [{ ...await exportJWK(publicKey), kid: keyId, alg: 'RS256' }] };
  const time = Math.floor(Date.now() / 1000);
  const sign = claims => new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: keyId, typ: 'JWT' })
    .setIssuedAt(time - 1).setExpirationTime(time + 300).sign(privateKey);
  const appCheck = await sign({
    iss: 'https://firebaseappcheck.googleapis.com/' + config.FIREBASE_PROJECT_NUMBER,
    aud: ['projects/' + config.FIREBASE_PROJECT_NUMBER], sub: config.FIREBASE_APP_ID,
  });
  const dir = await mkdtemp(join(tmpdir(), 'gamen-role-reading-'));
  const sockets = new Set();
  const tokens = new Map();
  let instance;
  let callNumber = 0;

  async function stop() {
    for (const ws of sockets) {
      try { ws.close(1000); } catch { /* Already closed. */ }
    }
    sockets.clear();
    await instance?.dispose();
    instance = undefined;
  }
  t.after(async () => {
    try { await stop(); } finally { await rm(dir, { recursive: true, force: true }); }
  });

  async function start(profile = 'current') {
    await stop();
    const settings = profiles[profile];
    assert.ok(settings, 'known test creation profile');
    instance = new Miniflare({
      modules: true, script: await bundle(settings.setupFlowVersion), compatibilityDate: '2026-04-15',
      compatibilityFlags: ['nodejs_compat'], bindings: {
        ...config,
        NEW_MATCH_ART_VERSION: settings.artVersion,
        NEW_MATCH_CHARACTER_SELECTION_MS: settings.selectionMs ?? config.NEW_MATCH_CHARACTER_SELECTION_MS,
      },
      durableObjects: { MATCHES: { className: 'MatchSession', useSQLite: true } },
      durableObjectsPersist: dir,
      outboundService: request => {
        assert.ok([
          'https://firebaseappcheck.googleapis.com/v1/jwks',
          'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
        ].includes(request.url));
        return Response.json(jwks);
      },
    });
  }

  async function post(uid, path, body, { attest = true } = {}) {
    const headers = { Origin: config.APP_ORIGIN, 'Content-Type': 'application/json' };
    if (uid) {
      if (!tokens.has(uid)) tokens.set(uid, sign({
        iss: 'https://securetoken.google.com/' + config.FIREBASE_PROJECT_ID,
        aud: config.FIREBASE_PROJECT_ID, sub: uid, auth_time: time - 2,
      }));
      headers.Authorization = 'Bearer ' + await tokens.get(uid);
    }
    if (attest) headers['X-Firebase-AppCheck'] = appCheck;
    const response = await instance.dispatchFetch('https://worker.invalid' + path, {
      method: 'POST', headers, body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  const access = (uid, matchId, options) => post(uid, '/v1/access', { matchId, projection: 'match-screens-1' }, options);
  async function connect(uid, room) {
    const grant = await access(uid, room.matchId);
    assert.equal(grant.status, 200);
    const { ticket } = grant.body;
    const upgrade = await instance.dispatchFetch('https://worker.invalid/v1/rooms/' + room.roomCode, { headers: {
      Origin: config.APP_ORIGIN,
      Upgrade: 'websocket',
      'Sec-WebSocket-Protocol': 'gamen.v1, gamen.bind.' + createHash('sha256').update(ticket).digest('hex'),
    } });
    assert.equal(upgrade.status, 101);
    const socket = upgrade.webSocket;
    const queued = [];
    const receivedViews = [];
    const waiters = new Set();
    const closed = new Promise(resolve => socket.addEventListener('close', event => resolve(event.code), { once: true }));
    socket.addEventListener('message', event => {
      const frame = JSON.parse(event.data);
      queued.push(frame);
      if (frame.type === 'view') receivedViews.push(frame.snapshot);
      for (const check of waiters) check();
    });
    socket.accept();
    sockets.add(socket);

    const send = frame => socket.send(JSON.stringify(frame));
    function next(predicate, message = uid) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiters.delete(check);
          reject(new Error('Timed out waiting for a match frame for ' + message));
        }, 6_000);
        function check() {
          const index = queued.findIndex(predicate);
          if (index < 0) return;
          clearTimeout(timer);
          waiters.delete(check);
          resolve(queued.splice(index, 1)[0]);
        }
        waiters.add(check);
        check();
      });
    }
    async function call(request) {
      const id = 'q-' + ++callNumber;
      const reply = next(frame => frame.type === 'reply' && frame.id === id, request.operation + ' for ' + uid);
      send({ type: 'call', id, request: { matchId: room.matchId, ...request } });
      return (await reply).response;
    }
    async function view(predicate = () => true) {
      return (await next(frame => frame.type === 'view' && predicate(frame.snapshot))).snapshot;
    }
    send({ type: 'hello', ticket });
    await next(frame => frame.type === 'ready');
    send({ type: 'observe', matchId: room.matchId });
    return {
      call, view, closed, receivedViews,
      read: () => call({ operation: 'read', projection: 'match-screens-1' }),
    };
  }

  await start(creationProfile);
  return {
    access, connect, post, restart: start,
    async advance(room, at) {
      const ns = await instance.getDurableObjectNamespace('MATCHES');
      return ns.get(ns.idFromName(room.roomCode)).advanceFixture(at);
    },
  };
}
