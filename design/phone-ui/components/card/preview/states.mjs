// mothership:dev-only
//
// The Card sheet's preview states: one per frame the phone pack draws on sheet 31, and the states the pack
// leaves out, on the pack's synthetic fixtures (design/phone-ui/prototype/fixtures.mjs: invented names, seats
// and roles, as the review sheets use). Each state gives the shell's bar and tabs, and the component's own
// input as docs/design/components/card.md proposes it. What the server holds (the role, the knowledge) and
// Frontend's words for the resources are written out here as fixture data, standing in for them.
// 0.2.0 (the owner's 6 December 2026 playtest, #390): the trio's portraits, the Promise history and the Resources'
// separate values, at 390 × 844 with the standard text, the owner's review profile (#357). The Promises' terms are the
// game's own sentences for them (packages/presentation planetPromiseTerms), written out for the pack's players.

import { ROLE_FIXTURES, SELF, seatOf } from '../../../prototype/fixtures.mjs';

/** Frontend's role → device picture map, as the role stage's preview has it (packages/presentation planetRoleLook). */
const DEVICES = Object.freeze({ Doctor: 'cracker', Insider: 'insider', 'Blue Disabler': 'blue-disabler', Supplier: 'supplier', Undercover: 'undercover', Hacker: 'hacker', Alien: 'alien', 'Red Disabler': 'red-disabler', Engineer: 'engineer' });

/** The viewer's own card, as the role stage takes it: Player 4's character, the role's team and lines. */
export const cardOf = role => ({ role, team: ROLE_FIXTURES[role].team, facts: [...ROLE_FIXTURES[role].facts], character: seatOf(SELF).character, device: DEVICES[role] ?? null, art: 'ok' });

/** The projection's knowledge, as the pack's fixtures have it (screens-game.mjs card()). */
const KNOWLEDGE = Object.freeze({
  Doctor: { insiderSeatIds: [], knownUndercoverSeatId: null, scanResults: [] },
  Hacker: { insiderSeatIds: [], knownUndercoverSeatId: 'seat-6', scanResults: [{ round: 2, targetSeatId: 'seat-7', guess: 'Blue', matched: true, inCode: true }] },
  Insider: { insiderSeatIds: ['seat-2', 'seat-6', 'seat-8'], knownUndercoverSeatId: null, scanResults: [] },
});

/** Frontend's words for the resources, as the pack's Doctor has them (screens-game.mjs card(), 'holds'). */
const RESOURCES = Object.freeze({
  Doctor: [{ kind: 'weapons', value: '0' }, { kind: 'role-action', value: 'Available' }, { kind: 'move', value: 'Used this round' },
    { kind: 'injections', value: '2 of 2' }, { kind: 'promises', value: 'Given 0/1 · Received 1/1' }],
});

// The pack's card() screen: Round 3, 0:42, Promises, the Card tab open. The pack's bar holds Gus's turn (Player 7);
// here it holds the viewer's own (Dev, Player 4), whose card it is (the Lead, 6 December 2026, #390). The Card's data
// speaks for Player 4, the Promises it gave and received and the Hacker's Scan of Player 7, and with Gus in the bar a
// reader of the record could take him for the viewer: Player 7 seeing Player 4's private Promises, or a Hacker
// scanning itself. The room's turn mark follows the bar (preview.mjs), and the tabs are as the shell's own preview draws
// this player's turn ('own'): Pass ready, and the Card tab with this viewer's portrait (`me`, phone-shell 0.3.0). Only
// the shell's input changes; the Card is the same.
const person = n => { const p = seatOf(n); return { seat: p.seat, name: p.name, character: p.character }; };
const shell = () => ({
  viewer: SELF,
  bar: { kind: 'turn', who: person(SELF), self: true, round: 3, timer: { remainingMs: 42000 }, promises: { count: 0 }, menu: {} },
  tabs: { variant: 'game', view: 'room', open: 'card', me: person(SELF), hero: { mode: 'pass' } },
});
// 0.2.0: the Jail vote, out of the turn's phase, as the shell's own preview draws it (phone-shell/preview/preview.mjs,
// 'vote'): the phase in the bar, the round button Vote, and no one's turn in the room (preview.mjs).
const jailVote = () => ({ ...shell(), bar: { kind: 'phase', icon: 'jail', title: 'Jail vote', sub: 'Choose who goes to Jail', round: 3, timer: { remainingMs: 24000 }, promises: { count: 0 }, menu: {} },
  tabs: { ...shell().tabs, hero: { mode: 'vote' } } });

