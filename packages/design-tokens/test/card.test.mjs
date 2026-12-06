// The Card sheet (design/phone-ui/components/card): a runtime source the game imports as it is, so its module
// graph, its styles' scope, its inputs, its privacy rules and its words are checked here; its drawing,
// lifecycle and agreement with the pinned pack in a browser under the production headers by
// design/tools/card-check.mjs, whose record is checked last. 0.2.0 (#390): the unmapped trio's portraits, the
// Promise history and the resources' separate values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CARD_SHEET_DEFAULTS, CARD_SHEET_VERSION, CARD_SHEET_WORDS, RESOURCE_KINDS,
  cardSheet, checkCardSheet, knowledgeRows, nextCardSheetInput, promiseRows, resourceRows,
} from '../../../design/phone-ui/components/card/card.mjs';
import { PROMISE_KINDS, PROMISE_WORDS } from '../../../design/phone-ui/components/promises/promises.mjs';
import { CARD_STATES } from '../../../design/phone-ui/components/card/preview/states.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const COMPONENT = 'design/phone-ui/components/card';
const read = path => readFileSync(join(REPO, path), 'utf8');
const sha256 = path => createHash('sha256').update(readFileSync(join(REPO, path))).digest('hex');

/** The static imports of a module, resolved: relative ones to files, the rest as package names. */
function graph(entry) {
  const seen = new Map();
  const visit = file => {
    if (seen.has(file)) return;
    const source = readFileSync(file, 'utf8');
    const specifiers = [...source.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+'([^']+)'|^\s*import\s+'([^']+)'|@import url\("([^"]+)"\)/gm)].map(m => m[1] ?? m[2] ?? m[3]);
    seen.set(file, specifiers);
    for (const s of specifiers) if (s.startsWith('.')) visit(resolve(dirname(file), s));
  };
  visit(entry);
  return seen;
}
const input = (key, extra = {}) => ({ ...CARD_STATES[key].card, ...extra });

test('the component is a runtime source: its whole graph is runtime-safe and in the hosted graph', () => {
  const files = new Map([...graph(join(REPO, COMPONENT, 'card.mjs')), ...graph(join(REPO, COMPONENT, 'card.css'))]);
  const local = [...files.keys()].map(f => relative(REPO, f));
  const packages = [...new Set([...files.values()].flat().filter(s => !s.startsWith('.')))];
  for (const path of local) {
    assert.ok(path.startsWith('design/phone-ui/components/') || path.startsWith('apps/game/hosted/'), `${path}: only the components' own files and the hosted game's`);
    assert.doesNotMatch(path, /(?:^|\/)(?:dev|test|tests|fixtures|reference|prototype|preview)(?:\/|\.)/, `${path}: nothing development-only`);
    if (path.startsWith('design/')) assert.doesNotMatch(read(path), /mothership:dev-only/, `${path}: no development marker`);
  }
  assert.deepEqual(packages, ['@mothership/contracts'], 'one package import, the game\'s own contracts (through the kit\'s crew-runtime.mjs)');
  for (const path of [`${COMPONENT}/card.mjs`, `${COMPONENT}/card.css`, 'design/phone-ui/components/role-stage/role-card.mjs', 'design/phone-ui/components/role-stage/role-card.css',
    'design/phone-ui/components/kit/kit.mjs', 'design/phone-ui/components/kit/kit.css', 'design/phone-ui/components/icons.mjs',
    // 0.2.0: the Promises sheet's kinds and words, used as they are.
    'design/phone-ui/components/promises/promises.mjs']) {
    assert.ok(local.includes(path), `${path} is in the graph`);
  }
  assert.ok(!local.some(p => /\/(?:room-scene|phone-shell)\/|role-stage\.(?:mjs|css)$/.test(p)), 'neither the shell, the room scene nor the role stage: Frontend mounts the sheet in the shell\'s sheet body');
  for (const path of ['preview/index.html', 'preview/preview.css', 'preview/preview.mjs', 'preview/probe.mjs', 'preview/agree.mjs', 'preview/states.mjs']) {
    assert.match(read(`${COMPONENT}/${path}`), /mothership:dev-only/, `${path} is marked development-only`);
  }
  assert.match(read('design/tools/card-check.mjs'), /^\/\/ mothership:dev-only/);
  assert.equal(CARD_SHEET_VERSION, 'card-sheet-0.2.0');
});

