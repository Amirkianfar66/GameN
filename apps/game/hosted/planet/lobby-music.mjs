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
  let cue = null;
  let authority = session.getModel();
  let lastSeek = -Infinity;
  let suspended = false;
  let disposed = false;
  let unlocked = false;
  let preparedMix = null;
  const videos = new Map();
  const now = () => win.performance.now();

  function releasePreparedMix() {
    if (!preparedMix) return;
    preparedMix.controller.abort();
    if (preparedMix.url) win.URL.revokeObjectURL(preparedMix.url);
    preparedMix = null;
  }

  // Only the authorized, public cast warmup selects this track. Fetching bytes during
  // the reading interval opens no player. The existing unlocked element owns playback.
  function prepareBoarding(source) {
    const model = session.getModel();
    if (preparedMix && preparedMix.source === source && preparedMix.match === model.matchId) return;
    releasePreparedMix();
    if (!source || !enabled || disposed || suspended || model.connection !== 'live'
      || model.status !== 'reading' || model.uncertain || !win.fetch || !win.URL?.createObjectURL) return;
    const pending = {source, match: model.matchId, controller: new AbortController(), url: null};
    preparedMix = pending;
    void win.fetch(source, {signal: pending.controller.signal, credentials: 'same-origin', priority: 'high'})
      .then(response => response.ok ? response.blob() : null)
      .then(blob => { if (blob?.size && preparedMix === pending) pending.url = win.URL.createObjectURL(blob); })
      .catch(() => { /* The original same-origin URL is still playable. */ });
  }

  function canPlay() {
    if (!cue || disposed || suspended || !root.isConnected || doc.visibilityState !== 'visible' || !doc.hasFocus()) return false;
    if (root.closest('[hidden]') || root.parentElement?.closest('[inert]')) return false;
    if (root.inert && !root.nextElementSibling?.matches('.pregame-overlay[data-pregame]:not([hidden])')) return false;
    const model = authority;
    if (cue.name === 'title') return !model.matchId && !model.status;
    if (model.connection !== 'live' || model.uncertain || cue.match !== model.matchId) return false;
    if (cue.name === 'menu') return model.status === 'lobby' || model.status === null;
    if (cue.name === 'role' || cue.name === 'legacy-role') return model.status === 'reading' && !!model.selfSeatId;
    if (cue.name === 'boarding' || cue.name === 'last-light') return model.status === 'boarding';
    return model.status === 'running' || model.status === 'finished';
  }

  function stop(next = 'idle') {
    ++attempt;
    playback = next;
    if (!audio.hasAttribute('src')) return;
    audio.pause();
    audio.muted = false;
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
  }

  function align(force = false) {
    if (!cue || audio.readyState < 1 || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const at = now();
    const seconds = (cue.elapsed + Math.max(0, at - cue.at)) / 1000;
    const target = audio.loop ? seconds % audio.duration : Math.min(seconds, audio.duration);
    const tolerance = audio.loop ? (force ? .08 : .35) : (force ? .035 : .09);
    if ((force || at - lastSeek >= 500) && Math.abs(audio.currentTime - target) > tolerance) {
      try { audio.currentTime = target; lastSeek = at; } catch { /* Retry after metadata or the next frame. */ }
    }
  }

  function play(fromGesture = false) {
    if (!enabled || !canPlay()) return;
    if (playback === 'playing') { align(); return; }
    if (playback === 'blocked' && !fromGesture) return;
    if (playback === 'starting' && (!fromGesture || !audio.paused)) return;
    const request = ++attempt;
    playback = 'starting';
    audio.muted = false;
    if (!audio.hasAttribute('src')) {
      audio.dataset.lobbyMusic = cue.name === 'last-light' ? 'boarding-at-last-light' : 'cold-wake';
      audio.loop = cue.name !== 'last-light';
      audio.src = cue.name === 'last-light' && preparedMix?.source === cue.source && preparedMix.match === cue.match
        ? preparedMix.url ?? cue.source : cue.source;
      // Seek before the first sound as well as after metadata on browsers that defer it.
      if (!audio.loop && cue.elapsed > 0) {
        try { audio.currentTime = cue.elapsed / 1000; } catch { /* Metadata will restore it. */ }
      }
    }
    if (!audio.parentNode) doc.body.append(audio);
    align(true);
    let started;
    try { started = audio.play(); } catch { stop('blocked'); return; }
    Promise.resolve(started).then(() => {
      if (request === attempt) { unlocked = true; playback = 'playing'; align(true); }
    }).catch(() => { if (request === attempt) stop('blocked'); });
  }

  // Each painter reports its own elapsed time. A competing or late teardown can only
  // stop its own cue. Quiet screens have no cue and never request an audio source.
  function frame(name, elapsed, filmMix) {
    if (disposed) return;
    const source = name === 'last-light' ? filmMix : soundtrack;
    if (!Number.isFinite(elapsed) || elapsed < 0 || !source) {
      if (cue?.name === name) { cue = null; stop(); }
      return;
    }
    // One foreground film can cover a board vignette. Let the visible film finish before
    // resuming a still-visible vignette at its own current point.
    if (name === 'board-vignette' && cue?.name === 'public-movie') return;
    if (cue?.name !== name || cue.source !== source) {
      stop(); lastSeek = -Infinity;
      authority = session.getModel();
      cue = {name, source, elapsed, at: now(), match: authority.matchId};
    } else { cue.elapsed = elapsed; cue.at = now(); }
    if (!canPlay()) { cue = null; stop(); return; }
    play();
  }

  // Watch only the known movie attached by the visual component. A pending play(),
  // loaded poster or stalled movie supplies no music. Frame times also handle a late seek.
  function video(name, element, visible) {
    const previous = videos.get(name);
    if (previous?.element === element) return;
    previous?.dispose(); videos.delete(name);
    if (!element || disposed) return;
    let callback = null, lastTime = null, loops = 0;
    const quiet = () => frame(name, null);
    function sample(seconds) {
      if (element.paused || element.ended || element.seeking || element.readyState < 2 || !visible()) { quiet(); return; }
      if (lastTime !== null && element.loop && lastTime > element.duration - .5 && seconds < .5) loops += element.duration;
      if (seconds !== lastTime) frame(name, 1000 * (loops + seconds));
      lastTime = seconds;
    }
    function presented(_time, meta) {
      if (videos.get(name)?.element !== element) return;
      sample(meta.mediaTime);
      callback = element.requestVideoFrameCallback(presented);
    }
    const timeupdate = () => { if (element.currentTime > 0) sample(element.currentTime); };
    const pausedEvents = ['pause','waiting','seeking','emptied','ended','error'];
    for (const event of pausedEvents) element.addEventListener(event, quiet);
    const binding = {element, dispose() {
      if (callback !== null) element.cancelVideoFrameCallback(callback);
      for (const event of pausedEvents) element.removeEventListener(event, quiet);
      element.removeEventListener('timeupdate',timeupdate);
      quiet();
    }};
    videos.set(name, binding);
    if (element.requestVideoFrameCallback) callback = element.requestVideoFrameCallback(presented);
    else element.addEventListener('timeupdate',timeupdate);
  }

  function setEnabled(next) {
    enabled = next;
    button.setAttribute('aria-pressed', String(enabled));
    if (!enabled) { stop(); releasePreparedMix(); }
  }

  button.addEventListener('click', () => {
    setEnabled(!enabled);
    try { win.localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch { /* Tab-local preference. */ }
    if (enabled) gesture();
  });
  function onStorage(event) {
    if (event.key === preferenceKey) {
      setEnabled(event.newValue !== 'off');
      if (enabled) play();
    }
  }

  function gesture() {
    if (cue) { play(true); return; }
    if (!enabled || unlocked || disposed || suspended || playback === 'priming' || !doc.hasFocus() || doc.visibilityState !== 'visible') return;
    // Safari grants playback to the individual element. A touch on a quiet screen may prepare
    // this same element silently; it is detached and never becomes audible without a painted cue.
    const request = ++attempt;
    playback = 'priming';
    audio.muted = true;
    audio.src = soundtrack;
    let result;
    try { result = audio.play(); } catch { stop(); return; }
    Promise.resolve(result).then(() => {
      if (request === attempt) { unlocked = true; stop(); }
    }).catch(() => { if (request === attempt) stop(); });
  }

  // Capture the gesture and let Host, Join and Settings receive it as usual.
  // A tap on the note itself toggles the user preference.
  function resumeOnGesture(event) {
    if (!event.isTrusted || button.contains(event.target)) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    gesture();
  }
  const suspend = () => { suspended = true; cue = null; stop(); releasePreparedMix(); };
  const resume = () => { suspended = false; play(); };
  const onVisibility = () => { if (doc.visibilityState === 'visible') resume(); else suspend(); };
  const restorePosition = () => align(true);
  const onError = () => {
    if (!audio.error || !audio.hasAttribute('src')) return;
    if (preparedMix?.url && audio.getAttribute('src') === preparedMix.url) {
      stop(); releasePreparedMix(); play();
    } else stop('blocked');
  };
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
    frame, video, prepareBoarding,
    sync() {
      authority = session.getModel();
      if (!canPlay()) { cue = null; if (audio.hasAttribute('src') && playback !== 'priming') stop(); }
      else play();
      if (preparedMix && (preparedMix.match !== authority.matchId || authority.connection !== 'live' || authority.uncertain
        || !['reading', 'boarding'].includes(authority.status))) releasePreparedMix();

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
      for (const binding of videos.values()) binding.dispose();
      videos.clear();
      disposed = true;
      cue = null;
      stop();
      releasePreparedMix();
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
