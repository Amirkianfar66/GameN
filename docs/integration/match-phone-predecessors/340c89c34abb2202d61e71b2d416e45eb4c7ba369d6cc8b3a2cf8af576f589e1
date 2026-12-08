import { iconSvg } from '../icons.mjs';
import { ENTRY_TITLE_MARKUP } from '../main-menu/entry-title.mjs';

const labels = Object.freeze({
  loading: 'Loading…',
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
  failed: 'Couldn’t connect',
});

// The build inserts this fragment into #planet-root before scripts run. A bootstrap
// failure needs only data-entry-state="failed" and a listener on [data-entry-reconnect].
// The indicator holds still until the caller can supply this device's stored choice.
export const ENTRY_CONNECTION_MARKUP = `<section data-entry-connection data-entry-state="loading" data-entry-still aria-label="Game N startup screen">
  <div class="ms-ec-frame">
    <div class="ms-ec-art" aria-hidden="true">
      <img src="/menu-film/480b53fb/night-passage.jpg" width="864" height="1088" alt="" fetchpriority="high">
    </div>
    <div class="ms-ec-content">
      <header class="ms-ec-head">
        ${ENTRY_TITLE_MARKUP}
        <div class="ms-ec-tools">
          <button type="button" class="ms-ec-icon" data-entry-settings aria-label="Display settings" aria-expanded="false" hidden>
            ${iconSvg('menu', {size: 16})}
          </button>
          <button type="button" class="ms-ec-icon" data-entry-music aria-label="Music" aria-pressed="true" hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">
              <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
          </button>
        </div>
      </header>
      <section class="ms-ec-settings" aria-label="Display options" hidden>
        <h2>Display settings</h2>
        <label>Reduce motion <input type="checkbox" data-entry-motion></label>
        <label>Text size
          <select data-entry-size><option value="1">Standard</option><option value="1.5">Large</option><option value="2">Largest</option></select>
        </label>
      </section>
      <footer class="ms-ec-status">
        <h1 class="ms-ec-title" tabindex="-1"><span role="status" aria-live="polite" aria-atomic="true">${Object.entries(labels)
          .map(([state, label]) => `<span data-entry-label="${state}">${label}</span>`).join('')}</span></h1>
        <div class="ms-ec-action">
          <span class="ms-ec-signal" aria-hidden="true"></span>
          <button type="button" data-entry-reconnect>Reconnect</button>
        </div>
      </footer>
    </div>
  </div>
</section>`;

const mounts = new WeakMap();
let settingsId = 0;

/**
 * Adopts the built fragment, or creates it when a component host is empty.
 * Input is presentation state. Handlers report user intent; the caller owns the
 * attempt, persistence and playback. update() accepts partial changes in place.
 */
export function mountEntryConnection(host, input = {}, handlers = {}) {
  let element = host.querySelector(':scope > [data-entry-connection]');
  if (!element) {
    host.insertAdjacentHTML('beforeend', ENTRY_CONNECTION_MARKUP);
    element = host.lastElementChild;
  }
  mounts.get(element)?.abort();
  const events = new host.ownerDocument.defaultView.AbortController();
  mounts.set(element, events);
  const listen = (node, type, listener) => node.addEventListener(type, listener, {signal: events.signal});
  const settings = element.querySelector('.ms-ec-settings');
  const toggle = element.querySelector('[data-entry-settings]');
  const music = element.querySelector('[data-entry-music]');
  const motion = element.querySelector('[data-entry-motion]');
  const size = element.querySelector('[data-entry-size]');
  const retry = element.querySelector('[data-entry-reconnect]');
  const title = element.querySelector('.ms-ec-title');
  const state = {
    state: element.dataset.entryState,
    textScale: 1,
    reducedMotion: false,
    deviceReduced: false,
    musicEnabled: true,
  };
  settings.id ||= `ms-entry-display-${++settingsId}`;
  toggle.setAttribute('aria-controls', settings.id);
  toggle.hidden = !handlers.onReducedMotion && !handlers.onTextScale;
  music.hidden = !handlers.onMusicChange;
  size.disabled = !handlers.onTextScale;

  function showSettings(open) {
    settings.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  function update(patch = {}) {
    if (events.signal.aborted) return;
    if ('state' in patch && !Object.hasOwn(labels, patch.state)) throw new TypeError('Unknown entry connection state');
    if ('textScale' in patch && ![1, 1.5, 2].includes(patch.textScale)) throw new TypeError('Unknown entry text size');
    const focused = host.ownerDocument.activeElement;
    const previous = element.dataset.entryState;
    Object.assign(state, patch);
    element.dataset.entryState = state.state;
    element.dataset.entryTextScale = String(state.textScale);
    element.toggleAttribute('data-entry-still', state.deviceReduced || state.reducedMotion);
    motion.checked = state.deviceReduced || state.reducedMotion;
    motion.disabled = state.deviceReduced || !handlers.onReducedMotion;
    size.value = String(state.textScale);
    music.setAttribute('aria-pressed', String(state.musicEnabled));
    if (previous !== state.state) {
      showSettings(false);
      if (settings.contains(focused) || (state.state === 'loading' && (focused === music || focused === toggle))
        || (focused === retry && state.state !== 'failed')) title.focus({preventScroll: true});
    }
  }
  showSettings(false);
  update(input);
  listen(toggle, 'click', () => showSettings(settings.hidden));
  listen(element, 'keydown', event => {
    if (event.key === 'Escape' && !settings.hidden) {
      event.preventDefault();
      showSettings(false);
      toggle.focus({preventScroll: true});
    }
  });
  listen(motion, 'change', () => handlers.onReducedMotion?.(motion.checked));
  listen(size, 'change', () => handlers.onTextScale?.(Number(size.value)));
  listen(music, 'click', () => handlers.onMusicChange?.(!state.musicEnabled));
  listen(retry, 'click', () => {
    if (element.dataset.entryState === 'failed') handlers.onReconnect?.();
  });
  return {
    element, update,
    dispose() {
      if (events.signal.aborted) return;
      events.abort();
      mounts.delete(element);
      element.remove();
    },
  };
}