/**
 * 0.2.0: the Insider's trio with its players' chosen characters, given out of seat order on purpose (the component
 * draws them in seat order), and the Promise history, from Dev's side (Player 4).
 */
const TRIO = Object.freeze({ insiderSeatIds: ['seat-2', 'seat-6', 'seat-8'], knownUndercoverSeatId: null, scanResults: [],
  trio: [8, 2, 6].map(n => ({ seat: `seat-${n}`, character: seatOf(n).character })) });
const promise = (id, direction, n, kind, terms, offer, status, round) => ({ id, direction, partner: person(n), kind, terms, offer, status, round });
const HISTORY = Object.freeze({
  // Both directions, newest first: one given and one received in force, and an offer Ben declined.
  both: [
    promise('p-gus', 'given', 7, 'MEET_B', 'Player 4 will be in Room B when Round 3\'s voting begins, after Sync.', 'accepted', 'Pending', 3),
    promise('p-ava', 'received', 1, 'CAPTAIN_SUPPORT', 'Player 1 votes for Player 4 in every ballot of the specified next Captain election in which Player 4 is a candidate, including runoffs (agreed in Round 2).', 'accepted', 'Fulfilled', 2),
    promise('p-ben', 'given', 2, 'JAIL_VOTE', 'Player 4 votes for Player 7 at the next Jail vote of Round 2; admission is not required.', 'declined', null, 2),
  ],
  // The other outcomes: an offer waiting for Dev's answer, a broken Promise, one whose condition was not met, and an
  // offer that ran out unanswered.
  outcomes: [
    promise('p-hana', 'received', 8, 'MEET_A', 'Player 8 will be in Room A when Round 4\'s voting begins, after Sync.', 'offered', null, 4),
    promise('p-fay', 'received', 6, 'NO_JAIL_VOTE', 'Player 6 does not vote for Player 4 at the next Jail vote of Round 3.', 'accepted', 'Not fulfilled', 3),
    promise('p-eli', 'given', 5, 'OFFICER_SELECTION', 'If Player 4 wins the specified next Captain election, appoint Player 5 as Officer.', 'accepted', 'Condition not met', 2),
    promise('p-cleo', 'given', 3, 'MEET_B', 'Player 4 will be in Room B when Round 1\'s voting begins, after Sync.', 'expired', null, 1),
  ],
  // Offers only, none accepted, so none counts in the quota: one waiting for this player's answer, one Ben declined,
  // and one of Cleo's that ran out unanswered (the quota it would have used stays free).
  offers: [
    promise('p-hana-2', 'received', 8, 'MEET_A', 'Player 8 will be in Room A when Round 4\'s voting begins, after Sync.', 'offered', null, 4),
    promise('p-ben-2', 'given', 2, 'JAIL_VOTE', 'Player 4 votes for Player 7 at the next Jail vote of Round 3; admission is not required.', 'declined', null, 3),
    promise('p-cleo-2', 'received', 3, 'CAPTAIN_SUPPORT', 'Player 3 votes for Player 4 in every ballot of the specified next Captain election in which Player 4 is a candidate, including runoffs (agreed in Round 2).', 'expired', null, 2),
  ],
});
/**
 * 0.2.0: the resources as separate values. Only accepted Promises count in the quota: in `both`, Gus's and Ava's
 * (Given 1, Received 1); Ben declined Dev's offer, which counts nowhere.
 */
