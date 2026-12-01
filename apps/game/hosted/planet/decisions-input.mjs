import {VOTE_WORDS,ballotBar,ballotSheet,resultBar} from '../../../../design/phone-ui/components/vote/vote.mjs';
import {officeDecisionsSheet} from '../../../../design/phone-ui/components/office-decisions/office-decisions.mjs';

const seatNumber = id => id ? Number(id.slice(5)) : null;
export const decisionSeatId = number => `seat-${number}`;
const ballotPhase = kind => kind === 'CAPTAIN_ELECTION' || kind === 'JAIL_VOTE';
const navigationPhase = kind => ['NAV_SETTING','NAV_TIE','NAV_CAPTAIN_CONFIRM','NAV_OFFICER_CONFIRM'].includes(kind);
const OFFICE_NOTES={YOUR_SEAT:'Your seat',OUT:'Out',IN_HOSPITAL:'In Hospital',IN_JAIL:'In Jail',INJURED:'Injured',BLOCKED_LAST_ROUND:'Blocked last round'};

function roster(model) {
  return (model.board?.seats ?? []).map(({seatId}) => {
    const identity = model.identities.find(person => person.seatId === seatId);
    return {seat: seatNumber(seatId), name: identity?.displayName || `Player ${seatNumber(seatId)}`, character: identity?.characterId ?? null};
  });
}

function common(model, {status, reducedMotion}) {
  return {status, reducedMotion, viewer: seatNumber(model.ownSeatId), versions: model.versions};
}

function voteInput(model, opts) {
  const action = model.action?.type === 'VOTE' ? model.action : null;
  const offered = model.ballot.eligibleTargets;
  const own = model.ownBallot?.phaseId === model.phase.id ? model.ownBallot
    : action?.step === 'accepted' ? {targetSeatId:action.selected[0]??null} : null;
  const reason = seat => model.ballot.unavailableReasons?.[decisionSeatId(seat)] === 'NOT_IN_RUNOFF' ? VOTE_WORDS.notInRunoff
    : model.ballot.unavailableReasons?.[decisionSeatId(seat)] === 'NOT_AVAILABLE_NOW' ? VOTE_WORDS.notAvailable : null;
  const busy = action?.step === 'sending' ? action.ballotIntent : null;
  const eligible = model.ballot.eligibleVoters.includes(model.ownSeatId);
  const closed = model.phase.closedByReceipt || model.phase.trusted && model.phase.remainingMs === 0;
  const refusedVote = model.refusal?.type === 'VOTE' && model.refusal.code === 'NOT_ALLOWED';
  return {
    ...common(model, opts),
    kind: model.phase.kind === 'JAIL_VOTE' ? 'jail' : 'captain',
    roster: roster(model).map(person => ({...person, candidate: offered.includes(decisionSeatId(person.seat)),reason:reason(person.seat)})),
    runoff:model.ballot.runoff?{tied:offered}:null,
    mode: closed ? 'closed' : eligible || busy || own ? 'open' : 'cannot',
    selected: !closed && !own && (model.canVote || busy) && offered.includes(action?.selected[0]) ? seatNumber(action.selected[0]) : null,
    own: own ? own.targetSeatId ? {seat: own.targetSeatId} : {abstained:true} : null,
    busy: busy ?? null,
    interactive: !closed && !own && model.canVote,
    reason: !closed && !own && refusedVote ? 'Your vote was not accepted.' : null,
  };
}

export function matchDecision(model, opts) {
  if (opts.status !== 'live' || !model.phase || !model.board || model.surface !== 'player'
      || !model.ownSeatId || model.dark || model.recovery) return null;
  const kind = model.phase.kind;
  if (ballotPhase(kind) && model.ballot && (model.panel === 'vote' || model.action?.type === 'VOTE')) {
    const input = voteInput(model, opts);
    const frame = {...ballotSheet(input), kind:'ballot'};
    if (input.mode === 'open' && !input.interactive && !input.own && !input.busy) {
      frame.actions = [{id:'waiting', label:'Waiting to vote…', kind:'secondary', icon:'hourglass', enabled:false}];
    }
    return {name:'ballot', key:model.phase.id, input, frame};
  }
  if (model.phase.expired || model.panel === 'settings') return null;
  const office = model.privateArea?.office;
  const offices = {
    captain: seatNumber(model.offices?.captainSeatId),
    officer: seatNumber(model.offices?.officerSeatId),
  };
  const viewer = seatNumber(model.ownSeatId);
  const seats = roster(model).map(person => ({
    ...person,
    note: person.seat === viewer && viewer === offices.captain
      ? 'You are Captain'
      : OFFICE_NOTES[office?.notes?.[decisionSeatId(person.seat)]] ?? null,
  }));
  const navigation = model.privateArea?.navigation;
  const action = office?.type === model.action?.type ? model.action : null;
  const blocked = seats.find(person => person.seat === seatNumber(model.offices?.blockedSeatId));
  let view;
  if (kind === 'OFFICER_APPOINTMENT' && offices.captain) view = viewer === offices.captain ? 'appoint' : 'appointing';
  else if (kind === 'PRE_TURN' && viewer === offices.officer && opts.skippedBlock !== model.phase.id && (office?.targetSeatIds.length || blocked)) view = blocked ? 'blocked' : 'block';
  else if (navigation && (!navigation.confirmation || navigation.next != null) && (navigationPhase(kind) || model.panel === 'navigation')) view = 'navigation';
  if (!view) return null;
  const choices = office?.targetSeatIds.map(seatNumber) ?? [];
  const picked = seatNumber(action?.selected[0]);
  const input = {
    ...common(model, opts), view, seats, offices, choices, chosen: choices.includes(picked) ? picked : null,
    captain: seats.find(person => person.seat === offices.captain) ?? null,
    blocked: blocked ?? null,
    command: {
      enabled: !!office?.enabled, busy: action?.step === 'sending',
      reason: view === 'navigation' && model.refusal?.type === office?.type ? model.refusal?.text : null,
    },
    navigation:view === 'navigation' ? {position: navigation.position, direction: navigation.direction,
      tie:navigation.tieChoice && office?.type === 'CHOOSE_NAV_DIRECTION', confirmation:!!navigation.confirmation, next:navigation.next??null} : null,
  };
  return {name:'office', key:model.phase.id, input, frame:{...officeDecisionsSheet(input), kind:'office'}};
}

export function ballotTitle(model, opts) {
  return opts.status === 'live' && ballotPhase(model.phase?.kind) && model.ballot && model.board
    ? ballotBar(voteInput(model, opts)) : null;
}

export function voteResult(model, opts) {
  if (opts.status !== 'live' || model.dark || model.phase?.kind !== 'VOTE_RESULT'
      || model.phase.expired || !model.lastTally || !model.board || !model.ballot) return null;
  const tally = model.lastTally;
  const candidates = new Set([...model.ballot.eligibleTargets, ...Object.keys(tally.counts)]);
  const input = {...common(model, opts), tally, needed:tally.needed??null, round:model.round,
    roster:roster(model).map(person => ({...person, candidate:candidates.has(decisionSeatId(person.seat))}))};
  return {key:model.phase.id, input, bar:resultBar(input)};
}
