// mothership:dev-only
//
// The room people's check (design/phone-ui/components/room-people). It bundles the component's preview the way the
// game bundles the component (Vite: ordinary bundling, no copy), serves the bundle with the hosted game's production
// response headers (scripts/hosted-preview-policy.mjs's createHostedPreviewHeaders: the Content Security Policy and
// the six other headers Hosting sends), and captures Room B's painted views with their people at the two development phones,
// 390 × 844 and 430 × 932, in desktop Chromium at 2× pixels: the accepted cast and other characters in every view,
// and someone injured and someone out, Reduce motion, reconnecting, lights out and concealed.
// A capture passes with no policy violation, no failed or refused request and no page error, with the view's
// pictures requested, and with exactly the figures the state shows, each in one of the room scene's slots.
// It then runs the preview's lifecycle probe (preview/probe.mjs) in the same bundle under the same headers, once as
// the page comes and once with the device's Reduce motion emulated. Every probe check must pass.
// It writes design/phone-ui/components/room-people/review/: one JPEG per capture, and check.json (the headers and
// their SHA-256, the source commit, what each capture drew and its SHA-256, and each probe check with what it saw).
//   node design/tools/room-people-check.mjs [--avoid=<file>]
// --avoid names a file of byte strings, one a line, that no capture may contain (letters matched in either case): a
// capture that contains one is taken again one JPEG quality step lower, down to 70. Each capture records its quality.
// Needs a Chromium-based browser (CHROME_PATH). Desktop Chromium at each phone's CSS size: not a phone, not Safari,
// not a performance measure.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createHostedPreviewHeaders } from '../../scripts/hosted-preview-policy.mjs';
import { connect, launchBrowser, openPage, sleep } from './lib/chrome.mjs';

const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/room-people');
const REVIEW = join(COMPONENT, 'review');
const SIZES = { '390x844': [390, 844], '430x932': [430, 932] };
/** The hosted game's response headers: the exact block Hosting serves (scripts/hosted-preview-policy.mjs), for staging. */
const PRODUCTION_HEADERS = createHostedPreviewHeaders('gamen-mothership-staging').map(({ key, value }) => [key, value]);
// What each capture shows: every view with the accepted cast and with others; the rest in one view.
const CAPTURES = [
  ...['A', 'B', 'C', 'D', 'E'].flatMap(view => [['cast', view], ['others', view]]),
  ['health', 'D'], ['reduced', 'A'], ['stale', 'A'], ['dark', 'A'], ['concealed', 'A'],
];
// How many figures each shows: a view shows three places; in `health` one of them is out (not drawn).
const FIGURES = { cast: 3, others: 3, health: 2, reduced: 3, stale: 3, dark: 0, concealed: 0 };
// The moment of the voyage the captures hold, as the room scene's check does (2:10).
const AT = 130;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const AVOID = (arg => (arg ? readFileSync(arg.slice('--avoid='.length), 'utf8').split('\n').map(s => s.trim().toLowerCase()).filter(Boolean).map(s => Buffer.from(s)) : []))(process.argv.find(a => a.startsWith('--avoid=')));
/** The bytes with A to Z made lower case, as the strings to avoid are matched. */
const lower = bytes => { const out = Buffer.from(bytes); for (let i = 0; i < out.length; i += 1) if (out[i] >= 65 && out[i] <= 90) out[i] += 32; return out; };
const clean = bytes => { const low = lower(bytes); return !AVOID.some(s => low.includes(s)); };

/**
 * One report is known and not the component's: zod's eval feature probe, which zod catches (the room scene's check
 * explains it; the game's own bundle has it too, through @mothership/contracts). Every other report fails.
 */
async function classify(out, violation) {
  if (violation.directive !== 'script-src' || violation.blocked !== 'eval' || !violation.source) return 'unexpected';
  const code = (await readFile(join(out, violation.source), 'utf8').catch(() => '')).split('\n')[violation.line - 1] ?? '';
  const near = code.slice(Math.max(0, violation.column - 160), violation.column + 60);
  return /Cloudflare[\s\S]*try\{return Function\(``\),!0\}catch\{return!1\}/.test(near) ? 'known: zod eval probe, caught; the live game bundle has it too' : 'unexpected';
}

