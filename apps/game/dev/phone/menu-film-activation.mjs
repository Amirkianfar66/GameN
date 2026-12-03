// mothership:dev-only
// Run against a local, media-enabled native phone menu, e.g.
// node apps/game/dev/phone/menu-film-activation.mjs 'http://127.0.0.1:4173/?scenario=join'
import assert from 'node:assert/strict';
import { connect, launchBrowser, openPage, sleep } from '../capture/browser.mjs';

globalThis[Symbol.for('mothership:dev-only')] = true;

const url = process.argv[2];
if (!url) throw Error('Pass the URL of a media-enabled phone menu.');
const chrome = await launchBrowser();
const browser = await connect(chrome.endpoint);

// Deny only this video's play(). Successful attempts go through the native
// decoder. eventPhase proves the call happened during the input dispatch.
function installPolicy(mode) {
  const probe = window.filmProbe = { mode, calls: [] };
  let input;
  for (const type of ['click', 'keydown']) window.addEventListener(type, event => { input = event; }, true);
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.closest('.night-passage')) return nativePlay.call(this);
    probe.movie = this;
    const gesture = input?.isTrusted && input.eventPhase !== Event.NONE ? input.type : null;
    const allowed = probe.mode === 'allow' || (probe.mode !== 'deny' && gesture && navigator.userActivation.isActive);
    probe.calls.push({ gesture, allowed: !!allowed });
    if (probe.mode === 'pending' && probe.calls.length === 1) return new Promise((_, reject) => {
      probe.rejectFirst = () => reject(new DOMException('late denial', 'NotAllowedError'));
    });
    return allowed ? nativePlay.call(this) : Promise.reject(new DOMException('activate the menu', 'NotAllowedError'));
  };
}

async function advancingFrames(page) {
  await page.waitFor('document.querySelector(".night-passage")?.dataset.picture === "playing"', 'first submitted frame');
  // Sample the decoded release, including pixels, at two distinct presentation times.
  const result = await page.evaluate(`new Promise((resolve, reject) => {
    const v = filmProbe.movie, canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 80;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const timer = setTimeout(() => reject(Error('no advancing frames')), 4000);
    let first;
    function frame(now, info) {
      if (!first || info.mediaTime >= first.time + .15) {
        ctx.drawImage(v, 0, 0, 64, 80);
        const pixels = ctx.getImageData(0, 0, 64, 80).data;
        if (first) {
          clearTimeout(timer);
          resolve({ times: [first.time, info.mediaTime], frames: [first.count, info.presentedFrames],
            changedPixels: pixels.filter((n, i) => i % 4 === 0 && n !== first.pixels[i]).length });
          return;
        }
        first = { time: info.mediaTime, count: info.presentedFrames, pixels };
      }
      v.requestVideoFrameCallback(frame);
    }
    v.requestVideoFrameCallback(frame);
  })`);
  assert.ok(result.frames[1] > result.frames[0] && result.changedPixels > 0);
  return result;
}

const calls = page => page.evaluate('filmProbe.calls');
const poster = 'document.querySelector(".night-passage > img")?.naturalWidth > 0';
const video = 'document.querySelector(".night-passage video")';
const hero = '.ms-mm-hero';

async function run(name, mode, check, { reduced = false, blockFile = false } = {}) {
  for (const [width, height] of [[390, 844], [430, 932]]) {
    const page = await openPage(browser, { width, height, mobile: true, ownContext: true });
    try {
      await page.foreground();
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + installPolicy.toString() + ')(' + JSON.stringify(mode) + ')' });
      if (reduced) await page.media({ 'prefers-reduced-motion': 'reduce' });
      if (blockFile) {
        await page.send('Network.enable');
        await page.send('Network.setBlockedURLs', { urls: ['*night-passage.mp4*'] });
      }
      await page.goto(url, poster + (reduced ? '' : ' && filmProbe.calls.length >= 1'));
      const details = await check(page);
      console.log(JSON.stringify({ passed: name, width, height, calls: await calls(page), ...details }));
    } finally { await page.close(); }
  }
}

