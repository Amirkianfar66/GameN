import {cardSheet} from '../../../../design/phone-ui/components/card/card.mjs';
import {captainConsoleSheet} from '../../../../design/phone-ui/components/captain-console/captain-console.mjs';
import {codeSheet,scanSheet} from '../../../../design/phone-ui/components/hacker/hacker.mjs';
import {panelSheet} from '../../../../design/phone-ui/components/hospital-panel/hospital-panel.mjs';
import {claimSheet,declareSheet,waitSheet} from '../../../../design/phone-ui/components/private-talk/private-talk.mjs';

const CAPTAIN_TYPES = {release:'CAPTAIN_RELEASE', eject:'CAPTAIN_EJECT'};
const CARD_FACTS = {
  Doctor:['Two shared injections','Rescue a player in your room or, from Room A or B, in Hospital'],
  Insider:['Your trio and your own number make the Code'],
  'Blue Disabler':['One Blackout per match','Choose a fixed position while it is dark'],
  'Red Disabler':['One Blackout per match','Choose a fixed position while it is dark'],
  Supplier:['Round 3: supply two players in your room'],
  Engineer:['Once: suppress the opposite room’s navigation this round'],
  Undercover:['Starts with one weapon','Grant Protection to a player in your room'],
  Hacker:['Scan a player in your room','One final Code attempt from Round 2'],
  Alien:['Clone once','Blackhole once while you hold an office'],
};

function seatNumber(id) { return Number(id.slice(5)); }

export function matchPerson(model, seat) {
  const identity = model.identities.find(person => person.seatId === seat);
  return {seat, name:identity?.displayName || `Player ${seatNumber(seat)}`, character:identity?.characterId ?? null};
}

export function talkPair(model) {
  if (!model.talk || !model.board) return null;
  return [model.talk.actorSeatId, model.talk.targetSeatId].map(id => {
    const seat = model.board.seats.find(person => person.seatId === id);
    return {...matchPerson(model, id), health:seat?.health, location:seat?.location ?? null, jailed:seat?.jailed ?? false};
  });
}

function sheet(model, name, input, frame) {
  return {name, key:model.phase.id, input, frame:{...frame, kind:'private-match'}};
}

function cardPart(model, own, common, {cardView, cardHidden, successorArt}) {
  if (!own?.role) return null;
  const {role, resources, abilities, promiseQuota} = own;
  const person = matchPerson(model, model.ownSeatId);
  const lines = resources ? [
    {kind:'weapons', value:String(resources.ordinaryWeapons)},
    {kind:'role-action', value:resources.roleActionSpent?'Used this round':resources.roleActionAvailable?'Available':'Not available now'},
    {kind:'move', value:resources.movementSpent?'Used this round':model.canMove?'Available':'Not available now'},
  ] : [];
  if (abilities?.injectionsRemaining != null) lines.push({kind:'injections',value:String(abilities.injectionsRemaining)});
  if (promiseQuota) lines.push({kind:'promises', value:`Given ${Number(promiseQuota.given)}/1 · Received ${Number(promiseQuota.received)}/1`});
  const input = {...common, view:cardView, hidden:cardHidden, knowledge:own.knowledge ?? null, resources:lines,
    card:{role:role.name, team:role.faction, facts:CARD_FACTS[role.name], character:person.character,
      device:role.device ?? (role.name === 'Engineer' && successorArt ? 'engineer' : null), art:'ok'}};
  return sheet(model, 'card', input, cardSheet(input));
}

function hackerPart(model, own, common, action) {
  if (action.type === 'SCAN') {
    if (action.step === 'targets') return null;
    if (action.step === 'accepted') {
      const result = own?.scanResult;
      const {phase,error,...base} = common;
      const input = result ? {target:matchPerson(model,result.targetSeatId), guess:result.guess, matched:result.matched,
        inCode:result.inCode, blockedRound:result.matched?null:result.blockedThroughRound} : {};
      return sheet(model, 'scan-result', {...base,...input}, scanSheet({step:'result'}));
    }
    const [target, guess = null] = action.selected;
    if (!target || (common.phase !== 'sending' && !own?.scanTargets?.includes(target))) return null;
    const parts = scanSheet({guess, phase:common.phase});
    parts.actions[1].enabled = common.phase === 'sending' || action.canConfirm;
    return sheet(model, 'scan-guess', {...common,target:matchPerson(model,target), guess}, parts);
  }
  if (action.step === 'accepted') {
    const {phase,error,...base} = common;
    return sheet(model, 'code-result', {...base,correct:own?.codeResult ?? null}, codeSheet({step:'result'}));
  }
  const offered = action.choices.map(choice => choice.value);
  const picks = action.selected.filter(seat => offered.includes(seat));
  const step = picks.length === 4 && ['confirm','sending'].includes(action.step) ? 'confirm' : 'pick';
  const people = Array.from({length:model.playerCount}, (_, index) => matchPerson(model, `seat-${index + 1}`));
  const frame = codeSheet({step,count:picks.length,phase:common.phase});
  if (step === 'confirm') frame.actions[1].enabled = common.phase === 'sending' || action.canConfirm;
  return sheet(model, 'code-pick', {...common,people,picks,step,offered}, frame);
}

