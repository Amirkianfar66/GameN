import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = process.env.GAMEN_WORKER_TEST_DEPENDENCIES;
const require = packageRoot
  ? createRequire(join(packageRoot, 'package.json'))
  : createRequire(import.meta.url);
const { build } = require('esbuild');
const { Miniflare } = require('miniflare');
const entry = fileURLToPath(new URL('./fixture-worker.mjs', import.meta.url));

let compiledWorker;
function bundle() {
  compiledWorker ??= build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    external: ['cloudflare:workers'],
    write: false,
  }).then(output => output.outputFiles[0].text);
  return compiledWorker;
}

const initialCreateRoute = Object.freeze({ matchId: 'cf1-GBCD82-00000000000000000000000000000001', roomCode: 'GBCD82' });

export async function makeMatchFixture(t, createRoute = initialCreateRoute) {
  const persist = await mkdtemp(join(tmpdir(), 'gamen-workerd-match-'));
  let mf;
  let stub;
  async function close() {
    if (mf) {
      await mf.dispose();
      mf = undefined;
    }
  }
  t.after(async () => {
    try { await close(); }
    finally { await rm(persist, { recursive: true, force: true }); }
  });
  async function restart() {
    await close();
    mf = new Miniflare({
      modules: true,
      script: await bundle(),
      compatibilityDate: '2026-04-15',
      durableObjects: { MATCH: { className: 'MatchFixture', useSQLite: true } },
      durableObjectsPersist: persist,
    });
    const ns = await mf.getDurableObjectNamespace('MATCH');
    stub = ns.get(ns.idFromName(createRoute.roomCode));
  }
  function dispatch(input) {
    return stub.fetch('https://fixture.invalid/match', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }
  async function read(input) {
    const response = await dispatch(input);
    if (response.status !== 200) assert.equal(response.status, 200, await response.text());
    return response.json();
  }
  await restart();
  return {
    createRoute,
    restart,
    async request(uid, request, route = request.operation === 'create' ? createRoute : undefined) {
      return read({ action: 'request', uid, request, createRoute: route });
    },
    snapshot(uid, matchId = createRoute.matchId) {
      return read({ action: 'snapshot', uid, matchId });
    },
    snapshotContent(uid, matchId = createRoute.matchId) {
      return read({ action: 'snapshot-content', uid, matchId });
    },
    setClock(at) {
      return read({ action: 'clock', at });
    },
    advance(at) {
      return read({ action: 'advance', at });
    },
    nextDueAt() {
      return read({ action: 'next-due' });
    },
    deliverPlatformAlarm(at, delayMs) {
      return read({ action: 'platform-alarm', at, delayMs });
    },
    storage() {
      return read({ action: 'storage' });
    },
    loseReply(uid, request) {
      return dispatch({ action: 'lost-reply', uid, request });
    },
    faultRequest(uid, request) {
      return read({ action: 'faulted-request', uid, request });
    },
  };
}
