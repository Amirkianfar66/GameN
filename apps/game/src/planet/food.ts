import {FOOD_TASK_TRANSPORT,FoodTaskCommandRequestSchema, foodTaskHoldRelease, foodTaskRevisionBody, parseFoodTaskView, parseFoodTaskReceipt,TimestampSchema} from '@mothership/contracts';
import type {FoodTaskCommand, FoodTaskCommandRequest, FoodTaskParticipant, FoodTaskPlayerView, FoodTaskReceipt, FoodTaskVersions, SeatId} from '@mothership/contracts';
import type {ClientPorts, IdSource, UnresolvedCommandStore} from '../ports.js';
import type {ClockReading} from '../clock/server-clock.js';
import {FOOD_RECOVERY_LIMIT, foodStoredRequest, readFoodRecovery, readFoodRecoveryReceipt} from './food-recovery.js';
import type {FoodBinding, FoodContactMemory, FoodStoredRequest} from './food-recovery.js';

export type FoodReceiptContext = Pick<FoodTaskCommandRequest,'schemaVersion'|'protocolVersion'|'matchId'|'phaseId'|'foodStepId'|'round'|'commandId'>;
export interface FoodTaskTransport {
 currentUid():string|null;
 command(request:FoodTaskCommandRequest):Promise<{readonly receipt:unknown;readonly serverTimeMs:number}|null>;
 receipt(context:FoodReceiptContext):Promise<{readonly receipt:unknown|null;readonly serverTimeMs:number}|null>;
 refresh():void;
 /** Streamed views may remain semantically unchanged while an exact receipt becomes readable. */
 shouldCheckUnknownReceipt?():boolean;
 /** A verified scoped watch can authorize a newer Panel control revision before an older receipt. */
 hasScopedFoodDelivery?():boolean;
}
export interface FoodTaskPorts extends ClientPorts {readonly ids:IdSource;readonly recovery:UnresolvedCommandStore}
export interface FoodSnapshotContext {readonly matchId:string;readonly versions:FoodTaskVersions;readonly phaseId:string;readonly round:number;readonly serverNowMs:number}
export type FoodPressName = 'Hold'|'let-go'|'LOCK'|'RELEASE'|'key'|'request'|'Join'|'Decline'|'Cancel';
export interface FoodFeedback {readonly commandId:string;readonly name:FoodPressName;readonly status:'sending'|'unknown'|'accepted'|'rejected';readonly receipt:FoodTaskReceipt|null;readonly recovered:boolean}
export interface FoodTaskModel {
 readonly visible:boolean;readonly fresh:boolean;readonly message:string|null;readonly view:FoodTaskPlayerView|null;
 readonly clock:ClockReading;readonly feedback:FoodFeedback|null;readonly recoveryFeedback:Omit<FoodFeedback,'name'>|null;readonly pendingCount:number;
 readonly canAsk:boolean;readonly canAnswer:boolean;readonly canWithdraw:boolean;
 readonly canHold:boolean;readonly canPanelRelease:boolean;readonly canPanelLock:boolean;readonly canKey:boolean;
 readonly physicalHolding:boolean;readonly needsContactOff:boolean;readonly canCheck:boolean;
 readonly recoveryBlocked:boolean;
}
export interface FoodTaskController {
 observe(value:unknown,context:FoodSnapshotContext,fresh?:boolean):boolean;
 getModel():FoodTaskModel;subscribe(listener:(model:FoodTaskModel)=>void):()=>void;
 ask(partnerSeatId:SeatId):Promise<void>;answer(answer:'JOIN'|'DECLINE'):Promise<void>;withdraw():Promise<void>;
 press(input:'PANEL_RELEASE'|'PANEL_LOCK'|'KEY'):Promise<void>;
 holdDown():boolean;holdUp():void;recoverOff():Promise<void>;
 checkReceipts():Promise<void>;retry():Promise<void>;
 setVisible(visible:boolean):void;disconnect(kind?:'network'|'authorization'):void;dispose():void;
}
interface Entry {original:FoodStoredRequest;request:FoodTaskCommandRequest|null;status:'sending'|'unknown'|'checking';order:number;observedRevision:number}
const isHold=(q:FoodStoredRequest)=>q.command.type==='TASK_PRESS'&&q.command.input.kind==='HOLD';
const isPanelToggle=(kind:string)=>kind==='PANEL_RELEASE'||kind==='PANEL_LOCK';
const isContactRecovery=(q:FoodStoredRequest)=>q.command.type==='TASK_PRESS'&&q.command.input.kind==='HOLD_RECOVER_OFF';
function pressName(q:FoodStoredRequest):FoodPressName {
 const c=q.command;
 if(c.type==='TASK_ASK')return 'request';
 if(c.type==='TASK_ANSWER')return c.answer==='JOIN'?'Join':'Decline';
 if(c.type==='TASK_ASK_WITHDRAW')return 'Cancel';
 return c.input.kind==='HOLD'?c.input.edge==='DOWN'?'Hold':'let-go':c.input.kind==='HOLD_RECOVER_OFF'?'let-go':c.input.kind==='KEY'?'key':c.input.kind==='PANEL_LOCK'?'LOCK':'RELEASE';
}

