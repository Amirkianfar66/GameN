import { PlanetServiceRequestSchema } from '@mothership/contracts';
import { AccessError, verifyCaller } from './identity.mjs';
import { browserResponse, cloudRoomCode, createIdentity, errorEnvelope, roomOf } from './routing.mjs';

const SOCKET_PATH = /^\/v1\/rooms\/([G-Z][A-Z0-9]{5})$/;
const ALLOWED_HEADERS = ['authorization','content-type','x-firebase-appcheck'];
const MAX_BOOTSTRAP_BYTES = 16_384;

async function readJson(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
      || Number(request.headers.get('Content-Length')) > MAX_BOOTSTRAP_BYTES || !request.body) {
    throw new AccessError('INVALID_REQUEST');
  }
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BOOTSTRAP_BYTES) { await reader.cancel(); throw new AccessError('INVALID_REQUEST'); }
    parts.push(value);
  }
  try { return JSON.parse(await new Blob(parts).text()); }
  catch { throw new AccessError('INVALID_REQUEST'); }
}

async function bootstrap(namespace, uid, input) {
  const parsed = PlanetServiceRequestSchema.safeParse(input);
  if (!parsed.success) return errorEnvelope('INVALID_REQUEST');
  const request = parsed.data;
  if (request.operation === 'create') {
    for (let probe = 0; probe < 8; probe++) {
      const identity = createIdentity(uid, request.requestId, probe);
      const result = await namespace.getByName(identity.roomCode).bootstrap(uid, request, identity);
      if (!result.collision) return result.response;
    }
    return errorEnvelope('UNAVAILABLE');
  }
  const code = request.operation === 'requestAdmission' ? request.roomCode :
    request.operation === 'redeemRecovery' ? roomOf(request.matchId) : undefined;
  if (!code || !cloudRoomCode.test(code)) return errorEnvelope('INVALID_REQUEST');
  const result = await namespace.getByName(code).bootstrap(uid, request, null);
  return result.response;
}

export function createGateway(authenticate = verifyCaller) {
  return { async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') return browserResponse({
      runtime:'cloudflare-1',sourceCommit:env.RELEASE_SHA ?? null,
    }, null);
    const origin = request.headers.get('Origin');
    if (origin !== env.APP_ORIGIN || url.search) return browserResponse(errorEnvelope('FORBIDDEN'), null);
    const socket = SOCKET_PATH.exec(url.pathname);
    if (socket && request.method === 'GET' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      return env.MATCHES.getByName(socket[1]).fetch(request);
    }
    if (url.pathname !== '/v1/request' && url.pathname !== '/v1/access') {
      return browserResponse(errorEnvelope('INVALID_REQUEST'),origin,404);
    }
    if (request.method === 'OPTIONS') {
      const requested = (request.headers.get('Access-Control-Request-Headers') ?? '').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
      if (request.headers.get('Access-Control-Request-Method') !== 'POST' || requested.some(h=>!ALLOWED_HEADERS.includes(h))) {
        return browserResponse(errorEnvelope('INVALID_REQUEST'),origin);
      }
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST',
        'Access-Control-Allow-Headers':ALLOWED_HEADERS.join(', '),'Access-Control-Max-Age':'600','Vary':'Origin, Access-Control-Request-Headers'}});
    }
    if (request.method !== 'POST') return browserResponse(errorEnvelope('INVALID_REQUEST'),origin,405);
    try {
      const identity = await authenticate(request.headers,env);
      const input = await readJson(request);
      if (url.pathname === '/v1/request') return browserResponse(await bootstrap(env.MATCHES,identity.uid,input),origin);
      const code = roomOf(input?.matchId);
      if (!code || input?.projection !== 'match-screens-1' || Object.keys(input).length !== 2) throw new AccessError('INVALID_REQUEST');
      return browserResponse(await env.MATCHES.getByName(code).access(identity.uid,identity.expiresAt,input.matchId),origin);
    } catch (error) {
      return browserResponse(errorEnvelope(error instanceof AccessError ? error.code : 'UNAVAILABLE'),origin);
    }
  }};
}
