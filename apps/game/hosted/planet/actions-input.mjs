// Actions on a player's phone are Designer's Actions component (design/phone-ui/components/actions): the
// owner's plan of 16 November 2026, release 3. These pure functions map this phone's presentation model to
// the component's parts, to the shell's frames, bars, chips and toasts for Actions' steps (the component's own
// helpers), and the parts' taps to the calls the game already makes. They use only what the model gives this
// viewer, and this phone's own taps: which tile is usable comes from the model's offers, and nothing here works
// out who may act, what an action costs or whether it was accepted. The controller checks the current offer
// before it sends anything.
import {en} from '@mothership/presentation';
import {ACTIONS_DEFAULTS,ACTION_LOOKS,actionsSheet,afterSheet,afterWords,blackoutBar,checkSheet,moveBar,moveChip,movedToast,passSheet,passedToast,registeredToast,targetBar,targetChip,targetListSheet,unknownSheet} from '../../../../design/phone-ui/components/actions/actions.mjs';
import {BOARD_ROOMS,LOCATION_OF,slotsOf} from '../board-v2-drawing/slots-four.mjs';
import {refusalHeld,refusalWords} from './refusal-words.mjs';

/**
 * The commands whose steps are Actions': every tile's but the Hacker's Scan and final Code (the Hacker
 * component's, a later step of this release), and Move, which chooses a position (the Lead's Q1–Q4).
 */
export const ACTIONS_FLOWS=Object.freeze(['RESCUE','PROTECT','SUPPLY','REGISTER_SHOT','REQUEST_HACK','REQUEST_BLACKOUT','ENGINEER_SUPPRESS','ACTIVATE_CLONE','ACTIVATE_SHIP_HACK','ACTIVATE_BLACKHOLE','MOVE']);
/** And the two whose frames or bar alone are Actions': Pass (sheet 27.3) and the Disabler's position (sheet 30). */
const HELD=new Set([...ACTIONS_FLOWS,'PASS_TURN','SELECT_BLACKOUT_SLOT']);
const FLOWS=new Set(ACTIONS_FLOWS);
/**
 * The tiles, in the pack's order (sheet 28): a role's own first, then Move, Private talk and Shoot, which every
 * role has. The model gives the role only under the Card (A7), so a role's own tile is shown when the server
 * offers it; the three every role has are always shown, unavailable unless offered (T3: "Not available now").
 */
const TILES_BY_ROLE=Object.freeze({
 Doctor:['RESCUE'], Insider:[], 'Blue Disabler':['REQUEST_BLACKOUT'], 'Red Disabler':['REQUEST_BLACKOUT'],
 Supplier:['SUPPLY'], Undercover:['PROTECT'], Engineer:['ENGINEER_SUPPRESS'],
 Hacker:['SCAN','SUBMIT_CODE','ACTIVATE_SHIP_HACK'], Alien:['ACTIVATE_CLONE','ACTIVATE_BLACKHOLE'],
});
export const ROLE_TILES=Object.freeze([...new Set(Object.values(TILES_BY_ROLE).flat())]);
const TILE_NOTES=Object.freeze({MOVE:'Once a round', REQUEST_HACK:'Once a match', REQUEST_BLACKOUT:'Once a match',
 SUPPLY:'Round 3 only', ENGINEER_SUPPRESS:'Once a match', PROTECT:'Your room', SCAN:'Your room',
 SUBMIT_CODE:'One attempt', ACTIVATE_CLONE:'Once a match'});
export const EVERY_ROLE_TILES=Object.freeze(['MOVE','REQUEST_HACK','REGISTER_SHOT']);
/** Accepted, these say themselves with the shell's toast and their tile: no After Register until the projection says what follows (L7). */
const TOAST_ONLY=new Set(['ACTIVATE_SHIP_HACK','ACTIVATE_BLACKHOLE']);
/**
 * After Register's lines that Frontend's copy has, by its kinds: en.action.acceptedTarget's headline for Rescue,
 * Protection and a shot, and en.action.acceptedDetail's detail for those and for a private talk, whose headline is
 * the pack's (the Lead, 17 November: Frontend's words where en.ts has them).
 */