test('its styles reach nothing outside the component: every rule is under its root, the role card is only given a place', () => {
  const css = read(`${COMPONENT}/card.css`).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /^\s*@import url\("\.\.\/kit\/kit\.css"\);\s*@import url\("\.\.\/role-stage\/role-card\.css"\);/, 'it starts from the kit and the role card');
  assert.deepEqual([...css.matchAll(/@keyframes\s+([\w-]+)/g)], [], 'no motion of its own');
  const selectors = [...css.matchAll(/(^|[{}])([^{}]*?)\{/g)].map(m => m[2].trim()).filter(s => s && !s.startsWith('@'));
  assert.ok(selectors.length >= 8, `found the rules (${selectors.length})`);
  const split = list => {
    const out = [''];
    let depth = 0;
    for (const ch of list) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth -= 1;
      if (ch === ',' && depth === 0) out.push(''); else out[out.length - 1] += ch;
    }
    return out.map(s => s.trim());
  };
  for (const list of selectors) {
    for (const selector of split(list)) {
      assert.match(selector, /^\.ms-card-sheet(?:[\s.:\[]|$)/, `"${selector}" is under the component's root`);
      assert.doesNotMatch(selector, /\*(?!=)/, `"${selector}": no universal selector`);
      for (const part of selector.split(/\s+|>|\+|~/).slice(1).filter(Boolean)) {
        assert.match(part, /^(?::is\()?\.ms-(?:card|k)-/, `"${selector}": "${part}" is a class, not a bare element`);
      }
      assert.doesNotMatch(selector, /\.ms-rc-|\.ms-own-card/, `"${selector}": the role card's own parts are the role card's`);
      if (/\.ms-k-/.test(selector)) assert.match(selector, /\.ms-card-[\w-]+[^,]*\.ms-k-/, `"${selector}": a kit control placed only inside the component's own parts`);
    }
  }
  const declared = [...new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))];
  assert.deepEqual(declared.filter(p => !p.startsWith('--ms-card-')), [], 'no kit token or other component\'s property is declared');
  // Layout only: no colour, type or picture of its own (those are the kit's and the role card's).
  assert.doesNotMatch(css, /(?:^|[;{\s])(?:color|background|font|border|box-shadow|opacity)\s*:/, 'no colour, type or border of its own');
});

test('the pack it is drawn from stays pinned: ui.mjs, kit.css, icons.mjs and art.mjs are unchanged for the frozen Food release', () => {
  const inventory = JSON.parse(read('docs/integration/food-consumer-source-2026-11-13.json'));
  const pins = new Map();
  const walk = value => {
    if (!value || typeof value !== 'object') return;
    for (const [key, entry] of Object.entries(value)) {
      if (key.startsWith('design/phone-ui/prototype/') && entry?.sha256) pins.set(key, entry.sha256);
      walk(entry);
    }
  };
  walk(inventory);
  for (const path of ['design/phone-ui/prototype/ui.mjs', 'design/phone-ui/prototype/kit.css', 'design/phone-ui/prototype/icons.mjs', 'design/phone-ui/prototype/art.mjs']) {
    assert.ok(pins.has(path), `${path} is pinned`);
    assert.equal(sha256(path), pins.get(path), `${path} is as the Food release pinned it`);
  }
});

