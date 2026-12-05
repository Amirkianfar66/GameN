import {WIDTH, HEIGHT, boardingSampleTime, boardingShotAt, paintBoarding} from '../source/scene.mjs';
import {publicCast, loadBoardingArt} from './assets.mjs';

const preparedHandles = new WeakMap();

// The caller can warm the public artwork during the existing pre-game flow.
export function prepareBoardingAtDusk(doc, {roster}) {
  const names = publicCast(roster);
  const state = {doc, names, pack: loadBoardingArt(doc, names), users: 1};
  const handle = {
    ready: state.pack.ready,
    dispose() {
      if (!preparedHandles.delete(handle)) return;
      release(state);
    },
  };
  preparedHandles.set(handle, state);
  return handle;
}

function release(state) {
  if (--state.users === 0) state.pack.dispose();
}

function acquire(doc, roster, prepared) {
  const names = publicCast(roster);
  const state = preparedHandles.get(prepared);
  if (state?.doc === doc && state.names.join(',') === names.join(',')) {
    state.users++;
    return state;
  }
  return {doc, names, pack: loadBoardingArt(doc, names), users: 1};
}

function containSize(doc, width, height) {
  const scale = Math.min(2, doc.defaultView.devicePixelRatio || 1);
  // Whole 9:16 units preserve the framing through rotation and on wide displays.
  const unit = Math.max(1, Math.min(WIDTH / 9, Math.round(Math.min(width / 9, height / 16) * scale)));
  return [9 * unit, 16 * unit];
}

function setupContext(g, canvas) {
  g.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
}

function loadingStill(g, art, shot) {
  const key = {gangway: 'threshold', step: 'sill', cabin: 'cabin'}[shot];
  const image = art[key] || art.berth;
  g.fillStyle = '#0c1115';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  if (!image) return;
  const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
  const w = image.width * scale, h = image.height * scale;
  g.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
}

// The match owns the elapsed time in milliseconds, Skip, accessibility and navigation.
export function createBoardingAtDuskScene(holder, {roster, prepared} = {}) {
  const doc = holder.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.className = 'boarding-at-dusk-film';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d', {alpha: false});
  if (!g) throw new Error('Boarding needs a 2D canvas.');
  const state = acquire(doc, roster, prepared);
  const {pack, names} = state;
  holder.append(canvas);
  let shutter = null;
  let lastFrame = '';
  let disposed = false;
  const stats = {samples: 0, shot: null, artworkReady: false};

  function paint(elapsedMs, {width, height, variant = 'full'} = {}) {
    if (disposed || !Number.isFinite(elapsedMs)) return;
    if (!(width > 0 && height > 0)) {
      ({width, height} = holder.getBoundingClientRect());
      if (!(width > 0 && height > 0)) return;
    }
    const [w, h] = containSize(doc, width, height);
    const reduced = variant === 'reduced';
    const seconds = boardingSampleTime(elapsedMs / 1000, reduced);
    const shot = boardingShotAt(seconds);
    const available = pack.shots.has(shot);
    const sample = reduced ? seconds : Math.floor(seconds * 30);
    const key = [w, h, variant, shot, sample, pack.revision].join('/');
    if (key === lastFrame) return;
    lastFrame = key;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    setupContext(g, canvas);
    stats.samples++;
    stats.shot = shot;
    stats.artworkReady = available;
    if (!available) {
      loadingStill(g, pack.art, shot);
      return;
    }
    paintBoarding(g, pack.art, names, seconds);
    // Two short, in-shot exposures match the fast boot insert in the approved print.
    if (!reduced && seconds > 4.83 && seconds < 6.08) {
      shutter ??= doc.createElement('canvas');
      if (shutter.width !== w || shutter.height !== h) {
        shutter.width = w;
        shutter.height = h;
      }
      const sub = shutter.getContext('2d', {alpha: false});
      setupContext(sub, shutter);
      g.save();
      for (const [offset, opacity] of [[-.006, .33], [.006, .25]]) {
        paintBoarding(sub, pack.art, names, seconds + offset);
        g.globalAlpha = opacity;
        g.drawImage(shutter, 0, 0, WIDTH, HEIGHT);
      }
      g.restore();
    }
  }

  return {
    paint, stats, ready: pack.ready,
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.remove();
      canvas.width = canvas.height = 1;
      if (shutter) shutter.width = shutter.height = 1;
      release(state);
    },
  };
}