const FRONTEND_TITLE=Object.freeze({RESCUE:'rescue',PROTECT:'protect',REGISTER_SHOT:'shot'});
const FRONTEND_DETAIL=Object.freeze({...FRONTEND_TITLE,REQUEST_HACK:'hack'});
/** The board's own order of rooms, for the list's groups after the viewer's own room. */
const LOCATIONS=Object.freeze([...BOARD_ROOMS.map(room=>LOCATION_OF[room])]);
const OFF_BOARD='Off board';

const isSeat=value=>/^seat-[1-9]$/.test(String(value));
const player=model=>model.surface==='player'&&!model.concealed;
export const supportsFoodTaskTile=Object.hasOwn(ACTIONS_DEFAULTS,'foodTask');

export function foodTaskViewReady(model,food) {
 const view=food.view;
 return food.visible&&food.fresh&&!!view&&!view.participantTask&&view.matchId===model.matchId
  &&view.seatId===model.ownSeatId&&view.round===model.round&&view.phaseId===model.phase?.id;
}

/** Navigation into the own-seat Food view. Its controller checks each Food offer separately. */
export function foodTaskTile(model,connected,ready) {
 if(!connected||!player(model)||!model.ownSeatId||!model.food||model.result)return null;
 const enabled=ready&&model.connection==='live'&&model.phase?.trusted===true&&!model.phase.expired&&!model.dark
  &&!model.recovery&&!model.action;
 return {enabled,reason:enabled?null:'Not available now'};
}
/** The room a position is in, as the board's geometry has it ('Room A' for A3), or null. */
export const slotLocation=slot=>{const room=BOARD_ROOMS.find(id=>slotsOf(id,9).some(s=>s.id===slot));return room?LOCATION_OF[room]:null;};
/** Where the viewer stands on the public board ("Room B"), or null off the board. */
export const ownLocation=model=>model.board?.seats?.find(seat=>seat.seatId===model.ownSeatId)?.location??null;
/** Whether the view shows the turn has moved past the viewer since this phone's pass: its phase ended, or another seat is active. */
const turnPassed=(model,flow)=>model.phase?.id!==flow.phase||model.activeSeatId!==model.ownSeatId;
/** Whether the public board has the viewer at the position this phone's move picked (and in its room, when known). */
const movedThere=(model,flow)=>{const seat=model.board?.seats?.find(s=>s.seatId===model.ownSeatId);return !!seat&&!!flow?.slot&&seat.slotId===flow.slot&&(!flow.room||seat.location===flow.room);};
/** A person as the parts take them: the seat, the display name (or "Player n"), the crew character and where the public board has them. */
function person(model,seatId){
 const who=model.identities?.find(identity=>identity.seatId===seatId),seat=model.board?.seats?.find(s=>s.seatId===seatId);
 // "Player" keeps its number on one line, with a no-break space (the Lead's polish, the owner's approval of 18 November).
 return {seat:seatId,name:who?.displayName||`Player\u00a0${String(seatId).slice(5)}`,character:who?.characterId??null,room:seat?.location??null};
}
/** live, stale (reconnecting, or the phase has run out) or concealed, as the room scene's. */
export function actionsStatus(model){
 if(model.concealed)return 'concealed';
 return model.connection==='live'&&!model.phase?.expired?'live':'stale';
}
/** A frame as the shell connection's are: every key the shell reads, the component's own over the defaults, and the body's kind. */
const withKind=(frame,kind)=>({sub:null,back:false,close:true,detent:'auto',actions:[],...frame,kind});