/** Own-seat Food consumer. Views decide effects; receipts decide only the fate
 * of their original input. Its release lane is independent of ordinary input. */
export function createFoodTaskController(transport:FoodTaskTransport,ports:FoodTaskPorts,
 options:{readonly binding:FoodBinding;readonly readClock:()=>ClockReading}):FoodTaskController {
 const {binding}=options,listeners=new Set<(model:FoodTaskModel)=>void>(),entries:Entry[]=[];
 let view:FoodTaskPlayerView|null=null,context:FoodSnapshotContext|null=null,visible=true,fresh=false,displayable=false,disposed=false,storageBlocked=false;
 let message:string|null=null,contact:FoodContactMemory|null=null,down:FoodTaskCommandRequest|null=null;
 let feedback:FoodFeedback|null=null,recoveryFeedback:Omit<FoodFeedback,'name'>|null=null;
 let feedbackOrder=-1,recoveryFeedbackOrder=-1,order=0,checking:Promise<void>|null=null,recovering=false;
 let receiptTimer:unknown=null;
 let accepted:{phaseId:string;revision:number}|null=null;
 let acceptedPanel:Pick<FoodTaskParticipant,'taskId'|'controlSessionId'|'controlRevision'>|null=null;
 const finishes=new Set<()=>void>();
 const auth=()=>!disposed&&transport.currentUid()===binding.uid;
 const time=()=>options.readClock();
 const shown=()=>visible&&displayable&&auth()&&view!==null;
 const live=()=>{const r=time();return shown()&&fresh&&r.status==='synced'
  &&(view?.step===null||view?.step!==undefined&&r.serverNowMs-r.uncertaintyMs>=view.step.startedAt);};
 const task=():FoodTaskParticipant|null=>view?.participantTask??null;
 const sameContact=(t:FoodTaskParticipant)=>contact?.taskId===t.taskId&&contact.controlSessionId===t.controlSessionId;
 const taskOpen=()=>{
  const t=task(),r=time();return live()&&t!==null&&t.stage!=='ENDED'&&t.people.some(p=>p.seatId===binding.seatId&&p.alive)
   &&r.status==='synced'&&r.serverNowMs+r.uncertaintyMs<t.deadlineAt;
 };
 const pending=()=>entries.some(e=>e.original.phaseId===view?.phaseId);
 const inputReady=()=>live()&&!storageBlocked&&entries.length<FOOD_RECOVERY_LIMIT-2&&
  !(accepted&&accepted.phaseId===view?.phaseId&&view.viewRevision<=accepted.revision);
 const base=()=>inputReady()&&!pending();
 const pressOffer=()=>view?.offers.find(o=>o.type==='TASK_PRESS');
 function panelReady(t:FoodTaskParticipant){
  if(!inputReady()||acceptedPanel?.taskId===t.taskId&&acceptedPanel.controlSessionId===t.controlSessionId&&
   acceptedPanel.controlRevision>=t.controlRevision)return false;
  // Only a strictly older toggle in this exact Task can no longer execute against this offer.
  // A Key, a different context, or a same-revision original retains the recovery fence.
  return entries.every(({original:q})=>{
   const c=q.command;
   return q.phaseId===view?.phaseId&&q.foodStepId===t.foodStepId&&q.round===t.round&&
    c.type==='TASK_PRESS'&&isPanelToggle(c.input.kind)&&c.taskId===t.taskId&&
    c.controlSessionId===t.controlSessionId&&c.expectedControlRevision<t.controlRevision;
  });
 }
 function offered(kind:'HOLD'|'PANEL_RELEASE'|'PANEL_LOCK'|'KEY'){
  const t=task(),r=time();
  if(!t||!taskOpen()||!pressOffer()?.inputs.includes(kind))return false;
  if(kind==='HOLD')return base();
  if(r.status!=='synced'||r.serverNowMs-r.uncertaintyMs<t.runningAt)return false;
  if(!isPanelToggle(kind))return base();
  return transport.hasScopedFoodDelivery?.()===true?panelReady(t):
   base()&&entries.length===0&&feedback?.status!=='unknown';
 }
 const orphan=()=>!!task()?.ownGesture&&(task()!.ownGesture!.currentHolder!==null||task()!.ownGesture!.pendingIntent!==null)&&down===null;
 function stopReceiptTimer(){
  if(receiptTimer!==null)ports.scheduler.clearTimeout(receiptTimer);
  receiptTimer=null;
 }
 const canCheckUnknown=()=>auth()&&visible&&transport.shouldCheckUnknownReceipt?.()===true&&entries.some(e=>e.status==='unknown');
 function scheduleReceiptCheck(){
  if(checking||!canCheckUnknown()){stopReceiptTimer();return;}
  if(receiptTimer!==null)return;
  receiptTimer=ports.scheduler.setTimeout(()=>{
   receiptTimer=null;
   if(canCheckUnknown())void checkReceipts();
  },FOOD_TASK_TRANSPORT.snapshotMs);
 }
 const emit=()=>{
  if(disposed)return;
  scheduleReceiptCheck();
  for(const listener of listeners)listener(getModel());
 };
 function save():boolean {
  try{
   if(entries.length===0&&contact===null)ports.recovery.clear();
   else ports.recovery.save(JSON.stringify({schemaVersion:1,ownerUid:binding.uid,matchId:binding.matchId,seatId:binding.seatId,entries:entries.map(e=>e.original),contact}));
   return true;
  }catch{storageBlocked=true;message='Command recovery could not be saved. Reconnect this seat.';return false;}
 }
 try{
  const raw=ports.recovery.load();
  if(raw!==null){const saved=readFoodRecovery(raw,binding);contact=saved.contact;
   for(const original of saved.entries){
    const e:Entry={original,request:null,status:'unknown',order:++order,observedRevision:-1};
    entries.push(e);announce(e,'unknown');
   }}
 }catch{storageBlocked=true;message='Command recovery could not be verified. Reconnect the original seat.';}
 function getModel():FoodTaskModel {
  const open=shown(),r=time(),v=open?view:null,now=r.status==='synced'?r.serverNowMs+r.uncertaintyMs:Infinity;
  const invite=v?.invitation;
  const authorized=visible&&auth();
  return {visible:authorized,fresh:open&&fresh,message,view:v,clock:open?r:{status:'unsynced'},
   feedback:authorized?feedback:null,recoveryFeedback:authorized?recoveryFeedback:null,pendingCount:entries.length,
   canAsk:base()&&v?.step?.kind==='ASKING'&&now<v.step.askingEndsAt&&v.ownAvailability.canAsk,
   canAnswer:base()&&!!invite&&now<invite.answerEndsAt&&!!v?.offers.some(o=>o.type==='TASK_ANSWER'),
   canWithdraw:base()&&!!invite&&now<invite.answerEndsAt&&!!v?.offers.some(o=>o.type==='TASK_ASK_WITHDRAW'),
   canHold:offered('HOLD')&&down===null&&!orphan(),canPanelRelease:offered('PANEL_RELEASE'),canPanelLock:offered('PANEL_LOCK'),canKey:offered('KEY'),
   physicalHolding:down!==null,needsContactOff:open&&orphan(),canCheck:visible&&auth()&&entries.some(e=>e.status==='unknown'),recoveryBlocked:storageBlocked};
 }
 function bounded<T>(run:()=>Promise<T>):Promise<T|null>{
  return new Promise(resolve=>{
   let done=false;const finish=(value:T|null)=>{if(done)return;done=true;ports.scheduler.clearTimeout(timer);finishes.delete(cancel);resolve(value);};
   const cancel=()=>finish(null),timer=ports.scheduler.setTimeout(cancel,8000);finishes.add(cancel);
   // Invoke now: a causal UP reaches the authenticated transport before conceal.
   try{run().then(finish,()=>finish(null));}catch{finish(null);}
  });
 }
 function request(command:FoodTaskCommand):FoodTaskCommandRequest {
  if(!view?.step)throw TypeError('No authorized Food step');
  return FoodTaskCommandRequestSchema.parse({schemaVersion:1,protocolVersion:3,matchId:binding.matchId,
   commandId:ports.ids.next(),phaseId:view.phaseId,foodStepId:view.step.stepId,round:view.round,command});
 }
 function announce(e:Entry,status:FoodFeedback['status'],receipt:FoodTaskReceipt|null=null,recovered=false){
  const next={commandId:e.original.commandId,status,receipt,recovered};
  // Reconciliation settles its own request. Its outcome cannot replace the
  // receipt or uncertainty of the actual player input.
  if(isContactRecovery(e.original)){
   if(e.order>=recoveryFeedbackOrder){recoveryFeedbackOrder=e.order;recoveryFeedback=next;}
   return;
  }
  if(e.order>=feedbackOrder){feedbackOrder=e.order;feedback={...next,name:pressName(e.original)};}
 }
 function settle(e:Entry,payload:unknown,serverTimeMs:number,recovered=false){
  if(!auth()||!entries.includes(e))return;
  try{
   const receipt=e.request?parseFoodTaskReceipt(payload,e.request,binding.seatId):readFoodRecoveryReceipt(payload,e.original,binding.seatId);
   if(!TimestampSchema.safeParse(serverTimeMs).success||receipt&&receipt.receivedAt>serverTimeMs)throw TypeError('Invalid original receipt time');
   if(receipt===null){e.status='unknown';announce(e,'unknown');save();emit();return;}
   if(receipt.status==='accepted'&&receipt.result.kind==='INPUT'&&receipt.result.effect==='RECOVERED_CLOSED'){
    const q=e.original.command,through=receipt.result.closedThroughSequence!;
    let retiredFeedback=false;
    // The verified recovery receipt closes these contacts even if their inputs
    // never arrived and can have no individual receipt. Retire only that exact
    // boundary so reload cannot restore them as unresolved. No input outcome is
    // inferred; unrelated originals remain available for their own receipt.
    if(q.type==='TASK_PRESS'&&q.input.kind==='HOLD_RECOVER_OFF')for(let i=entries.length-1;i>=0;i--){const old=entries[i]!,o=old.original,c=o.command;
     if(o.phaseId===e.original.phaseId&&o.foodStepId===e.original.foodStepId&&o.round===e.original.round
     &&c.type==='TASK_PRESS'&&c.taskId===q.taskId&&c.controlSessionId===q.controlSessionId&&c.input.kind==='HOLD'&&c.input.gestureSequence<=through){
      entries.splice(i,1);
      if(feedback?.commandId===o.commandId)retiredFeedback=true;
     }}
    // The exact closure retired this unknown original without deciding its
    // outcome. Keep any independent unresolved player input visible.
    if(retiredFeedback){
     feedback=null;feedbackOrder=-1;
     const remaining=[...entries].reverse().find(entry=>!isContactRecovery(entry.original));
     if(remaining)announce(remaining,remaining.status==='sending'?'sending':'unknown');
    }
   }
   if(receipt.status==='accepted'&&!isHold(e.original)&&!isContactRecovery(e.original)
    &&(receipt.result.kind==='REQUEST'||receipt.result.effect==='APPLIED')&&view?.phaseId===e.original.phaseId){
    const c=e.original.command,stillOffered=view.offers.some(o=>o.type===c.type&&(o.type!=='TASK_PRESS'||c.type==='TASK_PRESS'&&o.controlRevision===c.expectedControlRevision)
     &&(o.type!=='TASK_ANSWER'&&o.type!=='TASK_ASK_WITHDRAW'||'requestId' in c&&o.requestId===c.requestId&&o.requestRevision===c.requestRevision));
    const revision=e.observedRevision>=0?e.observedRevision:stillOffered?view.viewRevision:-1;
    if(revision>=0&&(accepted?.phaseId!==e.original.phaseId||revision>accepted.revision))accepted={phaseId:e.original.phaseId,revision};
    const t=task();
    if(c.type==='TASK_PRESS'&&isPanelToggle(c.input.kind)&&t?.taskId===c.taskId&&t.controlSessionId===c.controlSessionId&&
     t.controlRevision===c.expectedControlRevision)acceptedPanel={taskId:t.taskId,controlSessionId:t.controlSessionId,controlRevision:t.controlRevision};
   }
   entries.splice(entries.indexOf(e),1);announce(e,receipt.status==='accepted'?'accepted':'rejected',receipt,recovered);save();
   transport.refresh();emit();
  }catch{e.status='unknown';if(!isContactRecovery(e.original))message='The original command answer could not be verified.';announce(e,'unknown');save();emit();}
 }
 async function send(e:Entry){
  if(!auth()||e.request===null)return;
  e.status='sending';announce(e,'sending');
  // The original has already been saved. Start transport before notifying the UI.
  const pending=bounded(()=>transport.command(structuredClone(e.request!)));
  emit();
  const answer=await pending;
  if(!auth()||!entries.includes(e))return;
  if(!answer||!Number.isFinite(answer.serverTimeMs)){e.status='unknown';announce(e,'unknown');save();emit();return;}
  settle(e,answer.receipt,answer.serverTimeMs);
 }
 function enqueue(q:FoodTaskCommandRequest,release=false):Promise<void>|null {
  if(!auth()||entries.length>=FOOD_RECOVERY_LIMIT&&!release)return null;
  const e:Entry={original:foodStoredRequest(q),request:q,status:'sending',order:++order,observedRevision:view?.viewRevision??-1};entries.push(e);
  // A storage failure closes new inputs. An already-held finger still releases.
  if(!save()&&!release){entries.splice(entries.indexOf(e),1);if(down===q)down=null;emit();return null;}
  return send(e);
 }
 async function checkReceipts(){
  if(checking)return checking;if(!auth()||!visible)return;
  stopReceiptTimer();
  checking=(async()=>{
   for(const e of [...entries]){
    if(!auth()||!visible)break;if(!entries.includes(e)||e.status!=='unknown')continue;e.status='checking';emit();
    const q=e.original,receiptContext:FoodReceiptContext={schemaVersion:q.schemaVersion,protocolVersion:q.protocolVersion,matchId:q.matchId,
     phaseId:q.phaseId,foodStepId:q.foodStepId,round:q.round,commandId:q.commandId};
    const answer=await bounded(()=>transport.receipt(receiptContext));
    if(!auth())break;if(!entries.includes(e))continue;
    if(answer&&Number.isFinite(answer.serverTimeMs))settle(e,answer.receipt,answer.serverTimeMs,true);
    else {e.status='unknown';announce(e,'unknown');emit();}
   }
  })().finally(()=>{checking=null;scheduleReceiptCheck();});return checking;
 }
 function observedOffContact(){
  const t=task(),gesture=t?.ownGesture,proof=contact;
  if(!t||!gesture||!proof?.offObserved||down!==null||!taskOpen()||!sameContact(t)
   ||proof.phaseId!==view?.phaseId||proof.foodStepId!==t.foodStepId||proof.round!==t.round||gesture.highestSequence>proof.highestSequence)return null;
  return {t,gesture,proof};
 }
 const closurePending=()=>entries.some(e=>isContactRecovery(e.original));
 function hasRecordedRelease(proof:FoodContactMemory):boolean{
  return entries.some(({original:q})=>{
   const c=q.command;
   return q.phaseId===proof.phaseId&&q.foodStepId===proof.foodStepId&&q.round===proof.round
    &&c.type==='TASK_PRESS'&&c.taskId===proof.taskId&&c.controlSessionId===proof.controlSessionId
    &&c.input.kind==='HOLD'&&c.input.edge==='UP'&&c.input.gestureSequence===proof.highestSequence;
  });
 }
 async function recoverOff(){
  if(recovering||!auth()||!visible||down!==null)return;recovering=true;
  try{
   let observed=observedOffContact();
   // A saved causal UP proves that an actual contact ended. A lifecycle off
   // marker alone still checks the original receipts before asking for closure.
   const closeFirst=observed!==null&&!!(observed.gesture.currentHolder||observed.gesture.pendingIntent)
    &&!storageBlocked&&hasRecordedRelease(observed.proof)&&!closurePending();
   if(!closeFirst){await checkReceipts();observed=observedOffContact();}
   if(!observed||closurePending())return;
   const {t,gesture,proof}=observed;
   const through=proof.highestSequence;
   const uncertain=entries.some(e=>{const c=e.original.command;return c.type==='TASK_PRESS'&&c.taskId===t.taskId&&c.controlSessionId===t.controlSessionId&&isHold(e.original);});
   if(!gesture.currentHolder&&!gesture.pendingIntent&&!uncertain)return;
   const closing=enqueue(request({type:'TASK_PRESS',taskId:t.taskId,controlSessionId:t.controlSessionId,expectedControlRevision:t.controlRevision,
    input:{kind:'HOLD_RECOVER_OFF',recoveryRevision:gesture.recoveryRevision,throughSequence:through}}),true);
   if(closeFirst)void checkReceipts();
   await closing;
  }finally{recovering=false;}
 }
 function holdDown():boolean {
  const t=task();if(!getModel().canHold||!t?.ownGesture)return false;
  const highest=Math.max(t.ownGesture.highestSequence,sameContact(t)?contact!.highestSequence:0);
  if(highest>=Number.MAX_SAFE_INTEGER)return false;
  const q=request({type:'TASK_PRESS',taskId:t.taskId,controlSessionId:t.controlSessionId,expectedControlRevision:t.controlRevision,
   input:{kind:'HOLD',edge:'DOWN',gestureSequence:highest+1,crateId:pressOffer()!.crateId}});
  const previousContact=contact;
  contact={phaseId:q.phaseId,foodStepId:q.foodStepId,round:q.round,taskId:t.taskId,controlSessionId:t.controlSessionId,highestSequence:highest+1,offObserved:false};
  down=q;
  if(enqueue(q))return true;
  down=null;contact=previousContact;return false;
 }
 function holdUp(){
  const q=down;down=null;
  const t=task();
  if(!contact&&t?.ownGesture&&context)contact={phaseId:context.phaseId,foodStepId:t.foodStepId,round:t.round,taskId:t.taskId,
   controlSessionId:t.controlSessionId,highestSequence:t.ownGesture.highestSequence,offObserved:true};
  else if(contact)contact={...contact,offObserved:true};
  save();
  if(q){const up=foodTaskHoldRelease(q,ports.ids.next());void enqueue(up,true);}
  else void recoverOff();
  emit();
 }
 const controller:FoodTaskController={
  observe(payload,nextContext,isFresh=true){
   if(disposed||!visible||!auth()){fresh=false;displayable=false;emit();return false;}
   if(!isFresh){fresh=false;displayable=false;emit();return false;}
   try{
    const next=parseFoodTaskView(payload,{...nextContext,seatId:binding.seatId});
    if(next.audience!=='player'||next.matchId!==binding.matchId)throw TypeError('Wrong Food audience');
    if(view&&(next.viewRevision<view.viewRevision||next.round<view.round||JSON.stringify(next.versions)!==JSON.stringify(view.versions)
     ||next.viewRevision===view.viewRevision&&JSON.stringify(foodTaskRevisionBody(next))!==JSON.stringify(foodTaskRevisionBody(view))))throw TypeError('Conflicting Food revision');
    const old=task();
    if(old&&next.participantTask?.taskId===old.taskId&&(next.participantTask.controlRevision<old.controlRevision||
     next.participantTask.controlSessionId!==old.controlSessionId
     ||next.participantTask.selfControl!==old.selfControl||JSON.stringify(next.participantTask.participantSeatIds)!==JSON.stringify(old.participantSeatIds)
     ||next.participantTask.startedAt!==old.startedAt||next.participantTask.runningAt!==old.runningAt||next.participantTask.deadlineAt!==old.deadlineAt
     ||next.participantTask.returnsAt!==old.returnsAt))throw TypeError('Changed Task assignment or interval');
    if(old&&next.participantTask?.taskId===old.taskId&&(old.outcome&&JSON.stringify(old.outcome)!==JSON.stringify(next.participantTask.outcome)
     ||old.people.some(p=>p.death&&JSON.stringify(next.participantTask!.people.find(n=>n.seatId===p.seatId)?.death)!==JSON.stringify(p.death))))throw TypeError('Changed terminal Task fact');
    view=next;context=nextContext;fresh=true;displayable=true;message=storageBlocked?message:null;
    if(accepted&&(accepted.phaseId!==next.phaseId||next.viewRevision>accepted.revision))accepted=null;
    if(acceptedPanel&&(next.participantTask?.taskId!==acceptedPanel.taskId||next.participantTask.controlSessionId!==acceptedPanel.controlSessionId||
     next.participantTask.controlRevision>acceptedPanel.controlRevision))acceptedPanel=null;
    if(contact&&next.participantTask&&!sameContact(next.participantTask)&&down===null)contact=null;
    emit();if(contact?.offObserved)void recoverOff();return true;
   }catch{fresh=false;displayable=false;message='This Food view could not be verified.';emit();return false;}
  },getModel,subscribe(listener){listeners.add(listener);listener(getModel());return()=>listeners.delete(listener);},
  async ask(partnerSeatId){if(!getModel().canAsk||!view?.offers.some(o=>o.type==='TASK_ASK'&&o.partnerSeatIds.includes(partnerSeatId)))return;await enqueue(request({type:'TASK_ASK',partnerSeatId}));},
  async answer(answer){const r=view?.invitation;if(!getModel().canAnswer||!r)return;await enqueue(request({type:'TASK_ANSWER',requestId:r.requestId,requestRevision:r.revision,answer}));},
  async withdraw(){const r=view?.invitation;if(!getModel().canWithdraw||!r)return;await enqueue(request({type:'TASK_ASK_WITHDRAW',requestId:r.requestId,requestRevision:r.revision}));},
  async press(input){const m=getModel(),t=task();if(!t||!(input==='KEY'?m.canKey:input==='PANEL_LOCK'?m.canPanelLock:m.canPanelRelease))return;
   await enqueue(request({type:'TASK_PRESS',taskId:t.taskId,controlSessionId:t.controlSessionId,expectedControlRevision:t.controlRevision,input:{kind:input}}));},
  holdDown,holdUp,recoverOff,checkReceipts,
  async retry(){
   if(!visible||!auth())return;
   const recent=[...entries].reverse();
   const e=recent.find(entry=>entry.status==='unknown'&&entry.request&&!isContactRecovery(entry.original)
    &&!(entry.request.command.type==='TASK_PRESS'&&entry.request.command.input.kind==='HOLD'&&entry.request.command.input.edge==='DOWN'));
   if(e){await send(e);return;}
   const observed=observedOffContact();
   if(!observed)return;
   const recovery=recent.find(entry=>{
    const q=entry.request,c=q?.command;
    return entry.status==='unknown'&&q&&c?.type==='TASK_PRESS'&&c.input.kind==='HOLD_RECOVER_OFF'
     &&q.phaseId===observed.proof.phaseId&&q.foodStepId===observed.proof.foodStepId&&q.round===observed.proof.round
     &&c.taskId===observed.t.taskId&&c.controlSessionId===observed.t.controlSessionId
     &&c.expectedControlRevision===observed.t.controlRevision&&c.input.recoveryRevision===observed.gesture.recoveryRevision
     &&c.input.throughSequence===observed.proof.highestSequence;
   });
   if(recovery)await send(recovery);
  },
  setVisible(next){if(disposed||next===visible)return;if(!next)holdUp();visible=next;fresh=false;displayable=false;emit();},
  disconnect(kind='network'){fresh=false;if(kind==='authorization')displayable=false;emit();},
  dispose(){if(disposed)return;holdUp();disposed=true;stopReceiptTimer();for(const finish of [...finishes])finish();listeners.clear();view=null;down=null;},
 };
 return controller;
}
