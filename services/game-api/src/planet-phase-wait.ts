/** Wait for one committed public turn change. Storage notifications can also be private or duplicates. */
export function waitForPublishedPhase(options: {
  changed: () => Promise<boolean>;
  subscribe: (notify: () => void, failed: (error: unknown) => void) => () => void;
  signal: AbortSignal;
  timeoutMs?: number;
}): Promise<boolean> {
  const {changed, subscribe, signal, timeoutMs = 20_000} = options;
  return new Promise((resolve, reject) => {
    let stop: (() => void) | undefined;
    let done = false;
    let admitted = false;
    let checking = false;
    let dirty = false;
    const timer = setTimeout(expired, timeoutMs);

    function close() {
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', expired);
      stop?.();
    }
    function expired() {
      if (done) return;
      close();
      if (admitted || signal.aborted) resolve(false);
      else reject(new Error('Phase observation unavailable'));
    }
    function fail(error: unknown) {
      if (done) return;
      close();
      reject(error);
    }
    async function check() {
      if (done) return;
      dirty = true;
      if (checking) return;
      checking = true;
      try {
        while (dirty && !done) {
          dirty = false;
          const advanced = await changed();
          if (done) return;
          admitted = true;
          if (advanced) {
            close();
            resolve(true);
            return;
          }
          if (!stop) {
            // Authorize before opening a listener. Re-read after attaching it so a
            // Pass between the initial read and subscription cannot be missed.
            const unsubscribe = subscribe(() => { void check(); }, fail);
            if (done) { unsubscribe(); return; }
            stop = unsubscribe;
            dirty = true;
          }
        }
      } catch (error) {
        fail(error);
      } finally {
        checking = false;
      }
    }
    if (signal.aborted) { expired(); return; }
    signal.addEventListener('abort', expired, {once: true});
    void check();
  });
}
