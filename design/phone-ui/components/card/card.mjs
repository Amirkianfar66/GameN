// The Card sheet: the Card tab's content during a match, as the phone pack draws it (sheet 31; #222 item 7).
// Runtime source, Designer's (the owner, 14 and 15 November 2026: Designer builds each visual component
// once, in design/; the game and the preview use it as it is).
//
// How Frontend uses it: the frame is the phone shell's docked sheet; cardSheet() gives the shell its words
// ("Your role", "Only on this phone", Close, and "Hide card" in the head), and mountCardSheet() draws the
// content in the shell's sheetBody:
//   - the card, fitted (the role stage's role card, role-stage/role-card.mjs, mounted as it is);
//   - Card, Knowledge and Resources (the kit's segmented control);
//   - in the Card view, the role's guide sentence under the control (Frontend's words, `guide`; 0.1.1): the card
//     gives up the height the sentence needs, so it is read whole without scrolling (the Lead, 1 December 2026);
//   - the Knowledge rows, with the Hacker's Scans, and the Resources rows;
//   - hidden: the card's back, "Hidden" and Show, and nothing else.
//
// 0.2.0 (the owner's 6 December 2026 playtest, #390):
//   - Knowledge draws the unmapped trio as three portraits in one row, each with its seat number below, in seat order
//     whatever order is given, and with no mapping to the three roles (`knowledge.trio`, [{ seat, character }]).
//   - Under the knowledge, for every role, the read-only Promise history (`promises`): each Promise or offer this
//     player gave or received, from the viewer's side, with the partner, the kind, the exact terms and the outcome, in
//     the Promises sheet's words. Offering and accepting stay in the private talk; nothing here is a control.
//   - Resources take their usage, period and availability as separate values (numbers and states, not words), so
//     each row reads in the same words, and a round's usage stays readable while voting makes it unavailable.
//   The 0.1.x forms (`knowledge.insiderSeatIds` alone, and a resource's `value` words) are still drawn as before.
//
// What it never does: work out a role's knowledge, resources, counts or availability. The card's words are
// Frontend's (as the role stage takes them), the knowledge is the projection's `knowledge` as it is, a resource's
// counts and states are Frontend's from the projection, and a Promise's terms are Frontend's words. The open part
// and Hide are Frontend's state; a tap only reports intent. Everything here is this viewer's own private view:
// concealed or for a new viewer it is dropped, and hidden, no private word stays in the page.

import { checkRoleCard, mountRoleCard } from '../role-stage/role-card.mjs';
import { createControlPolicy, createKit, seatNumber } from '../kit/kit.mjs';
import { PROMISE_KINDS, PROMISE_STATUSES, PROMISE_WORDS } from '../promises/promises.mjs';

export const CARD_SHEET_VERSION = 'card-sheet-0.2.0';
const STATUSES = Object.freeze(['live', 'stale', 'concealed']);
const VIEWS = Object.freeze(['card', 'knowledge', 'resources']);
const FACTIONS = Object.freeze(['Blue', 'Red', 'Alien']);

/**
 * The pack's words (screens-game.mjs card(), sheet 31). The empty Knowledge line is the one departure: the
 * pack's "Your role starts with no knowledge of other players." states a rule the phone can't know; under
 * T3's principle (the phone never works out anything from the rules itself) it says only what is so. The
 * Lead's decision on #270, confirmed by the owner on 15 November 2026 (docs/design/owner-decisions.md, #280).
 */