function patientPart(model, own, common, action) {
  const patient = model.board?.seats.find(seat => seat.seatId === model.ownSeatId);
  if (patient?.location !== 'Hospital' || patient.health === 'Eliminated') return null;
  const targets = action ? action.choices.map(choice => choice.value) : own?.offers?.find(offer => offer.type === 'PANEL_CODE')?.targetSeatIds ?? [];
  const {phase,error,...base} = common;
  const unavailable = model.refusal?.code === 'NO_INJECTION';
  const result = own?.panelRequest?.status ?? (unavailable?'unavailable':own?.panelAttemptSpent?'spent':null);
  if (result || !targets.length) {
    const shown = result ?? (action?.step === 'accepted' ? null : 'unavailable');
    return sheet(model, 'panel-status', {...base,result:shown}, panelSheet({step:'status'}));
  }
  const keys = targets.map(seat => ({seat,number:seatNumber(seat)}));
  const picked = targets.includes(action?.selected[0]) ? action.selected[0] : null;
  return sheet(model, 'panel-keypad', {...common,keys,picked}, panelSheet({picked:picked ? seatNumber(picked) : null,phase}));
}

function captainPart(model, own, common, action) {
  if (!model.canOpenCaptain || !own?.captainCommands) return null;
  const plates = Object.fromEntries(Object.entries(CAPTAIN_TYPES).map(([plate,type]) => {
    const used = own.captainCommands[`${plate}Used`];
    const offered = own.offers?.some(offer => offer.type === type);
    return [plate,{state:used?'used':offered?'available':'unavailable',reason:offered||used?null:'Not available now'}];
  }));
  const view = action?.step !== 'accepted' ? Object.keys(CAPTAIN_TYPES).find(plate => CAPTAIN_TYPES[plate] === action?.type) ?? 'console' : 'console';
  const jailed = (model.board?.seats ?? []).filter(seat => seat.jailed).map(seat => matchPerson(model, seat.seatId).name);
  const input = {...common,view,captain:seatNumber(model.offices.captainSeatId),plates,jailed,
    command:{enabled:!!action?.canConfirm,busy:action?.step === 'sending',reason:model.refusal?.text ?? null}};
  return sheet(model, 'captain-console', input, captainConsoleSheet(input));
}

function talkPart(model, own, common, action) {
  const pair = talkPair(model), kind = model.phase.kind;
  if (!pair || !pair.some(person => person.seat === model.ownSeatId)) return null;
  const [partner, declarer] = pair.map(({seat,name,character}) => ({seat,name,character}));
  const people = {...common,partner,declarer};
  const feedback = own?.hackFeedback;
  const view = declarer.seat === model.ownSeatId?'declarer':'initiator';
  if (kind === 'HACK_RESULT' && ['DECLARED','NO_DECLARATION'].includes(feedback?.status)) {
    return sheet(model,'talk-claim',{...people,view,claim:feedback.declaredSide},claimSheet({...people,view}));
  }
  if (kind !== 'HACK_DECLARE' || feedback?.status !== 'AWAITING_DECLARATION') return null;
  if (view === 'initiator') return sheet(model,'talk-wait',people,waitSheet());
  const sides = own?.declarationSides ?? [];
  if (!sides.length || action?.step === 'accepted') return null;
  const selected = sides.includes(action?.selected[0]) ? action.selected[0] : sides.length === 1 ? sides[0] : null;
  const phase = action?.step === 'sending' ? 'sending':'ready';
  return sheet(model,'talk-declare',{...people,sides,selected,interactive:phase !== 'sending'},declareSheet({selected,phase}));
}

export function privateMatchPart(model, opts) {
  if (opts.status !== 'live' || model.surface !== 'player' || !model.ownSeatId || !model.phase || model.phase.expired || model.recovery || model.action?.retrying) return null;
  const own = model.privateArea, action = model.action;
  const common = {status:opts.status, viewer:seatNumber(model.ownSeatId), versions:model.versions, reducedMotion:opts.reducedMotion,
    interactive:action?.step !== 'sending'};
  const command = {...common,phase:action?.step === 'sending'?'sending':'ready',
    error:model.refusal?.type === action?.type && model.refusal ? {text:model.refusal.text} : null};
  if (action?.type === 'SUBMIT_CODE' || action?.type === 'SCAN' && !model.dark) return hackerPart(model,own,command,action);
  if (model.dark) return null;
  if (model.panel === 'card' && !action) return cardPart(model,own,common,opts);
  if (model.panel === 'hospital' && (!action || action.type === 'PANEL_CODE')) return patientPart(model,own,command,action);
  if (model.panel === 'captain') return captainPart(model,own,common,action);
  if (model.panel === 'board' && (!action || action.type === 'DECLARE_HACK_SIDE')) return talkPart(model,own,common,action);
  return null;
}