const R = (kind, values) => ({ kind, ...values });
const RESOURCES_2 = Object.freeze({
  // Dev's own turn, nothing used: everything the turn offers is available now.
  turn: [R('weapons', { count: 0 }), R('role-action', { used: 0, of: 1, period: 'round', available: true }), R('move', { used: 0, of: 1, period: 'round', available: true }),
    R('injections', { count: 2, period: 'match' }), R('promises', { given: 1, received: 1, period: 'match' })],
  // The Jail vote: the Move was used this round and still says so; the Role Action was not, and neither is available now.
  vote: [R('weapons', { count: 1 }), R('role-action', { used: 0, of: 1, period: 'round', available: false }), R('move', { used: 1, of: 1, period: 'round', available: false }),
    R('injections', { count: 1, period: 'match' }), R('promises', { given: 1, received: 1, period: 'match' })],
  // The Supplier in its own turn: its Role Action twice a round, one used; the Move used.
  supplier: [R('weapons', { count: 2 }), R('role-action', { used: 1, of: 2, period: 'round', available: true }), R('move', { used: 1, of: 1, period: 'round', available: false }),
    R('promises', { given: 0, received: 0, period: 'match' })],
  // The Supplier during the Jail vote: nothing used this round, and the vote offers neither (Backend's check on #390).
  supplierVote: [R('weapons', { count: 2 }), R('role-action', { used: 0, of: 2, period: 'round', available: false }), R('move', { used: 0, of: 1, period: 'round', available: false }),
    R('promises', { given: 0, received: 0, period: 'match' })],
});
/** 0.2.0 (#390): the two standard iPhone sizes this playtest's review asks for, at the Standard text. */
const now = state => ({ ...state, sizes: ['390x844', '430x932'] });
const sheetInput = (role, extra = {}) => ({
  viewer: SELF, view: 'card', hidden: false, card: cardOf(role), knowledge: KNOWLEDGE[role] ?? KNOWLEDGE.Doctor, resources: RESOURCES[role] ?? RESOURCES.Doctor, ...extra,
});
/**
 * The role's guide sentence (0.1.1), as Frontend gives it from the projection's privateArea.role.guide: the game's own
 * words for the role (packages/presentation/src/planet/model.ts PLANET_ROLE_GUIDE), the Doctor's and the longer Hacker's.
 */
export const GUIDES = Object.freeze({
  Doctor: 'Two injections are shared with the Hospital panel in your current state. A registered Rescue resolves later; it does not revive an eliminated player.',
  Hacker: 'Scan privately; a wrong guess blocks the whole next round. From Round 2 you have one final Code attempt. Correct Code unlocks Hack Spaceship without activating it; eligible activation uses your Role Action.',
});
const large = state => ({ ...state, sizes: ['320x568'], text: 200 });
const larger = state => ({ ...state, sizes: ['320x568'], text: 150 });