export const CARD_SHEET_WORDS = Object.freeze({
  title: 'Your role', sub: 'Only on this phone', hide: 'Hide card',
  views: Object.freeze({ card: 'Card', knowledge: 'Knowledge', resources: 'Resources' }),
  viewsLabel: 'Your role',
  undercover: 'Undercover', trio: 'Unmapped trio', scans: 'Scans',
  noKnowledge: 'You have no knowledge of other players.',
  player: n => `Player ${n}`, players: ns => `Players ${ns.join(', ')}`,
  scanTitle: (round, n) => `Round ${round} · Player ${n}`,
  matched: 'matched', notMatched: 'not matched', inCode: 'in the Code', notInCode: 'not in the Code',
  // 0.2.0: the trio's accessible name, with no role word ("Unmapped trio: Players 2, 6 and 8").
  trioSaid: ns => `Unmapped trio: ${ns.length === 1 ? `Player ${ns[0]}` : `Players ${ns.slice(0, -1).join(', ')} and ${ns.at(-1)}`}`,
  // 0.2.0: the Promise history, in the Promises sheet's words (PROMISE_WORDS); only an offer's two closed states are new.
  promises: PROMISE_WORDS.title, noPromises: 'No Promises.', round: n => `Round ${n}`, notProof: PROMISE_WORDS.notProof,
  offered: PROMISE_WORDS.offeredPill, declined: 'Declined', expired: 'Expired',
  // 0.2.0: a resource's values, each in its own place: usage or quantity at the right, period and availability under.
  used: 'Used', notUsed: 'Not used', usedOf: (used, of) => `${used} of ${of} used`, held: n => `${n} held`, left: n => `${n} left`,
  quota: PROMISE_WORDS.quotaValue, // "Given 0/1 · Received 1/1": the Promises sheet's quota, the pack's words (sheet 31 too)
  periods: Object.freeze({ round: 'This round', match: 'This match' }),
  available: 'Available now', notAvailable: 'Not available now',
});

/**
 * The resources the pack draws, in its order: each kind's icon, tint and title, and (0.2.0) the amount it takes:
 * a quantity held or left (`count`), a use within a period (`used` of `of`), or the accepted Promises (`given` and
 * `received`, of 1 each a match).
 */
export const RESOURCE_KINDS = Object.freeze({
  weapons: Object.freeze({ icon: 'shoot', tint: 'steel', title: 'Weapons', amount: 'held' }),
  'role-action': Object.freeze({ icon: 'actions', tint: 'steel', title: 'Role Action', amount: 'used' }),
  move: Object.freeze({ icon: 'move', tint: 'steel', title: 'Move', amount: 'used' }),
  injections: Object.freeze({ icon: 'rescue', tint: 'teal', title: 'Shared injections', amount: 'left' }),
  promises: Object.freeze({ icon: 'promise', tint: 'steel', title: 'Promises', amount: 'quota' }),
});

/** Every input, with its default: nothing of this viewer's until Frontend gives it. */
export const CARD_SHEET_DEFAULTS = Object.freeze({
  status: 'live', interactive: true, reducedMotion: false, viewer: null, versions: null,
  view: 'card', hidden: false, card: null, knowledge: null, resources: null, guide: null, promises: null,
});
/** This viewer's own inputs: dropped while concealed, and for a new viewer unless the update gives theirs. */
const VIEWER_KEYS = Object.freeze(['view', 'hidden', 'card', 'knowledge', 'resources', 'guide', 'promises']);
const DIRECTIONS = Object.freeze(['given', 'received']);
const OFFERS = Object.freeze(['offered', 'accepted', 'declined', 'expired']);
const PERIODS = Object.freeze(['round', 'match']);

const isText = value => typeof value === 'string' && value.length > 0;
const seatOf = id => seatNumber({ seat: id });
/** A seat as the projection names it ('seat-1' … 'seat-9'), or its number: nothing else reads as one. */
const isSeat = id => (Number.isSafeInteger(id) && id >= 1 && id <= 9) || (typeof id === 'string' && /^seat-[1-9]$/.test(id));

/**
 * The unmapped trio (0.2.0): [{ seat, character }], each seat once, in seat order whatever order it comes in, so no
 * order given can carry a role. `character` is the player's chosen character (its portrait), or null.
 */
