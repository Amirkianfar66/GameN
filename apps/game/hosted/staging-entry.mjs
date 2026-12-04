const stagingHost = 'gamen-mothership-staging.web.app';
const devices = new Set(['host', 'player', 'display']);

/** Route a fresh staging tab to Planet and let a V1 tab resume its own match or original request. */
export function stagingEntryDestination(url, readSession) {
  if (url.hostname !== stagingHost && url.hostname !== 'gamen-mothership-staging.firebaseapp.com') return null;
  const requested = url.searchParams.get('as');
  try {
    const saved = JSON.parse(readSession('mothership:connected-resume') ?? 'null');
    if (devices.has(saved?.device) && typeof saved.matchId === 'string' && saved.matchId.length > 0) {
      if (requested === saved.device) return null;
      if (!requested) return '/?as=' + saved.device;
    }
    const pending = JSON.parse(readSession('mothership:unsettled-requests') ?? 'null');
    if ((requested === 'host' && pending?.create) ||
        (requested === 'player' && (pending?.join || pending?.recover))) return null;
  } catch {
    // A fresh tab can enter Planet even if this browser cannot read V1 session storage.
  }
  return 'https://' + stagingHost + '/planet/';
}