async function bundle() {
  const out = await mkdtemp(join(tmpdir(), 'room-people-check-'));
  await build({
    root: join(COMPONENT, 'preview'), base: './', logLevel: 'warn', configFile: false, publicDir: false,
    // Bundled, the game's package imports resolve from node_modules: the import map is for the unbundled page only,
    // and an inline script would be refused by the production policy anyway.
    plugins: [{ name: 'room-people-check-no-import-map', transformIndexHtml: html => html.replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '') }],
    build: { outDir: out, emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, sourcemap: false, cssMinify: false },
  });
  return out;
}

function serve(root) {
  const server = createServer(async (request, response) => {
    const path = normalize(join(root, decodeURIComponent(new URL(request.url, 'http://check').pathname)));
    if (!path.startsWith(root + sep) && path !== root) { response.writeHead(403).end(); return; }
    try {
      const body = await readFile(path.endsWith(sep) ? join(path, 'index.html') : path);
      response.writeHead(200, Object.fromEntries([['Content-Type', TYPES[extname(path)] ?? 'application/octet-stream'], ...PRODUCTION_HEADERS]));
      response.end(body);
    } catch {
      response.writeHead(404, Object.fromEntries(PRODUCTION_HEADERS)).end('Not found');
    }
  });
  return new Promise(done => server.listen(0, '127.0.0.1', () => done({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

// The source the captures show, read before anything is written: the components and the room pictures, without the
// review folder this check writes.
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
const sourceClean = execFileSync('git', ['status', '--porcelain', '--', 'design/phone-ui/components', ':!design/phone-ui/components/room-people/review', 'design/room-views/release'],
  { cwd: REPO, encoding: 'utf8' }).trim() === '';
const out = await bundle();
const { server, origin } = await serve(out);
const chrome = await launchBrowser();
const browser = await connect(chrome.endpoint);
const results = {};
const probes = {};
let failed = 0;
const POLICY_LISTENER = 'window.__policy = []; document.addEventListener("securitypolicyviolation", e => window.__policy.push({ directive: e.violatedDirective, blocked: String(e.blockedURI), source: String(e.sourceFile).replace(location.origin + "/", ""), line: e.lineNumber, column: e.columnNumber }));';
try {
  await mkdir(REVIEW, { recursive: true });
  for (const [sizeKey, [width, height]] of Object.entries(SIZES)) {
    for (const [state, view] of CAPTURES) {
      const page = await openPage(browser, { width, height, scale: 2 });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: POLICY_LISTENER });
      await page.goto(`${origin}/index.html?single=1&size=${sizeKey}&view=${view}&state=${state}&at=${AT}`, 'window.__roomPeople !== undefined');
      await page.evaluate('window.__roomPeople.ready');
      await sleep(400);
      const seen = await page.evaluate(`(() => {
        const root = document.querySelector('.ms-room-scene'), q = s => root.querySelectorAll(s).length;
        const figures = [...root.querySelectorAll('svg[data-rb-layer="figure"]')];
        return { violations: window.__policy, figures: figures.length, shadows: q('svg[data-rb-layer="shadow"]'), fronts: q('svg[data-rb-layer="front"]'),
          inSlots: figures.every(svg => svg.parentElement && svg.parentElement.classList.contains('ms-rs-place')),
          people: [...new Set(figures.map(svg => svg.getAttribute('data-rb-person')))].sort(), slots: q('.ms-rs-place'), tags: q('.ms-rs-tag'),
          view: window.__roomPeople.scene.layout().frame.view };
      })()`);
      const art = page.requests().filter(url => /\.webp$/.test(url)).map(url => url.slice(origin.length + 1));
      const problems = page.problems().filter(p => !/\/favicon\.ico$/.test(p));
      for (const v of seen.violations) v.kind = await classify(out, v);
      const file = join(REVIEW, `${sizeKey}-${view}-${state}.jpg`);
      let bytes = null, quality = 82;
      for (; quality >= 70; quality -= 1) {
        const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width, height, scale: 1 } });
        bytes = Buffer.from(data, 'base64');
        if (clean(bytes)) break;
      }
      const avoided = quality >= 70;
      await writeFile(file, bytes);
      const ok = seen.violations.every(v => v.kind !== 'unexpected') && problems.length === 0 && seen.view === view
        && seen.figures === FIGURES[state] && seen.inSlots && (state === 'concealed' || art.length > 0) && avoided;
      if (!ok) failed += 1;
      results[`${sizeKey}/${view}/${state}`] = { file: file.slice(REPO.length + 1), sha256: sha256(bytes), quality: Math.max(quality, 70), ok, ...seen, art, problems };
      await page.close();
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${sizeKey} ${view} ${state}: ${seen.figures} figures (${seen.people.join(',')}), in slots ${seen.inSlots}, art ${art.length}, unexpected violations ${seen.violations.filter(v => v.kind === 'unexpected').length}, problems ${problems.length}`);
    }
  }
  // The lifecycle probe, as the page comes and with the device's Reduce motion.
  for (const [mode, media] of [['full', null], ['device-reduced', { 'prefers-reduced-motion': 'reduce' }]]) {
    const page = await openPage(browser, { width: 390, height: 844, scale: 1 });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: POLICY_LISTENER });
    if (media) await page.media(media);
    await page.goto(`${origin}/index.html?single=1&probe=1`, 'window.__roomPeople !== undefined');
    const outcome = await page.evaluate('window.__roomPeople.probe');
    const violations = await page.evaluate('window.__policy');
    for (const v of violations) v.kind = await classify(out, v);
    const problems = page.problems().filter(p => !/\/favicon\.ico$/.test(p));
    const ok = outcome.failed === 0 && outcome.passed > 0 && outcome.systemReduced === (mode === 'device-reduced') && problems.length === 0 && violations.every(v => v.kind !== 'unexpected');
    if (!ok) failed += 1;
    probes[mode] = { ok, emulated: media ?? {}, ...outcome, violations, problems };
    await page.close();
    for (const c of outcome.results ?? []) console.log(`${c.ok ? 'ok  ' : 'FAIL'} probe ${mode} · ${c.group} · ${c.name}${c.ok ? '' : ` (${c.detail})`}`);
    if (outcome.error) console.log(`FAIL probe ${mode}: ${outcome.error}`);
  }
} finally {
  browser.close();
  chrome.close?.();
  server.close();
  if (process.argv.includes('--keep')) console.log(`kept the bundle in ${out}`); else await rm(out, { recursive: true, force: true });
}
const headers = PRODUCTION_HEADERS.map(([key, value]) => ({ key, value }));
const record = {
  tool: 'design/tools/room-people-check.mjs',
  component: 'design/phone-ui/components/room-people',
  sourceCommit, sourceClean,
  environment: 'Desktop Chromium (headless), each phone size at 2x pixels; the preview bundled by Vite and served with the production headers below. Not a phone, not Safari, not a performance measure.',
  headers, headersSha256: sha256(JSON.stringify(headers)),
  voyageAt: AT,
  avoided: AVOID.length,
  captures: results,
  probe: probes,
};
await writeFile(join(REVIEW, 'check.json'), `${JSON.stringify(record, null, 2)}\n`);
const passed = Object.values(results).filter(r => r.ok).length;
const checks = Object.values(probes).flatMap(p => p.results ?? []);
console.log(`${passed} of ${Object.keys(results).length} captures passed; probe ${checks.filter(c => c.ok).length} of ${checks.length} checks; wrote ${REVIEW.slice(REPO.length + 1)}/check.json`);
if (failed) process.exitCode = 1;