// ── This phone's own pick ────────────────────────────────────────────────
/**
 * What this phone picked in its current action, which the model does not carry (A2: `selected` is empty for a
 * one-person action and for a sending one, and a move's position is only in the controller's draft): the
 * person or the position tapped, Supply's two from the model, a move's room. It is this viewer's own, kept only
 * while the model's action is that command, in this match, for this viewer, and through the "Outcome unknown"
 * that follows its own send (the controller keeps one unsettled command until it settles; A4: the model does not
 * say which). It is dropped once the action ends, when concealed, and for a new viewer or match.
 * A move is held a little longer, within its phase: its toast waits until the public board has the viewer at the
 * position. The controller's accepted step exists only when the receipt comes before the next view, and lasts one
 * revision (A5), so the view that moves the viewer can come after it, or instead of it. A pass likewise: its toast
 * waits for the view that shows the turn has moved past the viewer. A pass ends its turn's phase, and the controller
 * clears an in-flight send at a phase change, so that view can come after the accepted step, or instead of it.
 *   stage: choosing (targets, slots), checking (confirm), sent (sending), accepted, unknown, retry (sending again),
 *   moved (a move the board now shows), passed (a pass the view now shows; `seen`, the phase it was first shown in),
 *   refused (R2 with A3: this phone's own Register, refused; `refusal`, the model's words, and `refusedAt`, the view's
 *   revision: held while those last, in the action's phase and before it runs out)
 */
export function actionsFlow(flow,model){
 if(!player(model)||!model.ownSeatId)return null;
 const mine=!!flow&&flow.match===model.matchId&&flow.viewer===model.ownSeatId,action=model.action,phase=model.phase?.id??null;
 if(!action){
  if(model.recovery&&mine&&['sent','retry','unknown'].includes(flow.stage))return {...flow,stage:'unknown'};
  // This phone's move, once its send has settled: said when the board has the viewer there; an accepted one waits for that view.
  if(mine&&flow.type==='MOVE'&&flow.phase===phase){
   if(['sent','accepted','moved'].includes(flow.stage)&&movedThere(model,flow))return {...flow,stage:'moved'};
   if(flow.stage==='accepted')return flow;
  }
  // This phone's pass, once its send has settled: said when the view shows the turn has moved past the viewer, kept
  // through that view's phase; an accepted one waits for that view.
  if(mine&&flow.type==='PASS_TURN'){
   if(flow.stage==='passed')return flow.seen===phase?flow:null;
   if(['sent','accepted'].includes(flow.stage)&&turnPassed(model,flow))return {...flow,stage:'passed',seen:phase};
   if(flow.stage==='accepted'&&flow.phase===phase)return flow;
  }
  // This phone's own Register, refused (R2 with A3, the Lead's approval of 18 November): the check is held open with
  // the model's words, verbatim, and Register off, as the controller has dropped the choice. The words hold for the
  // view they came in (refusalHeld: a re-read of it clears the controller's message, and keeps them); they go with
  // the next view, other words, a connection not live, the next tap and the phase.
  if(mine&&FLOWS.has(flow.type)&&flow.phase===phase&&!model.phase?.expired){
   if(flow.stage==='refused'&&refusalHeld(model,flow.refusal,flow.refusedAt))return flow;
   const words=flow.stage==='sent'?refusalWords(model,flow.type):null;
   if(words)return {...flow,stage:'refused',refusal:words,refusedAt:model.revision??null};
  }
  return null;
 }
 if(!HELD.has(action.type))return null;
 const same=mine&&flow.type===action.type&&flow.phase===phase;
 const base=same?flow:{match:model.matchId,viewer:model.ownSeatId,type:action.type,phase,seats:[],slot:null,room:null,stage:'choosing'};
 const stage=action.step==='sending'?(['unknown','retry'].includes(base.stage)?'retry':'sent'):action.step==='accepted'?(action.type==='MOVE'&&movedThere(model,base)?'moved':'accepted'):action.step==='confirm'?'checking':'choosing';
 const seats=action.selected.filter(isSeat),room=action.type==='MOVE'?action.selected.find(value=>!isSeat(value))??base.room:base.room;
 return {...base,stage,seats:seats.length?seats:base.seats,room};
}
/** The flow after a tap of a person or a position, held before the controller's choose, whose redraw then shows it. */
export function holdActionsPick(flow,model,{seat=null,slot=null}={}){
 const base=actionsFlow(flow,model);
 if(!base)return flow;
 return {...base,...(seat?{seats:[seat]}:{}),...(slot?{slot}:{})};
}

