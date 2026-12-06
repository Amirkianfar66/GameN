import {CrewDisplayNameSchema,IdentifierSchema,PlanetServiceRequestSchema,PlanetSessionSnapshotSchema,PlanetRecoveryResultSchema,TimestampSchema,FOOD_TASK_TRANSPORT,PlanetFoodStreamFrameSchema,PlanetFoodClockResponseSchema,foodTaskRevisionBody,planetTimedReadingDurations,PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION} from '@mothership/contracts';
import type {PlanetServiceRequest,PlanetSessionSnapshot,PlanetFoodStreamScope,PlanetFoodStreamFrame,PlanetFoodTransportRequest,PlanetPhaseWaitRequest} from '@mothership/contracts';
import type {PlayerPorts,UnresolvedCommandStore} from '../ports.js';
import {createServerClock} from '../clock/server-clock.js';
import type {ClockReading} from '../clock/server-clock.js';
import {planetSupportsAssets,planetHasFood} from '@mothership/presentation';
import {readPlanetFood,readPlanetView} from './transport.js';
import type {PlanetTransport,PlanetSnapshot} from './transport.js';
import type {FoodTaskTransport} from './food.js';
import {createPlanetMatchObserver} from './match-delivery.js';
import type {PlanetMatchDelivery} from './match-delivery.js';

export type PlanetPhaseWaitOutcome='changed'|'unchanged'|'unsupported'|'denied'|null;

export interface PlanetServiceConnection {
 readonly mode:'authenticated'|'synthetic';
 currentUid():string|null;
 signIn():Promise<string>;
 /** Integration supplies the authenticated planetApi request; no UID is accepted in its body. */
 request(request:PlanetServiceRequest,signal?:AbortSignal):Promise<unknown>;
 /** Whole-match authority routing and push. Historical Firebase matches keep their existing readers. */
 matchDelivery?:PlanetMatchDelivery;
 /** Independent hint lane. Only a subsequent ordinary read can replace a view. */
 phaseWait?(request:PlanetPhaseWaitRequest,signal:AbortSignal):Promise<PlanetPhaseWaitOutcome>;
 /** Optional read-only delivery. The verified snapshot delegates when it can be used. */
 foodDelivery?:{
  watch(request:Extract<PlanetFoodTransportRequest,{operation:'foodWatch'}>,signal:AbortSignal,receive:(frame:unknown)=>void,keepalive:()=>void):Promise<unknown>;
  clock(request:Extract<PlanetFoodTransportRequest,{operation:'foodClock'}>,signal:AbortSignal):Promise<unknown>;
 };
 dispose?():Promise<void>;
}
type SessionAction=Exclude<PlanetServiceRequest,{operation:'read'|'command'|'receipt'|'foodCommand'|'foodReceipt'|'foodHeartbeat'}>;
const timedReading=(flow:PlanetSessionSnapshot['setupFlowVersion'])=>planetTimedReadingDurations(flow)!==null;
export type PlanetSessionAction=SessionAction extends infer R ? R extends {requestId:string} ? Omit<R,'requestId'> : R : never;
export interface PlanetSessionModel {
 readonly mode:PlanetServiceConnection['mode'];readonly connection:'connecting'|'live'|'stale'|'error';readonly message:string|null;
 readonly matchId:string|null;readonly roomCode:string|null;readonly status:PlanetSessionSnapshot['status']|null;
 readonly matchViewKind:NonNullable<PlanetSessionSnapshot['publicView']>['phase']['kind']|null;
 readonly versions:PlanetSessionSnapshot['versions']|null;
 readonly isHost:boolean;readonly selfSeatId:PlanetSessionSnapshot['selfSeatId'];readonly playerCount:7|8|9|null;
 readonly members:PlanetSessionSnapshot['members'];readonly pendingAdmissions:PlanetSessionSnapshot['pendingAdmissions'];
 /** Admitted setup metadata and the existing synchronized display clock; neither grants start authority. */
 readonly setup:PlanetSessionSnapshot['setup'];readonly setupFlowVersion:NonNullable<PlanetSessionSnapshot['setupFlowVersion']>|null;readonly setupClock:ClockReading;
 readonly remainingMs:number|null;readonly choosingClosed:boolean;readonly canChoose:boolean;readonly canReady:boolean;readonly canReturnToLobby:boolean;readonly busy:boolean;readonly uncertain:boolean;
 readonly ownRole:PlanetSessionSnapshot['privateRole'];readonly recoveryCode:string|null;
 readonly ownRoleFilm:NonNullable<PlanetSessionSnapshot['privateRoleFilm']>|null;readonly roleFilmWindowConfirmed:boolean;
 /** A registered request is context for waiting, never evidence of admission. */
 readonly pendingAdmission:Readonly<{kind:'player'|'display';roomCode:string;status:NonNullable<PlanetSessionSnapshot['admission']>['status']|null}>|null;
}
export interface PlanetSessionController {
 start(matchId?:string):Promise<void>;
 subscribe(listener:(model:PlanetSessionModel)=>void):()=>void;
 getModel():PlanetSessionModel;
 operate(action:PlanetSessionAction):Promise<void>;
 retry():Promise<void>;
 reconnectEntry(matchId?:string):Promise<void>;
 refresh():Promise<void>;
 returnToLobby():boolean;
 revealRole(open:boolean):void;
 setVisible(visible:boolean):void;
 gameTransport(surface:'player'|'display'):PlanetTransport;
 foodTransport():FoodTaskTransport;
 dispose():void;
}
interface Answer {ok:boolean;serverTimeMs:number;result:unknown;code:string|null}
export function readPlanetServiceAnswer(value:unknown):Answer|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const r=value as Record<string,unknown>;
 if(typeof r.ok!=='boolean'||!TimestampSchema.safeParse(r.serverTimeMs).success)return null;
 if(r.ok){if(Object.keys(r).sort().join(',')!=='ok,result,serverTimeMs')return null;return {ok:true,serverTimeMs:r.serverTimeMs as number,result:r.result,code:null};}
 if(!r.error||typeof r.error!=='object'||Array.isArray(r.error)||Object.keys(r.error).join(',')!=='code')return null;
 const code=(r.error as Record<string,unknown>).code;
 const codes=['UNAUTHENTICATED','FORBIDDEN','INVALID_REQUEST','NOT_FOUND','NOT_ALLOWED','REQUEST_ID_CONFLICT','COMMAND_ID_CONFLICT','UNAVAILABLE','RATE_LIMITED'];
 return typeof code==='string'&&codes.includes(code)?{ok:false,serverTimeMs:r.serverTimeMs as number,result:null,code}:null;
}

const FRESHNESS_WAIT_MS=8_000;
const PHASE_WAIT_SERVER_MS=20_000;
const PHASE_WAIT_LIFETIME_MS=26_000;
const PHASE_WAIT_BACKOFF_MAX_MS=8_000;
const FOOD_WATCH_LIFETIME_MS=45_000+FRESHNESS_WAIT_MS;
const FOOD_WATCH_SILENCE_MS=3_000;
const isAuthorizationFailure=(answer:Answer|null)=>answer?.code==='FORBIDDEN'||answer?.code==='UNAUTHENTICATED';
type FoodSnapshotFrame=Extract<PlanetFoodStreamFrame,{kind:'snapshot'}>;
type FoodWatch={
 controller:AbortController;timer:unknown;epoch:string|null;sequence:number;
 silenceTimer:unknown;silenceDeadline:number|null;
 calibrated:boolean;pending:FoodSnapshotFrame|null;
};
const sameFoodScope=(a:PlanetFoodStreamScope,b:PlanetFoodStreamScope)=>
 a.version===b.version&&a.matchId===b.matchId&&a.phaseId===b.phaseId&&a.foodStepId===b.foodStepId;
