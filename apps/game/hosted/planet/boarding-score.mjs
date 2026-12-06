import { BOARDING_SOUND_URL } from '../../../../design/boarding-night-passage/cinematic/runtime/media-spec.mjs';

/** The public boarding mix is short enough to decode during the preceding card. */
export function createBoardingScore(win) {
  const Context = win.AudioContext ?? win.webkitAudioContext;
  let context = null;
  let source = null;

  function getContext() {
    if (!context && Context) {
      try { context = new Context({latencyHint: 'interactive'}); } catch { /* The media element remains available. */ }
    }
    return context;
  }

  function stop() {
    if (!source) return;
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }

  return {
    warmupUrl(source) {
      // Some WebKit decoders accept FLAC but reject the same stereo mix in its MPEG-4 container.
      return Context && source === BOARDING_SOUND_URL
        ? new URL('./boarding-last-light.flac', import.meta.url).href
        : source;
    },
    unlock() {
      const current = getContext();
      if (current && current.state !== 'running') void current.resume().catch(() => {});
    },
    async decode(blob) {
      const current = getContext();
      if (!current) return null;
      try { return await current.decodeAudioData(await blob.arrayBuffer()); }
      catch { return null; }
    },
    get running() { return context?.state === 'running'; },
    start(buffer, elapsedSeconds) {
      if (!buffer || context?.state !== 'running') return false;
      stop();
      const outputDelay = Math.max(0, Math.min(.25, context.outputLatency || context.baseLatency || 0));
      const offset = Math.max(0, elapsedSeconds) + outputDelay;
      if (offset >= buffer.duration) return true;
      let node;
      try {
        node = context.createBufferSource();
        node.buffer = buffer;
        node.connect(context.destination);
        node.start(context.currentTime, offset);
      } catch {
        node?.disconnect();
        return false;
      }
      source = node;
      node.onended = () => {
        node.disconnect();
        if (source === node) source = null;
      };
      return true;
    },
    stop,
    dispose() {
      stop();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
      context = null;
    },
  };
}