// ── The tiles (sheet 28) ─────────────────────────────────────────────────
/**
 * Every tile the viewer's phone shows, from the model's offers under Actions only. A tile is available while the
 * server offers it; the action being chosen is selected, then sending, then registered while the controller
 * holds it accepted (one revision, A5); otherwise unavailable, with no reason (B1: the server gives none, so the
 * component says "Not available now"). No note, badge or spent state: the model gives none under Actions (A7).
 */
export function actionsTiles(model){
 const offered=new Set((model.privateArea?.offers??[]).map(offer=>offer.type)),action=model.action;
 const context=model.privateArea?.actionContext;
 const state=type=>{
  if(action?.type===type){
   if(['targets','slots','confirm'].includes(action.step))return 'selected';
   if(action.step==='sending')return 'sending';
   if(action.step==='accepted')return 'registered';
  }
  if(offered.has(type))return 'available';
  if(type==='MOVE'&&context?.movementSpent||type==='REQUEST_HACK'&&context?.standardHackSpent)return 'spent';
  return 'unavailable';
 };
 const roleTiles=context ? TILES_BY_ROLE[context.role]??[] : ROLE_TILES.filter(type=>offered.has(type)||action?.type===type);
 return [...roleTiles,...EVERY_ROLE_TILES].map(type=>{
  const tileState=state(type),injections=type==='RESCUE'?context?.injectionsRemaining:null;
  return {type,state:tileState,
   note:context ? (injections==null ? TILE_NOTES[type]??null : `${injections} injection${injections===1?'':'s'}`) : null,
   reason:tileState==='spent'?'Used':null,badge:injections??null};
 });
}

// ── The shell's frames, bars, chips and toasts for Actions' steps ─────────
// Each returns `undefined` when the step is not Actions' (the shell connection keeps its own), and `null` when
// Actions' step has none of it.

/**
 * The type "Outcome unknown" can name: this phone's own send, when it is one of the component's commands; Pass and
 * the Disabler's position too (actions-0.2.3, A13), a position named only when this phone tapped it.
 */
function unknownType(flow,model){
 if(model.recovery?.type)return model.recovery.type;
 if(!flow||!['unknown','retry'].includes(flow.stage)||!Object.hasOwn(ACTION_LOOKS,flow.type)||flow.type==='PANEL_CODE')return null;
 return POSITIONED.has(flow.type)&&!flow.slot?null:flow.type;
}
/** The tiles' frame: "Actions" and the viewer's room. The role is not in the model under Actions (A7). */
const tilesFrame=model=>withKind(actionsSheet({role:model.privateArea?.actionContext?.role??null,room:ownLocation(model)}),'actions');

/**
 * The docked sheet's frame for Actions' steps: the tiles; the list; the check (and while it sends); After
 * Register; "Outcome unknown" (any command's: the model's recovery names none, A4); Pass's. While a move or a
 * person is chosen on the scene or the board, no sheet (the target bar). `listOpen`: the board's List is showing.
 */
