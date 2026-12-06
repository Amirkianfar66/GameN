// mothership:dev-only
//
// The Card sheet's check (design/phone-ui/components/card). It bundles the component's preview the way the
// game bundles the component (Vite: ordinary bundling, no copy), serves the bundle with the hosted game's
// production response headers (scripts/prepare-hosted-preview.mjs: the Content Security Policy of
// scripts/hosted-preview-policy.mjs and the six other headers), and captures every preview state at 390 × 844 and
// 430 × 932 with the standard text, in desktop Chromium at 2× pixels: the two standard iPhone sizes the owner asked
// for in this playtest's review (#390; Integration, 6 December 2026), and otherwise the profile of #357 (a regular
// iPhone and the Standard text; larger text waits until the owner approves production preparation). The
// larger-text states stay in the preview; they are not captured. The component sits in the phone shell's sheet, with the room scene in the
// shell's stage, as in the game.
// A capture passes with no policy violation, no failed or refused request and no page error, with the view,
// the card or its back, the segmented control and the rows as the state asks, and the room's crew behind. A state
// seen at its end (knowledge-outcomes-end) is scrolled there by its preview, as a player scrolls the sheet; its
// capture passes with the history's last entry and the "not proof" line whole in the sheet's view, above the tab bar
// and its raised centre button.
// It then runs, in the same bundle under the same headers:
//   the lifecycle probe (preview/probe.mjs), once as the page comes and once with the device's Reduce motion
//   emulated: view, hide, refused, private, knowledge, resources, fit, dispose and motion;
//   the agreement (preview/agree.mjs): the component beside the pinned pack's own drawing of sheet 31's
//   frames, the same words and boxes to within half a pixel.
// It writes design/phone-ui/components/card/review/: one JPEG per state and size, and check.json (the headers
// and their SHA-256, the source commit, what each capture drew and its SHA-256, and each probe and agreement
// check with what it saw). It exits non-zero when any check fails, and says which.
//   node design/tools/card-check.mjs
// Needs a Chromium-based browser (CHROME_PATH). Desktop Chromium at each phone's CSS size: not a phone, not
// Safari, not a performance measure.
// The bundling, the headers and the policy reports are every component check's (lib/component-check.mjs).

import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POLICY_LISTENER, bundlePreview, classify, recordedHeaders, serve, sha256, sourceState } from './lib/component-check.mjs';
import { connect, launchBrowser, openPage, sleep } from './lib/chrome.mjs';

const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/card');
const REVIEW = join(COMPONENT, 'review');
const SIZES = { '390x844': [390, 844], '430x932': [430, 932], '320x568': [320, 568] };
// The moment of the voyage the captures hold, as the shell's do (2:10).
const AT = 130;

