import { createHash } from 'node:crypto';

export const cloudRoomCode = /^[G-Z][A-Z0-9]{5}$/;
const cloudMatch = /^cf1-([G-Z][A-Z0-9]{5})-[0-9a-f]{32}$/;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const firstLetters = 'GHIJKLMNOPQRSTUVWXYZ';

export function roomOf(matchId) {
  return typeof matchId === 'string' ? cloudMatch.exec(matchId)?.[1] : undefined;
}

// Each retry takes the same candidate sequence. Ownership is reserved atomically inside the room.
export function createIdentity(uid, requestId, probe) {
  const hash = createHash('sha256').update(JSON.stringify(['gamen-match-v1', uid, requestId, probe])).digest();
  let roomCode = firstLetters[hash[0] % firstLetters.length];
  for (let i = 1; i < 6; i++) roomCode += alphabet[hash[i] % alphabet.length];
  return { roomCode, matchId: 'cf1-' + roomCode + '-' + hash.subarray(8, 24).toString('hex') };
}

export function requestMatchId(request) {
  return request.operation === 'foodCommand' || request.operation === 'command'
    ? request.request.matchId : request.matchId;
}

export function errorEnvelope(code) {
  return {ok:false,serverTimeMs:Date.now(),error:{code}};
}

const errorStatus = { INVALID_REQUEST:400, UNAUTHENTICATED:401, FORBIDDEN:403, RATE_LIMITED:429,
  REQUEST_ID_CONFLICT:409, COMMAND_ID_CONFLICT:409, UNAVAILABLE:503 };

export function browserResponse(body, origin, status = body?.ok === false ? errorStatus[body.error.code] ?? 200 : 200) {
  const headers = { 'Cache-Control':'no-store, private', 'Content-Type':'application/json; charset=utf-8',
    'X-Content-Type-Options':'nosniff', 'Vary':'Origin' };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(body), {status,headers});
}