function checkTrio(list) {
  if (list === null || list === undefined) return null;
  if (!Array.isArray(list)) throw new TypeError('knowledge.trio is [{ seat, character }], or null');
  const seen = new Set();
  const trio = list.map((t, i) => {
    if (!t || typeof t !== 'object' || !isSeat(t.seat)) throw new TypeError(`knowledge.trio[${i}] is { seat, character }`);
    const seat = seatOf(t.seat);
    if (seen.has(seat)) throw new TypeError(`knowledge.trio gives Player ${seat} twice`);
    seen.add(seat);
    if (t.character !== null && t.character !== undefined && !isText(t.character)) throw new TypeError(`knowledge.trio[${i}].character is a character, or null`);
    return Object.freeze({ seat, character: t.character ?? null });
  });
  return Object.freeze(trio.sort((a, b) => a.seat - b.seat));
}

function checkKnowledge(k) {
  if (k === null || k === undefined) return null;
  if (typeof k !== 'object') throw new TypeError('knowledge is the projection\'s knowledge, or null');
  const trio = k.insiderSeatIds ?? [];
  if (!Array.isArray(trio) || !trio.every(isSeat)) throw new TypeError('knowledge.insiderSeatIds are seats');
  const portraits = checkTrio(k.trio);
  const undercover = k.knownUndercoverSeatId ?? null;
  if (undercover !== null && !isSeat(undercover)) throw new TypeError('knowledge.knownUndercoverSeatId is a seat, or null');
  const scans = k.scanResults ?? [];
  if (!Array.isArray(scans)) throw new TypeError('knowledge.scanResults is a list');
  return Object.freeze({
    insiderSeatIds: Object.freeze(trio.map(seatOf)),
    trio: portraits,
    knownUndercoverSeatId: undercover === null ? null : seatOf(undercover),
    scanResults: Object.freeze(scans.map((s, i) => {
      if (!s || !Number.isSafeInteger(s.round) || s.round < 0 || !isSeat(s.targetSeatId) || !FACTIONS.includes(s.guess) || typeof s.matched !== 'boolean'
        || ![true, false, null, undefined].includes(s.inCode)) throw new TypeError(`knowledge.scanResults[${i}] is { round, targetSeatId, guess, matched, inCode }`);
      // The projection's own names, with the seat as its number: checking a checked form changes nothing.
      return Object.freeze({ round: s.round, targetSeatId: seatOf(s.targetSeatId), guess: s.guess, matched: s.matched, inCode: s.inCode ?? null });
    })),
  });
}

/**
 * The resources: each kind once. 0.2.0: its amount (as its kind takes it), its period ('round' or 'match', or null)
 * and its availability (true, false or null where it does not apply; when false, Frontend's reason or none), each a
 * value of its own, so no word stands for another. 0.1.x: `value`, Frontend's words for the whole row, as before.
 */
function checkResources(list) {
  if (list === null || list === undefined) return null;
  if (!Array.isArray(list)) throw new TypeError('resources is [{ kind, count | used and of | given and received, period, available, reason }], or null');
  const seen = new Set();
  return Object.freeze(list.map((r, i) => {
    if (!r || !Object.hasOwn(RESOURCE_KINDS, r.kind)) throw new TypeError(`resources[${i}].kind is one of ${Object.keys(RESOURCE_KINDS).join(', ')}`);
    if (seen.has(r.kind)) throw new TypeError(`resources lists ${r.kind} twice`);
    seen.add(r.kind);
    const at = `resources[${i}]`;
    if (r.value !== undefined) {
      if (!isText(r.value)) throw new TypeError(`${at}.value is Frontend's words`);
      return Object.freeze({ kind: r.kind, value: r.value });
    }
    const whole = (key, min = 0) => {
      const v = r[key] ?? null;
      if (v !== null && !(Number.isSafeInteger(v) && v >= min)) throw new TypeError(`${at}.${key} is a whole number${min ? ` from ${min}` : ''}, or null`);
      return v;
    };
    const count = whole('count'), used = whole('used'), of = whole('of', 1), given = whole('given'), received = whole('received');
    const amount = RESOURCE_KINDS[r.kind].amount;
    if (amount === 'held' || amount === 'left') {
      if (count === null || used !== null || of !== null || given !== null || received !== null) throw new TypeError(`${at} (${r.kind}) gives its count alone`);
    } else if (amount === 'used') {
      if (used === null || of === null || count !== null || given !== null || received !== null) throw new TypeError(`${at} (${r.kind}) gives used and of alone`);
      if (used > of) throw new TypeError(`${at}.used is at most of`);
    } else if (given === null || received === null || count !== null || used !== null || of !== null) throw new TypeError(`${at} (${r.kind}) gives given and received alone`);
    else if (given > 1 || received > 1) throw new TypeError(`${at}: one Promise given and one received a match, at most`);
    const period = r.period ?? null;
    if (period !== null && !PERIODS.includes(period)) throw new TypeError(`${at}.period is ${PERIODS.join(' or ')}, or null`);
    const available = r.available ?? null;
    if (![true, false, null].includes(available)) throw new TypeError(`${at}.available is true, false or null`);
    const reason = r.reason ?? null;
    if (reason !== null && !isText(reason)) throw new TypeError(`${at}.reason is Frontend's words, or null`);
    return Object.freeze({ kind: r.kind, count, used, of, given, received, period, available, reason: available === false ? reason : null });
  }));
}