/** What each state must draw, from its fixture (preview/states.mjs). */
const EXPECT = {
  card: { view: 'card', card: 'Doctor', open: 'Card', rows: [] },
  'knowledge-hacker': { view: 'knowledge', open: 'Knowledge', rows: ['Undercover', 'Round 2 · Player 7'], label: 'Scans' },
  resources: { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Shared injections', 'Promises'] },
  hidden: { view: 'hidden', back: 'Hidden', open: null, rows: [] },
  'knowledge-empty': { view: 'knowledge', open: 'Knowledge', rows: [], note: 'You have no knowledge of other players.' },
  'knowledge-insider': { view: 'knowledge', open: 'Knowledge', rows: ['Unmapped trio'] },
  'card-hacker': { view: 'card', card: 'Hacker', open: 'Card', rows: [] },
  stale: { view: 'card', card: 'Doctor', open: 'Card', rows: [], banner: 'Connection lost', local: true },
  concealed: { concealed: true },
  'large-card-150': { view: 'card', card: 'Doctor', open: 'Card', rows: [] },
  'large-card': { view: 'card', card: 'Doctor', open: 'Card', rows: [] },
  'large-knowledge': { view: 'knowledge', open: 'Knowledge', rows: ['Undercover', 'Round 2 · Player 7'], label: 'Scans' },
  'large-resources': { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Shared injections', 'Promises'] },
  // 0.1.1: the role's guide under the segmented control (preview/states.mjs GUIDES).
  'card-guide': { view: 'card', card: 'Doctor', open: 'Card', rows: [], guide: 'Doctor' },
  'card-guide-hacker': { view: 'card', card: 'Hacker', open: 'Card', rows: [], guide: 'Hacker' },
  'large-card-guide-150': { view: 'card', card: 'Doctor', open: 'Card', rows: [], guide: 'Doctor' },
  'large-card-guide': { view: 'card', card: 'Doctor', open: 'Card', rows: [], guide: 'Doctor' },
  // 0.2.0 (#390): the trio's portraits in seat order, said once with no role word; the Promise history, its pills and
  // terms; the Resources' separate values, usage at the right and period and availability under the title.
  'knowledge-trio': { view: 'knowledge', open: 'Knowledge', rows: ['Unmapped trio'], label: 'Promises', note: 'No Promises.',
    trio: ['2', '6', '8'], trioLabel: 'Unmapped trio: Players 2, 6 and 8', pills: [], proof: false },
  'knowledge-promises': { view: 'knowledge', open: 'Knowledge', rows: ['Meet in Room B', 'Captain Support', 'Jail Vote'], label: 'Promises', note: 'You have no knowledge of other players.',
    subs: ['To Gus · Round 3', 'From Ava · Round 2', 'To Ben · Round 2'], pills: ['Pending', 'Fulfilled', 'Declined'], terms: 3, proof: true },
  'knowledge-outcomes': { view: 'knowledge', open: 'Knowledge', rows: ['Undercover', 'Round 2 · Player 7', 'Meet in Room A', 'No Jail Vote', 'Officer Selection', 'Meet in Room B'], label: 'Scans',
    pills: ['Offered', 'Not fulfilled', 'Condition not met', 'Expired'], terms: 4, proof: true },
  // The same, scrolled to the end (the Lead, 6 December 2026): the last entry and the "not proof" line whole in the
  // sheet's view, above the tab bar.
  'knowledge-outcomes-end': { view: 'knowledge', open: 'Knowledge', rows: ['Undercover', 'Round 2 · Player 7', 'Meet in Room A', 'No Jail Vote', 'Officer Selection', 'Meet in Room B'], label: 'Scans',
    pills: ['Offered', 'Not fulfilled', 'Condition not met', 'Expired'], terms: 4, proof: true, end: { title: 'Meet in Room B', pill: 'Expired' } },
  'resources-turn': { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Shared injections', 'Promises'],
    values: ['0 held', 'Not used', 'Not used', '2 left', 'Given 1/1 · Received 1/1'], subs: ['This round · Available now', 'This round · Available now', 'This match', 'This match'] },
  'resources-vote': { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Shared injections', 'Promises'],
    values: ['1 held', 'Not used', 'Used', '1 left', 'Given 1/1 · Received 1/1'], subs: ['This round · Not available now', 'This round · Not available now', 'This match', 'This match'] },
  'resources-supplier': { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Promises'],
    values: ['2 held', '1 of 2 used', 'Used', 'Given 0/1 · Received 0/1'], subs: ['This round · Available now', 'This round · Not available now', 'This match'] },
  'knowledge-offers': { view: 'knowledge', open: 'Knowledge', rows: ['Meet in Room A', 'Jail Vote', 'Captain Support'], label: 'Promises', note: 'You have no knowledge of other players.',
    subs: ['From Hana · Round 4', 'To Ben · Round 3', 'From Cleo · Round 2'], pills: ['Offered', 'Declined', 'Expired'], terms: 3, proof: false },
  'resources-supplier-vote': { view: 'resources', open: 'Resources', rows: ['Weapons', 'Role Action', 'Move', 'Promises'],
    values: ['2 held', '0 of 2 used', 'Not used', 'Given 0/1 · Received 0/1'], subs: ['This round · Not available now', 'This round · Not available now', 'This match'] },
};
/** The Promises sheet's line under its results (sheet 33.1), written out: the Card's history draws it under an outcome. */
const NOT_PROOF = '“Not fulfilled” is a fact about ballots or rooms. It is not proof of lying.';
/** The game's guide sentences the preview gives (preview/states.mjs GUIDES), written out. */
const GUIDES = {
  Doctor: 'Two injections are shared with the Hospital panel in your current state. A registered Rescue resolves later; it does not revive an eliminated player.',
  Hacker: 'Scan privately; a wrong guess blocks the whole next round. From Round 2 you have one final Code attempt. Correct Code unlocks Hack Spaceship without activating it; eligible activation uses your Role Action.',
};
const LARGE = new Set(Object.keys(EXPECT).filter(k => k.startsWith('large-')));
/** The private words that must never be in a concealed page. */
const PRIVATE = ['Doctor', 'Blue team', 'Two shared injections', 'Weapons', 'Undercover', 'Your role'];

/**
 * The preview bundled as the game bundles a component (lib/component-check.mjs). The preview finds the card's
 * pictures (the person and the held device) from their own place at run time (design/crew-drawing/assets/),
 * and the agreement's pack finds the rooms' pictures (design/board-v2/assets/), which no bundle carries; they
 * are copied to where they look from the bundle, as the pack's own pages serve them (the library copies the
 * crew's portraits). In the game, the art bundles' CSS properties carry them.
 */
async function bundle() {
  const out = await bundlePreview({ repo: REPO, root: join(COMPONENT, 'preview'), name: 'card-check' });
  for (const folder of ['cards', 'roles']) await cp(join(REPO, `design/crew-drawing/assets/${folder}`), join(out, `crew-drawing/assets/${folder}`), { recursive: true });
  await cp(join(REPO, 'design/board-v2/assets'), join(out, 'board-v2/assets'), { recursive: true });
  return out;
}

// The source the captures show, read before anything is written: the components' files, the room pictures and
// the crew's, without the review folders checks write.
const { sourceCommit, sourceClean } = sourceState(REPO, ['design/phone-ui/components', 'design/room-drawing/assets', 'design/crew-drawing/assets']);
const out = await bundle();
const { server, origin } = await serve(out);
const chrome = await launchBrowser();
const browser = await connect(chrome.endpoint);
const results = {};
const probes = {};
let agreement = null;
let failed = 0;
try {
  await mkdir(REVIEW, { recursive: true });
  // A clean review folder: captures of states that no longer exist do not linger.
  for (const name of await readdir(REVIEW)) if (/\.jpg$/.test(name)) await rm(join(REVIEW, name));
  // #357: 390 × 844 with the standard text only; the larger-text states wait (see above).
  for (const state of Object.keys(EXPECT).filter(s => !LARGE.has(s))) {
    for (const sizeKey of ['390x844', '430x932']) {
      const [width, height] = SIZES[sizeKey];
      const page = await openPage(browser, { width, height, scale: 2 });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: POLICY_LISTENER });
      await page.goto(`${origin}/index.html?single=1&size=${sizeKey}&state=${state}&at=${AT}`, 'window.__card !== undefined');
      await page.evaluate('window.__card.ready');
      // The shell's sheet slides in (220 ms): capture it where it rests.
      await sleep(700);
      const seen = await page.evaluate(`(() => {
        const q = s => document.querySelector(s), shown = n => !!n && n.getClientRects().length > 0;
        const t = s => { const n = q(s); return shown(n) ? n.innerText.replace(/\\s+/g, ' ').trim() : null; };
        const root = q('.ms-card-sheet'), room = q('.ms-room-scene');
        const seg = root?.querySelector('.ms-card-views');
        return { violations: window.__policy, view: root?.dataset.view ?? null,
          card: t('.ms-card-sheet .ms-rc-card .ms-rc-name') ?? (shown(q('.ms-card-sheet .ms-rc-card')) ? q('.ms-card-sheet .ms-rc-card').getAttribute('aria-label') : null),
          back: t('.ms-card-sheet .ms-rc-back p'),
          open: shown(seg) ? seg.querySelector('[aria-checked="true"]')?.textContent ?? null : null,
          local: shown(seg) ? [...seg.querySelectorAll('button')].every(b => b.getAttribute('aria-disabled') !== 'true') : null,
          rows: root ? [...root.querySelectorAll('.ms-card-panel .ms-k-row-title')].map(n => n.textContent) : [],
          // 0.2.0: each row's value and second line, the trio's numbers and how it is said, the history's pills and terms.
          values: root ? [...root.querySelectorAll('.ms-card-panel .ms-k-row-value')].filter(shown).map(n => n.textContent) : [],
          subs: root ? [...root.querySelectorAll('.ms-card-panel .ms-k-row .ms-k-row-sub')].filter(shown).map(n => n.textContent) : [],
          trio: [...document.querySelectorAll('.ms-card-sheet .ms-card-trio .ms-k-num')].map(n => n.textContent),
          trioLabel: q('.ms-card-sheet .ms-card-trio')?.getAttribute('aria-label') ?? null,
          trioPortraits: document.querySelectorAll('.ms-card-sheet .ms-card-trio .ms-k-pt').length,
          pills: [...document.querySelectorAll('.ms-card-sheet .ms-card-history .ms-k-pill')].map(n => n.textContent),
          terms: [...document.querySelectorAll('.ms-card-sheet .ms-card-terms')].map(n => n.textContent),
          // The Promises sheet's "not proof" line, drawn under an outcome only.
          proof: [...document.querySelectorAll('.ms-card-sheet .ms-card-panel .ms-k-group-note')].some(n => shown(n) && n.textContent === ${JSON.stringify(NOT_PROOF)}),
          // Where a history is drawn: where the sheet's scroller rests (its body, or the body and footer where the footer
          // scrolls), its view, the tab bar's top and its raised centre button's, and the boxes of the history's last
          // entry and of the "not proof" line.
          history: (() => {
            const last = [...document.querySelectorAll('.ms-card-sheet .ms-card-history > li')].pop();
            if (!last) return null;
            const sheet = q('.ms-ps-sheet'), tabs = q('.ms-ps-tabs'), hero = q('.ms-ps-tabs .ms-ps-hero');
            const scroller = sheet.querySelector(sheet.hasAttribute('data-foot-scrolls') ? '.ms-ps-sheet-scroll' : '.ms-ps-sheet-body');
            const r2 = v => Math.round(v * 100) / 100;
            const box = n => { if (!n) return null; const r = n.getBoundingClientRect(); return { top: r2(r.top), bottom: r2(r.bottom) }; };
            const note = [...document.querySelectorAll('.ms-card-sheet .ms-card-panel .ms-k-group-note')].find(n => n.textContent === ${JSON.stringify(NOT_PROOF)});
            return { scrollTop: r2(scroller.scrollTop), scrollEnd: r2(scroller.scrollHeight - scroller.clientHeight), view: box(scroller), tabsTop: r2(tabs.getBoundingClientRect().top), heroTop: shown(hero) ? r2(hero.getBoundingClientRect().top) : null,
              last: { title: last.querySelector('.ms-k-row-title')?.textContent ?? null, pill: last.querySelector('.ms-k-pill')?.textContent ?? null, ...box(last) }, proof: box(note) };
          })(),
          // The words as the page holds them (the kit draws the group label in capitals).
          label: shown(q('.ms-card-sheet .ms-card-panel .ms-k-group-label')) ? q('.ms-card-sheet .ms-card-panel .ms-k-group-label').textContent : null,
          note: shown(q('.ms-card-sheet .ms-card-panel .ms-k-group-note')) ? q('.ms-card-sheet .ms-card-panel .ms-k-group-note').textContent : null,
          banner: t('.ms-ps-banner b'), sheet: t('.ms-ps-sheet-title h2'),
          // 0.1.1: the guide's words, whether they are whole in the sheet's view as it opens (no scrolling), the
          // card's place, and whether the sheet's body scrolls.
          guide: shown(q('.ms-card-sheet .ms-card-guide')) ? q('.ms-card-sheet .ms-card-guide').textContent : null,
          ...(() => {
            const g = q('.ms-card-sheet .ms-card-guide'), body = q('.ms-ps-sheet-body'), fit = q('.ms-card-sheet .ms-card-fit');
            const gr = g?.getBoundingClientRect(), br = body?.getBoundingClientRect();
            return { guideInView: !!gr && !!br && gr.top >= br.top - 0.5 && gr.bottom <= br.bottom + 0.5, place: fit ? Math.round(fit.getBoundingClientRect().height * 100) / 100 : null,
              scrolls: !!body && body.scrollHeight > body.clientHeight + 1 };
          })(),
          page: document.body.innerText, figures: room ? room.querySelectorAll('.ms-rs-fig svg').length : 0 };
      })()`);
      const art = page.requests().filter(url => /\.svg$/.test(url)).map(url => url.slice(origin.length + 1));
      // The browser asks for /favicon.ico by itself; the preview has none, as the live site has none.
      const problems = page.problems().filter(p => !/\/favicon\.ico$/.test(p));
      for (const v of seen.violations) v.kind = await classify(out, v);
      const file = join(REVIEW, `${sizeKey}-${state}.jpg`);
      const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 82, clip: { x: 0, y: 0, width, height, scale: 1 } });
      const bytes = Buffer.from(data, 'base64');
      await writeFile(file, bytes);
      const want = EXPECT[state];
      const leaked = PRIVATE.filter(w => seen.page.includes(w));
      const drawn = want.concealed
        ? seen.view === null && seen.sheet === null && leaked.length === 0 && seen.figures === 0
        : seen.view === want.view && (want.card === undefined || (seen.card ?? '').toLowerCase().includes(want.card.toLowerCase()))
          && (want.back === undefined || seen.back === want.back) && seen.open === want.open && JSON.stringify(seen.rows) === JSON.stringify(want.rows)
          && (want.label === undefined || seen.label === want.label) && (want.note === undefined || seen.note === want.note)
          && (want.banner === undefined || seen.banner === want.banner) && (!want.local || seen.local === true) && seen.sheet === 'Your role' && seen.figures > 0
          // 0.1.1: the guide where given, and none where not. At the development sizes it is read whole as the sheet
          // opens, with nothing to scroll; on the small phone at the larger text the card keeps its 240 px and the body
          // scrolls to it (the probe scrolls there).
          && (want.guide ? seen.guide === GUIDES[want.guide] && seen.place >= 239.5 && (LARGE.has(state) ? seen.scrolls : seen.guideInView && !seen.scrolls) : seen.guide === null)
          // 0.2.0: what each new state's fixture asks, word for word.
          && (want.trio === undefined || (JSON.stringify(seen.trio) === JSON.stringify(want.trio) && seen.trioLabel === want.trioLabel && seen.trioPortraits === want.trio.length))
          && (want.values === undefined || JSON.stringify(seen.values) === JSON.stringify(want.values))
          && (want.subs === undefined || JSON.stringify(seen.subs) === JSON.stringify(want.subs))
          && (want.pills === undefined || JSON.stringify(seen.pills) === JSON.stringify(want.pills))
          && (want.proof === undefined || seen.proof === want.proof)
          && (want.terms === undefined || seen.terms.length === want.terms)
          // Scrolled to the end: the last entry, and the "not proof" line under it, whole in the sheet's view and above
          // the tab bar, its raised centre button included.
          && (want.end === undefined || (!!seen.history && seen.history.scrollTop >= seen.history.scrollEnd - 1
            && seen.history.last.title === want.end.title && seen.history.last.pill === want.end.pill
            && [seen.history.last, seen.history.proof].every(b => !!b && b.top >= seen.history.view.top - 0.5 && b.bottom <= seen.history.view.bottom + 0.5
              && b.bottom <= Math.min(seen.history.tabsTop, seen.history.heroTop ?? seen.history.tabsTop) + 0.5)));
      const ok = seen.violations.every(v => v.kind !== 'unexpected') && problems.length === 0 && drawn;
      if (!ok) failed += 1;
      delete seen.page;
      results[`${sizeKey}/${state}`] = { file: file.slice(REPO.length + 1), sha256: sha256(bytes), ok, drawn, ...seen, leaked, art, problems };
      await page.close();
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${sizeKey} ${state}: view ${seen.view ?? '—'}, open ${seen.open ?? '—'}, rows ${seen.rows.length}, crew ${seen.figures}${seen.history ? `, scrolled ${seen.history.scrollTop} of ${seen.history.scrollEnd}` : ''}, unexpected violations ${seen.violations.filter(v => v.kind === 'unexpected').length}, problems ${problems.length}${drawn ? '' : ', NOT AS EXPECTED'}`);
    }
  }
  // The lifecycle probe, as the page comes and with the device's Reduce motion; then the agreement with the pack.
  for (const [mode, media, query] of [['full', null, 'probe=1'], ['device-reduced', { 'prefers-reduced-motion': 'reduce' }, 'probe=1'], ['agree', null, 'agree=1']]) {
    const page = await openPage(browser, { width: 900, height: 1000, scale: 1 });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: POLICY_LISTENER });
    if (media) await page.media(media);
    await page.goto(`${origin}/index.html?single=1&${query}`, 'window.__card !== undefined');
    const outcome = await page.evaluate(mode === 'agree' ? 'window.__card.agree' : 'window.__card.probe');
    const violations = await page.evaluate('window.__policy');
    for (const v of violations) v.kind = await classify(out, v);
    const problems = page.problems().filter(p => !/\/favicon\.ico$/.test(p));
    const ok = outcome.ok && outcome.mode === mode && outcome.checks.length > 0 && problems.length === 0 && violations.every(v => v.kind !== 'unexpected');
    if (!ok) failed += 1;
    // The run's own verdict last, so the page's (outcome.ok) never stands in for it.
    const entry = { emulated: media ?? {}, ...outcome, ok, violations, problems };
    if (mode === 'agree') agreement = entry; else probes[mode] = entry;
    await page.close();
    for (const c of outcome.checks) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${mode === 'agree' ? '' : `probe ${mode} · `}${c.id}${c.ok ? '' : ` ${JSON.stringify(c.detail).slice(0, 1500)}`}`);
    if (outcome.error) console.log(`FAIL ${mode}: ${outcome.error}`);
    if (problems.length) console.log(`FAIL ${mode}: problems ${JSON.stringify(problems).slice(0, 1500)}`);
  }
} finally {
  browser.close();
  chrome.close?.();
  server.close();
  if (process.argv.includes('--keep')) console.log(`kept the bundle in ${out}`); else await rm(out, { recursive: true, force: true });
}
const record = {
  tool: 'design/tools/card-check.mjs',
  component: 'design/phone-ui/components/card',
  sourceCommit, sourceClean,
  environment: 'Desktop Chromium (headless), each phone size at 2x pixels; the preview bundled by Vite and served with the production headers below. Not a phone, not Safari, not a performance measure.',
  ...recordedHeaders(),
  voyageAt: AT,
  captures: results,
  probe: probes,
  agree: agreement,
};
await writeFile(join(REVIEW, 'check.json'), `${JSON.stringify(record, null, 2)}\n`);
const passedCaptures = Object.values(results).filter(r => r.ok).length;
const probeChecks = Object.values(probes).flatMap(p => p.checks ?? []);
const agreeChecks = agreement?.checks ?? [];
console.log(`${passedCaptures} of ${Object.keys(results).length} captures passed; probe ${probeChecks.filter(c => c.ok).length} of ${probeChecks.length} checks; agreement ${agreeChecks.filter(c => c.ok).length} of ${agreeChecks.length}; wrote ${REVIEW.slice(REPO.length + 1)}/check.json`);
if (failed) process.exitCode = 1;
