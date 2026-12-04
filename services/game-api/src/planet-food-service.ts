import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {parseFoodTaskReceipt,PlanetReceiptSchema,PLANET_FOOD_TASK_PINS,FOOD_TASK_TRANSPORT} from '@mothership/contracts';
import type {FoodTaskCommandRequest,FoodTaskReceipt,FoodTaskPublicView,FoodTaskPlayerView,
  PlanetCommandRequest,PlanetReceipt,PlanetServiceRequest,PlanetServiceResponse,PlanetSessionSnapshot,PlanetVersions,SeatId} from '@mothership/contracts';
import type {PlanetContext,PlanetDeadlineJob,PlanetEnginePort,PlanetPersistence,PlanetReadTransaction,PlanetStateEnvelope,PlanetTransaction} from './planet-game.js';
import {chooseFoodBotInput,canAdmitFoodBotPanelLock,foodBotPanelLockWindowEnd} from './food-bot-policy.js';
import {PlanetAtomicCreateConflict} from './planet-persistence-errors.js';
import {beginPlanetTiming,timePlanetStage} from './planet-request-timing.js';
import {createFoodInboxIntent,createPlanetFoodInbox,foodInboxScopeKey,PlanetFoodInboxConflict} from './planet-food-inbox.js';
import {createPlanetFoodInboxWorker,LostFoodInboxAuthority} from './planet-food-inbox-worker.js';
import type {PlanetFoodInboxAuthority,PlanetFoodInboxRoute,PlanetFoodInboxStep} from './planet-food-inbox-worker.js';
import {PLANET_FOOD_INBOX_VERSION,PLANET_FOOD_OWNER_INBOX_PROFILE} from './planet-food-inbox-types.js';
import type {EnqueuePlanetFoodInboxWake,PlanetFoodInboxIntent,PlanetFoodInboxRequest,PlanetFoodInboxWake} from './planet-food-inbox-types.js';

export const FOOD_PRESENCE_LEASE_MS=FOOD_TASK_TRANSPORT.presenceLeaseMs;
export const FOOD_HEARTBEAT_INTERVAL_MS=FOOD_TASK_TRANSPORT.heartbeatMs;
export const FOOD_SNAPSHOT_INTERVAL_MS=FOOD_TASK_TRANSPORT.snapshotMs;
/** Technical single-driver lease, independent of gameplay deadlines and human presence. */
export const FOOD_BOT_WORKER_LEASE_MS=8_000;
export const FOOD_BOT_WALL_BUDGET_MS=20_000;
export const FOOD_PREFIX_WORKER_LEASE_MS=8_000;
const PREFIX_WAIT_BUDGET_MS=20_000,PREFIX_POLL_MS=50;
const MAX_HEARTBEAT_SNAPSHOT_ATTEMPTS=8;
const MAX_BOUNDARIES_PER_COMMIT=32,MAX_PREFIX_COMMITS=128,MAX_BOT_INPUTS=32;
type FailureCode=Extract<PlanetServiceResponse,{ok:false}>['error']['code'];
type Request=PlanetServiceRequest;
type ReadRequest=Extract<Request,{operation:'read'}>;
type FoodOperation=Extract<Request,{operation:'foodCommand'|'foodReceipt'|'foodHeartbeat'}>;
type Engine<S extends PlanetStateEnvelope>=PlanetEnginePort<S>&{
  applyPlanetFoodCommand:(state:S,actor:SeatId,request:FoodTaskCommandRequest,context:PlanetContext)=>{state:S;receipt:FoodTaskReceipt};
  setPlanetFoodPresence:(state:S,actor:SeatId,online:boolean,context:PlanetContext)=>S;
  projectPlanetFoodPublic:(state:S,serverNowMs:number)=>FoodTaskPublicView;
  projectPlanetFoodPlayer:(state:S,actor:SeatId,serverNowMs:number)=>FoodTaskPlayerView;
};
interface Lease {taskId:string;expiresAt:number;offline:boolean}
interface Contact {taskId:string;bindingRevision:number;admittedAt:number;expiresAt:number}
type Contacts=Partial<Record<SeatId,Contact>>;
interface Scheduler {phaseId:string;token:string;endsAt:number}
export interface FoodServiceState {leases:Partial<Record<SeatId,Lease>>;botWakes:Partial<Record<SeatId,number>>;scheduler:Scheduler|null}
export interface FoodServiceSession<S extends PlanetStateEnvelope> {
  matchId:string;versions:PlanetVersions;hostUid:string;status:PlanetSessionSnapshot['status'];state:S|null;
  members:Array<{seatId:SeatId;uid:string|null;bindingRevision:number;controller:'human'|'bot'}>;
  displays:string[];admissions:Array<{uid:string}>;
  setup:unknown;foodService?:FoodServiceState;
  foodAuthorityProfile?:typeof PLANET_FOOD_OWNER_INBOX_PROFILE;
}
interface Control {nextSequence:number;processedSequence:number;lastAdmittedAt:number;advancedThroughAt:number}
interface TransportRate {since:number;count:number;lastSnapshotAt?:number}
interface Stored {fingerprint:string;response:PlanetServiceResponse}
interface Entry {
  sequence:number;matchId:string;uid:string|null;actorSeatId:SeatId|null;bindingRevision:number|null;
  request:Request|null;fingerprint:string;context:PlanetContext;boundaryOrdinal:number;
  receiptPath:string|null;botIntentPath:string|null;recoveryCode:string|null;
  job:Pick<PlanetDeadlineJob,'phaseId'|'deadlineToken'|'kind'>|null;
  response:PlanetServiceResponse|null;
}
interface Pending {sequence:number;fingerprint:string}
interface AdmissionResult {sequence:number;response:PlanetServiceResponse|null;refresh?:true}
class FoodInboxMoved extends Error {}
const inboxExpectedRefusals=new Set<FailureCode>(['FORBIDDEN','NOT_ALLOWED','NOT_FOUND','RATE_LIMITED','COMMAND_ID_CONFLICT','REQUEST_ID_CONFLICT']);
class RecoveredAdmission extends Error {}
interface BotIntent {sequence:number;request:Request;retryAt:number|null;done:boolean}
interface BotWorkerLease {owner:string;expiresAt:number}
interface PrefixWorkerLease {owner:string;expiresAt:number;throughSequence:number;wakeTaskId:string}
class LostBotWorkerLease extends Error {}
class LostPrefixWorkerLease extends Error {}
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const key=(scope:string,value:unknown)=>scope+'/'+hash(value);
const controlKey=(matchId:string)=>'foodIngressControl/'+matchId;
const workerKey=(matchId:string)=>'foodBotWorker/'+matchId;
const contactKey=(matchId:string)=>'foodContact/'+matchId;
const prefixWorkerKey=(matchId:string)=>'foodPrefixWorker/'+matchId;
const entryKey=(matchId:string,n:number)=>'foodIngress/'+matchId+'/'+String(n).padStart(16,'0');
const freshControl=():Control=>({nextSequence:1,processedSequence:0,lastAdmittedAt:0,advancedThroughAt:0});
const isFood=(s:{versions:PlanetVersions})=>s.versions.engineVersion===PLANET_FOOD_TASK_PINS.engineVersion;
const foodOperation=(q:Request):q is FoodOperation=>q.operation==='foodCommand'||q.operation==='foodReceipt'||q.operation==='foodHeartbeat';
const matchOf=(q:Request):string|null=>q.operation==='create'||q.operation==='requestAdmission'?null:
  q.operation==='command'||q.operation==='foodCommand'?q.request.matchId:q.matchId;
const uuid=(value:unknown)=>{const h=hash(value);return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};