/**
 * The Promise history (0.2.0): each Promise or offer this player gave or received, from the viewer's side. Pair-private
 * as the Promises sheet's: none is taken without this phone's viewer, and a partner is always another player. The
 * offer is the recorded offer status; an accepted Promise's outcome is its recorded status. The terms are Frontend's.
 */
function checkPromises(list, viewer) {
  if (list === null || list === undefined) return null;
  if (!Array.isArray(list)) throw new TypeError('promises is the Promise history, [{ id, direction, partner, kind, terms, offer, status, round }], or null');
  if (list.length && !isSeat(viewer)) throw new TypeError('A Promise history needs this phone\'s viewer: it is the pair\'s only');
  const me = list.length ? seatOf(viewer) : null;
  const ids = new Set();
  return Object.freeze(list.map((p, i) => {
    const at = `promises[${i}]`;
    if (!p || typeof p !== 'object' || !isText(p.id)) throw new TypeError(`${at} needs its id`);
    if (ids.has(p.id)) throw new TypeError(`${at}: the history gives ${p.id} twice`);
    ids.add(p.id);
    if (!DIRECTIONS.includes(p.direction)) throw new TypeError(`${at}.direction is given or received`);
    const partner = p.partner;
    if (!partner || typeof partner !== 'object' || !isSeat(partner.seat) || !isText(partner.name)) throw new TypeError(`${at}.partner is { seat, name, character }`);
    if (seatOf(partner.seat) === me) throw new TypeError(`${at}.partner is another player: a Promise is between two`);
    if (!Object.hasOwn(PROMISE_KINDS, p.kind)) throw new TypeError(`${at}.kind is ${Object.keys(PROMISE_KINDS).join(', ')}`);
    if (!isText(p.terms)) throw new TypeError(`${at}.terms are Frontend's exact terms`);
    if (!OFFERS.includes(p.offer)) throw new TypeError(`${at}.offer is ${OFFERS.join(', ')}`);
    // An accepted Promise's outcome; an offer's own state says the rest, so its status is not drawn.
    const status = p.offer === 'accepted' ? (p.status ?? 'Pending') : null;
    if (status !== null && !PROMISE_STATUSES.includes(status)) throw new TypeError(`${at}.status is ${PROMISE_STATUSES.join(', ')}`);
    const round = p.round ?? null;
    if (round !== null && !(Number.isSafeInteger(round) && round >= 0)) throw new TypeError(`${at}.round is a round, or null`);
    return Object.freeze({
      id: p.id, direction: p.direction, kind: p.kind, terms: p.terms, offer: p.offer, status, round,
      partner: Object.freeze({ seat: seatOf(partner.seat), name: partner.name, character: isText(partner.character) ? partner.character : null }),
    });
  }));
}