/** Every state, by key: its caption, the sheet it comes from, and its inputs. */
export const CARD_STATES = Object.freeze({
  // Sheet 31's four frames.
  card: { sheet: '31', caption: 'Card · the Doctor', shell: shell(), card: sheetInput('Doctor') },
  'knowledge-hacker': { sheet: '31', caption: 'Knowledge · the Hacker, with a Scan', shell: shell(), card: sheetInput('Hacker', { view: 'knowledge' }) },
  resources: { sheet: '31', caption: 'Resources · the Doctor', shell: shell(), card: sheetInput('Doctor', { view: 'resources' }) },
  hidden: { sheet: '31', caption: 'Hidden', shell: shell(), card: sheetInput('Doctor', { hidden: true }) },
  // What the pack does not draw as its own frame.
  'knowledge-empty': { sheet: '31+', caption: 'Knowledge · nothing known (T3’s principle)', shell: shell(), card: sheetInput('Doctor', { view: 'knowledge' }) },
  'knowledge-insider': { sheet: '31+', caption: 'Knowledge · the Insider’s trio', shell: shell(), card: sheetInput('Insider', { view: 'knowledge' }) },
  'card-hacker': { sheet: '31+', caption: 'Card · the Hacker, Red team', shell: shell(), card: sheetInput('Hacker') },
  stale: { sheet: '45', caption: 'Reconnecting · the views still switch', shell: shell(), card: sheetInput('Doctor'), status: 'stale' },
  concealed: { sheet: '—', caption: 'Concealed · nothing drawn', shell: shell(), card: sheetInput('Doctor'), status: 'concealed' },
  // 320 × 568 at Large (150 %): the card's place keeps its 240 px floor (the Lead, 16 November 2026).
  'large-card-150': { sheet: '53-like', caption: 'Large text (150 %) · Card, the 240 px floor', ...larger({ shell: shell(), card: sheetInput('Doctor') }) },
  // 320 × 568 at the Largest text (200%).
  'large-card': { sheet: '56-like', caption: 'Largest text · Card', ...large({ shell: shell(), card: sheetInput('Doctor') }) },
  'large-knowledge': { sheet: '56-like', caption: 'Largest text · Knowledge', ...large({ shell: shell(), card: sheetInput('Hacker', { view: 'knowledge' }) }) },
  'large-resources': { sheet: '56-like', caption: 'Largest text · Resources', ...large({ shell: shell(), card: sheetInput('Doctor', { view: 'resources' }) }) },
  // 0.1.1: the role's guide under the segmented control, read whole without scrolling: the card gives up the height
  // the sentence needs, down to its 240 px (the Lead, 1 December 2026). Not a frame of the pack's own.
  'card-guide': { sheet: '31+', caption: 'Card · the Doctor, with the role’s guide', shell: shell(), card: sheetInput('Doctor', { guide: GUIDES.Doctor }) },
  'card-guide-hacker': { sheet: '31+', caption: 'Card · the Hacker, with its longer guide', shell: shell(), card: sheetInput('Hacker', { guide: GUIDES.Hacker }) },
  'large-card-guide-150': { sheet: '53-like', caption: 'Large text (150 %) · Card with the guide, the 240 px floor', ...larger({ shell: shell(), card: sheetInput('Doctor', { guide: GUIDES.Doctor }) }) },
  'large-card-guide': { sheet: '56-like', caption: 'Largest text · Card with the guide', ...large({ shell: shell(), card: sheetInput('Doctor', { guide: GUIDES.Doctor }) }) },
  // 0.2.0 (#390): the trio as portraits, with no Promise yet (a non-party).
  'knowledge-trio': { sheet: '31·#390', caption: 'Knowledge · the Insider’s trio as portraits, no Promise yet', ...now({ shell: shell(), card: sheetInput('Insider', { view: 'knowledge', knowledge: TRIO, promises: [] }) }) },
  // 0.2.0: a role with no starting knowledge, and its Promises in both directions.
  'knowledge-promises': { sheet: '31·#390', caption: 'Knowledge · no starting knowledge, Promises given and received', ...now({ shell: shell(), card: sheetInput('Doctor', { view: 'knowledge', promises: HISTORY.both }) }) },
  // 0.2.0: the Hacker's knowledge with the other outcomes: offered, not fulfilled, condition not met, expired.
  'knowledge-outcomes': { sheet: '31·#390', caption: 'Knowledge · the Hacker, and every other outcome', ...now({ shell: shell(), card: sheetInput('Hacker', { view: 'knowledge', promises: HISTORY.outcomes }) }) },
  // 0.2.0: the same, with the sheet scrolled to its end as a player scrolls it: the last entry and the "not proof" line
  // clear of the tab bar (the Lead, 6 December 2026). At rest the line can lie past the sheet's foot, at the tab bar.
  'knowledge-outcomes-end': { sheet: '31·#390', caption: 'Knowledge · the Hacker’s outcomes, scrolled to the end', scroll: 'end', ...now({ shell: shell(), card: sheetInput('Hacker', { view: 'knowledge', promises: HISTORY.outcomes }) }) },
  // 0.2.0: the Resources' separate values: in the turn, during the Jail vote, and the Supplier's two a round.
  'resources-turn': { sheet: '31·#390', caption: 'Resources · in this player’s turn, nothing used', ...now({ shell: shell(), card: sheetInput('Doctor', { view: 'resources', resources: RESOURCES_2.turn }) }) },
  'resources-vote': { sheet: '31·#390', caption: 'Resources · during the Jail vote: the Move used, nothing available now', ...now({ shell: jailVote(), card: sheetInput('Doctor', { view: 'resources', resources: RESOURCES_2.vote }) }) },
  'resources-supplier': { sheet: '31·#390', caption: 'Resources · the Supplier: its Role Action twice a round, one used', ...now({ shell: shell(), card: sheetInput('Supplier', { view: 'resources', resources: RESOURCES_2.supplier }) }) },
  // 0.2.0: offers that count nowhere (pending, declined, expired) beside the Supplier's quota, Given 0/1 · Received 0/1.
  'knowledge-offers': { sheet: '31·#390', caption: 'Knowledge · the Supplier: offers pending, declined and expired', ...now({ shell: shell(), card: sheetInput('Supplier', { view: 'knowledge', promises: HISTORY.offers }) }) },
  'resources-supplier-vote': { sheet: '31·#390', caption: 'Resources · the Supplier during the Jail vote: nothing used, nothing available now', ...now({ shell: jailVote(), card: sheetInput('Supplier', { view: 'resources', resources: RESOURCES_2.supplierVote }) }) },
});

/** The pack's frame each state is compared with (screens-game.mjs card(), sheet 31). */
export const PACK_FRAMES = Object.freeze({
  card: 'card&role=Doctor', 'knowledge-hacker': 'card&role=Hacker&state=knows', resources: 'card&role=Doctor&state=holds', hidden: 'card&role=Doctor&state=hidden',
  'knowledge-empty': 'card&role=Doctor&state=knows', 'card-hacker': 'card&role=Hacker',
});
