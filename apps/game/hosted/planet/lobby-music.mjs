import { createKit } from '../../../../design/phone-ui/components/kit/kit.mjs';

// Keep the preference from the owner's version 6 playtest.
const preferenceKey = 'mothership:playtest:lobby-music';
export function mountLobbyMusic(root, session, soundtrack) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const audio = doc.createElement('audio');
  audio.loop = true;
  audio.preload = 'none';
  audio.hidden = true;
  audio.dataset.lobbyMusic = 'cold-wake';

  const button = createKit(doc).iconButton({ label: 'Music' });
  button.id = 'planet-music-control';
  button.dataset.lobbyMusicControl = '';
  button.insertAdjacentHTML('beforeend', `<svg aria-hidden="true" focusable="false" class="ms-k-ic" viewBox="0 0 24 24" fill="currentColor">
    <path d="M9 5.8 20 3.4v12.1c0 1.6-1.5 2.8-3.4 2.8-1.5 0-2.6-.9-2.6-2.1 0-1.6 1.5-2.8 3.4-2.8.3 0 .5 0 .8.1V7.1l-7.4 1.6v9.1c0 1.6-1.5 2.8-3.4 2.8-1.5 0-2.6-.9-2.6-2.1 0-1.6 1.5-2.8 3.4-2.8.3 0 .5 0 .8.1z"/>
    <path class="lobby-music-slash" d="m3 3 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`);
  let enabled = true;
  try { enabled = win.localStorage.getItem(preferenceKey) !== 'off'; } catch { /* Tab-local preference. */ }
  button.setAttribute('aria-pressed', String(enabled));

  let playback = 'idle';
  let attempt = 0;
  let position = 0;
  let boundMatch = null;
  let suspended = false;
  let disposed = false;

  // The same score runs across every authorized screen. Neither the player's role, input,
  // Skip, motion preference nor an individual film's loading time selects audible cues.
  function canPlay(model) {
    if (disposed || suspended || !root.isConnected || doc.visibilityState !== 'visible'
        || !doc.hasFocus() || root.closest('[hidden]') || root.parentElement?.closest('[inert]')) return false;
    // The title and the seatless-host cinema put the app behind their own foreground overlay.
    if (root.inert && !root.nextElementSibling?.matches('.pregame-overlay[data-pregame]:not([hidden])')) return false;
    if (model.connection !== 'live' || model.uncertain) return false;
    return model.status !== null || model.matchId === null || (model.pendingAdmission != null
      && (model.pendingAdmission.status === null || model.pendingAdmission.status === 'pending'));
  }

  function stop(next = 'idle') {
    ++attempt;
    playback = next;
    if (!audio.hasAttribute('src')) return;
    if (audio.readyState >= 1 && Number.isFinite(audio.currentTime)) position = audio.currentTime;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
  }

  function play(fromGesture = false) {
    const model = session.getModel();
    if (!enabled || !canPlay(model)) return;
    if (playback === 'playing' || (playback === 'blocked' && !fromGesture)) return;
    if (playback === 'starting' && (!fromGesture || !audio.paused)) return;
    const request = ++attempt;
    playback = 'starting';
    boundMatch = model.matchId;
    if (!audio.hasAttribute('src')) {
      audio.src = soundtrack;
      doc.body.append(audio);
    }
    let started;
    try { started = audio.play(); } catch { stop('blocked'); return; }
    Promise.resolve(started).then(() => {
      if (request === attempt) playback = 'playing';
    }).catch(() => { if (request === attempt) stop('blocked'); });
  }

  function setEnabled(next) {
    enabled = next;
    button.setAttribute('aria-pressed', String(enabled));
    if (!enabled) stop();
  }

  button.addEventListener('click', () => {
    setEnabled(!enabled);
    try { win.localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch { /* Tab-local preference. */ }
    if (enabled) play(true);
  });
  function onStorage(event) {
    if (event.key === preferenceKey) {
      setEnabled(event.newValue !== 'off');
      if (enabled) play();
    }
  }

  // Capture the gesture and let Host, Join and Settings receive it as usual.
  // A tap on the note itself toggles the user preference.
  function resumeOnGesture(event) {
    if (!event.isTrusted || button.contains(event.target)) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    play(true);
  }
  const suspend = () => { suspended = true; stop(); };
  const resume = () => { suspended = false; play(); };
  const onVisibility = () => { if (doc.visibilityState === 'visible') resume(); else suspend(); };
  const restorePosition = () => {
    if (position > 0 && audio.hasAttribute('src') && audio.readyState >= 1) {
      try { audio.currentTime = position; } catch { /* An unseekable stream can restart. */ }
    }
  };
  const onError = () => { if (audio.error && audio.hasAttribute('src')) stop('blocked'); };
  const onPause = () => { if (audio.paused && playback === 'playing') stop('blocked'); };
  doc.addEventListener('touchend', resumeOnGesture, { capture: true, passive: true });
  doc.addEventListener('click', resumeOnGesture, true);
  doc.addEventListener('keydown', resumeOnGesture, true);
  doc.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('blur', suspend);
  win.addEventListener('focus', resume);
  win.addEventListener('pagehide', suspend);
  win.addEventListener('pageshow', resume);
  win.addEventListener('storage', onStorage);
  audio.addEventListener('loadedmetadata', restorePosition);
  audio.addEventListener('error', onError);
  audio.addEventListener('pause', onPause);

  return {
    sync() {
      const model = session.getModel();
      if (boundMatch && boundMatch !== model.matchId) { stop(); position = 0; }
      boundMatch = model.matchId;
      if (!canPlay(model)) stop();
      else play();

      const page = root.querySelector('.planet-pregame-host');
      const slot = page?.querySelector(page.dataset.screen === 'menu' ? '.ms-mm-settings' : '.ms-ep-nav-spacer');
      if (slot) {
        if (button.parentNode !== slot) slot.prepend(button);
      } else {
        const top = root.querySelector('.planet-setup-top');
        if (top && button.parentNode !== top) top.append(button);
      }
    },
    mountControl(parent) {
      if (!disposed && button.parentNode !== parent) parent.append(button);
    },
    dispose() {
      disposed = true;
      stop();
      button.remove();
      doc.removeEventListener('touchend', resumeOnGesture, true);
      doc.removeEventListener('click', resumeOnGesture, true);
      doc.removeEventListener('keydown', resumeOnGesture, true);
      doc.removeEventListener('visibilitychange', onVisibility);
      win.removeEventListener('blur', suspend);
      win.removeEventListener('focus', resume);
      win.removeEventListener('pagehide', suspend);
      win.removeEventListener('pageshow', resume);
      win.removeEventListener('storage', onStorage);
      audio.removeEventListener('loadedmetadata', restorePosition);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('pause', onPause);
    },
  };
}