/** The Card sheet's input, checked. */
export function checkCardSheet(input = {}) {
  const next = { ...CARD_SHEET_DEFAULTS, ...input };
  if (!STATUSES.includes(next.status)) throw new TypeError(`Status is ${STATUSES.join(', ')}, not ${JSON.stringify(next.status)}`);
  next.interactive = next.interactive !== false;
  next.reducedMotion = !!next.reducedMotion;
  if (!VIEWS.includes(next.view)) throw new TypeError(`view is ${VIEWS.join(', ')}, not ${JSON.stringify(next.view)}`);
  next.hidden = !!next.hidden;
  if (next.card !== null && next.card !== undefined) {
    // The role card's own check: face up in the Card sheet, its back with the sheet's words.
    const { role, team, facts, character, device, art } = checkRoleCard({ ...next.card, face: 'up', back: 'sheet' });
    next.card = Object.freeze({ role, team, facts: Object.freeze([...facts]), character, device, art });
  } else next.card = null;
  next.knowledge = checkKnowledge(next.knowledge);
  next.resources = checkResources(next.resources);
  next.promises = checkPromises(next.promises, next.viewer);
  // The role's guide sentence: Frontend's words as they are, or null (0.1.1).
  if (next.guide === undefined) next.guide = null;
  if (next.guide !== null && !isText(next.guide)) throw new TypeError('guide is Frontend\'s words, or null');
  return next;
}

/**
 * The next input from the previous one and an update: each key given replaces that key's value; the rest
 * stay. This viewer's inputs are dropped while concealed, never kept for when the phone shows again, and when
 * the viewer changes, unless the same update gives the new viewer's own.
 */
export function nextCardSheetInput(previous, input) {
  const merged = { ...previous, ...input };
  const viewerChanged = 'viewer' in input && previous.viewer !== input.viewer;
  if ((merged.status ?? 'live') === 'concealed') for (const key of VIEWER_KEYS) merged[key] = CARD_SHEET_DEFAULTS[key];
  else if (viewerChanged) for (const key of VIEWER_KEYS) if (!(key in input)) merged[key] = CARD_SHEET_DEFAULTS[key];
  return checkCardSheet(merged);
}

/**
 * The Knowledge rows, from the projection's knowledge as it is: { facts: [{ id, title, value }], trio: [{ seat,
 * character }] or null, scans: [{ id, title, sub }], empty }. Only what it holds: nothing is inferred about a role
 * or a round. With the trio's portraits (0.2.0) the trio is not a line among the facts.
 */
export function knowledgeRows(knowledge) {
  const k = checkKnowledge(knowledge);
  if (!k) return { facts: [], trio: null, scans: [], empty: false, given: false };
  const W = CARD_SHEET_WORDS;
  const facts = [];
  const trio = k.trio?.length ? k.trio : null;
  if (k.knownUndercoverSeatId !== null) facts.push({ id: 'undercover', title: W.undercover, value: W.player(k.knownUndercoverSeatId) });
  if (!trio && k.insiderSeatIds.length) facts.push({ id: 'trio', title: W.trio, value: W.players(k.insiderSeatIds) });
  const scans = k.scanResults.map((s, i) => ({
    id: `scan-${i}`, title: W.scanTitle(s.round, s.targetSeatId),
    sub: [`Guess ${s.guess}`, s.matched ? W.matched : W.notMatched, s.inCode === true ? W.inCode : s.inCode === false ? W.notInCode : null].filter(Boolean).join(' · '),
  }));
  return { facts, trio, scans, empty: facts.length === 0 && !trio && scans.length === 0, given: true };
}

/**
 * The Promise history's rows (0.2.0), in the order given, in the Promises sheet's words: { id, partner, title (the
 * kind), sub ("To Crew 4 · Round 6", "From Crew 4"), terms (Frontend's), pill ({ text, icon, tone }) }. An offer
 * shows its state ("Offered", "Declined", "Expired"); an accepted Promise, its outcome, as the Promises sheet does.
 */