try {
  await run('first real tap after autoplay denial', 'gesture', async page => {
    assert.equal(await page.evaluate(video + ' === filmProbe.movie'), true, 'denial must retain the player');
    await page.evaluate('document.querySelector(".ms-mm-hero").click(); document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"a",bubbles:true}))');
    assert.equal((await calls(page)).length, 1, 'synthetic input must not retry playback');
    await page.tap(hero);
    const frames = await advancingFrames(page);
    assert.deepEqual(await calls(page), [{ gesture: null, allowed: false }, { gesture: 'click', allowed: true }]);
    return { frames };
  });

  await run('first keyboard input preserves Tab navigation', 'gesture', async page => {
    await page.press('Tab');
    const frames = await advancingFrames(page);
    assert.equal((await calls(page)).at(-1).gesture, 'keydown');
    assert.ok(await page.evaluate('document.activeElement.matches(".ms-main-menu button")'));
    return { frames };
  });

  await run('late denial cannot cover the activated movie', 'pending', async page => {
    await page.tap(hero);
    await advancingFrames(page);
    await page.evaluate('filmProbe.rejectFirst()');
    return { frames: await advancingFrames(page) };
  });

  await run('unexpected visible pauses recover without a retry loop', 'allow', async page => {
    await advancingFrames(page);
    await page.evaluate('filmProbe.movie.pause()');
    await page.waitFor('filmProbe.calls.length === 2', 'one automatic resume');
    await advancingFrames(page);
    await page.evaluate('filmProbe.mode = "gesture"; filmProbe.movie.pause()');
    await page.waitFor('document.querySelector(".night-passage").dataset.picture === "poster"', 'poster after repeated pause');
    await sleep(250);
    assert.equal((await calls(page)).length, 2);
    await page.tap(hero);
    return { frames: await advancingFrames(page) };
  });

  await run('a denied resume waits for a later trusted tap', 'allow', async page => {
    await advancingFrames(page);
    await page.evaluate('filmProbe.mode = "deny"; filmProbe.movie.pause()');
    await page.waitFor('filmProbe.calls.length === 2 && document.querySelector(".night-passage").dataset.picture === "poster"', 'blocked automatic resume');
    await page.tap(hero);
    assert.deepEqual((await calls(page)).at(-1), { gesture: 'click', allowed: false });
    await page.evaluate('filmProbe.mode = "gesture"');
    const music = '[data-lobby-music-control]';
    const pressed = () => page.evaluate('document.querySelector("[data-lobby-music-control]").getAttribute("aria-pressed")');
    const before = await pressed();
    await page.tap(music);
    assert.notEqual(await pressed(), before, 'the same tap must still toggle music');
    const frames = await advancingFrames(page);
    assert.deepEqual((await calls(page)).at(-1), { gesture: 'click', allowed: true });
    return { frames };
  });

  await run('the first tap still opens Join and releases the old movie', 'gesture', async page => {
    await page.tap('.ms-main-menu [data-intent="join"]');
    await page.waitFor('document.querySelector(".planet-pregame-host[data-screen=join]")', 'real Join screen');
    assert.deepEqual(await calls(page), [{ gesture: null, allowed: false }, { gesture: 'click', allowed: true }]);
    assert.ok(await page.evaluate('filmProbe.movie.paused && !filmProbe.movie.isConnected && !filmProbe.movie.hasAttribute("src")'));
    await page.press('Tab');
    assert.equal((await calls(page)).length, 2);
  });

  await run('Reduce Motion keeps its poster on trusted input', 'allow', async page => {
    await page.tap(hero);
    await page.press('Tab');
    assert.deepEqual(await calls(page), []);
    assert.ok(await page.evaluate('!(' + video + ') && document.querySelector(".night-passage").dataset.picture === "reduced"'));
  }, { reduced: true });

  await run('failed file stays on the poster', 'allow', async page => {
    await page.waitFor('document.querySelector(".night-passage").dataset.picture === "fallback"', 'hard media failure');
    await page.tap(hero);
    await page.press('Tab');
    assert.equal((await calls(page)).length, 1);
    assert.equal(await page.evaluate(video + ' === null'), true);
  }, { blockFile: true });
} finally {
  browser.close();
  await chrome.close();
}