test('its words are the pack\'s (screens-game.mjs card()), and the one T3 amendment', () => {
  const pack = read('design/phone-ui/prototype/screens-game.mjs'), fixtures = read('design/phone-ui/prototype/fixtures.mjs');
  for (const words of [CARD_SHEET_WORDS.title, CARD_SHEET_WORDS.sub, CARD_SHEET_WORDS.hide, ...Object.values(CARD_SHEET_WORDS.views), CARD_SHEET_WORDS.scans,
    ...Object.values(RESOURCE_KINDS).map(k => k.title), 'Round 2 · Player 7', 'Guess Blue · matched · in the Code']) {
    assert.ok(pack.includes(words), `"${words}" is the pack's`);
  }
  for (const words of [CARD_SHEET_WORDS.undercover, CARD_SHEET_WORDS.trio]) assert.ok(fixtures.includes(`'${words}'`), `"${words}" is the pack's`);
  // The pack's icons and tints for each resource row.
  for (const [kind, { icon, tint, title }] of Object.entries(RESOURCE_KINDS)) {
    assert.ok(pack.includes(`icon: '${icon}', tint: '${tint}', title: '${title}'`), `${kind}: the pack's ${icon}, ${tint}, ${title}`);
  }
  // The empty Knowledge line: the pack's states a rule; the Lead's decision on #270 (T3's principle), confirmed by the owner on 15 November 2026.
  assert.ok(pack.includes('Your role starts with no knowledge of other players.'));
  assert.equal(CARD_SHEET_WORDS.noKnowledge, 'You have no knowledge of other players.');
  // 0.2.0: the history's and the quota's words are the Promises sheet's own (promises.mjs, from the pack's
  // screens-more.mjs), and the quota is sheet 31's; only an offer's two closed states and "No Promises." are new.
  const more = read('design/phone-ui/prototype/screens-more.mjs');
  assert.equal(CARD_SHEET_WORDS.promises, PROMISE_WORDS.title);
  assert.equal(CARD_SHEET_WORDS.offered, PROMISE_WORDS.offeredPill);
  assert.equal(CARD_SHEET_WORDS.quota, PROMISE_WORDS.quotaValue);
  assert.equal(CARD_SHEET_WORDS.notProof, PROMISE_WORDS.notProof);
  assert.ok(pack.includes(`value: '${CARD_SHEET_WORDS.quota(0, 1)}'`), 'sheet 31\'s quota words');
  assert.ok(more.includes(CARD_SHEET_WORDS.notProof), 'the Promises sheet\'s line under its results (33.1)');
  for (const { name } of Object.values(PROMISE_KINDS)) assert.ok(more.includes(name), `"${name}" is the pack's`);
  assert.deepEqual([CARD_SHEET_WORDS.declined, CARD_SHEET_WORDS.expired, CARD_SHEET_WORDS.noPromises], ['Declined', 'Expired', 'No Promises.']);
});

test('the Knowledge rows are the projection\'s knowledge as it is, and nothing more', () => {
  const rows = k => knowledgeRows(k);
  assert.deepEqual(rows(null), { facts: [], trio: null, scans: [], empty: false, given: false }, 'not given: nothing, not even the empty line');
  assert.deepEqual(rows({ insiderSeatIds: [], knownUndercoverSeatId: null, scanResults: [] }), { facts: [], trio: null, scans: [], empty: true, given: true });
  assert.deepEqual(rows({ insiderSeatIds: [], knownUndercoverSeatId: 'seat-6', scanResults: [] }).facts, [{ id: 'undercover', title: 'Undercover', value: 'Player 6' }]);
  assert.deepEqual(rows({ insiderSeatIds: ['seat-2', 'seat-6', 'seat-8'], knownUndercoverSeatId: null, scanResults: [] }).facts, [{ id: 'trio', title: 'Unmapped trio', value: 'Players 2, 6, 8' }]);
  // 0.2.0: given the trio's portraits, the trio is not a line among the facts: the portraits, in seat order.
  const portraits = rows({ insiderSeatIds: ['seat-2', 'seat-6', 'seat-8'], trio: [{ seat: 'seat-8', character: 'c9' }, { seat: 2, character: 'c2' }, { seat: 'seat-6', character: null }] });
  assert.deepEqual([portraits.facts, portraits.trio, portraits.empty], [[], [{ seat: 2, character: 'c2' }, { seat: 6, character: null }, { seat: 8, character: 'c9' }], false]);
  assert.deepEqual([rows({ trio: [] }).trio, rows({ trio: [] }).empty], [null, true], 'an empty trio is none');
  const scan = (matched, inCode) => rows({ insiderSeatIds: [], knownUndercoverSeatId: null, scanResults: [{ round: 2, targetSeatId: 'seat-7', guess: 'Blue', matched, inCode }] }).scans[0];
  assert.deepEqual(scan(true, true), { id: 'scan-0', title: 'Round 2 · Player 7', sub: 'Guess Blue · matched · in the Code' });
  assert.equal(scan(false, false).sub, 'Guess Blue · not matched · not in the Code');
  assert.equal(scan(true, null).sub, 'Guess Blue · matched', 'nothing about the Code when the projection says nothing');
  // Checking a checked form changes nothing.
  const once = checkCardSheet(input('knowledge-hacker'));
  assert.deepEqual(checkCardSheet(once).knowledge, once.knowledge);
  assert.deepEqual(knowledgeRows(once.knowledge), knowledgeRows(input('knowledge-hacker').knowledge));
});