export function promiseRows(promises) {
  const W = CARD_SHEET_WORDS;
  return (promises ?? []).map(p => {
    const when = p.round === null ? null : W.round(p.round);
    const pill = p.offer === 'accepted'
      ? { text: p.status, icon: p.status === 'Fulfilled' ? 'check' : null, tone: p.status === 'Fulfilled' ? 'amber' : null }
      : { text: p.offer === 'offered' ? W.offered : p.offer === 'declined' ? W.declined : W.expired, icon: null, tone: null };
    return { id: p.id, partner: p.partner, title: PROMISE_KINDS[p.kind].name, sub: p.direction === 'given' ? PROMISE_WORDS.to(p.partner.name, when) : PROMISE_WORDS.from(p.partner.name, when), terms: p.terms, pill };
  });
}

/**
 * The Resources rows: { kind, icon, tint, title, value, sub }. 0.2.0: the amount at the right ("Used", "Not used", "1 of
 * 2 used", "2 held", "1 left", "Given 1/1 · Received 0/1", the pack's own words) and, under the title, the period and the availability
 * ("This round · Not available now"), so a used Move still says Used while voting makes it unavailable. A 0.1.x row
 * keeps Frontend's words as its value.
 */
export function resourceRows(resources) {
  const W = CARD_SHEET_WORDS;
  return (resources ?? []).map(r => {
    const look = RESOURCE_KINDS[r.kind];
    const row = { kind: r.kind, icon: look.icon, tint: look.tint, title: look.title };
    if (r.value !== undefined) return { ...row, value: r.value, sub: null };
    const value = look.amount === 'held' ? W.held(r.count) : look.amount === 'left' ? W.left(r.count)
      : look.amount === 'used' ? (r.of === 1 ? (r.used ? W.used : W.notUsed) : W.usedOf(r.used, r.of)) : W.quota(r.given, r.received);
    const availability = r.available === true ? W.available : r.available === false ? r.reason ?? W.notAvailable : null;
    const sub = [r.period === null ? null : W.periods[r.period], availability].filter(Boolean).join(' · ');
    return { ...row, value, sub: sub || null };
  });
}

/**
 * The shell's docked sheet for the Card (`shell.update({ sheet: cardSheet(input) })`): "Your role", "Only on
 * this phone", Close, no footer, and "Hide card" in the head while the card shows (a local action, as Back
 * and Close: the shell's `sheet.head`, reported by onSheetAction('hide', 'card')).
 */
export function cardSheet(input = {}) {
  const s = checkCardSheet(input);
  const showing = s.status !== 'concealed' && !s.hidden;
  return {
    id: 'card', title: CARD_SHEET_WORDS.title, sub: CARD_SHEET_WORDS.sub, back: false, close: true, detent: 'large',
    head: showing ? [{ id: 'hide', icon: 'hide', label: CARD_SHEET_WORDS.hide, enabled: true, reason: null }] : [],
    actions: [],
  };
}

/**
 * Mounts the Card sheet's content in `host` (the shell's sheetBody), which it fills. Returns { update,
 * suspend, resume, dispose, element }. Handlers: onView(view) when a part of the segmented control is tapped,
 * onShow() when the card back's Show is tapped, onFocusReturn(detail) when the focused control ended.
 */
