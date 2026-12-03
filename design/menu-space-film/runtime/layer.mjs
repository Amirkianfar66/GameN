/** Night Passage from 480b53fb. The menu owns visibility and effective motion preference. */
export function mountMenuSpaceFilm(hero, { posterUrl, filmUrl }) {
  const document = hero.ownerDocument;
  const menu = hero.closest('.ms-main-menu') ?? hero;
  const layer = document.createElement('div');
  layer.className = 'night-passage';
  layer.dataset.picture = 'poster';
  layer.setAttribute('aria-hidden', 'true');
  const poster = document.createElement('img');
  poster.alt = '';
  poster.src = posterUrl;
  layer.append(poster);
  hero.before(layer);

  let video = null;
  let listeners = null;
  let failed = false;

  function releaseVideo() {
    const old = video;
    video = null;
    if (!old) return;
    listeners.abort();
    listeners = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }

  function startVideo() {
    const movie = document.createElement('video');
    video = movie;
    movie.defaultMuted = true;
    movie.muted = true;
    movie.playsInline = true;
    movie.loop = true;
    movie.tabIndex = -1;
    movie.disablePictureInPicture = true;
    listeners = new AbortController();
    const { signal } = listeners;
    let attempt = 0;
    let needsGesture = false;
    let canResumeOnPause = true;
    const fallback = () => {
      if (video !== movie) return;
      failed = true;
      layer.dataset.picture = 'fallback';
      releaseVideo();
    };
    function play() {
      needsGesture = false;
      const currentAttempt = ++attempt;
      movie.play().catch(error => {
        if (video !== movie || currentAttempt !== attempt) return;
        if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
          needsGesture = true;
          layer.dataset.picture = 'poster';
        } else {
          fallback();
        }
      });
    }

    // Call play inside the trusted gesture, before a menu button can navigate.
    // Before the first Tab, the browser can deliver the menu's keydown to the page.
    function activate(event) {
      if (!event.isTrusted || event.repeat || (!needsGesture && !movie.paused)) return;
      if (event.type === 'keydown' && !menu.contains(event.target) &&
          event.target !== document.body && event.target !== document.documentElement) return;
      canResumeOnPause = true;
      play();
    }
    menu.addEventListener('click', activate, { capture: true, signal });
    document.addEventListener('keydown', activate, { capture: true, signal });
    movie.addEventListener('error', fallback, { signal });
    movie.addEventListener('pause', () => {
      if (!movie.paused) return;
      const wasPlaying = layer.dataset.picture === 'playing';
      layer.dataset.picture = 'poster';
      // One automatic resume per activation. A browser that keeps pausing
      // playback waits for the next gesture instead of cycling play/pause.
      if (wasPlaying && canResumeOnPause) {
        canResumeOnPause = false;
        play();
      }
    }, { signal });
    movie.addEventListener('playing', () => {
      const currentAttempt = attempt;
      const uncover = () => {
        if (video === movie && currentAttempt === attempt && !movie.paused && !needsGesture) layer.dataset.picture = 'playing';
      };
      if (movie.requestVideoFrameCallback) movie.requestVideoFrameCallback(uncover);
      else uncover();
    }, { signal });
    layer.append(movie);
    movie.src = filmUrl;
    play();
  }

  return {
    update({ visible, reduced }) {
      if (!visible || reduced) {
        if (!visible) failed = false;
        layer.dataset.picture = reduced ? 'reduced' : 'poster';
        releaseVideo();
      } else if (!video && !failed) {
        layer.dataset.picture = 'poster';
        startVideo();
      }
    },
    dispose() {
      releaseVideo();
      layer.remove();
    },
  };
}
