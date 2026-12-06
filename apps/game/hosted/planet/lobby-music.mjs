import { createKit } from '../../../../design/phone-ui/components/kit/kit.mjs';
import { createBoardingScore } from './boarding-score.mjs';
import { PLANET_MUSIC_PREFERENCE, readPlanetMusicPreference, savePlanetMusicPreference } from './music-preference.mjs';

export function mountLobbyMusic(root, session, soundtrack, {initialEnabled} = {}) {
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
  let enabled = initialEnabled ?? readPlanetMusicPreference(win);
  button.setAttribute('aria-pressed', String(enabled));

  let playback = 'idle';
  let attempt = 0;
  let cue = null;
  let authority = session.getModel();
  let suspended = false;
  let disposed = false;
  let unlocked = false;
  let preparedMix = null;
  const boardingScore = createBoardingScore(win);
  const videos = new Map();
  const now = () => win.performance.now();

  function releasePreparedMix() {
    if (!preparedMix) return;
    preparedMix.controller.abort();
    if (preparedMix.url) win.URL.revokeObjectURL(preparedMix.url);
    preparedMix = null;
  }

  // The public film's authorized warmup fetches and decodes its small mix silently.
  function prepareBoarding(source) {
    const model = session.getModel();
    if (preparedMix && preparedMix.source === source && preparedMix.match === model.matchId) return;
    releasePreparedMix();
    if (!source || !enabled || disposed || suspended || model.connection !== 'live'
      || model.status !== 'reading' || model.uncertain || !win.fetch || !win.URL?.createObjectURL) return;
    const pending = {source, match: model.matchId, controller: new AbortController(), url: null, buffer: null};
    preparedMix = pending;
    void win.fetch(boardingScore.warmupUrl(source), {signal: pending.controller.signal, credentials: 'same-origin', priority: 'high'})
      .then(response => response.ok ? response.blob() : null)
      .then(async blob => {
        if (!blob?.size || preparedMix !== pending) return;
        pending.url = win.URL.createObjectURL(blob);
        const buffer = await boardingScore.decode(blob);
        if (preparedMix === pending) pending.buffer = buffer;
      })
      .catch(() => { /* The original same-origin URL is still playable. */ });
  }

  function canPlay(name = cue?.name, match = cue?.match) {
    if (!name || disposed || suspended || !root.isConnected || doc.visibilityState !== 'visible' || !doc.hasFocus()) return false;
    if (root.closest('[hidden]') || root.parentElement?.closest('[inert]')) return false;
    if (root.inert && !root.nextElementSibling?.matches('.pregame-overlay[data-pregame]:not([hidden])')) return false;
    const model = authority;
    if (name === 'title') return !model.matchId && !model.status;
    if (model.connection !== 'live' || model.uncertain || match !== model.matchId) return false;
    if (name === 'menu') return model.status === 'lobby' || model.status === null;
    if (name === 'role' || name === 'legacy-role') return model.status === 'reading' && !!model.selfSeatId;
    if (name === 'boarding' || name === 'last-light') return model.status === 'boarding';
    return model.status === 'running' || model.status === 'finished';
  }

  function park(next) {
    ++attempt;
    playback = next;
    boardingScore.stop();
    if (cue) cue.output = null;
    if (!audio.hasAttribute('src')) return;
    audio.pause();
    audio.remove();
  }

  function stop(next = 'idle') {
    park(next);
    if (!audio.hasAttribute('src')) return;
    audio.muted = false;
    audio.removeAttribute('src');
    audio.load();
  }

  function cueSeconds() { return (cue.elapsed + Math.max(0, now() - cue.at)) / 1000; }

  // Seek at an actual timing change. Steady decoder latency is not a new edit in the film.
  function align() {
    if (!cue || cue.output === 'buffer' || cue.buffering || audio.seeking || audio.readyState < 1 || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const seconds = cueSeconds();
    const target = audio.loop ? seconds % audio.duration : Math.min(seconds, audio.duration);
    const drift = target - audio.currentTime;
    if (Math.abs(drift) > (audio.loop ? .08 : .035)) {
      try { audio.currentTime = target; } catch { /* Metadata or the next resume can restore the position. */ }
    }
  }

  function play(fromGesture = false) {
    if (!enabled || !canPlay() || cue.buffering) return;
    if (cue.output === 'buffer' && !boardingScore.running) park('idle');
    if (playback === 'playing') return;
    if (playback === 'blocked' && !fromGesture) return;
    if (playback === 'starting' && (!fromGesture || !audio.paused)) return;
    const mix = cue.name === 'last-light' && preparedMix?.source === cue.source && preparedMix.match === cue.match ? preparedMix : null;
    if (mix && cue.output !== 'element' && boardingScore.start(mix.buffer, cueSeconds())) {
      cue.output = 'buffer';
      playback = 'playing';
      return;
    }
    cue.output = 'element';
    const request = ++attempt;
    playback = 'starting';
    audio.muted = false;
    if (!audio.hasAttribute('src')) {
      audio.dataset.lobbyMusic = cue.name === 'last-light' ? 'boarding-at-last-light' : 'cold-wake';
      audio.loop = cue.name !== 'last-light';
      audio.src = mix?.url ?? cue.source;
      // Seek before the first sound as well as after metadata on browsers that defer it.
      if (!audio.loop && cue.elapsed > 0) {
        try { audio.currentTime = cue.elapsed / 1000; } catch { /* Metadata will restore it. */ }
      }
    }
    if (!audio.parentNode) doc.body.append(audio);
    align();
    let started;
    try { started = audio.play(); } catch { stop('blocked'); return; }
    Promise.resolve(started).then(() => {
      if (request === attempt) { unlocked = true; playback = 'playing'; }
    }).catch(error => {
      if (request !== attempt) return;
      if (error?.name === 'NotAllowedError') park('blocked');
      else stop('blocked');
    });
  }

  // Each painter reports its own elapsed time. A competing or late teardown can only
  // stop its own cue. Quiet screens have no cue and never request an audio source.
  function frame(name, elapsed, filmMix) {
    if (disposed) return;
    const source = name === 'last-light' ? filmMix : soundtrack;
    if (!Number.isFinite(elapsed) || elapsed < 0 || !source) {
      if (cue?.name === name) {
        const nextIsMenu = name === 'title' && enabled && canPlay() && audio.getAttribute('src') === soundtrack;
        cue = null;
        if (nextIsMenu) {
          park('preloading');
          // Reset during the silent title hold, before the first menu picture needs the score.
          if (audio.readyState >= 1 && audio.currentTime > .08) {
            try { audio.currentTime = 0; } catch { /* The first menu frame can align it. */ }
          }
        } else stop();
      }
      return;
    }
    // One foreground film can cover a board vignette. Let the visible film finish before
    // resuming a still-visible vignette at its own current point.
    if (name === 'board-vignette' && cue?.name === 'public-movie') return;
    if (cue?.name !== name || cue.source !== source) {
      const prepared = !cue && (playback === 'preloading' || playback === 'priming') && audio.getAttribute('src') === source;
      if (prepared) { ++attempt; playback = 'idle'; }
      else stop();
      authority = session.getModel();
      cue = {name, source, elapsed, at: now(), match: authority.matchId};
    } else {
      const at = now();
      const jumped = Math.abs(elapsed - (cue.elapsed + at - cue.at)) > 750;
      cue.elapsed = elapsed;
      cue.at = at;
      cue.buffering = false;
      if (jumped && playback === 'playing') {
        if (cue.output === 'buffer') park('idle');
        else align();
      }
    }
    if (!canPlay()) { cue = null; stop(); return; }
    play();
  }

  // Watch only the known movie attached by the visual component. A pending play(),
  // loaded poster or stalled movie supplies no music. Frame times also handle a late seek.
  function video(name, element, visible) {
    const previous = videos.get(name);
    if (previous?.element === element) return;
    previous?.dispose(); videos.delete(name);
    if (!element || disposed) {
      if (name === 'menu' && !root.inert && playback === 'preloading') stop();
      return;
    }
    let callback = null, lastTime = null, loops = 0, loopTimer = null;
    const clearLoopTimer = () => {
      if (loopTimer !== null) win.clearTimeout(loopTimer);
      loopTimer = null;
    };
    const quiet = () => { clearLoopTimer(); frame(name, null); };
    const release = () => {
      quiet();
      if (name === 'menu' && !cue && playback === 'preloading') stop();
    };
    function holdScore() {
      loopTimer = null;
      if (cue?.name !== name || cue.buffering) return;
      if (!visible() || !canPlay()) { quiet(); return; }
      cue.buffering = true;
      if (playback !== 'blocked') park('idle');
    }
    function buffering() {
      if (cue?.name !== name) return;
      if (element.paused || element.ended || !visible() || !canPlay()) { quiet(); return; }
      // Night Passage loops every 12 seconds. Browsers report a seek and waiting
      // even when the next picture arrives one frame later and the score is continuous.
      const atLoop = name === 'menu' && element.loop && lastTime !== null &&
        lastTime >= element.duration - .5 && (element.currentTime < .5 || element.currentTime >= element.duration - .5);
      if (atLoop && !cue.buffering) {
        if (loopTimer === null) loopTimer = win.setTimeout(holdScore, 150);
      } else {
        clearLoopTimer();
        holdScore();
      }
    }
    function sample(seconds) {
      if (element.paused || element.ended || !visible()) { quiet(); return; }
      if (element.seeking || element.readyState < 2) { buffering(); return; }
      if (seconds === lastTime) return;
      clearLoopTimer();
      if (lastTime !== null && element.loop && lastTime - seconds > element.duration / 2) loops += element.duration;
      frame(name, 1000 * (loops + seconds));
      lastTime = seconds;
    }
    function presented(_time, meta) {
      if (videos.get(name)?.element !== element) return;
      sample(meta.mediaTime);
      callback = element.requestVideoFrameCallback(presented);
    }
    const timeupdate = () => {
      if (element.currentTime > 0 || (lastTime !== null && element.loop)) sample(element.currentTime);
    };
    const loopPlaying = () => { if (loopTimer !== null) timeupdate(); };
    const pausedEvents = ['pause','emptied','ended','error'];
    for (const event of pausedEvents) element.addEventListener(event, release);
    element.addEventListener('waiting', buffering);
    element.addEventListener('seeking', buffering);
    const binding = {element, dispose() {
      if (callback !== null) element.cancelVideoFrameCallback(callback);
      for (const event of pausedEvents) element.removeEventListener(event, release);
      element.removeEventListener('waiting', buffering);
      element.removeEventListener('seeking', buffering);
      element.removeEventListener('timeupdate',timeupdate);
      element.removeEventListener('playing',loopPlaying);
      release();
    }};
    videos.set(name, binding);
    if (name === 'menu' && enabled && !root.inert && !cue && !audio.hasAttribute('src') && canPlay('menu', authority.matchId)) {
      playback = 'preloading';
      audio.preload = 'auto';
      audio.loop = true;
      audio.src = soundtrack;
    }
    if (element.requestVideoFrameCallback) callback = element.requestVideoFrameCallback(presented);
    else {
      element.addEventListener('timeupdate',timeupdate);
      element.addEventListener('playing',loopPlaying);
    }
  }

  function setEnabled(next) {
    enabled = next;
    button.setAttribute('aria-pressed', String(enabled));
    if (!enabled) { stop(); releasePreparedMix(); boardingScore.dispose(); }
  }

  button.addEventListener('click', () => {
    setEnabled(!enabled);
    savePlanetMusicPreference(win, enabled);
    if (enabled) gesture();
  });
  function onStorage(event) {
    if (event.key === PLANET_MUSIC_PREFERENCE) {
      setEnabled(event.newValue !== 'off');
      if (enabled) play();
    }
  }

  function gesture() {
    if (!enabled || disposed || suspended || !doc.hasFocus() || doc.visibilityState !== 'visible') return;
    if (!['running','finished','aborted'].includes(session.getModel().status)) boardingScore.unlock();
    if (cue) { play(true); return; }
    if (unlocked || playback === 'priming') return;
    // Safari grants playback to the individual element. A touch on a quiet screen may prepare
    // this same element silently; it is detached and never becomes audible without a painted cue.
    const request = ++attempt;
    playback = 'priming';
    audio.muted = true;
    audio.loop = true;
    if (audio.getAttribute('src') !== soundtrack) audio.src = soundtrack;
    let result;
    try { result = audio.play(); } catch { stop(); return; }
    Promise.resolve(result).then(() => {
      if (request === attempt) {
        unlocked = true;
        if (videos.has('menu') && !root.inert && canPlay('menu', authority.matchId)) park('preloading');
        else stop();
      }
    }).catch(() => { if (request === attempt) stop(); });
  }

  // Capture the gesture and let Host, Join and Settings receive it as usual.
  // A tap on the note itself toggles the user preference.
  function resumeOnGesture(event) {
    if (!event.isTrusted || button.contains(event.target)) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    gesture();
  }
  const suspend = () => { suspended = true; cue = null; stop(); releasePreparedMix(); boardingScore.dispose(); };
  const resume = () => { suspended = false; play(); };
  const onVisibility = () => { if (doc.visibilityState === 'visible') resume(); else suspend(); };
  const restorePosition = () => align();
  const onError = () => {
    if (!audio.error || !audio.hasAttribute('src')) return;
    if (preparedMix?.url && audio.getAttribute('src') === preparedMix.url) {
      stop(); releasePreparedMix(); play();
    } else stop('blocked');
  };
  const onPause = () => { if (audio.paused && cue?.output === 'element' && playback === 'playing') stop('blocked'); };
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
      if (!canPlay()) {
        cue = null;
        const warmingMenu = playback === 'preloading' && (videos.has('menu')
          ? !root.inert && canPlay('menu', authority.matchId)
          : root.inert && canPlay('title'));
        if (!warmingMenu && playback !== 'priming' && (audio.hasAttribute('src') || playback === 'playing')) stop();
      }
      else play();
      if (preparedMix && (preparedMix.match !== authority.matchId || authority.connection !== 'live' || authority.uncertain
        || !['reading', 'boarding'].includes(authority.status))) releasePreparedMix();
      if (['running','finished','aborted'].includes(authority.status)) boardingScore.dispose();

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
      boardingScore.dispose();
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