export function actionsFrame(model,{listOpen=false,flow=null}={}){
 if(!player(model))return undefined;
 if(model.recovery){
  // The buttons' allowance is the model's (actions-0.2.3, A14): the controller refuses the rest.
  const r=model.recovery;
  return withKind(unknownSheet({type:unknownType(flow,model),busy:r.status==='checking'?'check':null,canRetry:!!r.canRetry,canCheck:!!r.canCheck}),'action-unknown');
 }
 const action=model.action;
 if(action){
  if(action.step==='sending'&&action.retrying&&['SCAN','SUBMIT_CODE','PANEL_CODE'].includes(action.type))return withKind(unknownSheet({type:action.type,busy:'retry'}),'action-unknown');
  if(action.type==='PASS_TURN'){
   if(action.step==='accepted')return null;
   return withKind(passSheet({next:null,busy:action.step==='sending',canPass:!!action.canConfirm}),'pass');
  }
  // Retrying "the same" from "Outcome unknown": the sheet stays, its Retry busy.
  if(action.step==='sending'&&flow?.stage==='retry'&&flow.type===action.type)return withKind(unknownSheet({type:unknownType(flow,model),busy:'retry'}),'action-unknown');
  // The Disabler's position: the bar alone, while choosing and while it sends (sheet 30).
  if(action.type==='SELECT_BLACKOUT_SLOT')return ['slots','sending','accepted'].includes(action.step)?null:undefined;
  if(!FLOWS.has(action.type))return undefined;
  if(['targets','slots'].includes(action.step))return listOpen&&action.type!=='MOVE'?withKind(targetListSheet({type:action.type}),'action-list'):null;
  if(['confirm','sending'].includes(action.step))return withKind(checkSheet({type:action.type,phase:action.step==='sending'?'sending':'ready',canRegister:action.canConfirm}),'action-check');
  if(action.step==='accepted'){
   // A move happens at once: no After Register, its toast says it (Q2).
   if(action.type==='MOVE')return null;
   if(TOAST_ONLY.has(action.type))return model.panel==='actions'?tilesFrame(model):null;
   return withKind(afterSheet({type:action.type}),'action-after');
  }
  return undefined;
 }
 // This phone's own Register, refused (R2 with A3): its check, held open with Register off.
 if(flow?.stage==='refused'&&FLOWS.has(flow.type))return withKind(checkSheet({type:flow.type,phase:'ready',canRegister:false}),'action-check');
 // Once the server has the Disabler's position: the bar says it over the dark room, with no sheet (sheet 30).
 if(model.dark&&model.panel==='actions'&&model.privateArea?.blackoutTargeting?.selectedSlotId)return null;
 if(model.panel==='actions'&&!model.dark&&!model.phase?.expired)return tilesFrame(model);
 return undefined;
}

/**
 * The target bar while this viewer chooses: a person ("Rescue · Choose a player", Supply's second, on the board
 * "every room"), a move's position (moveBar: the viewer's room, whether the offer has a position here and in
 * another room, from the model's moveRooms), or the Disabler's position, then "Position A3 fixed" once the server
 * has it (blackoutBar, from the view's blackoutTargeting).
 */
export function actionsTarget(model,{view='room'}={}){
 if(!player(model))return undefined;
 const action=model.action,where=view==='board'?'board':'room',targeting=model.privateArea?.blackoutTargeting??null;
 if(action?.type==='SELECT_BLACKOUT_SLOT'){
  if(!['slots','sending','accepted'].includes(action.step)||!targeting?.boundRoom)return undefined;
  return blackoutBar({room:targeting.boundRoom});
 }
 if(!action){
  if(model.dark&&model.panel==='actions'&&targeting?.selectedSlotId&&targeting.boundRoom)return blackoutBar({room:targeting.boundRoom,fixed:targeting.selectedSlotId});
  return undefined;
 }
 if(!FLOWS.has(action.type))return undefined;
 if(action.type==='MOVE'){
  if(!['targets','slots'].includes(action.step))return null;
  const own=ownLocation(model),rooms=model.moveRooms??[];
  // Off the board there is no room of the viewer's to name: the board's words.
  return moveBar({where:own?where:'board',room:own,here:!!own&&rooms.includes(own),elsewhere:rooms.some(room=>room!==own),picked:null});
 }
 if(action.step!=='targets'||!action.choices.some(choice=>isSeat(choice.value)))return null;
 return targetBar({type:action.type,where,picked:action.selected.filter(isSeat)});
}

/**
 * The floating chip while choosing: in the room, "Other rooms · n" when people the offer reaches stand elsewhere
 * on the public board, or a move's "Other rooms on the Board"; on the board, the List (a move has none).
 */
export function actionsChip(model,{view='room',room=null}={}){
 if(!player(model))return undefined;
 const action=model.action;
 if(action?.type==='SELECT_BLACKOUT_SLOT')return null;
 if(!action||!FLOWS.has(action.type))return undefined;
 if(action.type==='MOVE'){
  if(!['targets','slots'].includes(action.step)||view==='board')return null;
  const own=ownLocation(model);
  return moveChip({elsewhere:(model.moveRooms??[]).some(name=>name!==own)});
 }
 if(action.step!=='targets')return null;
 const seats=action.choices.map(choice=>choice.value).filter(isSeat);
 if(!seats.length)return null;
 if(view==='board')return targetChip({kind:'list'});
 const here=LOCATION_OF[room]??null;
 const elsewhere=seats.filter(id=>{const seat=model.board?.seats?.find(s=>s.seatId===id);return !!seat?.location&&seat.location!==here;}).length;
 return elsewhere?targetChip({kind:'other-rooms',count:elsewhere}):null;
}

