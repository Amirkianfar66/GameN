import { createRemoteJWKSet, errors, jwtVerify } from 'jose';

const authKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const appKeys = createRemoteJWKSet(new URL('https://firebaseappcheck.googleapis.com/v1/jwks'));
const bearer = /^Bearer ([a-zA-Z0-9._-]{1,8192})$/;
const jwt = /^[a-zA-Z0-9._-]{1,8192}$/;
const safeUid = /^[A-Za-z0-9_-]{1,128}$/;

export class AccessError extends Error {
  constructor(code) { super(code); this.code = code; }
}

async function verify(token, keys, options, denial) {
  try {
    return await jwtVerify(token, keys, { ...options, algorithms: ['RS256'], requiredClaims: ['sub', 'iat', 'exp'] });
  } catch (error) {
    // Key-service outages must allow the client to retry its original request.
    if (error instanceof errors.JWKSTimeout || !(error instanceof errors.JOSEError)
        || error.code === 'ERR_JOSE_GENERIC' || error.code === 'ERR_JWKS_INVALID') {
      throw new AccessError('UNAVAILABLE');
    }
    throw new AccessError(denial);
  }
}

export async function verifyCaller(headers, config, keys = { auth: authKeys, app: appKeys }) {
  const token = bearer.exec(headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new AccessError('UNAUTHENTICATED');
  const appToken = headers.get('X-Firebase-AppCheck') ?? '';
  if (!jwt.test(appToken)) throw new AccessError('FORBIDDEN');
  const [user, app] = await Promise.all([
    verify(token, keys.auth, {issuer: 'https://securetoken.google.com/' + config.FIREBASE_PROJECT_ID,
      audience: config.FIREBASE_PROJECT_ID}, 'UNAUTHENTICATED'),
    verify(appToken, keys.app, {issuer: 'https://firebaseappcheck.googleapis.com/' + config.FIREBASE_PROJECT_NUMBER,
      audience: 'projects/' + config.FIREBASE_PROJECT_NUMBER, typ: 'JWT'}, 'FORBIDDEN'),
  ]);
  const now = Math.floor(Date.now() / 1000);
  const { sub, iat, exp, auth_time: authTime } = user.payload;
  if (typeof sub !== 'string' || !safeUid.test(sub) || !Number.isSafeInteger(iat) || iat > now || !Number.isSafeInteger(authTime)
      || authTime > now || !Number.isSafeInteger(exp)) throw new AccessError('UNAUTHENTICATED');
  if (app.payload.sub !== config.FIREBASE_APP_ID || !Number.isSafeInteger(app.payload.iat)
      || app.payload.iat > now || !Number.isSafeInteger(app.payload.exp)) throw new AccessError('FORBIDDEN');
  return { uid: sub, expiresAt: Math.min(exp, app.payload.exp) * 1000 };
}
