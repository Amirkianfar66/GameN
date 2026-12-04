// mothership:dev-only
// node design/tools/host-menu-check.mjs <private-output-folder> <staging-worker-origin>
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { connect, launchBrowser, openPage } from '../../apps/game/dev/capture/browser.mjs';
import { createHostedPreviewHeaders } from '../../scripts/hosted-preview-policy.mjs';
import { bundlePreview, classify, POLICY_LISTENER, sha256, sourceState } from './lib/component-check.mjs';

const [destination, workerOrigin] = process.argv.slice(2);
if (!destination || !workerOrigin) throw new Error('Provide a private output folder and the deployed staging Worker origin.');
const repo = fileURLToPath(new URL('../..', import.meta.url));
const component = 'design/phone-ui/components/host-menu';
const root = join(repo, component, 'preview');
const headers = createHostedPreviewHeaders('gamen-mothership-staging', { version: 'cloudflare-1', origin: workerOrigin });
const out = await bundlePreview({ repo, root, name: 'host-menu-preview' });
let server, chrome, browser;

const menu = '[data-sheet="host-menu"]';
const confirm = '[data-sheet="host-end-game"]';
const ask = '[data-intent="host-end-game-ask"]';
const keep = confirm + ' [data-value="keep"]';
const end = confirm + ' [data-value="abort"]';

async function settled(page, selector) {
  await page.waitFor(`document.querySelector(${JSON.stringify(selector)})`, selector);
  await page.evaluate(`Promise.all(document.querySelector(${JSON.stringify(selector)}).getAnimations().map(a => a.finished))`);
}

async function capture(page, file, selector) {
  await settled(page, selector);
  const targets = await page.evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(selector)} + ' button'), b => {
    const r = b.getBoundingClientRect();
    return { label: b.getAttribute('aria-label') ?? b.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height };
  })`);
  const [width, height] = await page.evaluate('[innerWidth, innerHeight]');
  for (const t of targets) {
    assert.ok(t.w >= 44 && t.h >= 44 && t.x >= 0 && t.y >= 0 && t.x + t.w <= width + 0.5 && t.y + t.h <= height, t.label);
  }
  await page.screenshot(file, { viewport: true });
  return { targets, sha256: sha256(await readFile(file)) };
}

try {
  server = await preview({ root, configFile: false, logLevel: 'error', build: { outDir: out },
    preview: { host: '127.0.0.1', port: 0, headers: Object.fromEntries(headers.map(h => [h.key, h.value])) } });
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  const response = await fetch(origin);
  for (const { key, value } of headers) assert.equal(response.headers.get(key), value, key);
  const output = resolve(destination);
  await mkdir(output, { recursive: true });
  chrome = await launchBrowser();
  browser = await connect(chrome.endpoint);
  const record = { ...sourceState(repo, [component, 'design/tools/host-menu-check.mjs']), origin,
    browser: (await browser.send('Browser.getVersion')).product, headers, headersSha256: sha256(JSON.stringify(headers)),
    runtimeSha256: sha256(await readFile(join(repo, component, 'host-menu.mjs'))), cases: [] };

  for (const [width, height] of [[390, 844], [430, 932]]) {
    const page = await openPage(browser, { width, height, mobile: true });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: POLICY_LISTENER +
      "window.intents = []; window.addEventListener('host-menu-preview-intent', e => window.intents.push(e.detail));" });
    async function checkPolicy() {
      for (const v of await page.evaluate('window.__policy')) assert.notEqual(await classify(out, v), 'unexpected', JSON.stringify(v));
    }
    await page.goto(origin, 'document.querySelector(".ms-host-menu")');
    assert.equal(await page.evaluate('getComputedStyle(document.documentElement).fontSize'), '16px');
    const artwork = await page.evaluate(`Promise.all(Array.from(document.querySelectorAll('.ms-rs-art, .ms-ps-pt, .ms-ps-tab-pt:not([data-tile])'), async node => {
      const url = getComputedStyle(node).backgroundImage.match(/^url\\("(.+)"\\)$/)?.[1];
      if (!url) throw new Error('Missing picture on ' + node.className);
      const image = new Image();
      image.src = url;
      await image.decode();
      return new URL(url).pathname;
    }))`);
    assert.equal(new Set(artwork).size, 4, 'Room back, room extension and both crew portraits');
    const name = `${width}x${height}`;
    const menuCapture = await capture(page, join(output, name + '-menu.png'), menu);
    assert.deepEqual(menuCapture.targets.map(t => t.label), ['Close', 'Settings', 'End Game']);
    await page.tap(ask);
    const confirmation = await capture(page, join(output, name + '-confirm.png'), confirm);
    assert.deepEqual(confirmation.targets.map(t => t.label), ['Close', 'Keep Playing', 'End Game']);
    assert.deepEqual(await page.evaluate("Array.from(document.querySelector('.ms-ps-sheet-title').children, e => e.textContent)"),
      ['End game for everyone?', 'This match will end without a winner.']);
    await page.tap(keep);
    assert.deepEqual(await page.evaluate('window.intents'), ['ask', 'keep']);
    await page.tap('[data-intent="menu"]');
    await settled(page, menu);
    await page.tap('[data-intent="host-settings"]');
    await page.tap('[data-intent="menu"]');
    await settled(page, menu);
    await page.tap(ask);
    await settled(page, confirm);
    await page.tap(end);
    const intents = await page.evaluate('window.intents');
    assert.deepEqual(intents, ['ask', 'keep', 'settings', 'ask', 'abort']);
    await checkPolicy();

    for (const query of ['offer=busy', 'offer=refused', 'connection=stale']) {
      await page.goto(origin + '/?view=confirm&' + query, 'document.querySelector(".ms-host-menu")');
      await settled(page, confirm);
      if (query === 'offer=refused') assert.equal(await page.evaluate("document.querySelector('.ms-host-menu [role=alert]').textContent"),
        'Session request outcome unknown. Retry the original request.');
      await page.tap(end);
      await page.tap(keep);
      assert.deepEqual(await page.evaluate('window.intents'), ['keep'], query);
      await checkPolicy();
    }
    assert.equal(browser.events.some(e => e.sessionId === page.sessionId && e.method === 'Runtime.exceptionThrown'), false);
    record.cases.push({ width, height, artwork, menu: menuCapture, confirmation, intents, refusedWhile: ['busy', 'uncertain', 'stale'] });
    await page.close();
  }
  await writeFile(join(output, 'verification.json'), JSON.stringify(record, null, 2) + '\n');
  console.log(`Host menu, confirmation and refusal checks passed at both sizes. See ${output}`);
} finally {
  browser?.close();
  await chrome?.close();
  await server?.close();
  await rm(out, { recursive: true, force: true });
}