/**
 * The shell's toast once the server accepts: "Turn passed" (27.3), "Moved to A3" (Q2, with this phone's own
 * position) and, for Hack Ship and Blackhole, which have no After Register (L7), "Hack Spaceship registered". Its
 * id is the command type and the phase (A4: the model gives no command id), so it shows once.
 */
export function actionsToast(model,{flow=null}={}){
 if(!player(model))return undefined;
 const action=model.action,phase=model.phase?.id??'';
 // A move: "Moved to B5" with, or after, the view that has the viewer there (Q2; the Lead, 17 November), never before it.
 if(flow?.type==='MOVE'&&flow.stage==='moved'&&flow.slot&&(!action||action.type==='MOVE'))return movedToast({slot:flow.slot,id:`MOVE:${phase}:${flow.slot}`});
 // A pass: "Turn passed" with, or after, the view that shows the turn has moved past the viewer (the Lead, 17
 // November), once: its id is the pass's own phase.
 if(flow?.type==='PASS_TURN'&&flow.stage==='passed'&&(!action||action.type==='PASS_TURN'))return passedToast({id:`pass:${flow.phase}`});
 if(action?.step!=='accepted'||!HELD.has(action.type))return undefined;
 if(action.type==='PASS_TURN'||action.type==='MOVE')return null;
 if(TOAST_ONLY.has(action.type))return registeredToast({type:action.type,id:`${action.type}:${phase}`});
 return null;
}

// ── The part in the sheet's body ─────────────────────────────────────────
/** The check's facts: the game's own words after its confirmation's question (planetConfirmation), until Frontend's (B7). */
export function confirmationFacts(text){
 const at=typeof text==='string'?text.indexOf('? '):-1;
 const rest=at===-1?'':text.slice(at+2).trim();
 return rest?[rest]:[];
}
/** The list's people (sheet 29): everyone the offer reaches, by room as the public board has them, the viewer's room first. */
export function actionsListGroups(model){
 const own=ownLocation(model),groups=new Map();
 for(const value of model.action?.choices?.map(choice=>choice.value).filter(isSeat)??[]){
  const seat=model.board?.seats?.find(s=>s.seatId===value),room=seat?.location??OFF_BOARD,who=person(model,value);
  if(!groups.has(room))groups.set(room,[]);
  groups.get(room).push({seat:value,name:who.name,character:who.character,health:seat?.health??null,you:value===model.ownSeatId});
 }
 const order=room=>room===own?-1:room===OFF_BOARD?LOCATIONS.length:LOCATIONS.indexOf(room);
 return [...groups].sort(([a],[b])=>order(a)-order(b)).map(([room,people])=>({room,people}));
}
/** The check's person or people (one, or Supply's two), from this phone's pick: the model has none for one person (A2). */
function flowTargets(model,flow,type){
 if(!ACTION_LOOKS[type]?.people)return [];
 return (flow?.type===type?flow.seats:[]).slice(0,ACTION_LOOKS[type].people).map(seat=>person(model,seat));
}
/** The commands that take a position, not a person: Move's check, and both in "Outcome unknown" (A13). */
const POSITIONED=new Set(['MOVE','SELECT_BLACKOUT_SLOT']);
const flowPosition=(flow,type)=>POSITIONED.has(type)&&flow?.type===type&&flow.slot?{slot:flow.slot,room:flow.room??slotLocation(flow.slot)}:null;
const seatOrder=seat=>Number(String(seat).slice(5));
/**
 * After Register's input (the Lead, 17 November): the handoff's table, with Frontend's copy where it has the line
 * (en.action.acceptedTarget and acceptedDetail; en.action.compound.supplyAccepted and supplyDetail), and the
 * component's afterWords() for the rest and for every time line, from the round the server reports. The accepted
 * action names no one (A2), so who was picked is this phone's own pick: the display name, or "yourself"; without
 * it, Frontend's acceptedAfterReload and no time line (L6). The Engineer's result uses the confirmed private
 * capture only, and the neutral registration state while that result is pending.
 */
