// Only this exact handler can paint the retry state if the external entry module fails to load.
export const planetEntryGuardHash = 'JFIat26/74oqJW+2BafsDecIKx9dII5Oe4xKc2XoO0E=';

function matchConnections(projectId, authority) {
  if (authority === undefined) return '';
  if (projectId !== 'gamen-mothership-staging' || authority?.version !== 'cloudflare-1' ||
      typeof authority.origin !== 'string' || !/^https:\/\/gamen-match-staging\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/.test(authority.origin)) {
    throw new Error('Invalid staging match Worker origin');
  }
  return ' ' + authority.origin + ' ' + authority.origin.replace('https://','wss://');
}

export function createHostedPreviewCsp(projectId, authority, {privateRoleFilms = false, planetEntry = false} = {}) {
  if (privateRoleFilms && projectId !== 'gamen-mothership-staging') {
    throw new Error('Private role films are registered for GameN staging only');
  }
  const functionsOrigin = `https://us-central1-${projectId}.cloudfunctions.net`;
  return [
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'none'",
    `script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/${planetEntry ? ` 'sha256-${planetEntryGuardHash}'` : ''}`,
    "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    privateRoleFilms ? "media-src 'self' blob:" : "media-src 'self'",
    `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://content-firebaseappcheck.googleapis.com https://recaptchaenterprise.googleapis.com https://www.google.com ${functionsOrigin}${matchConnections(projectId,authority)}`,
    'frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/',
  ].join('; ');
}

/** The exact header block used by Hosting and production-equivalent visual previews. */
export function createHostedPreviewHeaders(projectId, authority, options) {
  return Object.freeze([
    {key: 'Cache-Control', value: 'no-store'},
    {key: 'Content-Security-Policy', value: createHostedPreviewCsp(projectId,authority,options)},
    {key: 'X-Content-Type-Options', value: 'nosniff'},
    {key: 'X-Frame-Options', value: 'DENY'},
    {key: 'Referrer-Policy', value: 'no-referrer'},
    {key: 'X-Robots-Tag', value: 'noindex, nofollow'},
    {key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()'},
  ].map(Object.freeze));
}

export function applyHostedPreviewHeaders(response, projectId) {
  for (const {key, value} of createHostedPreviewHeaders(projectId)) response.setHeader(key, value);
}

/**
 * Connected local journeys need loopback API/Auth origins. Only connect-src differs;
 * these headers must be reported as emulator evidence, never exact production evidence.
 */
export function createEmulatorPreviewHeaders(projectId, origins) {
  if (!Array.isArray(origins) || !origins.length) throw Error('Explicit emulator origins required');
  const local = [...new Set(origins.map(origin => {
    const url = new URL(origin);
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      || url.username || url.password || !url.port || url.origin !== origin)
      throw Error('Only exact HTTP loopback emulator origins are allowed');
    return origin;
  }))].sort();
  return Object.freeze(createHostedPreviewHeaders(projectId).map(header => header.key !== 'Content-Security-Policy' ? header
    : Object.freeze({...header, value: header.value.split('; ').map(directive => directive.startsWith('connect-src ')
      ? `${directive} ${local.join(' ')}` : directive).join('; ')})));
}