test('the sheet\'s words: "Your role", Close, no footer, and "Hide card" in the head only while the card shows', () => {
  const sheet = cardSheet(input('card'));
  assert.deepEqual({ ...sheet, head: undefined }, { id: 'card', title: 'Your role', sub: 'Only on this phone', back: false, close: true, detent: 'large', head: undefined, actions: [] });
  assert.deepEqual(sheet.head, [{ id: 'hide', icon: 'hide', label: 'Hide card', enabled: true, reason: null }]);
  assert.deepEqual(cardSheet(input('hidden')).head, [], 'hidden: no Hide');
  assert.deepEqual(cardSheet(input('card', { status: 'concealed' })).head, [], 'concealed: nothing');
  assert.deepEqual(cardSheet(input('resources')).head.map(h => h.id), ['hide'], 'in every view while the card shows');
});

test('inputs are checked, and refused with a reason', () => {
  const refuses = (extra, pattern) => assert.throws(() => checkCardSheet(input('card', extra)), pattern);
  refuses({ status: 'offline' }, /Status is live, stale, concealed/);
  refuses({ view: 'promises' }, /view is card, knowledge, resources/);
  refuses({ card: { role: 'Doctor', team: 'Green' } }, /team is Blue, Red, Alien/);
  refuses({ card: { team: 'Blue' } }, /needs its role/);
  refuses({ knowledge: { insiderSeatIds: ['seat-12'] } }, /insiderSeatIds are seats/);
  refuses({ knowledge: { knownUndercoverSeatId: 'Player 6' } }, /knownUndercoverSeatId is a seat/);
  refuses({ knowledge: { scanResults: [{ round: 2, targetSeatId: 'seat-7', guess: 'Green', matched: true }] } }, /scanResults\[0\]/);
  refuses({ resources: [{ kind: 'gold', value: '3' }] }, /kind is one of weapons, role-action, move, injections, promises/);
  refuses({ resources: [{ kind: 'move', value: 'Used' }, { kind: 'move', value: 'Used' }] }, /lists move twice/);
  refuses({ resources: [{ kind: 'move', value: '' }] }, /value is Frontend's words/);
  // 0.1.1: the role's guide is Frontend's words, or null.
  refuses({ guide: 5 }, /guide is Frontend's words, or null/);
  refuses({ guide: '' }, /guide is Frontend's words, or null/);
  assert.equal(checkCardSheet(input('card-guide')).guide, CARD_STATES['card-guide'].card.guide, 'the guide exactly as given');
  const d = checkCardSheet({});
  assert.deepEqual([d.view, d.hidden, d.card, d.knowledge, d.resources, d.guide, d.promises], ['card', false, null, null, null, null, null], 'nothing of the viewer\'s until given');
  assert.ok(Object.hasOwn(CARD_SHEET_DEFAULTS, 'guide') && CARD_SHEET_DEFAULTS.guide === null, 'the guide is one of its inputs, null until given (0.1.1)');
  // The preview's guides are the game's own words for the role (packages/presentation PLANET_ROLE_GUIDE).
  const guides = read('packages/presentation/src/planet/model.ts');
  for (const words of [CARD_STATES['card-guide'].card.guide, CARD_STATES['card-guide-hacker'].card.guide]) assert.ok(guides.includes(`'${words}'`), `the game's guide: ${words.slice(0, 40)}…`);
  // A guide shows only face up in the Card view; the sheet's frame is the same with it or without (it is in the body).
  assert.deepEqual(cardSheet(input('card-guide')), cardSheet(input('card')), 'the frame does not change with the guide');
  assert.equal(CARD_SHEET_DEFAULTS.status, 'live');
});

test('this viewer\'s inputs are dropped while concealed, and when the viewer changes unless the update gives the new viewer\'s', () => {
  const shown = nextCardSheetInput(CARD_SHEET_DEFAULTS, input('knowledge-hacker'));
  assert.ok(shown.card && shown.knowledge && shown.resources && shown.view === 'knowledge');
  const hidden = nextCardSheetInput(shown, { status: 'concealed' });
  assert.deepEqual([hidden.view, hidden.hidden, hidden.card, hidden.knowledge, hidden.resources], ['card', false, null, null, null], 'dropped while concealed');
  assert.equal(nextCardSheetInput(hidden, { status: 'live' }).card, null, 'nothing comes back by itself');
  assert.equal(nextCardSheetInput(hidden, { card: input('card').card }).card, null, 'given while concealed, nothing is kept');
  const other = nextCardSheetInput(shown, { viewer: 7 });
  assert.deepEqual([other.card, other.knowledge, other.resources, other.view], [null, null, null, 'card'], 'a new viewer: dropped');
  const given = nextCardSheetInput(shown, { viewer: 7, card: input('card').card, view: 'resources' });
  assert.deepEqual([given.card.role, given.view, given.knowledge], ['Doctor', 'resources', null]);
  assert.ok(nextCardSheetInput(shown, { viewer: 4 }).knowledge, 'the same viewer drops nothing');
  // 0.1.1: the role's guide is this viewer's too.
  const guided = nextCardSheetInput(CARD_SHEET_DEFAULTS, input('card-guide'));
  assert.equal(nextCardSheetInput(guided, { status: 'concealed' }).guide, null, 'the guide: dropped while concealed');
  assert.equal(nextCardSheetInput(nextCardSheetInput(guided, { status: 'concealed' }), { status: 'live' }).guide, null, 'and not back by itself');
  assert.equal(nextCardSheetInput(guided, { viewer: 7 }).guide, null, 'the guide: dropped for a new viewer');
  assert.equal(nextCardSheetInput(guided, { viewer: 4 }).guide, guided.guide, 'the same viewer keeps it');
  // 0.2.0: the Promise history is this viewer's, and only the pair's.
  const history = nextCardSheetInput(CARD_SHEET_DEFAULTS, input('knowledge-promises'));
  assert.equal(history.promises.length, 3);
  assert.equal(nextCardSheetInput(history, { status: 'concealed' }).promises, null, 'the history: dropped while concealed');
  assert.equal(nextCardSheetInput(nextCardSheetInput(history, { status: 'concealed' }), { status: 'live' }).promises, null, 'and not back by itself');
  assert.equal(nextCardSheetInput(history, { viewer: 7 }).promises, null, 'the history: dropped for a new viewer');
  assert.deepEqual(nextCardSheetInput(history, { viewer: 4 }).promises, history.promises, 'the same viewer keeps it');
  assert.throws(() => nextCardSheetInput(history, { viewer: 7, promises: input('knowledge-promises').promises }), /partner is another player/, 'a viewer is never a partner in their own history');
});

test('0.2.0: the unmapped trio is drawn in seat order whatever order it comes in, and said with no role word', () => {
  const trio = list => checkCardSheet(input('knowledge-trio', { knowledge: { insiderSeatIds: [], knownUndercoverSeatId: null, scanResults: [], trio: list } })).knowledge.trio;
  for (const order of [[8, 2, 6], [6, 8, 2], [2, 6, 8]]) {
    assert.deepEqual(trio(order.map(n => ({ seat: `seat-${n}`, character: `c${n}` }))).map(t => [t.seat, t.character]), [[2, 'c2'], [6, 'c6'], [8, 'c8']], `${order}: in seat order`);
  }
  assert.equal(CARD_SHEET_WORDS.trioSaid([2, 6, 8]), 'Unmapped trio: Players 2, 6 and 8');
  assert.equal(CARD_SHEET_WORDS.trioSaid([1, 5]), 'Unmapped trio: Players 1 and 5');
  assert.equal(CARD_SHEET_WORDS.trioSaid([3]), 'Unmapped trio: Player 3');
  const roles = /Captain|Officer|Doctor|Insider|Supplier|Engineer|Undercover|Hacker|Alien|Disabler|Blue|Red/;
  assert.doesNotMatch(CARD_SHEET_WORDS.trioSaid([2, 6, 8]), roles, 'no role or team word');
  const refuses = (list, pattern) => assert.throws(() => trio(list), pattern);
  refuses('2, 6, 8', /knowledge.trio is \[\{ seat, character \}\]/);
  refuses([{ seat: 'seat-2' }, { seat: 2 }], /gives Player 2 twice/);
  refuses([{ seat: 'seat-10' }], /knowledge.trio\[0\] is \{ seat, character \}/);
  refuses([{ seat: 2, character: 7 }], /character is a character, or null/);
});

test('0.2.0: the Promise history is the pair\'s record from the viewer\'s side, in the Promises sheet\'s words', () => {
  const given = input('knowledge-promises');
  const s = checkCardSheet(given);
  assert.deepEqual(s.promises.map(p => [p.id, p.direction, p.partner.seat, p.offer, p.status, p.round]),
    [['p-gus', 'given', 7, 'accepted', 'Pending', 3], ['p-ava', 'received', 1, 'accepted', 'Fulfilled', 2], ['p-ben', 'given', 2, 'declined', null, 2]], 'in the order given');
  assert.deepEqual(promiseRows(s.promises).map(r => [r.title, r.sub, r.pill.text, r.pill.icon, r.pill.tone]), [
    ['Meet in Room B', 'To Gus · Round 3', 'Pending', null, null],
    ['Captain Support', 'From Ava · Round 2', 'Fulfilled', 'check', 'amber'],
    ['Jail Vote', 'To Ben · Round 2', 'Declined', null, null]]);
  assert.deepEqual(promiseRows(s.promises).map(r => r.terms), given.promises.map(p => p.terms), 'the terms exactly as given');
  assert.deepEqual(promiseRows(checkCardSheet(input('knowledge-outcomes')).promises).map(r => r.pill.text), ['Offered', 'Not fulfilled', 'Condition not met', 'Expired']);
  assert.deepEqual(promiseRows(checkCardSheet(input('knowledge-offers')).promises).map(r => r.pill.text), ['Offered', 'Declined', 'Expired']);
  const one = extra => checkCardSheet(input('knowledge-promises', { promises: [{ ...given.promises[0], ...extra }] })).promises;
  assert.equal(promiseRows(one({ round: null }))[0].sub, 'To Gus', 'no round: no time');
  assert.equal(one({ status: undefined })[0].status, 'Pending', 'an accepted Promise with no outcome yet is Pending');
  assert.equal(one({ offer: 'offered', status: 'Fulfilled' })[0].status, null, 'an offer shows its own state, never an outcome');
  assert.equal(one({ partner: { ...given.promises[0].partner, character: undefined } })[0].partner.character, null);
  const refuses = (promises, pattern, extra = {}) => assert.throws(() => checkCardSheet(input('knowledge-promises', { promises, ...extra })), pattern);
  const p0 = given.promises[0];
  refuses('p-gus', /promises is the Promise history/);
  refuses([p0], /needs this phone's viewer/, { viewer: null });
  refuses([{ ...p0, partner: { ...p0.partner, seat: 4 } }], /partner is another player/);
  refuses([{ ...p0, partner: { seat: 7 } }], /partner is \{ seat, name, character \}/);
  refuses([p0, p0], /gives p-gus twice/);
  refuses([{ ...p0, id: '' }], /needs its id/);
  refuses([{ ...p0, direction: 'sent' }], /direction is given or received/);
  refuses([{ ...p0, kind: 'MEET_C' }], /kind is CAPTAIN_SUPPORT/);
  refuses([{ ...p0, terms: '' }], /terms are Frontend's exact terms/);
  refuses([{ ...p0, offer: 'refused' }], /offer is offered, accepted, declined, expired/);
  refuses([{ ...p0, status: 'Broken' }], /status is Pending, Fulfilled, Not fulfilled, Condition not met/);
  refuses([{ ...p0, round: 1.5 }], /round is a round, or null/);
  // A non-party's empty history needs no viewer; not given, nothing is drawn, not even "No Promises.".
  assert.deepEqual(checkCardSheet({ promises: [] }).promises, []);
  assert.equal(checkCardSheet({}).promises, null);
  // Checking a checked form changes nothing.
  assert.deepEqual(checkCardSheet(s).promises, s.promises);
});

test('0.2.0: each resource\'s amount, period and availability are values of their own, in fixed words', () => {
  const rows = (key, extra) => resourceRows(checkCardSheet(input(key, extra)).resources).map(r => [r.title, r.value, r.sub]);
  assert.deepEqual(rows('resources-turn'), [['Weapons', '0 held', null], ['Role Action', 'Not used', 'This round · Available now'], ['Move', 'Not used', 'This round · Available now'],
    ['Shared injections', '2 left', 'This match'], ['Promises', 'Given 1/1 · Received 1/1', 'This match']]);
  assert.deepEqual(rows('resources-vote').slice(1, 3), [['Role Action', 'Not used', 'This round · Not available now'], ['Move', 'Used', 'This round · Not available now']], 'a used Move still says Used during the vote');
  assert.deepEqual(rows('resources-supplier')[1], ['Role Action', '1 of 2 used', 'This round · Available now'], 'the Supplier\'s two a round');
  assert.deepEqual(rows('resources-supplier-vote')[1], ['Role Action', '0 of 2 used', 'This round · Not available now']);
  const reasoned = { kind: 'move', used: 1, of: 1, period: 'round', available: false, reason: 'Voting is open' };
  assert.deepEqual(rows('resources-turn', { resources: [reasoned] }), [['Move', 'Used', 'This round · Voting is open']], 'Frontend\'s reason in place of "Not available now"');
  assert.equal(checkCardSheet(input('resources-turn', { resources: [{ ...reasoned, available: true }] })).resources[0].reason, null, 'a reason only while not available');
  assert.deepEqual(rows('resources-turn', { resources: [{ kind: 'injections', count: 0 }] }), [['Shared injections', '0 left', null]], 'no period, no availability: no second line');
  assert.deepEqual(rows('resources').at(-1), ['Promises', 'Given 0/1 · Received 1/1', null], 'the 0.1.x words, as they are');
  const refuses = (r, pattern) => assert.throws(() => checkCardSheet(input('resources-turn', { resources: [r] })), pattern);
  refuses({ kind: 'weapons', used: 1, of: 1 }, /\(weapons\) gives its count alone/);
  refuses({ kind: 'weapons', count: -1 }, /count is a whole number, or null/);
  refuses({ kind: 'move', count: 1 }, /\(move\) gives used and of alone/);
  refuses({ kind: 'move', used: 2, of: 1 }, /used is at most of/);
  refuses({ kind: 'move', used: 0, of: 0 }, /of is a whole number from 1, or null/);
  refuses({ kind: 'promises', given: 1 }, /\(promises\) gives given and received alone/);
  refuses({ kind: 'promises', given: 2, received: 0 }, /one Promise given and one received a match, at most/);
  refuses({ kind: 'move', used: 0, of: 1, period: 'turn' }, /period is round or match, or null/);
  refuses({ kind: 'move', used: 0, of: 1, available: 'yes' }, /available is true, false or null/);
  refuses({ kind: 'move', used: 0, of: 1, available: false, reason: '' }, /reason is Frontend's words, or null/);
  const once = checkCardSheet(input('resources-vote'));
  assert.deepEqual(checkCardSheet(once).resources, once.resources, 'checking a checked form changes nothing');
});

test('the check\'s record: every capture and probe check passed under the production headers; every frame agrees with the pack', () => {
  const record = JSON.parse(read(`${COMPONENT}/review/check.json`));
  assert.equal(record.tool, 'design/tools/card-check.mjs');
  assert.ok(record.sourceClean, 'recorded against a clean source');
  const csp = record.headers.find(h => h.key === 'Content-Security-Policy')?.value ?? '';
  assert.match(csp, /default-src 'none'/);
  assert.deepEqual(record.headers.map(h => h.key), ['Cache-Control', 'Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'X-Robots-Tag', 'Permissions-Policy']);
  const captures = Object.entries(record.captures);
  // 0.2.0: every state but the larger-text ones at 390 × 844 and 430 × 932 with the Standard text (#390; #357); the
  // larger-text states stay in the preview.
  assert.equal(captures.length, 40, 'twenty states at two sizes');
  for (const [key] of captures) assert.match(key, /^(?:390x844|430x932)\/(?!large-)/, `${key}: the two standard iPhone sizes, the Standard text`);
  for (const [key, c] of captures) {
    assert.ok(c.ok && c.drawn, `${key} passed and drew what its state asks`);
    assert.deepEqual(c.problems, [], `${key}: no page error or failed request`);
    assert.ok(c.violations.every(v => v.kind.startsWith('known:')), `${key}: no unexpected policy report`);
    assert.ok(existsSync(join(REPO, c.file)), `${key}: ${c.file}`);
  }
  for (const size of ['390x844', '430x932']) assert.deepEqual(record.captures[`${size}/concealed`].leaked, [], `${size}: concealed, no private word in the page`);
  // 0.1.1: the guide, read whole as the sheet opens at the development sizes; on the small phone the card keeps 240 px
  // and the body scrolls to it; none in any other state.
  for (const size of ['390x844', '430x932']) for (const state of ['card-guide', 'card-guide-hacker']) {
    const c = record.captures[`${size}/${state}`];
    assert.ok(c.guide === CARD_STATES[state].card.guide && c.guideInView && !c.scrolls && c.place >= 239.5, `${size} ${state}: the guide whole, nothing to scroll`);
  }
  for (const [key, c] of captures) if (!/guide/.test(key)) assert.equal(c.guide, null, `${key}: no guide`);
  // 0.2.0's states, at both sizes: the trio, the history in both directions with every outcome, a non-party, the
  // quotas, and the resources in phase and out of it.
  for (const size of ['390x844', '430x932']) {
    const at = state => record.captures[`${size}/${state}`];
    assert.deepEqual([at('knowledge-trio').trio, at('knowledge-trio').trioLabel, at('knowledge-trio').trioPortraits, at('knowledge-trio').note], [['2', '6', '8'], 'Unmapped trio: Players 2, 6 and 8', 3, 'No Promises.'], `${size}: the trio, a non-party`);
    assert.deepEqual([at('knowledge-promises').note, at('knowledge-promises').pills, at('knowledge-promises').subs], ['You have no knowledge of other players.', ['Pending', 'Fulfilled', 'Declined'],
      ['To Gus · Round 3', 'From Ava · Round 2', 'To Ben · Round 2']], `${size}: no starting knowledge, both directions`);
    assert.deepEqual(at('knowledge-outcomes').pills, ['Offered', 'Not fulfilled', 'Condition not met', 'Expired']);
    assert.deepEqual(at('knowledge-offers').pills, ['Offered', 'Declined', 'Expired']);
    assert.deepEqual(['knowledge-trio', 'knowledge-promises', 'knowledge-outcomes', 'knowledge-offers'].map(s => at(s).proof), [false, true, true, false], `${size}: "not proof" under an outcome only`);
    // The history's end, scrolled to as a player scrolls the sheet (the Lead, 6 December 2026): the last entry and the
    // "not proof" line whole in the sheet's view, above the tab bar and its raised centre button. The other capture of
    // the same history is at rest.
    const end = at('knowledge-outcomes-end').history;
    assert.equal(at('knowledge-outcomes').history.scrollTop, 0, `${size}: the history at rest`);
    assert.ok(end.scrollTop >= end.scrollEnd - 1, `${size}: scrolled to the end (${end.scrollTop} of ${end.scrollEnd})`);
    assert.deepEqual([end.last.title, end.last.pill, at('knowledge-outcomes-end').proof], ['Meet in Room B', 'Expired', true], `${size}: the last entry, and "not proof" under it`);
    const clear = Math.min(end.tabsTop, end.heroTop ?? end.tabsTop);
    for (const b of [end.last, end.proof]) assert.ok(b.top >= end.view.top - 0.5 && b.bottom <= end.view.bottom + 0.5 && b.bottom <= clear + 0.5, `${size}: ${JSON.stringify(b)} whole in the view and above ${clear}`);
    assert.deepEqual(at('resources-vote').values, ['1 held', 'Not used', 'Used', '1 left', 'Given 1/1 · Received 1/1']);
    assert.deepEqual(at('resources-supplier-vote').values, ['2 held', '0 of 2 used', 'Not used', 'Given 0/1 · Received 0/1']);
  }
  assert.deepEqual(Object.keys(record.probe).sort(), ['device-reduced', 'full']);
  for (const [mode, run] of Object.entries(record.probe)) {
    assert.ok(run.ok && run.checks.length > 0 && run.checks.every(c => c.ok), `probe ${mode}: every check passed`);
    assert.deepEqual(run.problems, [], `probe ${mode}: no page problem`);
  }
  const groups = record.probe.full.checks.map(c => c.id);
  for (const group of ['view', 'hide', 'refused', 'private', 'knowledge', 'history', 'amounts', 'resources', 'fit', 'guide', 'dispose', 'motion']) assert.ok(groups.includes(group), `probe ${group}`);
  const agree = record.agree;
  assert.deepEqual(agree.problems, [], 'agreement: no page problem');
  assert.equal(agree.checks.length, 6);
  // The one accepted difference: the empty Knowledge line, T3's principle, confirmed by the owner on 15 November 2026.
  const accepted = agree.checks.flatMap(c => c.detail.accepted);
  assert.equal(accepted.length, 1);
  assert.deepEqual([accepted[0].pack, accepted[0].amended], ['Your role starts with no knowledge of other players.', 'You have no knowledge of other players.']);
  assert.match(accepted[0].why, /T3.*confirmed by the owner on 15 November 2026/);
  // No part may differ: the shell's sheet.head (8cfebb68) draws "Hide card" where the pack does.
  for (const c of agree.checks) {
    const state = c.id.match(/^agree: ([\w-]+)/)[1];
    assert.ok(c.ok && c.detail.differences.length === 0, `${state}: agrees with the pack to within half a pixel`);
  }
});