function afterInput(model,flow){
 const type=model.action.type,self=model.ownSeatId??null,wanted=ACTION_LOOKS[type]?.people??0;
 const registered='Registered. Waiting for the game to confirm.';
 if(type==='ENGINEER_SUPPRESS'){
  const capture=model.privateArea?.engineerCapture;
  if(!capture)return {type,kind:'registered',title:registered,detail:null,people:null,steps:[]};
  const words=afterWords({type,round:capture.round,viewer:self,capture:{count:capture.seatIds.length}});
  return {type,...words,people:capture.seatIds.map(seat=>person(model,seat))};
 }
 const picked=flow?.type===type?flow.seats.slice(0,wanted):[];
 const known=picked.length===wanted;
 const words=afterWords({type,round:known&&Number.isSafeInteger(model.round)?model.round:null,targets:known?picked.map(seat=>person(model,seat)):[],viewer:self});
 const who=seat=>seat===self?en.action.who(seatOrder(seat),true):person(model,seat).name;
 let {title,detail}=words;
 if(Object.hasOwn(FRONTEND_TITLE,type))title=known?en.action.acceptedTarget[FRONTEND_TITLE[type]](who(picked[0])):null;
 if(Object.hasOwn(FRONTEND_DETAIL,type))detail=en.action.acceptedDetail[FRONTEND_DETAIL[type]];
 if(type==='SUPPLY'){
  const [first,second]=[...picked].sort((a,b)=>seatOrder(a)-seatOrder(b));
  title=known?en.action.compound.supplyAccepted(who(first),who(second)):null;
  detail=en.action.compound.supplyDetail;
 }
 return {type,kind:words.kind,title:title??registered,detail,people:null,steps:words.steps};
}

/**
 * The part the sheet's body holds for Actions' frame, or null: its name (tiles, list, check, after, unknown or
 * pass), its key (a new key is a new part) and its input, every key of which is the model's or this phone's own
 * pick. While its command sends, the check is given its status only: it keeps the person and the facts it showed.
 */
export function actionsPart(model,{frame=null,flow=null,reducedMotion=false,foodTask=null}={}){
 if(!frame?.kind||model.surface!=='player')return null;
 const common={viewer:model.ownSeatId??null,status:actionsStatus(model),interactive:true,reducedMotion:!!reducedMotion,versions:model.versions??null};
 const action=model.action;
 switch(frame.kind){
  case 'actions':return {name:'tiles',key:'tiles',input:{...common,turn:!model.dark&&!!model.ownSeatId&&model.activeSeatId===model.ownSeatId?'own':'other',round:Number.isSafeInteger(model.round)?model.round:null,tiles:actionsTiles(model),note:null,...(supportsFoodTaskTile?{foodTask}:{})}};
  case 'action-list':return action?{name:'list',key:`list:${action.type}`,input:{...common,type:action.type,groups:actionsListGroups(model),picked:action.selected.filter(isSeat)}}:null;
  case 'action-check':{
   // A refused Register (R2 with A3): the check as it showed, kept by its key as while it sent, with the model's words.
   if(!action)return flow?.stage==='refused'&&FLOWS.has(flow.type)?{name:'check',key:`check:${flow.type}`,input:{...common,error:{text:flow.refusal}}}:null;
   if(action.step==='sending')return {name:'check',key:`check:${action.type}`,input:common};
   const position=flowPosition(flow,action.type);
   // A move's check names its position; without this phone's own tap there is none to name, and it draws nothing.
   const type=action.type==='MOVE'&&!position?null:action.type;
   return {name:'check',key:`check:${action.type}`,input:{...common,type,targets:type?flowTargets(model,flow,type):[],position,facts:type?confirmationFacts(action.confirmation):[],error:null}};
  }
  case 'action-after':return action?{name:'after',key:`after:${action.type}`,input:{...common,...afterInput(model,flow)}}:null;
  case 'action-unknown':{
   const type=action?.retrying?action.type:unknownType(flow,model);
   const target=model.recovery?.targetSeatId??(action?.type==='SCAN'&&action.retrying?action.selected[0]:null);
   return {name:'unknown',key:'unknown',input:{...common,type,targets:target?[person(model,target)]:type?flowTargets(model,flow,type):[],position:type?flowPosition(flow,type):null}};
  }
  case 'pass':return {name:'pass',key:'pass',input:{...common,note:null}};
  default:return null;
 }
}