/** Private candidate coordinator. No Firebase globals, nested transactions or historical clock changes. */
export function createPlanetFoodCoordinator<S extends PlanetStateEnvelope,T extends FoodServiceSession<S>>(d:{
  store:PlanetPersistence;engine:PlanetEnginePort<S>;clock:()=>number;newId:()=>string;
  newContext:()=>PlanetContext;newRecoveryCode:()=>string;
  waitForBotWake?:(delayMs:number)=>Promise<void>;
  load:(tx:PlanetReadTransaction,matchId:string)=>Promise<T>;
  publish:(tx:PlanetTransaction,s:T,ctx?:PlanetContext)=>Promise<void>;
  record:(tx:PlanetTransaction,s:T,event:Record<string,unknown>)=>void;
  snapshot:(s:T,uid:string,serverNowMs?:number,matchScreenDetails?:boolean)=>PlanetSessionSnapshot;
  chooseOrdinaryBot:(view:ReturnType<PlanetEnginePort<S>['projectPlanetPlayer']>)=>PlanetCommandRequest['command']|null;
  limit:(tx:PlanetTransaction,uid:string,now:number)=>Promise<void>;
  reject:(code:FailureCode)=>never;
}){
  const {store,clock}=d;
  const inbox=store.nextFoodInboxIntent?createPlanetFoodInbox(store,clock):null;
  const worker=inbox?createPlanetFoodInboxWorker({store,inbox,clock,newId:d.newId,step:stepInbox}):null;
  function inboxPorts(){
    if(!inbox||!worker)throw new Error('Missing private Food inbox storage');
    return {inbox,worker};
  }
  type HumanBinding={session:T;seatId:SeatId;bindingRevision:number};
  type DetachedHuman=HumanBinding&({operation:'foodCommand'}
    |{operation:'foodHeartbeat';observedControl:Control|null});
  const readOnly=<R>(operation:(tx:PlanetReadTransaction)=>Promise<R>):Promise<R>=>
    store.readOnly?store.readOnly(operation):store.transaction(operation);
  const engine=()=>{
    for(const name of ['applyPlanetFoodCommand','setPlanetFoodPresence','projectPlanetFoodPublic','projectPlanetFoodPlayer'] as const)
      if(typeof d.engine[name]!=='function')throw new Error('Food runtime ports required');
    return d.engine as Engine<S>;
  };
  const response=(result:unknown,at:number):PlanetServiceResponse=>({ok:true,serverTimeMs:at,result});
  const member=(s:T,uid:string)=>s.members.find(m=>m.controller==='human'&&m.uid===uid);
  const own=(s:T,uid:string)=>member(s,uid)??d.reject('FORBIDDEN');
  const participant=(s:T,uid:string)=>s.hostUid===uid||!!member(s,uid)||s.displays.includes(uid);
  const host=(s:T,uid:string)=>{if(s.hostUid!==uid)d.reject('FORBIDDEN');};
  const service=(s:T)=>s.foodService??=( {leases:{},botWakes:{},scheduler:null} );
  async function contacts(tx:PlanetReadTransaction,matchId:string):Promise<Contacts>{
    const value=await tx.get<Contacts>(contactKey(matchId));if(value===null)return {};
    if(typeof value!=='object'||Array.isArray(value))throw new Error('Invalid Food contact metadata');
    for(const [id,c] of Object.entries(value))if(!/^seat-[1-9]$/.test(id)||!c||typeof c!=='object'
      ||Object.keys(c).sort().join(',')!=='admittedAt,bindingRevision,expiresAt,taskId'
      ||typeof c.taskId!=='string'||c.taskId.length===0||!Number.isSafeInteger(c.bindingRevision)||c.bindingRevision<1
      ||!Number.isSafeInteger(c.admittedAt)||c.admittedAt<0||!Number.isSafeInteger(c.expiresAt)
      ||c.expiresAt-c.admittedAt!==FOOD_PRESENCE_LEASE_MS)throw new Error('Invalid Food contact metadata');
    return value;
  }
  function effectiveLeases(s:T,renewals:Contacts,at:number):FoodServiceState['leases']{
    const leases=structuredClone(service(s).leases);
    if(!s.state||s.status!=='running')return leases;
    for(const [id,c] of Object.entries(renewals) as [SeatId,Contact][]){
      const lease=leases[id],m=s.members.find(m=>m.seatId===id&&m.controller==='human');
      const task=engine().projectPlanetFoodPlayer(s.state,id,at).participantTask,person=task?.people.find(p=>p.seatId===id);
      // These are authenticated transport renewals, never reconnects. An old task,
      // revoked binding, future contact or already-offline lease gains no authority.
      if(lease&&!lease.offline&&m?.bindingRevision===c.bindingRevision&&lease.taskId===c.taskId
        &&task?.taskId===c.taskId&&task.stage!=='ENDED'&&person?.alive&&person.online
        &&c.admittedAt<=at&&c.expiresAt>lease.expiresAt)leases[id]={...lease,expiresAt:c.expiresAt};
    }
    return leases;
  }
  const receiptPath=(q:Request,uid:string,actor:SeatId|null):string|null=>q.operation==='foodCommand'
    ?key('food-command',[q.request.matchId,actor,q.request.commandId]):q.operation==='command'
      ?key('command',[q.request.matchId,actor,q.request.commandId]):'requestId' in q?key('operation',[uid,q.requestId]):null;
  function derived(root:PlanetContext,n:number,at:number):PlanetContext{
    const base=[root.nextPhaseId,root.nextDeadlineToken,root.random,n];
    return {now:at,nextPhaseId:uuid([...base,'phase']),nextDeadlineToken:uuid([...base,'deadline']),
      random:Array.from({length:64},(_,i)=>parseInt(hash([...base,'random',i]).slice(0,13),16)/0x10000000000000),
      foodIds:{requestId:uuid([...base,'request']),taskId:uuid([...base,'task']),
        winchControlSessionId:uuid([...base,'winch']),panelControlSessionId:uuid([...base,'panel'])}};
  }
  async function inspectSession(tx:PlanetReadTransaction,matchId:string):Promise<T|null>{
    const saved=await tx.get<T>('session/'+matchId);
    if(saved&&Object.hasOwn(saved,'foodAuthorityProfile')&&saved.foodAuthorityProfile!==PLANET_FOOD_OWNER_INBOX_PROFILE)
      throw new Error('Unsupported saved Planet Food authority profile');
    return saved;
  }
  const inspect=(matchId:string)=>readOnly(tx=>inspectSession(tx,matchId));
  const technicalContext=(owner:string,now:number):PlanetContext=>({now,nextPhaseId:owner,nextDeadlineToken:d.newId(),random:[]});
  async function acquireWorker(matchId:string):Promise<string|null>{
    const live=await readOnly(tx=>tx.get<BotWorkerLease>(workerKey(matchId)));
    if(live&&live.expiresAt>clock())return null;
    const owner=d.newId();
    return withSessionWriter(matchId,writer=>store.transaction(async tx=>{
      // Every multi-key Food transaction locks the session before worker/control/entry records.
      const s=await d.load(tx,matchId);
      await tx.get<Control>(controlKey(matchId));
      const guard=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));requirePrefixOwner(guard,writer,0,clock());
      const previous=await tx.get<BotWorkerLease>(workerKey(matchId)),now=clock();
      requirePrefixOwner(guard,writer,0,now);
      if(previous&&previous.expiresAt>now)return null;
      if(s.status!=='running'||!s.state)return null;
      tx.set(workerKey(matchId),{owner,expiresAt:now+FOOD_BOT_WORKER_LEASE_MS} satisfies BotWorkerLease);
      // Acquiring and its recovery wake commit together; this namespace does not trigger runBots.
      await d.publish(tx,s,technicalContext(owner,now));
      return owner;
    }));
  }
  async function refreshWorker(matchId:string,owner:string):Promise<boolean>{
    const unchanged=await readOnly(async tx=>{
      const s=await d.load(tx,matchId),lease=await tx.get<BotWorkerLease>(workerKey(matchId)),now=clock();
      if(!lease||lease.owner!==owner||lease.expiresAt<=now||s.status!=='running'||!s.state)return false;
      return lease.expiresAt-now>FOOD_BOT_WORKER_LEASE_MS/2?true:null;
    });
    if(unchanged!==null)return unchanged;
    return withSessionWriter(matchId,writer=>store.transaction(async tx=>{
      const s=await d.load(tx,matchId);
      await tx.get<Control>(controlKey(matchId));
      const guard=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));requirePrefixOwner(guard,writer,0,clock());
      const lease=await tx.get<BotWorkerLease>(workerKey(matchId)),now=clock();
      requirePrefixOwner(guard,writer,0,now);
      if(!lease||lease.owner!==owner||lease.expiresAt<=now)return false;
      if(s.status!=='running'||!s.state)return false;
      if(lease.expiresAt-now>FOOD_BOT_WORKER_LEASE_MS/2)return true;
      tx.set(workerKey(matchId),{owner,expiresAt:now+FOOD_BOT_WORKER_LEASE_MS} satisfies BotWorkerLease);
      await d.publish(tx,s,technicalContext(owner,now));
      return true;
    }));
  }
  async function releaseWorker(matchId:string,owner:string):Promise<void>{
    const current=await readOnly(tx=>tx.get<BotWorkerLease>(workerKey(matchId)));if(!current||current.owner!==owner)return;
    await withSessionWriter(matchId,writer=>store.transaction(async tx=>{
      const s=await d.load(tx,matchId);
      await tx.get<Control>(controlKey(matchId));
      const guard=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));requirePrefixOwner(guard,writer,0,clock());
      const lease=await tx.get<BotWorkerLease>(workerKey(matchId));
      if(!lease||lease.owner!==owner)return;
      const at=clock();requirePrefixOwner(guard,writer,0,at);
      tx.delete(workerKey(matchId));
      // Re-arm any bot window suppressed while owned, in the same commit as release.
      await d.publish(tx,s,technicalContext(owner,at));
    }));
  }
  function requirePrefixOwner(lease:PrefixWorkerLease|null,owner:string,throughSequence:number,at:number):void{
    if(!lease||lease.owner!==owner||!Number.isSafeInteger(at)||lease.expiresAt<=at||lease.throughSequence!==throughSequence)throw new LostPrefixWorkerLease();
  }
  async function withSessionWriter<R>(matchId:string,operation:(owner:string)=>Promise<R>,
    beforeClaim?:(tx:PlanetReadTransaction,at:number)=>Promise<void>,readWhileWaiting?:()=>Promise<R|null>):Promise<R>{
    const started=performance.now();
    let finishWait=beginPlanetTiming('sessionWriterWait'),contended=false,nextReadAt=started;
    try{
      while(performance.now()-started<PREFIX_WAIT_BUDGET_MS){
        const current=await readOnly(tx=>tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId)));
        if(readWhileWaiting&&contended&&performance.now()>=nextReadAt){
          if(performance.now()-started>=PREFIX_WAIT_BUDGET_MS)break;
          // A preceding writer may have resolved the condition that sent this READ
          // here. Recheck the normal snapshot fence without claiming the writer.
          const observed=await timePlanetStage('readWhileWriterWait',readWhileWaiting);
          if(observed!==null)return observed;
          const now=performance.now();
          if(now-started>=PREFIX_WAIT_BUDGET_MS)break;
          nextReadAt=now+FOOD_SNAPSHOT_INTERVAL_MS;
        }
        if(current&&current.expiresAt>clock()){
          contended=true;await new Promise<void>(resolve=>setTimeout(resolve,PREFIX_POLL_MS));continue;
        }
        const claim=await acquirePrefixWorker(matchId,0,beforeClaim,current===null);
        if(claim.owner===null){contended=true;continue;}
        finishWait?.();finishWait=undefined;
        // A writer attempt can have persisted an ordered READ before losing its
        // lease on retry. Never reroute that invocation to the snapshot path.
        readWhileWaiting=undefined;
        let committed=false;
        try{const result=await operation(claim.owner);committed=true;return result;}
        catch(error){if(!(error instanceof LostPrefixWorkerLease))throw error;}
        finally{await releasePrefixWorker(matchId,claim.owner,committed);}
        finishWait=beginPlanetTiming('sessionWriterWait');
      }
      throw new Error('Food Session writer requires a later durable continuation');
    }finally{
      finishWait?.();
    }
  }
  async function acquirePrefixWorker(matchId:string,throughSequence:number,beforeClaim?:(tx:PlanetReadTransaction,at:number)=>Promise<void>,expectMissing=false,recoveryWakeId?:string):Promise<{owner:string|null;expiresAt:number}>{
    const owner=d.newId();
    try{return await store.transaction(async tx=>{
      // The RO observation is advisory. Atomic create decides a missing-lease
      // race without taking a shared read lock on that same missing record.
      const create=expectMissing&&tx.create?tx.create.bind(tx):null;
      const previous=create?null:await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId)),now=clock();
      if(previous&&previous.expiresAt>now)return {owner:null,expiresAt:previous.expiresAt};
      const expiresAt=now+FOOD_PREFIX_WORKER_LEASE_MS;
      if(!Number.isSafeInteger(now)||!Number.isSafeInteger(expiresAt))throw new Error('Invalid prefix lease clock');
      if(beforeClaim)await beforeClaim(tx,now);
      const phaseId=uuid(['food-prefix-worker',matchId,owner,'phase']),deadlineToken=uuid(['food-prefix-worker',matchId,owner,'deadline']);
      const taskId=recoveryWakeId??hash([matchId,phaseId,deadlineToken]);
      const write=create??tx.set.bind(tx);
      write(prefixWorkerKey(matchId),{owner,expiresAt,throughSequence,wakeTaskId:taskId} satisfies PrefixWorkerLease);
      // A delivered ingress wake already durably covers this target. Its retry and
      // repair paths stay live until the exact response is committed.
      if(recoveryWakeId===undefined)
        write('deadline/'+taskId,{matchId,phaseId,deadlineToken,kind:'game',taskId,endsAt:expiresAt,status:'pending',
          nextAttemptAt:expiresAt,...(throughSequence===0?{sessionWriterRecovery:true}:{ingressSequence:throughSequence})} satisfies PlanetDeadlineJob);
      return {owner,expiresAt};
    });}catch(error){
      if(!(error instanceof PlanetAtomicCreateConflict))throw error;
      // Only the adapter's proven create conflict is a lost claim. A later RO
      // poll observes the actual owner/expiry; no ambiguous commit is flattened.
      return {owner:null,expiresAt:0};
    }
  }
  async function refreshPrefixWorker(matchId:string,owner:string):Promise<boolean>{
    return store.transaction(async tx=>{
      const lease=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId)),now=clock();
      if(!lease||lease.owner!==owner||lease.expiresAt<=now)return false;
      if(lease.expiresAt-now>FOOD_PREFIX_WORKER_LEASE_MS/2)return true;
      tx.set(prefixWorkerKey(matchId),{...lease,expiresAt:now+FOOD_PREFIX_WORKER_LEASE_MS});
      // The original wake can wait for this refreshed lease; its identity/time is
      // never rewritten, so an already dispatched task remains a recovery path.
      return true;
    });
  }
  async function releasePrefixWorker(matchId:string,owner:string,committed=false):Promise<void>{
    await timePlanetStage('cleanup',()=>store.transaction(async tx=>{
      const lease=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));
      if(!lease||lease.owner!==owner)return;
      const complete=lease.throughSequence===0?committed:(await tx.get<Entry>(entryKey(matchId,lease.throughSequence)))?.response;
      const wake=await tx.get<PlanetDeadlineJob>('deadline/'+lease.wakeTaskId);
      tx.delete(prefixWorkerKey(matchId));
      // A failed/bounded attempt must retain its independent recovery wake even
      // after yielding ownership; only a durable target response retires it.
      if(complete&&wake&&wake.status!=='complete')tx.set('deadline/'+lease.wakeTaskId,{...wake,status:'complete'});
    }));
  }
  async function foodRate(tx:PlanetReadTransaction,uid:string,q:Request|null,at:number,previous?:TransportRate|null){
    const c=q?.operation==='foodCommand'?q.request.command:null;
    const closure=c?.type==='TASK_PRESS'&&(c.input.kind==='HOLD_RECOVER_OFF'||c.input.kind==='HOLD'&&c.input.edge==='UP');
    const budget=q?.operation==='read'?'snapshot':q?.operation==='foodHeartbeat'?'presence':closure?'closure'
      :q?.operation==='foodCommand'||q?.operation==='command'?'input':'control';
    const path=key('foodTransportRate',[uid,budget]),old=await tx.get<TransportRate>(path);
    if(previous!==undefined&&hash(previous)!==hash(old))throw new Error('Unconfirmed Food snapshot');
    if(q?.operation==='read'&&old?.lastSnapshotAt!==undefined&&at<old.lastSnapshotAt)
      throw new Error('Backward Food snapshot clock');
    const current=!old||at-old.since>=60_000?{since:at,count:0}:old;
    if(current.count>=FOOD_TASK_TRANSPORT.requestsPerMinute[budget])d.reject('RATE_LIMITED');
    const next:TransportRate={...current,count:current.count+1};
    if(q?.operation==='read')next.lastSnapshotAt=at;
    return {path,old,next};
  }
  async function limitFood(tx:PlanetTransaction,uid:string,q:Request|null,at:number):Promise<void>{
    const {path,next}=await foodRate(tx,uid,q,at);
    tx.set(path,next);
  }
  async function preflightAdmission(matchId:string,uid:string,q:Request,expected?:{seatId:SeatId;bindingRevision:number}){
    return readOnly(async tx=>{
      const s=await d.load(tx,matchId),actor=authorize(s,uid,q),bindingRevision=actor?s.members.find(m=>m.seatId===actor)!.bindingRevision:null;
      if(expected&&(actor!==expected.seatId||bindingRevision!==expected.bindingRevision))d.reject('FORBIDDEN');
      const rk=receiptPath(q,uid,actor),fingerprint=hash(q);
      const original=async(reader:PlanetReadTransaction):Promise<AdmissionResult|null>=>{
        if(!rk)return null;
        const stored=await reader.get<Stored>(rk);
        if(stored){if(stored.fingerprint!==fingerprint)d.reject(q.operation==='command'?'COMMAND_ID_CONFLICT':'REQUEST_ID_CONFLICT');
          return {sequence:0,response:stored.response};}
        const pending=await reader.get<Pending>(key('foodPending',rk));
        if(!pending)return null;if(pending.fingerprint!==fingerprint)d.reject('COMMAND_ID_CONFLICT');
        const entry=await reader.get<Entry>(entryKey(matchId,pending.sequence));if(!entry)throw new Error('Missing admitted Food input');
        return {sequence:pending.sequence,response:entry.response};
      };
      const token=async(reader:PlanetReadTransaction,at:number)=>{
        if(q.operation!=='redeemRecovery')return;
        const value=await reader.get<{seatId:SeatId;bindingRevision:number;expiresAt:number;used:boolean}>(key('recovery',[matchId,q.recoveryCode]));
        if(!value||value.used||at>=value.expiresAt||member(s,uid)
          ||!s.members.some(m=>m.seatId===value.seatId&&m.controller==='human'&&m.bindingRevision===value.bindingRevision))d.reject('FORBIDDEN');
      };
      const prior=await original(tx);
      if(prior===null){const at=clock();await token(tx,at);await foodRate(tx,uid,q,at);}
      return {prior,actor,bindingRevision,beforeClaim:async(reader:PlanetReadTransaction,at:number)=>{
        // Presence is only a signal. Never return a receipt/conflict using this
        // captured seat key without a fresh same-snapshot authorization below.
        if(rk&&(await reader.get<Stored>(rk)||await reader.get<Pending>(key('foodPending',rk))))throw new RecoveredAdmission();
        await token(reader,at);await foodRate(reader,uid,q,at);
      }};
    });
  }
  function renewOwnConnection(s:T,actor:SeatId|null,ctx:PlanetContext,tx:PlanetTransaction,sequence:number):void{
    if(actor===null||!s.state||s.status!=='running')return;
    const e=engine(),p=e.projectPlanetFoodPlayer(s.state,actor,ctx.now).participantTask;
    if(!p||p.stage==='ENDED'||!p.people.find(person=>person.seatId===actor)?.alive)return;
    const f=service(s),lease=f.leases[actor];
    if(!lease||lease.taskId!==p.taskId)return;
    if(lease.offline){
      s.state=e.setPlanetFoodPresence(s.state,actor,true,ctx);
      d.record(tx,s,{kind:'FOOD_PRESENCE',actorSeatId:actor,online:true,context:ctx,ingressSequence:sequence});
    }
    f.leases[actor]={taskId:p.taskId,expiresAt:ctx.now+FOOD_PRESENCE_LEASE_MS,offline:false};
  }

  /** Called by the enclosing publisher. Wrapper timing is private and never overwrites public phase time/token. */
  async function schedule(tx:PlanetTransaction,s:T,ctx:PlanetContext):Promise<void>{
    if(!isFood(s)||!s.state)return;
    const f=service(s),control=await tx.get<Control>(controlKey(s.matchId));
    const worker=await tx.get<BotWorkerLease>(workerKey(s.matchId)),technicalNow=clock();
    // Technical worker publications must also see private renewals, otherwise an
    // old cached expiry would continually rearm an already elapsed presence wake.
    f.leases=effectiveLeases(s,await contacts(tx,s.matchId),ctx.now);
    const live=s.status==='running'&&worker!==null&&worker.expiresAt>technicalNow;
    const times=[...(s.status==='running'?[d.engine.planetDeadlineAt(s.state),...Object.values(f.leases).filter(l=>l&&!l.offline).map(l=>l!.expiresAt),
      ...Object.values(f.botWakes).filter(at=>!live||at!==undefined&&at>technicalNow)]:[]),
      ...(live?[worker.expiresAt]:[]),...(control&&control.processedSequence<control.nextSequence-1?[ctx.now]:[])]
      .filter((v):v is number=>typeof v==='number');
    const at=times.length?Math.min(...times):null;
    if(at===null){f.scheduler=null;return;}
    const prior=f.scheduler;
    const routing=s.foodAuthorityProfile?await activeInboxRoute(tx,s):null;
    if(routing){
      if(prior?.phaseId===s.state.phase.id&&prior.endsAt===at)return;
      const token=uuid(['food-inbox-scheduler',ctx.nextDeadlineToken,s.state.phase.id,at]);
      f.scheduler={phaseId:s.state.phase.id,token,endsAt:at};
      if(!store.watchFoodInbox)inboxPorts().worker.stage(tx,routing.scope,'scheduler:'+token,at);
      return;
    }
    const old=prior?await tx.get<PlanetDeadlineJob>('deadline/'+hash([s.matchId,prior.phaseId,prior.token])):null;
    if(prior&&prior.phaseId===s.state.phase.id&&prior.endsAt===at&&old?.status!=='complete')return;
    const token=uuid(['food-scheduler',ctx.nextDeadlineToken,s.state.phase.id,at]);
    f.scheduler={phaseId:s.state.phase.id,token,endsAt:at};
    const taskId=hash([s.matchId,s.state.phase.id,token]);
    const path='deadline/'+taskId,existing=await tx.get<PlanetDeadlineJob>(path);
    if(!existing)tx.set(path,{matchId:s.matchId,phaseId:s.state.phase.id,deadlineToken:token,endsAt:at,kind:'game',
      taskId,status:'pending',nextAttemptAt:Math.min(ctx.now,at)} satisfies PlanetDeadlineJob);
  }
  function authorize(s:T,uid:string,q:Request):SeatId|null{
    if(q.operation==='redeemRecovery')return member(s,uid)?.seatId??null;
    if(!participant(s,uid))d.reject('FORBIDDEN');
    if(q.operation==='foodCommand'||q.operation==='foodReceipt'||q.operation==='foodHeartbeat'||q.operation==='command'||q.operation==='receipt')return own(s,uid).seatId;
    if(q.operation==='advance'||q.operation==='runBots'||q.operation==='abort'||q.operation==='issueRecovery')host(s,uid);
    return member(s,uid)?.seatId??null;
  }
  async function admit(matchId:string,uid:string|null,q:Request|null,options:{
    bot?:SeatId;job?:Entry['job'];dedup?:string;workerOwner?:string;
    /** Server-only original planning window; never a command or saved-state field. */
    lockWindowEndsAt?:number;
    human?:DetachedHuman;
    trySnapshotWhileWaiting?:boolean;
    inboxAuthority?:PlanetFoodInboxAuthority;
    inboxIntent?:PlanetFoodInboxIntent;
  }={}):Promise<AdmissionResult>{
    if(options.human&&options.human.operation!==q?.operation)throw new Error('Invalid detached Food operation');
    let sampled:PlanetContext|undefined,recoveryCode:string|undefined;
    const preflight=!options.inboxAuthority&&!options.human&&uid!==null&&q?await preflightAdmission(matchId,uid,q):null;
    if(preflight?.prior)return preflight.prior;
    const perform=(writer?:string):Promise<AdmissionResult>=>store.transaction(async tx=>{
      const s=options.human?.session??await d.load(tx,matchId);if(!isFood(s))d.reject('NOT_ALLOWED');engine();
      // Detached human admission never locks Session. All admissions take Control
      // before receipt/pending/rate records, matching processing's lock order.
      const observedControl=await tx.get<Control>(controlKey(matchId));
      // The consistent capture is authority only while Control is unchanged.
      // A pending prefix is allowed; its earlier recovery is checked again at apply.
      if(options.human?.operation==='foodHeartbeat'&&hash(observedControl)!==hash(options.human.observedControl))
        return {sequence:0,response:null,refresh:true};
      const control=observedControl??freshControl();
      if(options.inboxAuthority){
        const route=await inboxPorts().worker.requireOwner(tx,options.inboxAuthority);
        if(route.closedAt!==null)d.reject('NOT_ALLOWED');
        if(control.processedSequence<route.cutoverThrough)throw new Error('Undrained Food cutover prefix');
      }else if(s.foodAuthorityProfile&&await activeInboxRoute(tx,s))throw new FoodInboxMoved();
      const settle=(result:AdmissionResult,admittedAt?:number)=>{
        const intent=options.inboxIntent;
        if(intent){
          const resultProgress=result.response?{kind:'resolved' as const,response:result.response}:
            {kind:'admitted' as const,sequence:result.sequence,admittedAt:admittedAt!};
          inboxPorts().inbox.consume(tx,intent,resultProgress);
        }
        return result;
      };
      const guard=writer===undefined?null:await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));
      if(writer!==undefined)requirePrefixOwner(guard,writer,0,clock());
      const renewals=options.bot||options.job?await contacts(tx,matchId):null;
      let actor:SeatId|null=null,binding:number|null=null;
      if(options.human){actor=options.human.seatId;binding=options.human.bindingRevision;
      }else if(options.bot){
        const bot=s.members.find(m=>m.controller==='bot'&&m.seatId===options.bot)??d.reject('FORBIDDEN');
        actor=bot.seatId;binding=bot.bindingRevision;
        const prior=await tx.get<BotIntent>(key('foodBotIntent',[matchId,options.bot]));
        if(prior&&!prior.done){const pending=await tx.get<Entry>(entryKey(matchId,prior.sequence));
          if(!pending)throw new Error('Missing bot input');return {sequence:prior.sequence,response:pending.response};}
      }else if(uid!==null&&q){actor=authorize(s,uid,q);binding=actor?s.members.find(m=>m.seatId===actor)!.bindingRevision:null;}
      if(options.inboxIntent&&(actor!==options.inboxIntent.binding.seatId||binding!==options.inboxIntent.binding.revision))
        d.reject('FORBIDDEN');
      const fingerprint=hash(q??{clock:options.job??'read'});
      const rk=q?receiptPath(q,uid??'server-bot',actor):null;
      if(rk){
        const previous=await tx.get<Stored>(rk);
        if(previous){if(previous.fingerprint!==fingerprint)d.reject(q?.operation==='foodCommand'||q?.operation==='command'?'COMMAND_ID_CONFLICT':'REQUEST_ID_CONFLICT');
          return settle({sequence:0,response:previous.response});}
      }
      const dk=rk?key('foodPending',rk):options.dedup??null;
      if(dk){const previous=await tx.get<Pending>(dk);if(previous){
        if(previous.fingerprint!==fingerprint)d.reject('COMMAND_ID_CONFLICT');
        const entry=await tx.get<Entry>(entryKey(matchId,previous.sequence));
        if(!entry)throw new Error('Missing admitted Food input');
        return settle({sequence:previous.sequence,response:entry.response},entry.context.now);}}
      let sourceJob:PlanetDeadlineJob|null=null;
      if(options.job){
        const current=service(s).scheduler;
        sourceJob=await tx.get<PlanetDeadlineJob>('deadline/'+hash([matchId,options.job.phaseId,options.job.deadlineToken]));
        if(!sourceJob||sourceJob.status==='complete'||!s.state||!current
          ||current.phaseId!==options.job.phaseId||current.token!==options.job.deadlineToken)
          return {sequence:0,response:response({advanced:false},clock())};
      }
      // Only a committed attempt's sample becomes authority. A failed SDK attempt has no receipt point.
      const at=clock();if(!Number.isSafeInteger(at)||at<control.lastAdmittedAt||at<control.advancedThroughAt)throw new Error('Backward Food admission clock');
      if(writer!==undefined)requirePrefixOwner(guard,writer,0,at);
      if(options.inboxAuthority&&at>=options.inboxAuthority.owner.expiresAt)throw new LostFoodInboxAuthority();
      if(renewals)service(s).leases=effectiveLeases(s,renewals,at);
      if(options.workerOwner!==undefined){
        const lease=await tx.get<BotWorkerLease>(workerKey(matchId));
        if(!lease||lease.owner!==options.workerOwner||lease.expiresAt<=at)throw new LostBotWorkerLease();
      }
      if(options.bot&&q?.operation==='foodCommand'&&q.request.command.type==='TASK_PRESS'){
        const end=options.lockWindowEndsAt;
        if(q.request.command.input.kind==='PANEL_LOCK'&&(end===undefined||!Number.isSafeInteger(end)||at>=end))return {sequence:0,response:null,refresh:true};
        const due=s.state?engine().planetDeadlineAt(s.state):null;
        const presenceDue=Object.values(service(s).leases).some(l=>l&&!l.offline&&l.expiresAt<=at);
        // This is still an uncommitted proposal. Recheck after every SDK retry at
        // the actual admission clock, never retime an already-admitted input.
        if(!s.state||s.status!=='running'||control.processedSequence<control.nextSequence-1||presenceDue)return {sequence:0,response:null,refresh:true};
        const engineDue=due!==null&&due<=at;
        if(engineDue&&!(q.request.command.input.kind==='PANEL_LOCK'&&d.engine.hasOnlyDuePlanetFoodWarnings?.(s.state,at)===true))
          return {sequence:0,response:null,refresh:true};
        const current=engine().projectPlanetFoodPlayer(s.state,options.bot,at),fresh=chooseFoodBotInput(current).command;
        const lockCurrent=canAdmitFoodBotPanelLock(current,q.request.command);
        // Admission is not advancement. processOne still records every original
        // warning boundary before applying this input in the same ordered entry.
        if(engineDue&&!lockCurrent||(fresh===null||hash(fresh)!==hash(q.request.command))&&!lockCurrent)return {sequence:0,response:null,refresh:true};
      }
      if(sourceJob){
        const lease=await tx.get<BotWorkerLease>(workerKey(matchId));
        const physical=s.state?engine().planetDeadlineAt(s.state):null;
        const presenceDue=Object.values(service(s).leases).some(l=>l&&!l.offline&&l.expiresAt<=at);
        if(lease&&lease.expiresAt>at&&!(physical!==null&&physical<=at)&&!presenceDue){
          // Atomic with the lease check: a bot-only delivery cannot race a newly
          // acquired owner and amplify the queue with another redundant CLOCK.
          tx.set('deadline/'+sourceJob.taskId,{...sourceJob,status:'complete'});
          await d.publish(tx,s,technicalContext(lease.owner,at));
          const pending=control.processedSequence<control.nextSequence-1;
          return {sequence:pending?control.nextSequence-1:0,response:pending?null:response({advanced:false},at)};
        }
      }
      // Exact own retries/lookup have already returned; only a genuinely new authenticated admission spends rate budget.
      if(uid!==null)await limitFood(tx,uid,q,at);
      sampled??=d.newContext();
      if(!sampled.foodIds)sampled.foodIds={requestId:d.newId(),taskId:d.newId(),winchControlSessionId:d.newId(),panelControlSessionId:d.newId()};
      const ctx={...structuredClone(sampled),now:at};
      if(q?.operation==='redeemRecovery'){
        const token=await tx.get<{seatId:SeatId;bindingRevision:number;expiresAt:number;used:boolean}>(key('recovery',[matchId,q.recoveryCode]));
        if(!token||token.used||at>=token.expiresAt||member(s,uid!))d.reject('FORBIDDEN');
        const target=s.members.find(m=>m.seatId===token.seatId&&m.controller==='human'&&m.bindingRevision===token.bindingRevision);
        if(!target)d.reject('FORBIDDEN');actor=target.seatId;binding=target.bindingRevision;
      }
      if(q?.operation==='issueRecovery')recoveryCode??=d.newRecoveryCode();
      const sequence=control.nextSequence;
      if(!Number.isSafeInteger(sequence+1))throw new Error('Food ingress sequence exhausted');
      const entry:Entry={sequence,matchId,uid,actorSeatId:actor,bindingRevision:binding,request:q,fingerprint,context:ctx,
        boundaryOrdinal:0,receiptPath:rk,botIntentPath:options.bot?key('foodBotIntent',[matchId,options.bot]):null,
        recoveryCode:recoveryCode??null,job:options.job??null,response:null};
      if(options.human&&(q?.operation==='foodCommand'||q?.operation==='foodHeartbeat')){
        const phaseId=q.operation==='foodCommand'?q.request.phaseId:s.state?.phase.id;
        if(!phaseId)throw new Error('Missing detached Food phase');
        // Heartbeat has no client phase/request ID. The captured phase names only
        // this technical wake; its saved Task identity is still checked at apply.
        entry.job={phaseId,deadlineToken:uuid(['food-ingress',ctx.nextDeadlineToken,sequence]),kind:'game'};
        const taskId=hash([matchId,entry.job.phaseId,entry.job.deadlineToken]);
        tx.set('deadline/'+taskId,{matchId,...entry.job,taskId,endsAt:at,status:'pending',nextAttemptAt:at,
          ingressSequence:sequence} satisfies PlanetDeadlineJob);
      }
      tx.set(entryKey(matchId,sequence),entry);
      tx.set(controlKey(matchId),{...control,nextSequence:sequence+1,lastAdmittedAt:at});
      if(dk)tx.set(dk,{sequence,fingerprint} satisfies Pending);
      if(entry.botIntentPath&&q)tx.set(entry.botIntentPath,{sequence,request:q,retryAt:null,done:false} satisfies BotIntent);
      // Admission itself has no gameplay publication; the private pending prefix still gets a durable wake.
      if(!options.human&&!options.inboxAuthority)await d.publish(tx,s,ctx);
      return settle({sequence,response:null},at);
    });
    const readWhileWaiting=options.trySnapshotWhileWaiting&&q?.operation==='read'&&uid!==null?async():Promise<AdmissionResult|null>=>{
      const observed=await tryFastRead(q,uid,true);
      // Each wait recheck gets one capture. A fresh fence miss stays in the
      // original bounded wait and can be reconsidered at its next interval.
      return observed===null||typeof observed==='string'?null:{sequence:0,response:observed};
    }:undefined;
    try{return options.human||options.inboxAuthority?await perform():await withSessionWriter(matchId,owner=>perform(owner),preflight?.beforeClaim,readWhileWaiting);}
    catch(error){
      if(error instanceof RecoveredAdmission&&preflight&&uid!==null&&q){
        const expected=q.operation==='command'&&preflight.actor!==null?{seatId:preflight.actor,bindingRevision:preflight.bindingRevision!}:undefined;
        const current=await preflightAdmission(matchId,uid,q,expected);if(current.prior)return current.prior;
        throw new Error('Previously observed Food admission disappeared');
      }
      throw error;
    }
  }
  async function humanFoodCommand(matchId:string,uid:string,q:Extract<Request,{operation:'foodCommand'}>,initial:T):Promise<PlanetServiceResponse>{
    let binding:HumanBinding|undefined,failed=false,failure:unknown;
    try{
      const actor=own(initial,uid);
      binding={session:initial,seatId:actor.seatId,bindingRevision:actor.bindingRevision};
      const human={...binding,operation:'foodCommand' as const};
      const admitted=await timePlanetStage('admission',()=>admit(matchId,uid,q,{human}));
      if(admitted.response===null)await drainThrough(matchId,admitted.sequence);
    }catch(error){failed=true;failure=error;}
    // Recheck even duplicate/conflict/error paths. A recovered seat can now have
    // another owner and another private receipt at the same seat-scoped key.
    const final=await timePlanetStage('finalReceipt',()=>readOnly(async tx=>{
      const current=await d.load(tx,matchId),actor=own(current,uid);
      if(binding&&(actor.seatId!==binding.seatId||actor.bindingRevision!==binding.bindingRevision))d.reject('FORBIDDEN');
      const stored=await tx.get<Stored>(key('food-command',[matchId,actor.seatId,q.request.commandId]));
      if(!binding)return null;
      if(stored&&stored.fingerprint!==hash(q))d.reject('COMMAND_ID_CONFLICT');
      return stored?.response??null;
    }));
    // The freshly authorized, exact original remains authoritative after an earlier technical failure.
    if(final!==null)return final;
    if(failed)throw failure;
    throw new Error('Original Food receipt is not yet available');
  }

  async function humanFoodHeartbeat(matchId:string,uid:string,q:Extract<Request,{operation:'foodHeartbeat'}>):Promise<PlanetServiceResponse>{
    const started=performance.now();
    for(let attempt=0;attempt<MAX_HEARTBEAT_SNAPSHOT_ATTEMPTS&&performance.now()-started<PREFIX_WAIT_BUDGET_MS;attempt++){
      const captured=await readOnly(async tx=>{
        const session=await d.load(tx,matchId);
        if(!isFood(session)||!session.state||!['running','finished','aborted'].includes(session.status))d.reject('NOT_ALLOWED');
        const actor=own(session,uid),observedControl=await tx.get<Control>(controlKey(matchId));
        return {session,seatId:actor.seatId,bindingRevision:actor.bindingRevision,observedControl};
      });
      const admitted=await timePlanetStage('admission',()=>admit(matchId,uid,q,{human:{...captured,operation:'foodHeartbeat'}}));
      // Only a proven pre-write fence mismatch permits another capture. Storage
      // or acknowledgement errors propagate; an ambiguous admission is not retried.
      if(admitted.refresh)continue;
      return admitted.response??await drainThrough(matchId,admitted.sequence);
    }
    throw new Error('Food heartbeat requires a later fresh admission snapshot');
  }

  function syncParticipants(s:T,at:number):void{
    if(!s.state||s.status!=='running'){if(s.foodService){s.foodService.leases={};s.foodService.botWakes={};}return;}
    const e=engine(),f=service(s),pub=e.projectPlanetFoodPublic(s.state,at);
    const active=new Set<SeatId>();
    if(pub.step?.kind==='AWAY')for(const id of pub.step.awaySeatIds){
      const m=s.members.find(m=>m.seatId===id);if(!m||m.controller==='bot')continue;
      const p=e.projectPlanetFoodPlayer(s.state,id,at).participantTask;
      if(!p||p.stage==='ENDED'||!p.people.find(person=>person.seatId===id)?.alive)continue;
      active.add(id);
      if(f.leases[id]?.taskId!==p.taskId)f.leases[id]={taskId:p.taskId,expiresAt:p.startedAt+FOOD_PRESENCE_LEASE_MS,offline:false};
    }
    for(const id of Object.keys(f.leases) as SeatId[])if(!active.has(id))delete f.leases[id];
  }
  function drainBoundaries(s:T,entry:Entry,tx:PlanetTransaction):boolean{
    if(!s.state||s.status!=='running')return true;
    syncParticipants(s,entry.context.now);
    const f=service(s),e=engine();
    for(let pass=0;pass<MAX_BOUNDARIES_PER_COMMIT;pass++){
      const due=e.planetDeadlineAt(s.state!);
      const absence=Object.entries(f.leases).filter(([,l])=>l&&!l.offline).sort(([a,x],[b,y])=>x!.expiresAt-y!.expiresAt||Number(a.slice(5))-Number(b.slice(5)))[0];
      const absentAt=absence?.[1]?.expiresAt??null;
      const earliest=due===null?absentAt:absentAt===null?due:Math.min(due,absentAt);
      if(earliest===null||earliest>entry.context.now)return true;
      const ctx=derived(entry.context,entry.boundaryOrdinal++,earliest);
      if(due!==null&&due===earliest){
        ctx.phaseId=s.state!.phase.id;if(s.state!.deadlineToken)ctx.deadlineToken=s.state!.deadlineToken;
        const advanced=e.advancePlanetDeadline(s.state!,ctx);
        if(!advanced.advanced)throw new Error('Due Food boundary made no progress');
        s.state=advanced.state;d.record(tx,s,{kind:'DEADLINE',context:ctx,ingressSequence:entry.sequence});
        if(s.state.phase.kind==='FINISHED')s.status='finished';
      }else{
        const id=absence![0] as SeatId,lease=f.leases[id]!;
        lease.offline=true;
        s.state=e.setPlanetFoodPresence(s.state!,id,false,ctx);
        d.record(tx,s,{kind:'FOOD_PRESENCE',actorSeatId:id,online:false,context:ctx,ingressSequence:entry.sequence});
      }
      syncParticipants(s,earliest);
      if(s.status!=='running')return true;
    }
    return false;
  }
  async function apply(s:T,entry:Entry,tx:PlanetTransaction):Promise<PlanetServiceResponse>{
    const q=entry.request,ctx=entry.context,e=engine();
    if(!q)return response({advanced:entry.boundaryOrdinal>0},ctx.now);
    // A queued recovery is itself ordered. Later inputs admitted against its old committed
    // binding cannot acquire authority after that earlier recovery has revoked the identity.
    if(entry.uid!==null&&q.operation!=='redeemRecovery'){
      const current=authorize(s,entry.uid,q);
      if(current!==entry.actorSeatId||current!==null&&s.members.find(m=>m.seatId===current)?.bindingRevision!==entry.bindingRevision)d.reject('FORBIDDEN');
    }else if(entry.botIntentPath&&!s.members.some(m=>m.controller==='bot'&&m.seatId===entry.actorSeatId&&m.bindingRevision===entry.bindingRevision))d.reject('FORBIDDEN');
    if(q.operation==='read'){
      renewOwnConnection(s,entry.actorSeatId,ctx,tx,entry.sequence);
      return response(d.snapshot(s,entry.uid!,ctx.now,q.projection!==undefined),ctx.now);
    }
    if(q.operation==='advance'||q.operation==='runBots')return response(q.operation==='advance'?{advanced:entry.boundaryOrdinal>0}:{accepted:0},ctx.now);
    if(q.operation==='foodCommand'){
      if(!s.state)d.reject('NOT_ALLOWED');
      const applied=e.applyPlanetFoodCommand(s.state,entry.actorSeatId!,q.request,ctx);
      const receipt=parseFoodTaskReceipt(applied.receipt,q.request,entry.actorSeatId!);if(!receipt)throw new Error('Missing Food receipt');s.state=applied.state;
      if(receipt.receivedAt!==ctx.now)throw new Error('Food engine retimed admitted input');
      d.record(tx,s,{kind:'FOOD_COMMAND',actorSeatId:entry.actorSeatId,request:q.request,context:ctx,receipt,ingressSequence:entry.sequence,
        ...(entry.botIntentPath?{controller:'bot'}:{})});
      renewOwnConnection(s,entry.actorSeatId,ctx,tx,entry.sequence);
      return response({receipt},ctx.now);
    }
    if(q.operation==='command'){
      if(s.status!=='running'||!s.state)d.reject('NOT_ALLOWED');
      const applied=e.applyPlanetCommand(s.state,entry.actorSeatId!,q.request,ctx),receipt=PlanetReceiptSchema.parse(applied.receipt);
      if(receipt.matchId!==q.request.matchId||receipt.phaseId!==q.request.phaseId||receipt.commandId!==q.request.commandId)throw new Error('Ordinary receipt binding mismatch');
      s.state=applied.state;
      d.record(tx,s,{kind:'COMMAND',actorSeatId:entry.actorSeatId,request:q.request,context:ctx,receipt,
        ingressSequence:entry.sequence,...(entry.botIntentPath?{controller:'bot'}:{})});
      renewOwnConnection(s,entry.actorSeatId,ctx,tx,entry.sequence);
      return response({receipt},ctx.now);
    }
    if(q.operation==='foodHeartbeat'){
      if(s.status!=='running'||!s.state)d.reject('NOT_ALLOWED');
      const p=e.projectPlanetFoodPlayer(s.state,entry.actorSeatId!,ctx.now).participantTask;
      if(!p||p.taskId!==q.taskId||p.stage==='ENDED'||!p.people.find(x=>x.seatId===entry.actorSeatId)?.alive)d.reject('NOT_ALLOWED');
      const f=service(s),lease=f.leases[entry.actorSeatId!];
      if(!lease||lease.taskId!==q.taskId)d.reject('NOT_ALLOWED');
      if(lease.offline){
        s.state=e.setPlanetFoodPresence(s.state,entry.actorSeatId!,true,ctx);
        d.record(tx,s,{kind:'FOOD_PRESENCE',actorSeatId:entry.actorSeatId,online:true,context:ctx,ingressSequence:entry.sequence});
      }
      f.leases[entry.actorSeatId!]={taskId:q.taskId,expiresAt:ctx.now+FOOD_PRESENCE_LEASE_MS,offline:false};
      d.record(tx,s,{kind:'FOOD_HEARTBEAT',actorSeatId:entry.actorSeatId,taskId:q.taskId,
        leaseExpiresAt:ctx.now+FOOD_PRESENCE_LEASE_MS,context:ctx,ingressSequence:entry.sequence});
      return response({renewed:true},ctx.now);
    }
    if(q.operation==='abort'){
      if(s.status==='finished')d.reject('NOT_ALLOWED');
      if(s.state)s.state=e.abortPlanetGame(s.state,ctx);s.status='aborted';s.setup=null;
    }else if(q.operation==='issueRecovery'){
      const m=s.members.find(m=>m.seatId===q.seatId&&m.controller==='human')??d.reject('NOT_ALLOWED');
      tx.set(key('recovery',[s.matchId,entry.recoveryCode]),{seatId:m.seatId,bindingRevision:m.bindingRevision,expiresAt:ctx.now+15*60_000,used:false});
      d.record(tx,s,{kind:'OPERATION',operation:q.operation,requestId:q.requestId,context:ctx,ingressSequence:entry.sequence});
      return response({recoveryCode:entry.recoveryCode,expiresAt:ctx.now+15*60_000},ctx.now);
    }else if(q.operation==='redeemRecovery'){
      const path=key('recovery',[s.matchId,q.recoveryCode]);
      const token=await tx.get<{seatId:SeatId;bindingRevision:number;expiresAt:number;used:boolean}>(path);
      if(!token||token.used||ctx.now>=token.expiresAt)d.reject('FORBIDDEN');
      const m=s.members.find(m=>m.seatId===token.seatId&&m.controller==='human'&&m.bindingRevision===token.bindingRevision);
      if(!m||member(s,entry.uid!))d.reject('FORBIDDEN');
      const oldUid=m.uid;m.uid=entry.uid;m.bindingRevision++;
      s.admissions=s.admissions.filter(a=>a.uid!==oldUid&&a.uid!==entry.uid);
      s.displays=s.displays.filter(id=>id!==oldUid&&id!==entry.uid);
      if(s.hostUid===oldUid)s.hostUid=entry.uid!;
      token.used=true;tx.set(path,token);
      d.record(tx,s,{kind:'RECOVER',seatId:m.seatId,bindingRevision:m.bindingRevision,ingressSequence:entry.sequence});
      return response({matchId:s.matchId,seatId:m.seatId},ctx.now);
    }else d.reject('NOT_ALLOWED');
    d.record(tx,s,{kind:'OPERATION',operation:q.operation,context:ctx,ingressSequence:entry.sequence});
    return response({matchId:s.matchId},ctx.now);
  }
  function botsInFoodOrder(s:T,at:number,scoped:boolean){
    const step=scoped&&s.state?engine().projectPlanetFoodPublic(s.state,at).step:null;
    const away=step?.kind==='AWAY'?step.awaySeatIds:null;
    // The already-admitted prefix is considered before bot planning. During a
    // scoped AWAY period only the two away seats can obtain Task input offers.
    return s.members.filter(member=>member.controller==='bot'&&(!away||away.includes(member.seatId)));
  }
  function chooseSessionFoodBotInput(s:T,view:FoodTaskPlayerView):ReturnType<typeof chooseFoodBotInput>{
    const decision=chooseFoodBotInput(view);
    if(decision.command?.type!=='TASK_ASK')return decision;
    const humans=s.members.filter(member=>member.controller==='human');
    const offered=view.offers.find(offer=>offer.type==='TASK_ASK')!.partnerSeatIds;
    const partner=humans.find(member=>offered.includes(member.seatId));
    if(!partner)return decision;
    // Keep the single invitation slot open for the phones. A bot can still
    // answer a human's request, and bots can supply food when no human is eligible.
    if(humans.length>1)return {command:null,nextWakeAt:null};
    return {...decision,command:{...decision.command,partnerSeatId:partner.seatId}};
  }
  async function updateBotWakes(s:T,at:number,tx:PlanetTransaction,scoped=false):Promise<void>{
    if(!s.state||s.status!=='running')return;
    const f=service(s),e=engine(),bots=botsInFoodOrder(s,at,scoped);
    if(scoped)for(const id of Object.keys(f.botWakes) as SeatId[])
      if(!bots.some(bot=>bot.seatId===id))delete f.botWakes[id];
    for(const m of bots){
      const intent=await tx.get<BotIntent>(key('foodBotIntent',[s.matchId,m.seatId]));
      if(intent?.retryAt!==null&&intent?.retryAt!==undefined&&intent.retryAt>at){f.botWakes[m.seatId]=intent.retryAt;continue;}
      const v=e.projectPlanetFoodPlayer(s.state,m.seatId,at),decision=chooseSessionFoodBotInput(s,v);
      if(decision.command)f.botWakes[m.seatId]=at;
      else if(decision.nextWakeAt!==null&&decision.nextWakeAt>at)f.botWakes[m.seatId]=decision.nextWakeAt;
      else if(v.step===null&&d.chooseOrdinaryBot(e.projectPlanetPlayer(s.state,m.seatId)))f.botWakes[m.seatId]=at;
      else delete f.botWakes[m.seatId];
    }
  }
  async function processOne(matchId:string,owner:string,throughSequence:number,inboxAuthority?:PlanetFoodInboxAuthority):Promise<void>{
    await store.transaction(async tx=>{
      const s=await d.load(tx,matchId);
      const control=await tx.get<Control>(controlKey(matchId));
      if(!control||control.processedSequence>=throughSequence)return;
      const routing=s.foodAuthorityProfile?await activeInboxRoute(tx,s):null;
      if(inboxAuthority){
        await inboxPorts().worker.requireOwner(tx,inboxAuthority);
        if(!routing)throw new LostFoodInboxAuthority();
      }else{
        if(routing)throw new FoodInboxMoved();
        const lease=await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId));
        requirePrefixOwner(lease,owner,throughSequence,clock());
      }
      if(control.processedSequence===control.nextSequence-1)return;
      const path=entryKey(matchId,control.processedSequence+1),entry=await tx.get<Entry>(path);
      if(!entry||entry.response)throw new Error('Invalid Food ingress prefix');
      service(s).leases=effectiveLeases(s,await contacts(tx,matchId),entry.context.now);
      const complete=drainBoundaries(s,entry,tx);
      if(complete){
        try{entry.response=await apply(s,entry,tx);}
        catch(error){
          // Only explicit semantic service rejections are durable; infrastructure/authority errors retry unchanged.
          const code=error!==null&&typeof error==='object'&&'code' in error?error.code:null;
          if(!['NOT_ALLOWED','FORBIDDEN','NOT_FOUND'].includes(String(code)))throw error;
          entry.response={ok:false,serverTimeMs:entry.context.now,error:{code:code as FailureCode}};
        }
        if(s.state?.phase.kind==='FINISHED')s.status='finished';
        syncParticipants(s,entry.context.now);
        tx.set(controlKey(matchId),{...control,processedSequence:entry.sequence,advancedThroughAt:entry.context.now});
        if(entry.receiptPath)tx.set(entry.receiptPath,{fingerprint:entry.fingerprint,response:entry.response} satisfies Stored);
        if(entry.botIntentPath&&entry.request){
          const receipt=entry.response.ok?(entry.response.result as {receipt?:FoodTaskReceipt|PlanetReceipt}).receipt:null;
          tx.set(entry.botIntentPath,{sequence:entry.sequence,request:entry.request,done:true,
            retryAt:!entry.response.ok||receipt?.status==='rejected'?entry.context.now+250:null} satisfies BotIntent);
        }
        await updateBotWakes(s,entry.context.now,tx,inboxAuthority!==undefined);
        if(s.foodAuthorityProfile)await publishInboxRoute(tx,s,control,entry,routing);
        if(entry.job){const jobKey='deadline/'+hash([matchId,entry.job.phaseId,entry.job.deadlineToken]);
          const old=await tx.get<PlanetDeadlineJob>(jobKey);if(old)tx.set(jobKey,{...old,status:'complete'});}
      }
      tx.set(path,entry);await d.publish(tx,s,entry.context);
      if(inboxAuthority&&clock()>=inboxAuthority.owner.expiresAt)throw new LostFoodInboxAuthority();
    });
  }
  async function drainThrough(matchId:string,sequence:number,recoveryWakeId?:string):Promise<PlanetServiceResponse>{
    let owner:string|null=null,commits=0;
    const started=performance.now();
    const finishDrain=beginPlanetTiming('drain');
    let finishLeaseWait=beginPlanetTiming('drainLeaseWait');
    try{
      while(commits<MAX_PREFIX_COMMITS&&performance.now()-started<PREFIX_WAIT_BUDGET_MS){
        const observed=await timePlanetStage('drainProbe',()=>readOnly(async tx=>{
          const entry=await tx.get<Entry>(entryKey(matchId,sequence));
          return {entry,lease:entry?.response||owner!==null?null:await tx.get<PrefixWorkerLease>(prefixWorkerKey(matchId))};
        }));
        if(observed.entry?.response)return observed.entry.response;
        if(owner===null&&(!observed.lease||observed.lease.expiresAt<=clock())){
          const claim=await acquirePrefixWorker(matchId,sequence,undefined,observed.lease===null,recoveryWakeId);owner=claim.owner;
          if(owner!==null){
            finishLeaseWait?.();finishLeaseWait=undefined;
            continue; // The target may have committed between the RO probe and this claim.
          }
        }
        if(owner===null){
          // Receipt waiting is technical only. No Session transaction or gameplay
          // timestamp is left running after the caller observes its committed entry.
          await new Promise<void>(resolve=>setTimeout(resolve,PREFIX_POLL_MS));continue;
        }
        if(!await refreshPrefixWorker(matchId,owner)){owner=null;finishLeaseWait=beginPlanetTiming('drainLeaseWait');continue;}
        const heldOwner=owner;
        try{await timePlanetStage('authority',()=>processOne(matchId,heldOwner,sequence));commits++;}
        catch(error){
          if(!(error instanceof LostPrefixWorkerLease))throw error;
          owner=null;finishLeaseWait=beginPlanetTiming('drainLeaseWait');
        }
      }
      throw new Error('Food prefix requires a later durable continuation');
    }finally{
      finishLeaseWait?.();
      try{if(owner!==null)await releasePrefixWorker(matchId,owner);}
      finally{finishDrain?.();}
    }
  }
  async function tryFastRead(request:ReadRequest,uid:string,failClosedOnRetry=false):Promise<PlanetServiceResponse|'refresh'|'possibleWrite'|null>{
    const {matchId}=request;
    const observed=await readOnly(async tx=>{
      const s=await d.load(tx,matchId);
      if(!isFood(s)||s.status!=='running'||!s.state)return null;
      if(s.foodAuthorityProfile&&await activeInboxRoute(tx,s))throw new FoodInboxMoved();
      const actor=authorize(s,uid,request);
      const control=await tx.get<Control>(controlKey(matchId));
      // The first processed entry initializes bot wakes. Never bypass it or an admitted prefix.
      if(!control||control.processedSequence===0||control.processedSequence!==control.nextSequence-1)return null;
      return {s,actor,control};
    });
    if(observed===null)return null;
    let enteredWritePath=false;
    let previousRate:TransportRate|null|undefined;
    const fallback=()=>{
      if(previousRate!==undefined)throw new Error('Unconfirmed Food snapshot');
      return enteredWritePath?'possibleWrite' as const:null;
    };
    return store.transaction(async tx=>{
      // Only small private documents are locked. Every gameplay/membership effect
      // changes this control in the same commit as Session; worker scheduler-only
      // publications do not affect the captured audience projection.
      const control=await tx.get<Control>(controlKey(matchId));
      if(observed.s.foodAuthorityProfile&&await activeInboxRoute(tx,observed.s))throw new FoodInboxMoved();
      if(!control)return fallback();
      const observedHash=hash(observed.control);
      if(hash(control)!==observedHash){
        // Another fast snapshot can advance both watermarks without admitting
        // work. This attempt made no writes. Authorization and the exact fence
        // must still be checked again against a fresh capture.
        const {lastAdmittedAt,advancedThroughAt}=observed.control;
        // An SDK retry after an earlier callback's possible write is not proof
        // that a different reader advanced Control.
        const newer=!enteredWritePath&&Number.isSafeInteger(control.lastAdmittedAt)&&control.lastAdmittedAt===control.advancedThroughAt
          &&control.lastAdmittedAt>=lastAdmittedAt&&control.advancedThroughAt>=advancedThroughAt
          &&hash({...control,lastAdmittedAt,advancedThroughAt})===observedHash;
        return newer?'refresh':fallback();
      }
      const renewals=await contacts(tx,matchId),{s,actor}=observed;
      const at=clock(),due=engine().planetDeadlineAt(s.state!),f=s.foodService;
      if(!Number.isSafeInteger(at)||!Number.isSafeInteger(at+FOOD_PRESENCE_LEASE_MS)||at<control.lastAdmittedAt||at<control.advancedThroughAt
        ||due!==null&&due<=at||!f)return fallback();
      const leases=effectiveLeases(s,renewals,at);
      if(Object.values(leases).some(l=>l&&!l.offline&&l.expiresAt<=at))return fallback();
      const lease=actor===null?undefined:leases[actor];
      const task=actor===null?null:engine().projectPlanetFoodPlayer(s.state!,actor,at).participantTask;
      const person=task?.people.find(p=>p.seatId===actor);
      const livingActive=task!==null&&task.stage!=='ENDED'&&person?.alive===true;
      if(lease&&(lease.offline||lease.expiresAt<=at||!livingActive||!person?.online||lease.taskId!==task!.taskId)
        ||!lease&&livingActive)return fallback();
      // No engine boundary or online transition is skipped: only transport watermarks and
      // an already-online own lease change. Fallbacks above spend no rate budget or writes.
      // A retry that observes a different rate record may have already charged
      // the request, even when the Control watermarks stay at the same sample.
      const rate=await foodRate(tx,uid,request,at,previousRate);
      enteredWritePath=true;
      tx.set(rate.path,rate.next);
      if(lease&&actor!==null){
        if(failClosedOnRetry)previousRate=rate.old;
        tx.set(controlKey(matchId),{...control,lastAdmittedAt:at,advancedThroughAt:at});
        const binding=s.members.find(m=>m.seatId===actor)!.bindingRevision;
        tx.set(contactKey(matchId),{...renewals,[actor]:{taskId:lease.taskId,bindingRevision:binding,
          admittedAt:at,expiresAt:at+FOOD_PRESENCE_LEASE_MS}} satisfies Contacts);
        // Renewal only extends a live expiry. Its already-durable earlier wake
        // remains responsible for hydrating and rearming the later deadline.
      }else{
        // An observer's clock sample has no effect on the match's admissions.
        // The exact Control read still fences the authorized snapshot.
        previousRate=rate.old;
      }
      return response(d.snapshot(s,uid,at,request.projection!==undefined),at);
    });
  }
  async function fastRead(request:ReadRequest,uid:string):Promise<PlanetServiceResponse|'possibleWrite'|null>{
    const first=await tryFastRead(request,uid);
    if(first!=='refresh')return first;
    const next=await timePlanetStage('readFenceRefresh',()=>tryFastRead(request,uid));
    // A second fence change keeps the existing ordered admission path.
    return next==='refresh'?null:next;
  }
  async function activeInboxRoute(tx:PlanetReadTransaction,s:T):Promise<PlanetFoodInboxRoute|null>{
    if(!s.foodAuthorityProfile)return null;
    const route=await inboxPorts().worker.route(tx,s.matchId);
    return route?.closedAt===null?route:null;
  }

  async function publishInboxRoute(tx:PlanetTransaction,s:T,control:Control,entry:Entry,current:PlanetFoodInboxRoute|null):Promise<void>{
    const {worker}=inboxPorts(),at=entry.context.now;
    const state=s.status==='running'?s.state:null;
    const projected=state?engine().projectPlanetFoodPublic(state,at):null;
    const away=projected?.step?.kind==='AWAY'?projected.step.awaySeatIds[0]:null;
    const task=state&&away?engine().projectPlanetFoodPlayer(state,away,at).participantTask:null;
    if(current){
      if(task?.taskId===current.scope.taskId&&state?.phase.id===current.scope.phaseId){
        if(entry.request?.operation==='redeemRecovery'&&entry.response?.ok)
          worker.setRoute(tx,{...current,bindingEpoch:current.bindingEpoch+1});
        return;
      }
      if(!tx.create)throw new Error('Atomic Food inbox result is required');
      const closed={...current,closedAt:at};
      tx.create('foodInboxResult/'+foodInboxScopeKey(current.scope),{scope:current.scope,closedAt:at,
        finalIngressSequence:entry.sequence,parentPhaseId:s.state?.phase.id??null,journalSequence:(s as T&{journalSequence?:number}).journalSequence??null});
      worker.setRoute(tx,closed);
      service(s).scheduler=null;
      return;
    }
    if(task&&state){
      const scope={version:PLANET_FOOD_INBOX_VERSION,matchId:s.matchId,phaseId:state.phase.id,taskId:task.taskId};
      worker.setRoute(tx,{scope,cutoverThrough:control.nextSequence-1,bindingEpoch:0,closedAt:null});
      service(s).scheduler=null;
      worker.stage(tx,scope,'join',at,{bootstrap:true});
    }
  }

  async function stepInbox(authority:PlanetFoodInboxAuthority):Promise<PlanetFoodInboxStep>{
    const {worker,inbox}=inboxPorts(),matchId=authority.scope.matchId;
    const observed=await readOnly(async tx=>{
      const route=await worker.requireOwner(tx,authority),control=await tx.get<Control>(controlKey(matchId));
      return {closed:route.closedAt!==null,control};
    });
    const {closed,control}=observed;
    if(!closed&&control&&control.processedSequence<control.nextSequence-1){
      await processOne(matchId,authority.owner.id,control.nextSequence-1,authority);
      return 'again';
    }
    const intent=await inbox.next(authority.scope);
    if(intent){
      let admitted:AdmissionResult|null=null;
      try{
        if(closed)d.reject('NOT_ALLOWED');
        admitted=await admit(matchId,intent.binding.uid,intent.request,{inboxAuthority:authority,inboxIntent:intent});
      }catch(error){
        const code=error!==null&&typeof error==='object'&&'code' in error?error.code as FailureCode:null;
        if(code===null||!inboxExpectedRefusals.has(code))throw error;
        // This transaction records a refusal without inventing an admission time.
        // An ambiguous append, ownership loss or SDK failure never lands here.
        await store.transaction(async tx=>{
          await worker.requireOwner(tx,authority);
          if(!await inbox.progress(tx,intent))inbox.consume(tx,intent,{kind:'resolved',response:{
            ok:false,serverTimeMs:clock(),error:{code},
          }});
        });
      }
      if(admitted&&!admitted.response&&admitted.sequence>0)
        await processOne(matchId,authority.owner.id,admitted.sequence,authority);
      return 'again';
    }
    if(closed)return {closed:true,nextAt:null};
    const before=control?.nextSequence;
    await runBots(matchId,authority);
    return readOnly(async tx=>{
      const after=await tx.get<Control>(controlKey(matchId));
      if(before!==after?.nextSequence)return 'again';
      const s=await d.load(tx,matchId);
      const at=clock(),f=service(s);
      const future=[s.state?d.engine.planetDeadlineAt(s.state):null,
        ...Object.values(f.leases).filter(lease=>lease&&!lease.offline).map(lease=>lease!.expiresAt),
        ...Object.values(f.botWakes)].filter((time):time is number=>typeof time==='number'&&time>at);
      return {closed:false,nextAt:future.length?Math.min(...future):null};
    });
  }

  async function waitForInbox(intent:PlanetFoodInboxIntent):Promise<PlanetServiceResponse>{
    const began=performance.now(),{inbox}=inboxPorts(),{matchId}=intent.scope;
    const heartbeat=intent.request.operation==='foodHeartbeat';
    const authorizeResult=async(tx:PlanetReadTransaction)=>{
      const s=await d.load(tx,matchId);
      const actor=authorize(s,intent.binding.uid,intent.request);
      if(intent.request.operation!=='redeemRecovery'&&(actor!==intent.binding.seatId
        ||member(s,intent.binding.uid)?.bindingRevision!==(intent.binding.revision??undefined)))d.reject('FORBIDDEN');
    };
    const readResult=async(tx:PlanetReadTransaction)=>{
      const progress=await inbox.progress(tx,intent);
      if(!progress)return 'inboxResultNoProgress' as const;
      const result=progress.kind==='resolved'?progress.response:(
        await tx.get<Entry>(entryKey(matchId,progress.sequence))
      )?.response;
      return result??('inboxResultPendingApply' as const);
    };
    let pending:'inboxResultNoProgress'|'inboxResultPendingApply'|undefined;
    while(performance.now()-began<1800){
      const settled=await readOnly(async tx=>{
        if(!heartbeat)await authorizeResult(tx);
        const result=await readResult(tx).catch(async error=>{
          // Recheck the binding when this snapshot is still readable.
          if(heartbeat)await authorizeResult(tx);
          throw error;
        });
        // Pending heartbeats do not load the Session. An exact response still
        // requires the original binding in the same snapshot as that response.
        if(heartbeat&&typeof result!=='string')await authorizeResult(tx);
        return result;
      });
      if(typeof settled!=='string')return settled;
      pending=settled;
      await new Promise<void>(resolve=>setTimeout(resolve,40));
    }
    // Preserve the revoked caller's refusal at expiry without polling the
    // result again after its original wait budget.
    if(heartbeat)await readOnly(authorizeResult);
    if(pending)beginPlanetTiming(pending)?.();
    beginPlanetTiming('inboxResultTimeout')?.();
    return d.reject('UNAVAILABLE');
  }

  async function captureInbox(tx:PlanetReadTransaction,matchId:string,uid:string,q:Request){
    const s=await d.load(tx,matchId),route=await activeInboxRoute(tx,s);
    if(!route)return null;
    const actor=authorize(s,uid,q),revision=actor?member(s,uid)!.bindingRevision:null;
    return {s,route,actor,revision,liveListener:await inboxPorts().worker.liveListener(tx,route.scope)};
  }
  type InboxCapture=Awaited<ReturnType<typeof captureInbox>>;
  async function tryHandleInbox(initial:T,uid:string,q:Request,authorized?:InboxCapture):Promise<PlanetServiceResponse|undefined>{
    if(!initial.foodAuthorityProfile||q.operation==='receipt'||q.operation==='foodReceipt')return undefined;
    const {inbox,worker}=inboxPorts(),matchId=initial.matchId;
    const captured=authorized===undefined?await readOnly(tx=>captureInbox(tx,matchId,uid,q)):authorized;
    if(!captured)return undefined;
    const {s,route,actor,revision,liveListener}=captured,at=clock();
    const verify=async(tx:PlanetReadTransaction)=>{
      const current=await worker.route(tx,matchId);
      if(!current||current.closedAt!==null||current.bindingEpoch!==route.bindingEpoch
        ||foodInboxScopeKey(current.scope)!==foodInboxScopeKey(route.scope))
        throw new FoodInboxMoved();
      return worker.needsIntakeWake(tx,route.scope,liveListener);
    };
    const binding={uid,seatId:actor,revision};
    if(q.operation==='read'){
      const result=d.snapshot(s,uid,at,q.projection!==undefined);
      const task=result.foodPlayerView?.participantTask;
      if(actor&&task?.taskId===route.scope.taskId&&task.stage!=='ENDED'&&task.people.some(person=>person.seatId===actor&&person.alive)){
        const beat={operation:'foodHeartbeat' as const,matchId,taskId:route.scope.taskId};
        const intent=createFoodInboxIntent(route.scope,binding,beat,'snapshot-'+Math.floor(at/FOOD_HEARTBEAT_INTERVAL_MS));
        await inbox.intake(intent,at,verify);
      }
      return response(result,at);
    }
    if(q.operation!=='foodCommand'&&q.operation!=='foodHeartbeat'&&q.operation!=='command'
      &&q.operation!=='abort'&&q.operation!=='issueRecovery'&&q.operation!=='redeemRecovery'&&q.operation!=='advance'&&q.operation!=='runBots')return d.reject('NOT_ALLOWED');
    const request:PlanetFoodInboxRequest=q;
    // A duplicate host or ordinary request keeps its existing ID. Distinct
    // explicit heartbeats are independent; reader fallback is bucketed above.
    const original='requestId' in q?q.requestId:'request' in q?q.request.commandId:d.newId();
    if(q.operation==='foodHeartbeat'&&q.taskId!==route.scope.taskId)return d.reject('NOT_ALLOWED');
    if(q.operation==='foodCommand'&&(q.request.phaseId!==route.scope.phaseId
      ||q.request.command.type==='TASK_PRESS'&&q.request.command.taskId!==route.scope.taskId))return d.reject('NOT_ALLOWED');
    const intent=createFoodInboxIntent(route.scope,binding,request,original);
    try{await inbox.intake(intent,at,verify);}
    catch(error){
      if(error instanceof PlanetFoodInboxConflict)
        return d.reject(q.operation==='foodCommand'||q.operation==='command'?'COMMAND_ID_CONFLICT':'REQUEST_ID_CONFLICT');
      throw error;
    }
    return timePlanetStage('inboxResultWait',()=>waitForInbox(intent));
  }

  async function tryHandle(uid:string,q:Request,retryRouting=true):Promise<PlanetServiceResponse|undefined>{
    try{return await handleWithRoute(uid,q);}
    catch(error){
      if(!(error instanceof FoodInboxMoved)||!retryRouting)throw error;
      return tryHandle(uid,q,false);
    }
  }
  async function handleWithRoute(uid:string,q:Request):Promise<PlanetServiceResponse|undefined>{
    const matchId=matchOf(q);if(matchId===null)return undefined;
    const timed=q.operation==='foodHeartbeat'||q.operation==='foodCommand'&&q.request.command.type==='TASK_PRESS';
    const {initial,authorized}=await timePlanetStage('classification',()=>readOnly(async tx=>{
      const initial=await inspectSession(tx,matchId);
      // Validated load reuses the envelope cached in this same storage snapshot.
      const authorized=timed&&initial?.foodAuthorityProfile&&isFood(initial)&&initial.state&&initial.status==='running'
        ?await captureInbox(tx,matchId,uid,q):undefined;
      return {initial,authorized};
    }));
    if(!initial||!isFood(initial)){
      if(foodOperation(q))d.reject('NOT_ALLOWED');return undefined;
    }
    engine();
    if(!initial.state||!['running','finished','aborted'].includes(initial.status)){
      if(foodOperation(q))d.reject('NOT_ALLOWED');return undefined;
    }
    if(q.operation==='ready'||q.operation==='beginSetup'||q.operation==='setBots'
      ||q.operation==='chooseCharacter'||q.operation==='approveAdmission'){
      // Setup effects and their receipts commit before initialization. Recover
      // exact originals without admitting another setup operation into Food.
      return readOnly(async tx=>{
        const current=await d.load(tx,matchId);authorize(current,uid,q);
        const original=await tx.get<Stored>(key('operation',[uid,q.requestId]));
        if(!original)d.reject('NOT_ALLOWED');
        if(original.fingerprint!==hash(q))d.reject('REQUEST_ID_CONFLICT');
        return original.response;
      });
    }
    const privateResult=await tryHandleInbox(initial,uid,q,authorized);
    if(privateResult!==undefined)return privateResult;
    if(q.operation==='foodCommand')return humanFoodCommand(matchId,uid,q,initial);
    if(q.operation==='foodHeartbeat')return humanFoodHeartbeat(matchId,uid,q);
    if(q.operation==='foodReceipt'||q.operation==='receipt')return timePlanetStage('finalReceipt',()=>readOnly(async tx=>{
      const s=await d.load(tx,matchId),actor=own(s,uid);
      const stored=await tx.get<Stored>(key(q.operation==='foodReceipt'?'food-command':'command',[matchId,actor.seatId,q.commandId]));
      return response({receipt:stored?.response.ok?(stored.response.result as {receipt:unknown}).receipt:null},clock());
    }));
    let trySnapshotWhileWaiting=false;
    if(q.operation==='read'){
      if(!participant(initial,uid))return undefined;
      const fast=await fastRead(q,uid);
      if(fast!==null&&fast!=='possibleWrite')return fast;
      trySnapshotWhileWaiting=fast===null;
    }
    if(!['read','command','foodCommand','foodHeartbeat','advance','runBots','abort','issueRecovery','redeemRecovery'].includes(q.operation))d.reject('NOT_ALLOWED');
    const admitted=await timePlanetStage('admission',()=>admit(matchId,uid,q,{trySnapshotWhileWaiting}));
    const result=admitted.response??await drainThrough(matchId,admitted.sequence);
    if(q.operation==='runBots'&&result.ok)return response(await runBots(matchId),clock());
    return result;
  }
  async function tryRunDeadline(job:Pick<PlanetDeadlineJob,'matchId'|'phaseId'|'deadlineToken'|'kind'>):Promise<{
    status:'advanced'|'unchanged'|'too-early';retryAfterMs?:number;
  }|undefined>{
    const path='deadline/'+hash([job.matchId,job.phaseId,job.deadlineToken]);
    const current=await readOnly(async tx=>{
      const stored=await tx.get<PlanetDeadlineJob>(path);
      if(!stored||stored.kind!==job.kind||stored.status==='complete')return null;
      const session=await inspectSession(tx,job.matchId);
      const inbox=session?.foodAuthorityProfile&&await activeInboxRoute(tx,session);
      return {stored,session,inbox};
    });
    if(!current)return {status:'unchanged'};
    const {stored,session:s,inbox}=current;
    if(!s||!isFood(s)||!s.state)return undefined;
    if(inbox){
      await store.transaction(async tx=>{
        const old=await tx.get<PlanetDeadlineJob>(path);
        if(old&&old.status!=='complete')tx.set(path,{...old,status:'complete'});
      });
      return {status:'unchanged'};
    }
    if(stored.sessionWriterRecovery!==undefined){
      if(stored.sessionWriterRecovery!==true||stored.ingressSequence!==undefined)throw new Error('Invalid Session writer recovery wake');
      const now=clock();if(now<stored.endsAt)return {status:'too-early',retryAfterMs:stored.endsAt-now};
      const active=await readOnly(tx=>tx.get<PrefixWorkerLease>(prefixWorkerKey(job.matchId)));
      if(active?.wakeTaskId===stored.taskId&&active.expiresAt>now)return {status:'too-early',retryAfterMs:active.expiresAt-now};
      const control=await readOnly(tx=>tx.get<Control>(controlKey(job.matchId)));
      if(control&&control.processedSequence<control.nextSequence-1)await drainThrough(job.matchId,control.nextSequence-1);
      // This is a technical probe, never a fabricated input. Any subsequent bot
      // or deadline work uses the normal current-clock admission path.
      await runBots(job.matchId);
      await store.transaction(async tx=>{
        const current=await tx.get<PlanetDeadlineJob>('deadline/'+stored.taskId);
        if(current&&current.status!=='complete')tx.set('deadline/'+stored.taskId,{...current,status:'complete'});
      });
      return {status:'advanced'};
    }
    if(stored.ingressSequence!==undefined){
      if(!Number.isSafeInteger(stored.ingressSequence)||stored.ingressSequence<1)throw new Error('Invalid ingress wake');
      const now=clock();if(now<stored.endsAt)return {status:'too-early',retryAfterMs:stored.endsAt-now};
      await drainThrough(job.matchId,stored.ingressSequence,stored.taskId);
      await store.transaction(async tx=>{
        const current=await tx.get<PlanetDeadlineJob>('deadline/'+stored.taskId);
        if(current&&current.status!=='complete')tx.set('deadline/'+stored.taskId,{...current,status:'complete'});
      });
      await runBots(job.matchId);
      return {status:'advanced'};
    }
    const schedule=service(s).scheduler;
    if(!schedule||schedule.phaseId!==job.phaseId||schedule.token!==job.deadlineToken){
      await store.transaction(tx=>{tx.set('deadline/'+stored.taskId,{...stored,status:'complete'});return Promise.resolve();});
      return {status:'unchanged'};
    }
    const now=clock();if(now<stored.endsAt)return {status:'too-early',retryAfterMs:stored.endsAt-now};
    const admitted=await admit(job.matchId,null,null,{job,dedup:key('foodClock',[job.matchId,job.phaseId,job.deadlineToken])});
    const result=admitted.response??await drainThrough(job.matchId,admitted.sequence);
    await runBots(job.matchId);
    return {status:result.ok&&(result.result as {advanced:boolean}).advanced?'advanced':'unchanged'};
  }
  async function runBots(matchId:string,inboxAuthority?:PlanetFoodInboxAuthority):Promise<{accepted:number}>{
    let accepted=0,waitedMs=0,workPasses=0,inputs=0;
    type LockProposal={seatId:SeatId;view:FoodTaskPlayerView;command:FoodTaskCommandRequest['command'];endsAt:number;
      request:Extract<Request,{operation:'foodCommand'}>|null};
    type UpProposal=Pick<LockProposal,'seatId'|'view'|'command'>;
    type Probe={prefix:number|null;work:boolean;nextWakeAt:number|null;lock:LockProposal|null;up?:UpProposal};
    const plannedLocks=new Map<SeatId,{request:Extract<Request,{operation:'foodCommand'}>;endsAt:number}>();
    const currentPlannedLock=(seat:SeatId,view:FoodTaskPlayerView)=>{
      const planned=plannedLocks.get(seat);if(!planned)return null;const request=planned.request;
      if(view.serverNowMs>=planned.endsAt||request.request.phaseId!==view.phaseId||request.request.foodStepId!==view.step?.stepId||request.request.round!==view.round
        ||!canAdmitFoodBotPanelLock(view,request.request.command)){plannedLocks.delete(seat);return null;}
      return planned;
    };
    const started=performance.now();
    const finish=async(sequence:number)=>{
      if(!inboxAuthority)return drainThrough(matchId,sequence);
      for(let pass=0;pass<MAX_PREFIX_COMMITS;pass++){
        const entry=await readOnly(tx=>tx.get<Entry>(entryKey(matchId,sequence)));
        if(entry?.response)return entry.response;
        await processOne(matchId,inboxAuthority.owner.id,sequence,inboxAuthority);
      }
      throw new Error('Food inbox bot work needs a later continuation');
    };
    const remaining=()=>Math.floor(Math.min(FOOD_BOT_WALL_BUDGET_MS-(performance.now()-started),FOOD_BOT_WALL_BUDGET_MS-waitedMs));
    const probe=():Promise<Probe>=>readOnly(async tx=>{
        const s=await d.load(tx,matchId),control=await tx.get<Control>(controlKey(matchId));
        if(s.foodAuthorityProfile){
          const route=await activeInboxRoute(tx,s);
          if(!!route!==!!inboxAuthority)return {prefix:null,work:false,nextWakeAt:null,lock:null};
          if(inboxAuthority)await inboxPorts().worker.requireOwner(tx,inboxAuthority);
        }
        if(control&&control.processedSequence<control.nextSequence-1)return {prefix:control.nextSequence-1,work:false,nextWakeAt:null,lock:null};
        if(s.status!=='running'||!s.state)return {prefix:null,work:false,nextWakeAt:null,lock:null};
        const renewals=await contacts(tx,matchId),at=clock(),f=service(s),due=engine().planetDeadlineAt(s.state);
        f.leases=effectiveLeases(s,renewals,at);
        const engineDue=due!==null&&due<=at;
        if(Object.values(f.leases).some(l=>l&&!l.offline&&l.expiresAt<=at)
          ||engineDue&&d.engine.hasOnlyDuePlanetFoodWarnings?.(s.state,at)!==true)return {prefix:null,work:true,nextWakeAt:null,lock:null};
        let nextWakeAt:number|null=null;
        for(const bot of botsInFoodOrder(s,at,inboxAuthority!==undefined)){
          const intent=await tx.get<BotIntent>(key('foodBotIntent',[matchId,bot.seatId]));
          if(intent&&!intent.done)return {prefix:intent.sequence,work:false,nextWakeAt:null,lock:null};
          if(intent?.retryAt!==null&&intent?.retryAt!==undefined&&intent.retryAt>at){
            nextWakeAt=Math.min(nextWakeAt??Infinity,intent.retryAt);continue;
          }
          const view=engine().projectPlanetFoodPlayer(s.state,bot.seatId,at);
          const decision=chooseSessionFoodBotInput(s,view),planned=currentPlannedLock(bot.seatId,view),command=planned?.request.request.command??decision.command;
          if(command||view.step===null&&d.chooseOrdinaryBot(engine().projectPlanetPlayer(s.state,bot.seatId))){
            const end=command?planned?.endsAt??foodBotPanelLockWindowEnd(view,command):null;
            // Stop at the first actionable bot. A later Lock never jumps an earlier UP or other input.
            const lock=command&&end!==null?{seatId:bot.seatId,view,command,endsAt:end,request:planned?.request??null}:null;
            const holder=view.participantTask?.ownGesture?.currentHolder;
            // Only the first actual holder's currently planned UP can avoid CLOCK.
            // No engine boundary (including warnings) may be bypassed on this path.
            const up=!engineDue&&view.participantTask?.selfControl==='WINCH'&&holder
              &&command?.type==='TASK_PRESS'&&command.input.kind==='HOLD'&&command.input.edge==='UP'
              &&command.input.gestureSequence===holder.sequence&&command.input.crateId===holder.crateId
              &&holder.crateId===view.participantTask.crate.id?{seatId:bot.seatId,view,command}:undefined;
            return {prefix:null,work:true,nextWakeAt:null,lock,...(up?{up}:{})};
          }
          if(decision.nextWakeAt!==null&&decision.nextWakeAt>at)nextWakeAt=Math.min(nextWakeAt??Infinity,decision.nextWakeAt);
        }
        if(engineDue||Object.values(f.botWakes).some(wake=>wake!==undefined&&wake<=at))return {prefix:null,work:true,nextWakeAt:null,lock:null};
        return {prefix:null,work:false,nextWakeAt,lock:null};
      });
    // Do not create a lease or scheduler write for an idle session trigger.
    const initial=await probe();
    if(initial.prefix===null&&!initial.work&&(!d.waitForBotWake||initial.nextWakeAt===null))return {accepted};
    const owner=inboxAuthority?.owner.id??await acquireWorker(matchId);
    if(owner===null)return {accepted};
    const ownership=inboxAuthority?{inboxAuthority}:{workerOwner:owner};
    const materializeLock=(proposal:LockProposal)=>{
      if(clock()>=proposal.endsAt)return null;
      const request=proposal.request??{operation:'foodCommand' as const,request:{schemaVersion:1 as const,protocolVersion:3 as const,
        matchId,phaseId:proposal.view.phaseId,foodStepId:proposal.view.step!.stepId,round:proposal.view.round,commandId:d.newId(),command:proposal.command}};
      return {request,endsAt:proposal.endsAt};
    };
    // The proposal has no command ID until ownership is established. The owned
    // probe still rechecks earlier bots and the original current-window bound.
    const submit=async(seat:SeatId,request:Request,lockWindowEndsAt:number|null):Promise<boolean>=>{
      const admitted=await admit(matchId,null,request,{bot:seat,...ownership,...(lockWindowEndsAt===null?{}:{lockWindowEndsAt})});
      if(admitted.refresh){
        if(request.operation==='foodCommand'&&request.request.command.type==='TASK_PRESS'&&request.request.command.input.kind==='PANEL_LOCK'&&lockWindowEndsAt!==null)
          plannedLocks.set(seat,{request,endsAt:lockWindowEndsAt});
        return false;
      }
      plannedLocks.delete(seat);inputs++;
      const result=admitted.response??await finish(admitted.sequence);
      if(result.ok&&(result.result as {receipt?:{status:string}}).receipt?.status==='accepted')accepted++;
      return true;
    };
    try{
      if(initial.lock){const planned=materializeLock(initial.lock);if(planned)plannedLocks.set(initial.lock.seatId,planned);}
      while(workPasses<(inboxAuthority?1:MAX_BOT_INPUTS)&&inputs<MAX_BOT_INPUTS&&remaining()>0){
      if(!inboxAuthority&&!await refreshWorker(matchId,owner))break;
      const pending=await probe();
      if(pending.prefix!==null){workPasses++;await finish(pending.prefix);continue;}
      // A session trigger that finds no due work must perform no writes, or it retriggers itself forever.
      if(!pending.work){
        if(inboxAuthority||!d.waitForBotWake||pending.nextWakeAt===null)break;
        const delay=Math.min(1000,Math.max(0,pending.nextWakeAt-clock()),remaining());
        if(delay<=0)continue;
        waitedMs+=delay;await d.waitForBotWake(delay);
        continue; // Waiting never consumes an input/work pass or supplies an admission timestamp.
      }
      workPasses++;
      if(pending.up){
        // This owned probe supplies no authority: ordinary admission rechecks the
        // actual clock, policy, holder/context and all prefix/presence/worker fences.
        // A rejected uncommitted UP is discarded; no window/request is retained.
        const proposal=pending.up;
        await submit(proposal.seatId,{operation:'foodCommand',request:{schemaVersion:1,protocolVersion:3,
          matchId,phaseId:proposal.view.phaseId,foodStepId:proposal.view.step!.stepId,round:proposal.view.round,
          commandId:d.newId(),command:proposal.command}},null);
        continue;
      }
      if(pending.lock){
        const planned=materializeLock(pending.lock);
        if(planned)await submit(pending.lock.seatId,planned.request,planned.endsAt);
        continue; // Normal ordered admission itself drains any due warnings before this Lock.
      }
      const clockInput=await admit(matchId,null,null,ownership);
      await finish(clockInput.sequence);
      const s=await readOnly(tx=>d.load(tx,matchId));
      if(!s.state||s.status!=='running')break;
      if(inboxAuthority&&!await readOnly(tx=>activeInboxRoute(tx,s)))break;
      let progressed=false,needsRefresh=false;
      for(const bot of botsInFoodOrder(s,inboxAuthority?clock():0,inboxAuthority!==undefined)){
        if(inputs>=MAX_BOT_INPUTS||remaining()<=0)break;
        const intentPath=key('foodBotIntent',[matchId,bot.seatId]);
        const intent=await readOnly(tx=>tx.get<BotIntent>(intentPath));
        if(intent&&!intent.done){const result=await finish(intent.sequence);
          if(result.ok&&(result.result as {receipt?:{status:string}}).receipt?.status==='accepted')accepted++;progressed=true;continue;}
        const state=await inspect(matchId);if(!state?.state||state.status!=='running')break;
        const now=clock();if(intent?.retryAt!==null&&intent?.retryAt!==undefined&&now<intent.retryAt)continue;
        const food=engine().projectPlanetFoodPlayer(state.state,bot.seatId,now),decision=chooseSessionFoodBotInput(state,food),planned=currentPlannedLock(bot.seatId,food);
        const foodCommand=planned?.request.request.command??decision.command;
        const ordinary=food.step===null?d.chooseOrdinaryBot(engine().projectPlanetPlayer(state.state,bot.seatId)):null;
        if(!foodCommand&&!ordinary)continue;
        const request:Request=planned?.request??(foodCommand?{operation:'foodCommand',request:{schemaVersion:1,protocolVersion:3,
          matchId,phaseId:food.phaseId,foodStepId:food.step!.stepId,round:food.round,commandId:d.newId(),command:foodCommand}}:
          {operation:'command',request:{protocolVersion:3,matchId,phaseId:state.state.phase.id,commandId:d.newId(),command:ordinary!}});
        const lockWindowEndsAt=planned?.endsAt??(foodCommand?foodBotPanelLockWindowEnd(food,foodCommand):null);
        if(!await submit(bot.seatId,request,lockWindowEndsAt)){needsRefresh=true;break;}
        progressed=true;
      }
      if(needsRefresh)continue;
      if(!progressed&&!d.waitForBotWake)break;
    }}catch(error){if(!(error instanceof LostBotWorkerLease))throw error;}
    finally{if(!inboxAuthority)await releaseWorker(matchId,owner);}
    return {accepted};
  }
  async function deliveryFence(tx:PlanetReadTransaction,s:T,view:PlanetSessionSnapshot,at:number):Promise<{fresh:boolean;recheckAt?:number;startPendingTask?:(signal:AbortSignal)=>Promise<void>}>{
    const task=view.foodPlayerView?.participantTask;
    if(!view.foodStream||!task)return {fresh:true};
    const {worker}=inboxPorts(),route=await activeInboxRoute(tx,s);
    if(!route||route.scope.taskId!==task.taskId)return {fresh:false};
    const owner=await worker.readOwner(tx,route.scope);
    const leases=service(s).leases,own=leases[view.foodPlayerView!.seatId];
    const expirations=Object.values(leases).filter(lease=>lease&&!lease.offline).map(lease=>lease!.expiresAt);
    const deadlines=[owner?.expiresAt,...expirations];
    const future=deadlines.filter((time):time is number=>typeof time==='number'&&time>at);
    // A due engine boundary does not invalidate the last committed authorized
    // projection. The owner still applies it before evaluating a new command.
    const fresh=!!owner&&owner.expiresAt>at&&expirations.every(expiry=>expiry>at)
      &&(task.stage==='ENDED'||!!own&&!own.offline&&own.taskId===task.taskId&&own.expiresAt>at);
    // A verified operator stream can wake the already committed JOIN if neither
    // private delivery has claimed it yet. The ordinary owner fence still applies.
    const startPendingTask=!owner&&task.stage!=='ENDED'
      ?(signal:AbortSignal)=>worker.runPendingJoin(route.scope,task.startedAt,signal):undefined;
    return {fresh,...(future.length?{recheckAt:Math.min(...future)}:{}),...(startPendingTask?{startPendingTask}:{})};
  }
  async function watchOwner(s:T,view:PlanetSessionSnapshot,changed:()=>void,failed:(error:unknown)=>void):Promise<(()=>void)|undefined>{
    if(!store.watchPrivateKey||!view.foodStream||!view.foodPlayerView?.participantTask)return undefined;
    const {worker}=inboxPorts(),route=await readOnly(tx=>activeInboxRoute(tx,s));
    if(!route||route.scope.taskId!==view.foodPlayerView.participantTask.taskId)return undefined;
    return store.watchPrivateKey(worker.ownerWatchKey(route.scope),changed,failed);
  }
  return {tryHandle,tryRunDeadline,runBots,schedule,deliveryFence,watchOwner,
    runFoodInbox:(wake:PlanetFoodInboxWake)=>inboxPorts().worker.runFoodInbox(wake),
    dispatchFoodInboxWake:(id:string,enqueue:EnqueuePlanetFoodInboxWake)=>{
      const {inbox,worker}=inboxPorts();
      return inbox.dispatch(id,enqueue,worker.runFoodInbox);
    },
    repairFoodInboxWakes:(enqueue:EnqueuePlanetFoodInboxWake)=>inboxPorts().worker.repairWakes(enqueue),
  };
}