export function mountCardSheet(host, input = {}, handlers = {}) {
  if (!host?.ownerDocument) throw new TypeError('A Card sheet needs a host element');
  const doc = host.ownerDocument;
  const kit = createKit(doc);
  const on = { onView: handlers.onView ?? null, onShow: handlers.onShow ?? null, onFocusReturn: handlers.onFocusReturn ?? null };
  let state = nextCardSheetInput(CARD_SHEET_DEFAULTS, input);
  let disposed = false, suspended = false, panelKey = null, cardKey = null;

  const root = kit.h('div', 'ms-card-sheet ms-kit', { tabindex: '-1' });
  // The card's place (the pack's .card-fit) and its host, which the role card fills.
  const fit = kit.h('div', 'ms-card-fit');
  const cardHost = kit.h('div', 'ms-card-host');
  fit.append(cardHost);
  // `stack`: its three words may not fit side by side at the Largest text; there, in the shell's phone root, the
  // kit stacks them one per row (kit 0.5.0; the Lead, 16 November 2026).
  const seg = kit.seg({ options: VIEWS.map(id => ({ id, label: CARD_SHEET_WORDS.views[id] })), value: 'card', label: CARD_SHEET_WORDS.viewsLabel, intent: 'view', stack: true });
  seg.classList.add('ms-card-views');
  const panel = kit.h('div', 'ms-card-panel');
  // The DOM's order is the pack's in every view (the card's place, the segmented control, the rows) and never
  // changes, so a focused part keeps its element as the view changes.
  root.append(fit, seg, panel);
  host.append(root);

  const accepts = () => !disposed && !suspended && state.interactive && state.status !== 'concealed';
  const policy = createControlPolicy({ root, accepts, onFocusReturn: detail => on.onFocusReturn?.(detail) });
  const onClick = event => {
    const target = event.target.closest?.('button[data-intent="view"]');
    if (!target || !root.contains(target) || policy.refused(target) || !accepts()) return;
    on.onView?.(target.dataset.value);
  };
  root.addEventListener('click', onClick);

  // The role card, mounted once and updated in place: face up with the card's words, or its back.
  const card = mountRoleCard(cardHost, { face: 'down', back: 'sheet' }, {
    onShow: () => { if (accepts()) on.onShow?.(); },
    onFocusReturn: detail => on.onFocusReturn?.(detail),
  });

  const attr = (node, name, value) => {
    if (value === null || value === undefined) { if (node.hasAttribute(name)) node.removeAttribute(name); }
    else if (node.getAttribute(name) !== String(value)) node.setAttribute(name, String(value));
  };

  function paintCard() {
    const s = state;
    const face = s.status !== 'concealed' && !s.hidden && s.card ? 'up' : 'down';
    const key = JSON.stringify([face, face === 'up' ? s.card : null, s.versions]);
    if (key !== cardKey) {
      cardKey = key;
      card.update(face === 'up' ? { ...s.card, face: 'up', back: 'sheet', versions: s.versions } : { face: 'down', back: 'sheet' });
    }
    // Show takes taps as this sheet does: the role card applies it when it draws, so it draws again here.
    card.refuseWhen(() => !accepts());
    // Without the card's words there is nothing to show face up, and no back to show either: the place stays empty.
    fit.hidden = s.status === 'concealed' || (!s.hidden && !s.card) || (!s.hidden && s.view !== 'card');
  }

  function paintSeg() {
    const s = state;
    seg.hidden = s.status === 'concealed' || s.hidden;
    kit.setSeg(seg, { options: VIEWS.map(id => ({ id, label: CARD_SHEET_WORDS.views[id] })), value: s.view, label: CARD_SHEET_WORDS.viewsLabel, intent: 'view', stack: true });
    seg.classList.add('ms-card-views');
    for (const b of seg.querySelectorAll('[data-intent="view"]')) policy.control(b, { intent: 'view' });
  }

  // The rows are information, not controls (the pack's row({ tag: 'div' })).
  const row = props => kit.row({ tag: 'div', ...props });
  /**
   * The unmapped trio (0.2.0): its line, then the three portraits in one row, each with its seat number below. It is
   * said once, by the portraits' row ("Unmapped trio: Players 2, 6 and 8"), with no role word.
   */
  function trioItem(trio, versions) {
    const item = kit.h('li', 'ms-k-list-item ms-card-trio-item');
    const head = row({ icon: 'info', tint: 'paper', title: CARD_SHEET_WORDS.trio });
    head.setAttribute('aria-hidden', 'true');
    const faces = kit.h('div', 'ms-card-trio', { role: 'img', 'aria-label': CARD_SHEET_WORDS.trioSaid(trio.map(t => t.seat)) });
    for (const t of trio) {
      const person = kit.h('span', 'ms-card-trio-person');
      person.append(kit.portrait({ character: t.character }, versions), kit.num(t.seat));
      faces.append(person);
    }
    item.append(head, faces);
    return item;
  }
  /** The Promise history (0.2.0): the Promises sheet's rows, each with its exact terms under it. None is a control. */
  function historyList(rows, versions) {
    const list = kit.h('ul', 'ms-k-list ms-card-history');
    for (const r of rows) {
      const item = kit.h('li', 'ms-k-list-item ms-card-promise');
      const terms = kit.h('p', 'ms-k-row-sub ms-card-terms');
      kit.text(terms, r.terms);
      item.append(row({ lead: kit.portrait({ character: r.partner.character }, versions), title: r.title, sub: r.sub, value: kit.pill(r.pill) }), terms);
      list.append(item);
    }
    return list;
  }
  function paintPanel() {
    const s = state;
    // In the Card view the place of the rows holds the role's guide while the card shows face up (0.1.1).
    const view = s.status === 'concealed' || s.hidden ? null : s.view === 'card' ? (s.card && s.guide ? 'card' : null) : s.view;
    const key = JSON.stringify([view, view === 'knowledge' ? [s.knowledge, s.promises, s.versions] : view === 'resources' ? s.resources : view === 'card' ? s.guide : null]);
    if (key === panelKey) return;
    panelKey = key;
    // Removed, never only hidden: hidden or concealed, no private word stays in the page.
    const nodes = [];
    if (view === 'card') {
      // The kit's note (its type and colour, as the empty Knowledge line), placed under the segmented control.
      const guide = kit.groupNote(s.guide);
      guide.classList.add('ms-card-guide');
      nodes.push(guide);
    } else if (view === 'knowledge' && (s.knowledge || s.promises)) {
      const W = CARD_SHEET_WORDS;
      if (s.knowledge) {
        const k = knowledgeRows(s.knowledge);
        if (k.facts.length || k.trio) {
          const facts = kit.list(...k.facts.map(f => row({ icon: 'info', tint: 'paper', title: f.title, value: f.value })));
          if (k.trio) facts.append(trioItem(k.trio, s.versions));
          nodes.push(facts);
        }
        if (k.scans.length) nodes.push(kit.groupLabel(W.scans), kit.list(...k.scans.map(x => row({ icon: 'scan', tint: 'paper', title: x.title, sub: x.sub }))));
        if (k.empty) nodes.push(kit.groupNote(W.noKnowledge));
      }
      // The Promise history (0.2.0), for every role, under the knowledge: read only.
      if (s.promises) {
        nodes.push(kit.groupLabel(W.promises), s.promises.length ? historyList(promiseRows(s.promises), s.versions) : kit.groupNote(W.noPromises));
        // Under an outcome, the Promises sheet's own line (33.1): what "Not fulfilled" says, and what it doesn't.
        if (s.promises.some(p => p.offer === 'accepted')) nodes.push(kit.groupNote(W.notProof));
      }
    } else if (view === 'resources' && s.resources?.length) {
      nodes.push(kit.list(...resourceRows(s.resources).map(r => row({ icon: r.icon, tint: r.tint, title: r.title, sub: r.sub, value: r.value }))));
    }
    panel.replaceChildren(...nodes);
    panel.hidden = nodes.length === 0;
    attr(panel, 'data-panel', view);
  }

  function render() {
    if (disposed) return;
    const s = state;
    root.dataset.status = s.status;
    root.dataset.view = s.status === 'concealed' ? 'none' : s.hidden ? 'hidden' : s.view;
    attr(root, 'data-motion', s.reducedMotion ? 'reduced' : null);
    attr(root, 'aria-hidden', s.status === 'concealed' ? 'true' : null);
    if (suspended) root.dataset.suspended = ''; else delete root.dataset.suspended;
    paintCard();
    paintSeg();
    paintPanel();
  }
  function update(next = {}) {
    if (disposed) return;
    state = nextCardSheetInput(state, next);
    render();
  }
  /** Nothing of the sheet's runs by itself; suspended, it takes no taps until resumed. */
  function suspend() { if (disposed) return; suspended = true; render(); }
  function resume() { if (disposed) return; suspended = false; render(); }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeEventListener('click', onClick);
    card.dispose();
    policy.dispose();
    root.remove();
  }
  render();
  return Object.freeze({ update, suspend, resume, dispose, element: root });
}