function compatibleRevision<T extends {viewRevision:number;round:number}>(previous:T|null|undefined,current:T|null|undefined,
 body:(value:T)=>unknown=value=>value):boolean{
 if(!previous)return true;
 if(!current||current.round<previous.round||current.viewRevision<previous.viewRevision)return false;
 return current.viewRevision!==previous.viewRevision||JSON.stringify(body(previous))===JSON.stringify(body(current));
}

/** HTTP snapshots are server-confirmed reads. They are not Firestore cache documents. */
export function createPlanetSession(connection:PlanetServiceConnection,ports:PlayerPorts,stores:{resume:UnresolvedCommandStore;requests:UnresolvedCommandStore;rolePrivacy?:UnresolvedCommandStore}, projection?:'match-screens-1'):PlanetSessionController {
 const clock=createServerClock(ports.clock),listeners=new Set<(value:PlanetSessionModel)=>void>();
 const presenceClock=createServerClock(ports.clock);
 const feeds=new Set<{surface:'player'|'display';seatId:PlanetSessionSnapshot['selfSeatId'];snapshot(value:PlanetSnapshot):void;error(kind?:'network'|'authorization'):void}>();
 let knownRole:{role:string;faction:string}|null=null;
 let recoveredSeat:PlanetSessionSnapshot['selfSeatId']=null;
 let snapshot:PlanetSessionSnapshot|null=null,matchId:string|null=null,uid:string|null=null,visible=true,disposed=false,fresh=false,revealed=false;
 let join:{matchId:string;kind:'player'|'display';roomCode:string;requestId:string}|null=null;
 let busy=false,uncertain=false,pending:PlanetServiceRequest|null=null,code:string|null=null,message:string|null=null,connectionState:PlanetSessionModel['connection']='connecting';
 let poll:unknown=null,ticker:unknown=null,refreshing:Promise<void>|null=null,generation=0,started=false;
 type ReadScope={uid:string|null;matchId:string;generation:number};
 type TurnScope=ReadScope&{seatId:PlanetSessionSnapshot['selfSeatId'];phaseId:string};
 type PhaseWaitState={scope:TurnScope;nextAt:number;failures:number;awaitingPoll:boolean};
 type PhaseWaitFlight={state:PhaseWaitState;controller:AbortController;timer:unknown;startedAt:number};
 let phaseWaitFlight:PhaseWaitFlight|null=null,phaseWaitState:PhaseWaitState|null=null,phaseWaitUnsupported=false;
 let deadlineTurn:TurnScope|null=null,turnReadQueued:TurnScope|null=null;
 type ChoosingEnd=ReadScope&{seatId:string;setupId:string;endsAt:number;pending:boolean};
 let choosingEnd:ChoosingEnd|null=null;
 let refreshQueued:ReadScope|null=null,snapshotServerTimeMs:number|null=null,lastFoodReadAt=-Infinity,heartbeat:unknown=null,heartbeating=false;
 let foodScope:PlanetFoodStreamScope|null=null,foodWatch:FoodWatch|null=null,foodReconnect:unknown=null;
 let foodStreamUsed=false,foodStreamDenied=false;
 let foodPresenceAbort:AbortController|null=null;
 const foodReceiptFlights=new Map<string,{controller:AbortController;promise:Promise<unknown>;timer:unknown}>();
 // A local timeout ends waiting, not the underlying network request. Retain its
 // actual lifetime and original clock window until the adapter settles it.
 let readFlight:(ReadScope&{promise:Promise<unknown>;startedAt:number;receivedAt:number})|null=null;
 let roleReadingContext:string|null=null,explicitRoleConceal=false;
 const readingContext=(s:PlanetSessionSnapshot)=>s.status==='reading'&&s.setup&&s.selfSeatId&&uid?JSON.stringify([uid,s.matchId,s.setup.id,s.selfSeatId]):null;
 function readRolePrivacy(context:string):boolean {
  if(!stores.rolePrivacy)return false;
  try{const raw=stores.rolePrivacy.load();if(raw===null)return false;const value:unknown=JSON.parse(raw);if(!Array.isArray(value)||value.length!==4||value.some(x=>typeof x!=='string'||x.length===0||x.length>256)||!/^seat-[1-9]$/.test(value[3]))return true;if(JSON.stringify(value)===context)return true;stores.rolePrivacy.clear();return false;}catch{return true;}
 }
 const timeouts=new Set<unknown>();
 const bounded=<T>(run:()=>Promise<T>):Promise<T|null>=>new Promise(resolve=>{
  let done=false;const finish=(value:T|null)=>{if(done)return;done=true;ports.scheduler.clearTimeout(handle);timeouts.delete(handle);resolve(value);};
  const handle=ports.scheduler.setTimeout(()=>finish(null),FRESHNESS_WAIT_MS);timeouts.add(handle);Promise.resolve().then(run).then(finish,()=>finish(null));
 });
 const auth=()=>uid!==null&&connection.currentUid()===uid;
 const matchesReadScope=(scope:ReadScope)=>scope.uid===uid&&scope.matchId===matchId&&scope.generation===generation;
 const live=()=>visible&&fresh&&auth();
 const standingMatches=(s:PlanetSessionSnapshot)=>join===null||s.matchId===join.matchId&&s.roomCode===join.roomCode&&s.admission?.requestId===join.requestId&&s.admission.kind===join.kind;
 const knownAdmitted=()=>!!snapshot&&standingMatches(snapshot)&&(snapshot.admission===null?snapshot.isHost||snapshot.selfSeatId!==null:snapshot.admission.status==='admitted'&&(snapshot.admission.kind==='display'?snapshot.selfSeatId===null:snapshot.selfSeatId!==null));
 const admitted=()=>live()&&knownAdmitted();
 const matchObserver=connection.matchDelivery?createPlanetMatchObserver(connection.matchDelivery,{
  binding:()=>visible&&!disposed&&auth()&&uid&&matchId?{uid,matchId}:null,
  projection,clock,presenceClock,scheduler:ports.scheduler,accept:publishPushedSnapshot,
  unavailable(reason){
   foodPresenceAbort?.abort();
   const text=reason==='authorization'?'This identity can no longer read this session.':reason==='invalid'?
    'The session response could not be verified.':'Reconnecting to the authorized session.';
   conceal(text,reason!=='network');
  },
  useFirebase(){void refresh();},
 }):null;
 const usesFirebase=()=>!matchObserver||matchObserver.firebase();
 const usesPush=()=>matchObserver?.pushed()===true;
 const matchesChoosingEnd=(end:ChoosingEnd)=>matchesReadScope(end)&&snapshot?.status==='choosing'
  &&snapshot.selfSeatId===end.seatId&&snapshot.setup?.id===end.setupId&&snapshot.setup.endsAt===end.endsAt;
 const needsChoosingEndRead=()=>choosingEnd?.pending===true&&matchesChoosingEnd(choosingEnd)&&admitted();
 function ordinaryTurn(){
  if(snapshot?.status!=='running'||foodScope)return null;
  const phase=snapshot.publicView?.phase,own=snapshot.playerView?.phase;
  if(phase?.kind!=='ORDINARY_TURN'||snapshot.selfSeatId!==null&&(own?.id!==phase.id||own.kind!==phase.kind||
   own.startedAt!==phase.startedAt||own.endsAt!==phase.endsAt))return null;
  return phase;
 }
 const matchesTurn=(scope:TurnScope)=>matchesReadScope(scope)&&scope.seatId===snapshot?.selfSeatId&&scope.phaseId===ordinaryTurn()?.id;
 const needsTurnRead=()=>turnReadQueued!==null&&matchesTurn(turnReadQueued)&&knownAdmitted()&&connectionState!=='error';
 const needsFreshRead=()=>visible&&!disposed&&auth()&&(refreshQueued!==null&&matchesReadScope(refreshQueued)||needsChoosingEndRead()||needsTurnRead());
 function stopPhaseWait(){
  if(!phaseWaitFlight)return;
  const {controller,timer}=phaseWaitFlight;
  phaseWaitFlight=null;ports.scheduler.clearTimeout(timer);controller.abort();
 }
 function queueTurnRead(scope:TurnScope){
  turnReadQueued=scope;
  void refresh();
 }
 function backOffPhaseWait(state:PhaseWaitState){
  const delay=Math.min(PHASE_WAIT_BACKOFF_MAX_MS,1_000*2**Math.min(state.failures++,3));
  state.nextAt=ports.clock.now()+delay;
 }
 async function waitForTurn(flight:PhaseWaitFlight){
  const {state,controller}=flight,{scope}=state;
  const current=()=>phaseWaitFlight===flight&&!controller.signal.aborted&&!disposed&&admitted()&&matchesTurn(scope);
  try{
   if(!current())return;
   const result=await connection.phaseWait!({operation:'phaseWait',matchId:scope.matchId,phaseId:scope.phaseId},controller.signal);
   if(!current())return;
   if(result==='unsupported')phaseWaitUnsupported=true;
   else if(result==='changed'){
    state.failures=0;state.awaitingPoll=true;queueTurnRead(scope);
   }else if(result==='unchanged'){
    state.failures=0;
    state.nextAt=Math.max(flight.startedAt+PHASE_WAIT_SERVER_MS,ports.clock.now()+250);
   }else{
    if(result==='denied')state.awaitingPoll=true;
    backOffPhaseWait(state);
   }
  }catch{if(current())backOffPhaseWait(state);}
  finally{
   if(phaseWaitFlight===flight){phaseWaitFlight=null;ports.scheduler.clearTimeout(flight.timer);}
  }
 }
 function syncOrdinaryTurn(){
  const phase=ordinaryTurn();
  if(disposed||!admitted()||!snapshot||!phase){stopPhaseWait();return;}
  if(phaseWaitFlight&&!matchesTurn(phaseWaitFlight.state.scope))stopPhaseWait();
  const t=clock.read();
  if(t.status!=='synced'||phase.endsAt===null)return;
  const scope={uid,matchId:snapshot.matchId,generation,seatId:snapshot.selfSeatId,phaseId:phase.id};
  if(t.serverNowMs>=phase.endsAt){
   if(!deadlineTurn||!matchesTurn(deadlineTurn)){deadlineTurn=scope;queueTurnRead(scope);}
   return;
  }
  if(!connection.phaseWait||phaseWaitUnsupported||phaseWaitFlight)return;
  if(!phaseWaitState||!matchesTurn(phaseWaitState.scope))phaseWaitState={scope,nextAt:0,failures:0,awaitingPoll:false};
  const state=phaseWaitState,startedAt=ports.clock.now();
  if(state.awaitingPoll||startedAt<state.nextAt)return;
  const controller=new AbortController();
  const timer=ports.scheduler.setTimeout(()=>{
   if(phaseWaitFlight?.controller!==controller)return;
   backOffPhaseWait(state);stopPhaseWait();
  },PHASE_WAIT_LIFETIME_MS);
  phaseWaitFlight={state,controller,timer,startedAt};
  void waitForTurn(phaseWaitFlight);
 }
 function canReturnToLobby(){
  if(!admitted()||!snapshot||!['finished','aborted'].includes(snapshot.status)||busy||uncertain||pending!==null)return false;
  try{return stores.requests.load()===null&&ports.unresolved.load()===null;}catch{return false;}
 }
 function getModel():PlanetSessionModel{
  const s=admitted()?snapshot:null,t=clock.read(),remaining=s?.setup&&t.status==='synced'?s.setup.endsAt-t.serverNowMs:null;
  const choosingClosed=s?.status==='choosing'&&s.setup!==null&&snapshotServerTimeMs!==null&&snapshotServerTimeMs>=s.setup.endsAt;
  const own=s?.members.find(m=>m.seatId===s.selfSeatId);
  const startedAt=s?.setup?.startedAt;
  // A verified reading snapshot stamped at or after the start also establishes that the card's interval is open.
  const readingStarted=!timedReading(s?.setupFlowVersion)||t.status==='synced'&&startedAt!==undefined
   &&(snapshotServerTimeMs!==null&&snapshotServerTimeMs>=startedAt||t.serverNowMs-t.uncertaintyMs>=startedAt);
  const ownRole=s?.status==='reading'&&revealed&&!own?.ready&&readingStarted?s.privateRole:null;
  const filmWindow=ownRole&&s?.setupFlowVersion===PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION?s.setup:null;
  const roleFilmWindowConfirmed=filmWindow?.roleFilmStartsAt!==undefined&&snapshotServerTimeMs!==null
   &&snapshotServerTimeMs>=filmWindow.roleFilmStartsAt&&snapshotServerTimeMs<filmWindow.endsAt;
  const ownRoleFilm=roleFilmWindowConfirmed&&t.status==='synced'&&!busy&&!uncertain&&t.serverNowMs+t.uncertaintyMs<filmWindow.endsAt
   ?s?.privateRoleFilm??null:null;
  const publicPhase=s?.publicView?.phase,seatPhase=s?.playerView?.phase;
  const matchPhase=s?.selfSeatId?(publicPhase?.id===seatPhase?.id&&publicPhase?.kind===seatPhase?.kind?seatPhase:null):publicPhase;
  return {mode:connection.mode,connection:connectionState,message,matchId,matchViewKind:matchPhase?.kind??null,versions:s?.versions??null,roomCode:s?.roomCode??null,status:s?.status??null,isHost:s?.isHost??false,selfSeatId:s?.selfSeatId??null,playerCount:s?.playerCount??null,
   members:s?.members??[],pendingAdmissions:s?.isHost?s.pendingAdmissions:[],setup:s?.setup??null,setupFlowVersion:s?.setupFlowVersion??null,setupClock:admitted()?t:{status:'unsynced'},remainingMs:choosingClosed?0:remaining===null?null:Math.max(0,remaining),choosingClosed,
   canChoose:!!s&&s.status==='choosing'&&!choosingClosed&&!!own&&t.status==='synced'&&remaining!==null&&remaining>t.uncertaintyMs&&!busy&&!uncertain,
   canReady:!!s&&s.status==='reading'&&!!own&&!own.ready&&t.status==='synced'&&remaining!==null&&remaining<=-t.uncertaintyMs&&!busy&&!uncertain,
   canReturnToLobby:canReturnToLobby(),busy,uncertain,ownRole,
   ownRoleFilm,roleFilmWindowConfirmed,recoveryCode:s?code:null,
   pendingAdmission:visible&&auth()&&join&&!knownAdmitted()?{kind:join.kind,roomCode:join.roomCode,status:snapshot&&standingMatches(snapshot)?snapshot.admission?.status??null:null}:null};
 }
 function emit(){
  if(disposed)return;
  const model=getModel();
  let readAtDeadline=false;
  if(usesFirebase()&&model.status==='choosing'&&model.connection==='live'&&model.remainingMs===0&&model.matchId&&model.selfSeatId&&model.setup
   &&(!choosingEnd||!matchesChoosingEnd(choosingEnd))){
   choosingEnd={uid,matchId:model.matchId,generation,seatId:model.selfSeatId,setupId:model.setup.id,endsAt:model.setup.endsAt,pending:true};
   readAtDeadline=true;
  }
  for(const listener of listeners)listener(model);
  if(readAtDeadline&&!disposed&&needsChoosingEndRead())void refresh();
  if(usesFirebase())syncOrdinaryTurn();
 }
 function conceal(text:string,error=false){fresh=false;revealed=false;code=null;message=text;connectionState=error?'error':'stale';for(const feed of feeds)feed.error(error?'authorization':'network');emit();}
 function offeredFoodScope(next:PlanetSessionSnapshot):PlanetFoodStreamScope|null{
  const offer=next.foodStream,own=next.foodPlayerView,task=own?.participantTask,step=next.foodPublicView?.step;
  if((!connection.foodDelivery&&!usesPush())||!offer||next.status!=='running'||!planetHasFood(next.versions)||
   !next.selfSeatId||own?.seatId!==next.selfSeatId||next.admission&&next.admission.status!=='admitted'||
   !task||task.stage==='ENDED'||!task.people.some(person=>person.seatId===next.selfSeatId&&person.alive)||
   step?.kind!=='AWAY'||own.phaseId!==offer.phaseId||task.foodStepId!==offer.foodStepId||step.stepId!==offer.foodStepId)return null;
  return {matchId:next.matchId,...offer};
 }
 function foodReceiptRequest(input:Extract<PlanetServiceRequest,{operation:'foodReceipt'}>):Promise<unknown>{
  const key=JSON.stringify([uid,input.matchId,input.commandId]);
  const existing=foodReceiptFlights.get(key);
  if(existing)return existing.promise;
  const controller=new AbortController();
  const timer=ports.scheduler.setTimeout(()=>controller.abort(),FRESHNESS_WAIT_MS);
  const promise=Promise.resolve().then(()=>connection.request(input,controller.signal)).finally(()=>{
   ports.scheduler.clearTimeout(timer);if(foodReceiptFlights.get(key)?.promise===promise)foodReceiptFlights.delete(key);
  });
  foodReceiptFlights.set(key,{controller,promise,timer});
  return promise;
 }
 async function foodPresenceRequest(input:Extract<PlanetServiceRequest,{operation:'foodHeartbeat'}>):Promise<unknown>{
  const controller=new AbortController();
  foodPresenceAbort=controller;
  const timer=ports.scheduler.setTimeout(()=>controller.abort(),FRESHNESS_WAIT_MS);
  try{return await connection.request(input,controller.signal);}
  catch{return null;}
  finally{ports.scheduler.clearTimeout(timer);foodPresenceAbort=null;}
 }
 async function request(input:PlanetServiceRequest,legacyClockRead=false):Promise<Answer|null>{
  const requestedAt=ports.clock.now();
  const pushed=usesPush(),scoped=foodStreamUsed||pushed;
  const dispatchedIn={generation,matchId,taskId:snapshot?.foodPlayerView?.participantTask?.taskId};
  let flight:NonNullable<typeof readFlight>|null=null;
  if(input.operation==='read'&&!legacyClockRead){
   if(!readFlight){
    const next={startedAt:ports.clock.now(),receivedAt:0,uid,matchId:input.matchId,generation,promise:Promise.resolve(null) as Promise<unknown>};
    next.promise=Promise.resolve().then(()=>{
     // Only a newly dispatched read in this scope satisfies the queued refresh.
     if(matchesReadScope(next)&&visible&&!disposed&&auth()){
      if(refreshQueued&&matchesReadScope(refreshQueued))refreshQueued=null;
      // An older request can satisfy the transition by delivering reading. If it still delivers
      // this choosing window, the refresh loop dispatches one follow-up and consumes the signal here.
      if(choosingEnd&&needsChoosingEndRead())choosingEnd.pending=false;
      if(needsTurnRead())turnReadQueued=null;
     }
     return connection.request(input);
    }).then(value=>{next.receivedAt=ports.clock.now();return value;}).finally(()=>{
     if(readFlight===next){readFlight=null;resumeQueuedRead();}
    });readFlight=next;
   }
   flight=readFlight;
  }
  // The host releases a physical contact before it conceals the surface. Send the
  // exact UP on the still-open socket before concealment tears down its scope.
  let release:Promise<unknown>|null=null;
  if(pushed&&input.operation==='foodCommand'&&input.request.command.type==='TASK_PRESS'&&
   input.request.command.input.kind==='HOLD'&&input.request.command.input.edge==='UP'){
   try{release=connection.request(input);}catch{return null;}
  }
  const raw=scoped&&input.operation==='foodHeartbeat'?await foodPresenceRequest(input):
   await bounded(()=>release??(flight?flight.promise:scoped&&input.operation==='foodReceipt'?foodReceiptRequest(input):connection.request(input)));
  if(disposed||!auth())return null;
  if(flight&&!matchesReadScope(flight))return null;
  const result=readPlanetServiceAnswer(raw);
  if(result&&input.operation==='read'){
   const sample={requestedAt:flight?.startedAt??requestedAt,receivedAt:flight?.receivedAt??ports.clock.now(),serverTimeMs:result.serverTimeMs};
   clock.addSample(sample);presenceClock.addSample(sample);
  }
  if(planetHasFood(snapshot?.versions)&&isAuthorizationFailure(result)){
   if(!scoped&&!foodStreamUsed)conceal('This identity can no longer read this session.',true);
   else if(dispatchedIn.generation===generation&&dispatchedIn.matchId===matchId
    &&dispatchedIn.taskId===snapshot?.foodPlayerView?.participantTask?.taskId){
    if(foodScope)denyFoodDelivery();
    else conceal('This identity can no longer read this session.',true);
   }
  }
  return result;
 }
 function saveResume(){if(matchId)try{stores.resume.save(JSON.stringify({protocolVersion:3,matchId,ownerUid:uid,join}));}catch{message='Session resume could not be saved in this tab.';}}
 function projectFeeds(){
  if(!admitted()||!snapshot){for(const feed of feeds)feed.error();return;}
  for(const feed of feeds){
   if(feed.surface==='player'&&snapshot.selfSeatId!==feed.seatId){feed.error();continue;}
   const value=feed.surface==='player'?snapshot.playerView:snapshot.publicView;
   if(value)feed.snapshot({value,fresh:true,...(planetHasFood(snapshot.versions)&&snapshot.foodPublicView&&snapshotServerTimeMs!==null?{
    food:{publicView:snapshot.foodPublicView,...(feed.surface==='player'&&snapshot.foodPlayerView?{playerView:snapshot.foodPlayerView}:{}),serverTimeMs:snapshotServerTimeMs}}:{})});else feed.error('authorization');
  }
 }
 function readRequest(id:string):Extract<PlanetServiceRequest,{operation:'read'}>{
  return {operation:'read',matchId:id,...(projection?{projection}:{})};
 }
 async function read(confirmation:PhaseWaitState|null=null){
  if(!matchId||!visible||disposed)return;
  const token=generation,response=await request(readRequest(matchId));if(token!==generation||disposed)return;
  if(!response?.ok){
   if(join&&auth()&&!knownAdmitted()){conceal('Your request is registered. Waiting for the server to confirm admission.');return;}
   const denied=isAuthorizationFailure(response);
   conceal(denied?'This identity can no longer read this session.':'Reconnecting to the authorized session.',denied);return;
  }
  const parsed=PlanetSessionSnapshotSchema.safeParse(response.result);
  if(!parsed.success){conceal('The session response could not be verified.',true);return;}
  const next=parsed.data,problem=snapshotProblem(next,response.serverTimeMs);
  if(problem){conceal(problem,true);return;}
  lastFoodReadAt=ports.clock.now();
  const scope=offeredFoodScope(next);
  if(scope){
   // An offer opens delivery for an active own seat. The watch confirms freshness.
   beginFoodDelivery(scope,next,response.serverTimeMs);
   return;
  }
  if(confirmation&&confirmation===phaseWaitState&&matchesTurn(confirmation.scope))confirmation.awaitingPoll=false;
  publishSnapshot(next,response.serverTimeMs);
 }
 function snapshotProblem(next:PlanetSessionSnapshot,serverTimeMs:number):string|null{
  if(next.matchId!==matchId||!planetSupportsAssets(next.versions))return 'The session response could not be verified.';
  if(planetHasFood(next.versions)&&[next.foodPublicView,next.foodPlayerView].some(v=>v&&v.serverNowMs!==serverTimeMs)){
   return 'The Food snapshot clock could not be verified.';
  }
  if(next.setupFlowVersion!==undefined&&next.setupFlowVersion!==2&&!timedReading(next.setupFlowVersion))return 'This setup flow requires an updated app.';
  if(next.privateRoleFilm){
   const setup=next.setup;
   if(setup?.roleFilmStartsAt===undefined||serverTimeMs<setup.roleFilmStartsAt||serverTimeMs>=setup.endsAt)
    return 'The private film interval could not be verified.';
  }
  if(recoveredSeat!==null&&next.selfSeatId!==recoveredSeat)return 'The recovered seat could not be verified.';
  if([next.publicView,next.playerView].some(v=>v&&(v.matchId!==next.matchId||JSON.stringify(v.versions)!==JSON.stringify(next.versions))))return 'The session view versions could not be verified.';
  if(!standingMatches(next))return 'The admission request could not be verified.';
  if(next.admission===null&&!next.isHost&&next.selfSeatId===null||next.admission?.status==='admitted'&&next.admission.kind==='player'&&next.selfSeatId===null)return 'The admission audience could not be verified.';
  const denied=next.admission!==null&&next.admission.status!=='admitted';
  const nextRole=next.privateRole??next.playerView?.self;
  if(nextRole&&knownRole&&(knownRole.role!==nextRole.role||knownRole.faction!==nextRole.faction))return 'Your role identity changed unexpectedly.';
  const characters=next.members.flatMap(m=>m.characterId?[m.characterId]:[]);
  if(new Set(characters).size!==characters.length||next.members.some(m=>Number(m.seatId.slice(5))>next.playerCount))return 'The crew identities could not be verified.';
  if(new Set(next.members.map(m=>m.seatId)).size!==next.members.length||next.members.length>next.playerCount||
    (!next.isHost&&next.pendingAdmissions.length>0)||
    (next.selfSeatId===null&&(next.privateRole!==null||next.playerView!==null))||
    (next.selfSeatId!==null&&!next.members.some(m=>m.seatId===next.selfSeatId))||
    (next.playerView&&next.playerView.self.seatId!==next.selfSeatId)||
    (next.privateRole&&next.status!=='reading')||
    (snapshot?.selfSeatId&&next.selfSeatId!==snapshot.selfSeatId&&!denied)){
   return 'The session audience could not be verified.';
  }
  if(snapshot&&JSON.stringify(snapshot.versions)!==JSON.stringify(next.versions))return 'The session version changed unexpectedly.';
  if(snapshot&&snapshot.setupFlowVersion!==next.setupFlowVersion)return 'The saved setup flow changed unexpectedly.';
  if(timedReading(next.setupFlowVersion)&&next.status==='reading'&&snapshot?.status==='reading'&&snapshot.setup?.id===next.setup?.id&&JSON.stringify(snapshot.setup)!==JSON.stringify(next.setup))return 'The timed role interval changed unexpectedly.';
  return null;
 }
 function publishPushedSnapshot(next:PlanetSessionSnapshot,serverTimeMs:number){
  if(snapshotProblem(next,serverTimeMs)||!validPushedProjection(next,serverTimeMs)){
   matchObserver?.reject();return;
  }
  publishSnapshot(next,serverTimeMs);
 }
 function validPushedProjection(next:PlanetSessionSnapshot,serverTimeMs:number):boolean{
  const previous=snapshot,steps=['lobby','choosing','reading','boarding','running','finished','aborted'];
  if(previous&&(previous.roomCode!==next.roomCode||previous.isHost!==next.isHost||previous.playerCount!==next.playerCount||
   steps.indexOf(next.status)<steps.indexOf(previous.status)||
   ['finished','aborted'].includes(previous.status)&&previous.status!==next.status||
   snapshotServerTimeMs!==null&&serverTimeMs<snapshotServerTimeMs))return false;
  const publicView=next.publicView,ownView=next.playerView;
  const admittedView=next.admission===null||next.admission.status==='admitted';
  if(!admittedView||!['running','finished','aborted'].includes(next.status))return !publicView&&!ownView;
  if(!publicView)return next.status==='aborted'&&!ownView&&!previous?.publicView;
  if(next.status==='finished'&&publicView.phase.kind!=='FINISHED'||next.status==='aborted'&&publicView.phase.kind!=='ABORTED')return false;
  const shared=readPlanetView(publicView,next.matchId,null);
  if(!shared)return false;
  const food=next.foodPublicView?{publicView:next.foodPublicView,serverTimeMs}:undefined;
  if(readPlanetFood({value:shared,fresh:true,...(food?{food}:{})},shared,null)===null)return false;
  if(next.selfSeatId){
   const own=readPlanetView(ownView,next.matchId,next.selfSeatId);
   if(!own||own.round!==shared.round||own.phase.id!==shared.phase.id||own.phase.kind!==shared.phase.kind||
    own.phase.startedAt!==shared.phase.startedAt||own.phase.endsAt!==shared.phase.endsAt)return false;
   const ownFood=food&&next.foodPlayerView?{...food,playerView:next.foodPlayerView}:undefined;
   if(readPlanetFood({value:own,fresh:true,...(ownFood?{food:ownFood}:{})},own,next.selfSeatId)===null)return false;
  }
  return compatibleRevision(previous?.publicView,publicView)&&compatibleRevision(previous?.playerView,ownView)&&
   compatibleRevision(previous?.foodPublicView,next.foodPublicView,foodTaskRevisionBody)&&
   compatibleRevision(previous?.foodPlayerView,next.foodPlayerView,foodTaskRevisionBody);
 }
 function rememberSnapshot(next:PlanetSessionSnapshot,serverTimeMs:number){
  // Keep the original caller/request binding across approval and reload. A recovered
  // member clears it only after the verified recovery response, before reading its seat.
  if(!join&&next.admission)join={matchId:next.matchId,roomCode:next.roomCode,requestId:next.admission.requestId,kind:next.admission.kind};
  const nextRole=next.privateRole??next.playerView?.self;
  if(nextRole)knownRole={role:nextRole.role,faction:nextRole.faction};
  snapshot=next;snapshotServerTimeMs=serverTimeMs;recoveredSeat=null;
 }
 function publishSnapshot(next:PlanetSessionSnapshot,serverTimeMs:number){
  const entering=snapshot?.setup?.id!==next.setup?.id||snapshot?.status!==next.status||!fresh;
  const nextReading=readingContext(next);
  if(nextReading&&nextReading!==roleReadingContext){roleReadingContext=nextReading;explicitRoleConceal=timedReading(next.setupFlowVersion)&&readRolePrivacy(nextReading);}
  if(entering)revealed=next.status==='reading'&&timedReading(next.setupFlowVersion)&&!explicitRoleConceal;
  rememberSnapshot(next,serverTimeMs);
  fresh=true;connectionState='live';if(!uncertain)message=null;saveResume();projectFeeds();emit();
 }
 function stopFoodDelivery(){
  if(foodReconnect!==null)ports.scheduler.clearTimeout(foodReconnect);
  foodReconnect=null;
  const watch=foodWatch;foodWatch=null;
  if(watch){
   ports.scheduler.clearTimeout(watch.timer);
   if(watch.silenceTimer!==null)ports.scheduler.clearTimeout(watch.silenceTimer);
   watch.controller.abort();
  }
 }
 function clearFoodDelivery(){
  stopFoodDelivery();foodScope=null;foodStreamUsed=false;foodStreamDenied=false;presenceClock.invalidate();
  foodPresenceAbort?.abort();
  for(const {controller,timer} of foodReceiptFlights.values()){ports.scheduler.clearTimeout(timer);controller.abort();}
  foodReceiptFlights.clear();
 }
 function beginFoodDelivery(scope:PlanetFoodStreamScope,next:PlanetSessionSnapshot,serverTimeMs:number){
  foodScope=scope;foodStreamUsed=true;generation++;refreshQueued=null;clock.invalidate();
  rememberSnapshot(next,serverTimeMs);saveResume();
  conceal('Reconnecting to the authorized session.');
  openFoodDelivery();
 }
 function denyFoodDelivery(){
  foodStreamDenied=true;generation++;stopFoodDelivery();clock.invalidate();presenceClock.invalidate();
  foodPresenceAbort?.abort();
  conceal('This identity can no longer read this session.',true);
 }
 function retryFoodDelivery(){
  generation++;stopFoodDelivery();clock.invalidate();
  conceal('Reconnecting to the authorized session.');
  if(!disposed&&visible&&auth()&&foodScope&&!foodStreamDenied)
   foodReconnect=ports.scheduler.setTimeout(()=>{foodReconnect=null;openFoodDelivery();},FOOD_TASK_TRANSPORT.snapshotMs);
 }
 function verifyFoodDelivery(next:PlanetSessionSnapshot,serverTimeMs:number,old:PlanetSessionSnapshot|null):boolean{
  if(!old||snapshotProblem(next,serverTimeMs)||next.selfSeatId!==old.selfSeatId||next.isHost!==old.isHost||
   next.roomCode!==old.roomCode||next.playerCount!==old.playerCount||JSON.stringify(next.admission)!==JSON.stringify(old.admission))return false;
  if(next.status==='aborted'){
   if(!next.publicView&&!next.playerView)return true;
   if(next.publicView?.phase.kind!=='ABORTED'||next.playerView?.phase.kind!=='ABORTED'||
    next.publicView.phase.id!==next.playerView.phase.id)return false;
  }else if(next.status!=='running'&&next.status!=='finished')return false;
  const ordinary=readPlanetView(next.publicView,next.matchId,null);
  if(!ordinary||!next.foodPublicView)return false;
  const packet={value:next.publicView,fresh:true,food:{publicView:next.foodPublicView,serverTimeMs}};
  if(!readPlanetFood(packet,ordinary,null))return false;
  if(next.selfSeatId!==null){
   const own=readPlanetView(next.playerView,next.matchId,next.selfSeatId);
   if(!own||!next.foodPlayerView||!readPlanetFood({...packet,food:{...packet.food,playerView:next.foodPlayerView}},own,next.selfSeatId))return false;
  }
  return compatibleRevision(old.publicView,next.publicView)&&compatibleRevision(old.playerView,next.playerView)&&
   compatibleRevision(old.foodPublicView,next.foodPublicView,foodTaskRevisionBody)&&compatibleRevision(old.foodPlayerView,next.foodPlayerView,foodTaskRevisionBody);
 }
 function openFoodDelivery(){
  const scope=foodScope,delivery=connection.foodDelivery;
  if(!scope||!delivery||foodWatch||foodReconnect!==null||foodStreamDenied||!visible||disposed||!auth())return;
  const watch:FoodWatch={controller:new AbortController(),epoch:null,sequence:0,calibrated:false,pending:null,timer:null,
   silenceTimer:null,silenceDeadline:null};
  foodWatch=watch;
  const {signal}=watch.controller;
  const current=()=>foodWatch===watch&&visible&&!disposed&&auth();
  watch.timer=ports.scheduler.setTimeout(()=>{if(current())retryFoodDelivery();},FRESHNESS_WAIT_MS);
  const checkSilence=()=>{
   if(!current())return false;
   if(watch.silenceDeadline!==null&&ports.clock.now()>=watch.silenceDeadline){
    retryFoodDelivery();return false;
   }
   return true;
  };
  const expireSilence=()=>{
   if(!checkSilence())return;
   const left=watch.silenceDeadline!-ports.clock.now();
   watch.silenceTimer=ports.scheduler.setTimeout(expireSilence,Math.max(1,Math.ceil(left)));
  };
  const heard=()=>{
   if(watch.silenceTimer!==null)ports.scheduler.clearTimeout(watch.silenceTimer);
   watch.silenceDeadline=ports.clock.now()+FOOD_WATCH_SILENCE_MS;
   watch.silenceTimer=ports.scheduler.setTimeout(expireSilence,FOOD_WATCH_SILENCE_MS);
  };
  const keepalive=()=>{
   // Only this scoped response can renew its delivery timer. A comment
   // contains no clock or view and cannot establish initial readiness.
   if(watch.silenceDeadline!==null&&checkSilence())heard();
  };
  const ready=()=>{
   if(watch.sequence===0||!watch.calibrated)return;
   ports.scheduler.clearTimeout(watch.timer);
   watch.timer=ports.scheduler.setTimeout(()=>{if(current())retryFoodDelivery();},FOOD_WATCH_LIFETIME_MS);
  };
  const receive=(raw:unknown)=>{
   if(!checkSilence())return;
   const checked=PlanetFoodStreamFrameSchema.safeParse(raw);
   if(!checked.success||!sameFoodScope(checked.data,scope)||watch.epoch!==null&&checked.data.frameEpoch!==watch.epoch){
    retryFoodDelivery();return;
   }
   const frame=checked.data,first=watch.sequence===0;
   if(frame.frameSequence<=watch.sequence)return;
   watch.sequence=frame.frameSequence;watch.epoch=frame.frameEpoch;
   const latest=watch.pending?.snapshot??snapshot;
   if(frame.kind==='closed'){
    if(frame.reason==='authorization'){denyFoodDelivery();return;}
    if(frame.reason==='unavailable'||!frame.snapshot){retryFoodDelivery();return;}
    const at=frame.serverTimeMs;
    if(!verifyFoodDelivery(frame.snapshot,at,latest)){retryFoodDelivery();return;}
    generation++;stopFoodDelivery();foodScope=null;
    const nextScope=offeredFoodScope(frame.snapshot);
    if(nextScope)beginFoodDelivery(nextScope,frame.snapshot,at);
    else {publishSnapshot(frame.snapshot,at);void refresh(true);}
    return;
   }
   if(!verifyFoodDelivery(frame.snapshot,frame.serverTimeMs,latest)){retryFoodDelivery();return;}
   heard();
   if(!frame.fresh){
    watch.pending=null;rememberSnapshot(frame.snapshot,frame.serverTimeMs);
    conceal('Reconnecting to the authorized session.');
   }else if(watch.calibrated)publishSnapshot(frame.snapshot,frame.serverTimeMs);
   else watch.pending=frame;
   if(first&&current())ready();
  };
  const requestedAt=ports.clock.now();
  void Promise.resolve().then(()=>delivery.clock({operation:'foodClock',...scope},signal)).then(raw=>{
   if(!checkSilence())return;
   const receivedAt=ports.clock.now(),checked=PlanetFoodClockResponseSchema.safeParse(raw);
   if(!checked.success||!sameFoodScope(checked.data.scope,scope)){
    if(isAuthorizationFailure(readPlanetServiceAnswer(raw)))denyFoodDelivery();
    // The paired request can reach the server after the phase ends. The watch
    // can still deliver its explicit, authorized return within the wait window.
    return;
   }
   const sample={requestedAt,receivedAt,serverReceivedAtMs:checked.data.receivedAt,serverTimeMs:checked.data.serverTimeMs};
   if(!clock.addSample(sample))return;
   presenceClock.addSample(sample);
   watch.calibrated=true;ready();
   const pending=watch.pending;watch.pending=null;
   if(pending)publishSnapshot(pending.snapshot,pending.serverTimeMs);
  },()=>{/* Initial clock timeout remains owned by the watch. */});
  void Promise.resolve().then(()=>delivery.watch({operation:'foodWatch',...scope,...(projection?{projection}:{})},signal,receive,keepalive)).then(raw=>{
   if(!current())return;
   if(isAuthorizationFailure(readPlanetServiceAnswer(raw)))denyFoodDelivery();
   else retryFoodDelivery();
  },()=>{if(current())retryFoodDelivery();});
 }
 function resumeQueuedRead():boolean{
  if(refreshing||readFlight||!needsFreshRead())return false;
  void refresh();return true;
 }
 async function refresh(afterCurrent=false,regularPoll=false){
  if(!started){await start(matchId??undefined);return;}
  if(matchObserver){matchObserver.follow();if(!usesFirebase())return;}
  if(foodScope){openFoodDelivery();return;}
  if(afterCurrent&&matchId!==null&&visible&&!disposed&&auth())refreshQueued={uid,matchId,generation};
  if(refreshing)return refreshing;
  const choosingAt=needsChoosingEndRead()?choosingEnd:null;
  const turnAt=needsTurnRead()?turnReadQueued:null;
  const earlyPoll=choosingAt||turnAt?poll:null;
  // A poll started after the hint's distinct read can safely reopen the same turn's wait.
  const confirmation=regularPoll&&!readFlight&&!turnAt&&phaseWaitState?.awaitingPoll?phaseWaitState:null;
  refreshing=(async()=>{
   await read(confirmation);
   while(!readFlight&&needsFreshRead())await read();
  })().finally(()=>{
   refreshing=null;
   if(resumeQueuedRead())return;
   // An extra read that still sees the same phase must not push back its scheduled poll.
   if(earlyPoll!==null&&poll===earlyPoll&&admitted()&&(choosingAt&&matchesChoosingEnd(choosingAt)||turnAt&&matchesTurn(turnAt)))return;
   schedule();
  });
  return refreshing;
 }
 const foodAway=()=>{const f=snapshot?.foodPublicView,t=clock.read();return planetHasFood(snapshot?.versions)&&f?.step?.kind==='AWAY'&&(t.status!=='synced'||t.serverNowMs<f.step.returnsAt);};
 function schedule(){
  if(poll!==null)ports.scheduler.clearTimeout(poll);poll=null;
  if(disposed||!visible||foodScope||!usesFirebase())return;
  poll=ports.scheduler.setTimeout(()=>{poll=null;void refresh(false,true);},foodAway()?FOOD_TASK_TRANSPORT.snapshotMs:2000);
 }
 async function presence(){
  heartbeat=null;if(disposed||!visible)return;
  const task=snapshot?.foodPlayerView?.participantTask,r=(foodScope||usesPush()?presenceClock:clock).read();
  // Reads renew the same lease. A slow/lost read does not block this bounded
  // fallback, or the separate causal UP lane. No partner presence is inferred.
  if(!heartbeating&&connectionState!=='error'&&(usesFirebase()||usesPush())&&auth()&&knownAdmitted()&&planetHasFood(snapshot?.versions)&&task&&task.stage!=='ENDED'
   &&task.people.some(p=>p.seatId===snapshot?.selfSeatId&&p.alive)&&r.status==='synced'&&r.serverNowMs<task.deadlineAt
   &&ports.clock.now()-lastFoodReadAt>=FOOD_TASK_TRANSPORT.heartbeatMs){
   heartbeating=true;void request({operation:'foodHeartbeat',matchId:snapshot!.matchId,taskId:task.taskId}).finally(()=>{heartbeating=false;});
  }
  heartbeat=ports.scheduler.setTimeout(()=>void presence(),FOOD_TASK_TRANSPORT.heartbeatMs);
 }
 function tick(){
  if(disposed||!visible)return;if(!auth()){matchObserver?.stop();stopFoodDelivery();foodPresenceAbort?.abort();conceal('Your signed-in identity changed. Reconnect the original session.',true);return;}emit();ticker=ports.scheduler.setTimeout(tick,250);
 }
 async function start(initialMatchId?:string){
  if(started||disposed)return;started=true;
  try{
   uid=await bounded(()=>connection.signIn());if(!uid||uid!==connection.currentUid())throw new Error('auth unavailable');
   const saved=stores.resume.load();if(initialMatchId)matchId=IdentifierSchema.parse(initialMatchId);
   if(saved){
    const value=JSON.parse(saved);if(value.protocolVersion===3){
     if(value.ownerUid!==undefined&&value.ownerUid!==uid)throw new Error('resume audience');
     const savedMatchId=IdentifierSchema.parse(value.matchId);if(!matchId)matchId=savedMatchId;
     if(value.join&&savedMatchId===matchId){
      const j=value.join;
      if(j.matchId!==matchId||!['player','display'].includes(j.kind)||typeof j.roomCode!=='string'||!/^[A-Z0-9]{6}$/.test(j.roomCode)||!IdentifierSchema.safeParse(j.requestId).success)throw new Error('invalid join context');
      join={matchId:savedMatchId,kind:j.kind,roomCode:j.roomCode,requestId:j.requestId};
     }
    }
   }
   const recovery=stores.requests.load();if(recovery){const value=JSON.parse(recovery);if(value.ownerUid!==uid)throw new Error('request audience');const parsed=PlanetServiceRequestSchema.safeParse(value.request);if(!parsed.success||['command','receipt','read','redeemRecovery','foodCommand','foodReceipt','foodHeartbeat'].includes(parsed.data.operation))throw new Error('invalid request recovery');pending=parsed.data;uncertain=true;message='A previous session request needs an exact retry.';}
   connectionState='live';await refresh();schedule();tick();void presence();emit();
  }catch{started=false;conceal('Authentication or saved session recovery could not be verified.',true);}
 }
 async function reconnectEntry(initialMatchId?:string){
  if(disposed||!visible||busy||uncertain||connectionState!=='error'&&connectionState!=='stale')return;
  connectionState='connecting';message=null;emit();
  // Retry the same authorized room before its first screen. A denied or
  // disconnected pushed session needs a fresh observation, not just another tick.
  matchObserver?.stop();
  if(foodScope)clearFoodDelivery();
  if(!started||!auth()){
   started=false;
   await start(initialMatchId??matchId??undefined);
   return;
  }
  try{await refresh();}catch{conceal('The session response could not be verified.',true);}
 }
 async function sendPending(){
  if(!pending||busy||!auth()||!visible)return;busy=true;code=null;emit();const item=pending,response=await request(item);if(disposed||pending!==item)return;busy=false;
  if(!response){uncertain=true;message='Session request outcome unknown. Retry the original request.';emit();return;}
  if(!response.ok){
   // UNAVAILABLE may follow a durable commit. No later preflight rejection can
   // settle that earlier unknown outcome; only a verified success settles it.
   if(response.code==='UNAVAILABLE'||uncertain){uncertain=true;message=response.code==='RATE_LIMITED'?'The original request is still unresolved. Please wait, then retry the same request.':'Session request outcome unknown. Retry the original request.';emit();return;}
   uncertain=false;pending=null;try{stores.requests.clear();}catch{/* Public request IDs remain harmless. */}
   message=response.code==='NOT_ALLOWED'?'That operation is not currently allowed.':response.code==='NOT_FOUND'?'The session was not found.':response.code==='RATE_LIMITED'?'Please wait before retrying.':'The session request was refused.';emit();return;
  }
  const result=response.result as Record<string,unknown>|null;
  if(item.operation==='create'||item.operation==='requestAdmission'){
   const parsed=IdentifierSchema.safeParse(result?.matchId);if(!parsed.success){uncertain=true;message='The session result could not be verified. Retry the original request.';emit();return;}
   if(matchId!==parsed.data){generation++;matchObserver?.stop();clearFoodDelivery();snapshot=null;snapshotServerTimeMs=null;knownRole=null;for(const feed of feeds)feed.error();}
   matchId=parsed.data;join=item.operation==='requestAdmission'?{matchId,kind:item.kind,roomCode:item.roomCode,requestId:item.requestId}:null;saveResume();
  }
  if(item.operation==='issueRecovery'){
   const value=result?.recoveryCode;
   if(typeof value!=='string'||value.length<16||value.length>128){uncertain=true;message='The issued recovery code could not be verified. Retry the original request.';emit();return;}
   code=value;
  }
  if(item.operation==='redeemRecovery'){
   const recovery=PlanetRecoveryResultSchema.safeParse(result);
   if(!recovery.success||recovery.data.matchId!==item.matchId){uncertain=true;message='The recovery result could not be verified. Retry the original request.';emit();return;}
   generation++;matchObserver?.stop();clearFoodDelivery();for(const feed of feeds)feed.error();snapshot=null;snapshotServerTimeMs=null;knownRole=null;matchId=item.matchId;recoveredSeat=recovery.data.seatId;join=null;saveResume();
  }
  pending=null;uncertain=false;try{stores.requests.clear();}catch{/* The settled request can be safely retried after reload. */}message='Request registered.';await refresh();emit();
 }
 async function operate(action:PlanetSessionAction){
  if(busy||uncertain||!auth()||!visible||snapshot!==null&&!live())return;
  if(action.operation==='requestAdmission'&&!CrewDisplayNameSchema.safeParse(action.displayName).success){message='Enter a name of 1–12 characters without control characters.';emit();return;}
  const noId=action.operation==='advance'||action.operation==='runBots';
  const parsed=PlanetServiceRequestSchema.safeParse({...action,...(noId?{}:{requestId:ports.ids.next()})});if(!parsed.success)return;
  if(parsed.data.operation==='chooseCharacter'&&!getModel().canChoose||parsed.data.operation==='ready'&&!getModel().canReady)return;
  const item=parsed.data;revealed=false;pending=item;
  try{
   // Only public lobby choices/operation IDs persist. Never a role, game command or recovery secret.
   if(item.operation!=='redeemRecovery')stores.requests.save(JSON.stringify({ownerUid:uid,request:item}));
  }catch{pending=null;message='Request recovery could not be saved. Nothing was sent.';emit();return;}
  await sendPending();
 }
 return {
  start,getModel,operate,refresh,reconnectEntry,retry:sendPending,
  returnToLobby(){
   if(!canReturnToLobby())return false;
   try{stores.requests.clear();ports.unresolved.clear();stores.resume.clear();}catch{message='The saved session could not be cleared. Try again.';emit();return false;}
   generation++;matchObserver?.stop();clearFoodDelivery();snapshot=null;snapshotServerTimeMs=null;lastFoodReadAt=-Infinity;matchId=null;join=null;knownRole=null;recoveredSeat=null;revealed=false;code=null;fresh=false;clock.invalidate();message=null;connectionState='live';
   for(const feed of feeds)feed.error();emit();return true;
  },
  subscribe(listener){listeners.add(listener);listener(getModel());return()=>listeners.delete(listener);},
  revealRole(open){
   if(!open)revealed=false;
   else if(live()&&snapshot?.status==='reading')revealed=true;
   if(snapshot?.status==='reading'&&timedReading(snapshot.setupFlowVersion)&&roleReadingContext&&(!open||revealed)){
    explicitRoleConceal=!open;
    try{if(open)stores.rolePrivacy?.clear();else stores.rolePrivacy?.save(roleReadingContext);}catch{if(!open)message='Your role is concealed in this tab. That privacy choice could not be saved.';}
   }
   emit();
  },
  setVisible(next){
   if(next===visible||disposed)return;visible=next;generation++;matchObserver?.stop();revealed=false;code=null;fresh=false;clock.invalidate();presenceClock.invalidate();stopFoodDelivery();
   if(!next)foodPresenceAbort?.abort();
   if(poll!==null)ports.scheduler.clearTimeout(poll);if(ticker!==null)ports.scheduler.clearTimeout(ticker);if(heartbeat!==null)ports.scheduler.clearTimeout(heartbeat);heartbeat=null;emit();for(const feed of feeds)feed.error('authorization');
   if(next){void refresh(true).finally(()=>{schedule();tick();void presence();});}
  },
  gameTransport(surface){
   return {mode:connection.mode,currentUid:()=>connection.currentUid(),
    async authenticate(){if(!started)await start();if(!matchId||!snapshot||!admitted())throw new Error('session unavailable');const seatId=surface==='player'?snapshot.selfSeatId:null;if(surface==='player'&&seatId===null)throw new Error('not a player');return {uid:uid!,matchId,seatId};},
    async serverTime(){
     if(!matchId)throw new Error('session unavailable');
     if(!usesFirebase()){
      const paired=clock.read();if(!admitted()||paired.status!=='synced')throw new Error('server time unavailable');return paired.serverNowMs;
     }
     if(planetHasFood(snapshot?.versions)){
      await refresh();if(!admitted()||snapshotServerTimeMs===null)throw new Error('server time unavailable');
      if(foodStreamUsed){const paired=clock.read();if(paired.status!=='synced')throw new Error('server time unavailable');return paired.serverNowMs;}
      return snapshotServerTimeMs;
     }
     const answer=await request(readRequest(matchId),true);if(!answer?.ok)throw new Error('server time unavailable');return answer.serverTimeMs;
    },
    ...(usesPush()||planetHasFood(snapshot?.versions)?{readClock:()=>visible&&auth()?clock.read():{status:'unsynced' as const}}:{}),
    listen(audience,listener){const feed={surface,seatId:audience.seatId,...listener};if(audience.matchId!==matchId){listener.error();return()=>{};}feeds.add(feed);projectFeeds();return()=>feeds.delete(feed);},
    async command(command){const answer=await request({operation:'command',request:command});if(!answer?.ok)return null;void refresh(planetHasFood(snapshot?.versions));return {receipt:(answer.result as {receipt:unknown})?.receipt,serverTimeMs:answer.serverTimeMs};},
    async receipt(context){const answer=await request({operation:'receipt',matchId:context.matchId,commandId:context.commandId});if(!answer?.ok)return null;return {receipt:(answer.result as {receipt:unknown})?.receipt??null,serverTimeMs:answer.serverTimeMs};},
    identities:()=>admitted()?snapshot?.members.map(m=>({seatId:m.seatId,characterId:m.characterId,displayName:m.displayName}))??[]:[],
   };
  },
  foodTransport(){return {currentUid:()=>connection.currentUid(),
   hasScopedFoodDelivery:()=>admitted()&&(usesPush()?!!snapshot&&!!offeredFoodScope(snapshot)&&clock.read().status==='synced':
    foodScope!==null&&foodWatch?.calibrated===true),
   shouldCheckUnknownReceipt:()=>(foodStreamUsed||usesPush())&&visible&&auth()&&knownAdmitted()&&connectionState!=='error',
   async command(input){if(!planetHasFood(snapshot?.versions)||input.matchId!==matchId||!auth())return null;const answer=await request({operation:'foodCommand',request:input});if(!answer?.ok)return null;return {receipt:(answer.result as {receipt:unknown})?.receipt,serverTimeMs:answer.serverTimeMs};},
   async receipt(context){if(!planetHasFood(snapshot?.versions)||context.matchId!==matchId||!auth())return null;const answer=await request({operation:'foodReceipt',matchId:context.matchId,commandId:context.commandId});if(!answer?.ok)return null;return {receipt:(answer.result as {receipt:unknown})?.receipt??null,serverTimeMs:answer.serverTimeMs};},
   refresh(){void refresh(true);}};},
  dispose(){disposed=true;generation++;matchObserver?.stop();stopPhaseWait();clearFoodDelivery();if(poll!==null)ports.scheduler.clearTimeout(poll);if(ticker!==null)ports.scheduler.clearTimeout(ticker);if(heartbeat!==null)ports.scheduler.clearTimeout(heartbeat);for(const timer of timeouts)ports.scheduler.clearTimeout(timer);timeouts.clear();listeners.clear();feeds.clear();snapshot=null;pending=null;code=null;},
 };
}
