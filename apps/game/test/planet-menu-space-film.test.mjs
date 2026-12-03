import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountMenuSpaceFilm } from '../../../design/menu-space-film/runtime/layer.mjs';

const media = { posterUrl: '/menu/poster.jpg', filmUrl: '/menu/film.mp4' };

function fixture(play = () => Promise.resolve()) {
  class Element extends EventTarget {
    children = [];
    dataset = {};
    attrs = new Map();
    constructor(tag) {
      super();
      this.tag = tag;
      this.ownerDocument = document;
      if (tag === 'video') {
        this.paused = true;
        this.addEventListener('playing', () => { this.paused = false; });
      }
    }
    setAttribute(key, value) { this.attrs.set(key, value); }
    set src(value) { this.setAttribute('src', value); }
    get src() { return this.attrs.get('src'); }
    removeAttribute(key) { this.attrs.delete(key); }
    closest(selector) { return selector === '.ms-main-menu' && this.tag === 'menu' ? this : this.parent?.closest(selector); }
    append(child) { this.children.push(child); child.parent = this; }
    before(child) { this.parent.children.unshift(child); child.parent = this.parent; }
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
    play() { return play(); }
    pause() { this.paused = true; }
    load() { this.released = this.src === undefined; }
    requestVideoFrameCallback(callback) { this.presentFrame = callback; }
  }
  const document = new EventTarget();
  document.createElement = tag => new Element(tag);
  const menu = document.createElement('menu'), frame = document.createElement('frame'), hero = document.createElement('hero');
  menu.append(frame);
  frame.append(hero);
  const film = mountMenuSpaceFilm(hero, media);
  return { menu, frame, hero, film, layer: frame.children[0] };
}

test('the decorative menu layer shows its poster before the first submitted video frame', () => {
  const { layer, film } = fixture();
  assert.equal(layer.attrs.get('aria-hidden'), 'true');
  assert.equal(layer.children[0].src, media.posterUrl);
  assert.equal(layer.dataset.picture, 'poster');
  assert.equal(layer.children.length, 1);
  film.update({ visible: true, reduced: false });
  const movie = layer.children[1];
  assert.equal(movie.src, media.filmUrl);
  assert.ok(movie.muted && movie.playsInline && movie.loop);
  movie.dispatchEvent(new Event('playing'));
  assert.equal(layer.dataset.picture, 'poster');
  movie.presentFrame();
  assert.equal(layer.dataset.picture, 'playing');
});

test('Reduce Motion, concealment and disposing the hero release its media', () => {
  const { frame, layer, hero, film } = fixture();
  film.update({ visible: true, reduced: true });
  assert.equal(layer.dataset.picture, 'reduced');
  assert.equal(layer.children.length, 1);
  film.update({ visible: true, reduced: false });
  const movie = layer.children[1];
  movie.dispatchEvent(new Event('playing'));
  film.update({ visible: false, reduced: false });
  assert.ok(movie.paused && movie.released);
  movie.presentFrame();
  assert.equal(layer.dataset.picture, 'poster');
  film.update({ visible: true, reduced: false });
  assert.notEqual(layer.children[1], movie);
  film.dispose();
  assert.deepEqual(frame.children, [hero]);
  assert.equal(layer.children.length, 1);
});

test('unsupported media shows the same poster until the menu is revisited', async () => {
  let attempts = 0;
  const { layer, film } = fixture(() => {
    attempts++;
    return Promise.reject(new DOMException('codec', 'NotSupportedError'));
  });
  film.update({ visible: true, reduced: false });
  await Promise.resolve();
  assert.equal(layer.dataset.picture, 'fallback');
  assert.equal(layer.children[0].src, media.posterUrl);
  assert.equal(layer.children.length, 1);
  film.update({ visible: true, reduced: false });
  assert.equal(attempts, 1);
  film.update({ visible: false, reduced: false });
  film.update({ visible: true, reduced: false });
  assert.equal(attempts, 2);
  await Promise.resolve();
});

for (const name of ['NotAllowedError', 'AbortError']) {
  test(name + ' keeps the player and poster through rerenders and synthetic clicks', async () => {
    let attempts = 0;
    const { menu, layer, film } = fixture(() => {
      attempts++;
      return Promise.reject(new DOMException('playback interrupted', name));
    });
    film.update({ visible: true, reduced: false });
    const movie = layer.children[1];
    await Promise.resolve();
    film.update({ visible: true, reduced: false });
    menu.dispatchEvent(new Event('click'));
    assert.equal(attempts, 1);
    assert.equal(layer.children[1], movie);
    assert.equal(layer.dataset.picture, 'poster');
    movie.dispatchEvent(new Event('error'));
    assert.equal(layer.dataset.picture, 'fallback');
    assert.ok(movie.released);
    film.dispose();
  });
}

test('a late rejection from a released player cannot change its replacement', async () => {
  let rejectOld;
  const { layer, film } = fixture(() => {
    if (rejectOld) return Promise.resolve();
    return new Promise((_, reject) => { rejectOld = reject; });
  });
  film.update({ visible: true, reduced: false });
  film.update({ visible: false, reduced: false });
  film.update({ visible: true, reduced: false });
  const current = layer.children[1];
  current.dispatchEvent(new Event('playing'));
  current.presentFrame();
  rejectOld(new DOMException('stale', 'NotAllowedError'));
  await Promise.resolve();
  assert.equal(layer.dataset.picture, 'playing');
  assert.equal(layer.children[1], current);
  film.dispose();
});