/** The refusal's words Actions' held check shows (R2), or null: the game's status line hides while they show. */
export const actionsRefusal=flow=>flow?.stage==='refused'?flow.refusal:null;

/**
 * What the screen-reader facts' current step and checkpoint say at Actions' After Register (A16; the Lead's option 1,
 * 17 November): the part's headline, as drawn, so a screen reader hears what the phone shows, not the model's generic
 * "Registered. Resolution is pending.". Null at any other frame, where the game's own words stay.
 */
export function actionsHeard(model,{frame=null,flow=null}={}){
 return frame?.kind==='action-after'?actionsPart(model,{frame,flow})?.input.title??null:null;
}

// ── The taps ─────────────────────────────────────────────────────────────
/**
 * The parts' callbacks and every tap that chooses, each to the call the game already makes. `model` reads the
 * current model; `hold` keeps this phone's pick before the controller's choose. The controller asks for a move's
 * room and then its position, so one tap of a position replays both (the plan's answer a); a position in a room
 * other than the one chosen starts the move again from the rooms. The Disabler's position is fixed with one tap,
 * as sheet 30 draws it: choose, then confirm, which checks the offer before it sends.
 */
export function actionsHandlers({model,begin,choose,confirm,dismiss,openPanel,hold,openFoodTask=null,foodTaskFor=()=>null,focusReturn=null,live=()=>true}){
 const when=run=>(...args)=>{if(live())run(...args);};
 const pick=value=>{
  const action=model().action;
  if(action?.type==='MOVE'&&slotLocation(value)){
   hold({slot:value});
   if(action.step==='slots'&&!action.choices.some(choice=>choice.value===value))begin('MOVE');
   if(model().action?.type==='MOVE'&&model().action.step==='targets')choose(slotLocation(value));
   choose(value);
   return;
  }
  if(action?.type==='SELECT_BLACKOUT_SLOT'&&action.step==='slots'){hold({slot:value});choose(value);void confirm();return;}
  if(isSeat(value))hold({seat:value});
  choose(value);
 };
 return {
  // Move opens on the viewer's own room's positions (sheet 20, Q3), and ends with no sheet (Q2): it is begun
  // from the board, not from inside Actions. Every other tile begins its action from the tiles.
  onTile:when(type=>{
   if(type!=='MOVE'){begin(type);return;}
   dismiss();begin('MOVE');
   const action=model().action,own=ownLocation(model());
   if(action?.type!=='MOVE'){openPanel('actions');return;}
   if(action.step==='targets'&&action.choices.some(choice=>choice.value===own))choose(own);
  }),
  onFoodTask:when(()=>{const current=model();if(current.panel==='actions'&&foodTaskFor(current)?.enabled)openFoodTask?.();}),
  onPick:when(seat=>pick(String(seat))),
  onFocusReturn:when(detail=>focusReturn?.(detail)),
  choose:when(value=>pick(String(value))),
 };
}

/**
 * What Cancel does. On the target bar: back to the tiles. The Disabler's fixed bar has no Cancel (actions-0.2.4, the
 * owner's approval). In the check: a move returns to choosing with nothing picked (Q1); anything else, and a refused
 * Register's held check (R2), to the tiles. While the command sends, Cancel only closes the check (L5): it recalls
 * nothing.
 *   'tiles': openPanel('actions'); 'restart': the move's tile again; null: not Actions' (the caller closes).
 */
export function actionsCancel(model,{where='target',flow=null}={}){
 const action=model.action;
 if(!action)return where==='check'&&flow?.stage==='refused'?'tiles':null;
 if(!HELD.has(action.type)||action.type==='PASS_TURN')return null;
 if(where==='check'&&action.type==='MOVE'&&action.step==='confirm')return 'restart';
 return 'tiles';
}
