import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planetServiceHarness,memoryPlanetStore,digest,ok} from './planet-service-helper.mjs';
import {enterTimedPlanetBoarding} from './planet-timed-reading-helper.mjs';
import {PLANET_FOOD_OWNER_INBOX_PROFILE} from '../dist/planet-food-inbox-types.js';
import {PLANET_FOOD_TASK_ENGINE_PROFILE,PLANET_ROOM_DRAWING_ART_VERSION} from '../../../packages/contracts/dist/index.js';

test('pre-Join ordered read and Pass survive lost acknowledgement and stale completed deadline is metadata-only',async()=>{
  const memory=memoryPlanetStore(),reads=[];
  const track=operation=>memory.transaction(tx=>operation({...tx,get(key){
    reads.push(key);
    return tx.get(key);
  }}));
  const store={...memory,transaction:track,readOnly:track,nextFoodInboxIntent:async()=>null};
  const h=await planetServiceHarness({count:7,humans:1,store,setupFlowVersion:3,engineProfile:PLANET_FOOD_TASK_ENGINE_PROFILE,
    assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION,foodAuthorityProfile:PLANET_FOOD_OWNER_INBOX_PROFILE});
  const [player]=h.players;
  const {session:boarding}=await enterTimedPlanetBoarding(h);
  h.setTime(boarding.setup.endsAt);
  await h.service.runDeadline(await h.currentJob());
  await h.service.runBots(h.matchId);
  const asking=await h.read(player),original=asking.foodPlayerView.invitation;
  assert.ok(original);
  assert.equal(asking.foodPublicView.step.kind,'ASKING');
  const currentJob=async()=>{
    const {phaseId,token}= (await h.current()).foodService.scheduler;
    return store.readOnly(tx=>tx.get('deadline/'+digest([h.matchId,phaseId,token])));
  };
  const job=await currentJob();
  assert.equal(job.status,'pending');
  const end=Math.max(asking.foodPublicView.step.askingEndsAt,original.answerEndsAt);
  h.setTime(end);
  // The actual ordered READ is committed to ingress, but the client loses the
  // acknowledgment. Recovery must drain this original entry before new work.
  memory.loseNextAcknowledgement('foodIngress/');
  const unknown=await h.invoke(h.host,'read',{matchId:h.matchId});
  assert.equal(unknown.error?.code,'UNAVAILABLE');
  const ingress=()=>memory.export().filter(([key])=>key.startsWith('foodIngress/')).map(([,row])=>row);
  const read=ingress().findLast(row=>row.request?.operation==='read');
  assert.equal(read.response,null);
  assert.equal(read.context.now,end);
  assert.equal((await h.current()).state.food.step.invitation.requestId,original.requestId);

  h.reload();
  await h.service.runDeadline(job);
  const expired=await h.current();
  assert.equal(expired.state.phase.kind,'PRE_TURN');
  assert.equal(expired.state.phase.startedAt,end);
  assert.equal(expired.state.food.step,null);
  const closures=expired.state.food.closures.filter(closure=>closure.requestId===original.requestId);
  assert.equal(closures.length,1);
  assert.equal(closures[0].state,'EXPIRED');
  assert.equal(closures[0].closedAt,original.answerEndsAt);
  const recovered=ingress().filter(row=>row.sequence===read.sequence);
  assert.equal(recovered.length,1);
  assert.deepEqual(recovered[0].context,read.context);
  assert.equal(recovered[0].response.ok,true);

  let turn;
  for(let n=0;n<20;n++){
    turn=await h.read(player);
    if(turn.playerView.phase.kind==='ORDINARY_TURN'&&turn.playerView.activeSeatId===turn.selfSeatId)break;
    const next=await currentJob();
    h.setTime(Math.max(h.now(),next.endsAt));
    await h.service.runDeadline(next);
  }
  assert.equal(turn.playerView.phase.kind,'ORDINARY_TURN');
  assert.equal(turn.playerView.activeSeatId,turn.selfSeatId);
  const request={protocolVersion:3,matchId:h.matchId,phaseId:turn.playerView.phase.id,commandId:h.nextId(),command:{type:'PASS_TURN'}};
  const pass=ok(await h.invoke(player,'command',{request})).receipt;
  assert.equal(pass.status,'accepted');
  h.reload();
  assert.deepEqual(ok(await h.invoke(player,'receipt',{matchId:h.matchId,commandId:request.commandId})).receipt,pass);
  assert.deepEqual(ok(await h.invoke(player,'command',{request})).receipt,pass);
  assert.equal(memory.export().filter(([key,row])=>key.startsWith('journal/')&&row.kind==='COMMAND'&&row.request.commandId===request.commandId).length,1);

  assert.equal((await store.readOnly(tx=>tx.get('deadline/'+job.taskId))).status,'complete');
  reads.length=0;
  assert.deepEqual(await h.service.runDeadline(job),{status:'unchanged'});
  assert.equal(reads.filter(key=>key.startsWith('session/')).length,0,'completed deadline redelivery should inspect only deadline metadata');
});

test('retrying a blocked human JOIN reuses its ingress wake and commits the original receipt once',async()=>{
  const memory=memoryPlanetStore();
  let blockApply=false,blockedAttempts=0;
  const store={...memory,readOnly:memory.transaction,nextFoodInboxIntent:async()=>null,watchFoodInbox:()=>()=>{},
    transaction:operation=>memory.transaction(tx=>operation({...tx,
      create:(key,value)=>tx.set(key,value),
      set(key,value){
        if(blockApply&&key.startsWith('session/')&&value.state?.food?.step?.task){
          blockedAttempts++;
          throw new Error('Test storage fault during JOIN apply');
        }
        tx.set(key,value);
      },
    }))};
  const h=await planetServiceHarness({count:7,humans:1,hostPlayerName:'Crew',store,setupFlowVersion:3,engineProfile:PLANET_FOOD_TASK_ENGINE_PROFILE,
    assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION,foodAuthorityProfile:PLANET_FOOD_OWNER_INBOX_PROFILE});
  const [player]=h.players;
  const {session:boarding}=await enterTimedPlanetBoarding(h);
  h.setTime(boarding.setup.endsAt);
  await h.service.runDeadline(await h.currentJob());
  await h.service.runBots(h.matchId);
  const asking=await h.read(player),invitation=asking.foodPlayerView.invitation;
  assert.ok(invitation);
  const {phaseId,round,step}=asking.foodPlayerView;
  const request={schemaVersion:1,protocolVersion:3,matchId:h.matchId,phaseId,foodStepId:step.stepId,round,commandId:h.nextId(),
    command:{type:'TASK_ANSWER',requestId:invitation.requestId,requestRevision:invitation.revision,answer:'JOIN'}};

  memory.loseNextAcknowledgement('foodIngress/');
  const unknown=await h.invoke(player,'foodCommand',{request});
  assert.equal(unknown.error?.code,'UNAVAILABLE');
  const records=prefix=>memory.export().filter(([key])=>key.startsWith(prefix));
  const [[entryKey,original]]=records('foodIngress/').filter(([,entry])=>entry.request?.request?.commandId===request.commandId);
  assert.equal(original.response,null);
  const [[wakeKey,wake]]=records('deadline/').filter(([,job])=>job.ingressSequence===original.sequence);
  const originalDeadlineCount=records('deadline/').length;
  blockApply=true;
  h.reload();
  for(let retry=0;retry<3;retry++){
    await assert.rejects(h.service.runDeadline(wake),/Test storage fault during JOIN apply/);
    assert.deepEqual(await memory.transaction(tx=>tx.get(entryKey)),original);
    assert.deepEqual(await memory.transaction(tx=>tx.get(wakeKey)),wake);
  }
  assert.equal(blockedAttempts,3);
  assert.equal(records('deadline/').length,originalDeadlineCount,'a failing delivery must not spawn another recovery wake');

  blockApply=false;
  h.reload();
  assert.deepEqual(await h.service.runDeadline(wake),{status:'advanced'});
  const settled=await memory.transaction(tx=>tx.get(entryKey));
  assert.deepEqual(settled.context,original.context);
  const receipt=ok(settled.response).receipt;
  assert.equal(receipt.status,'accepted');
  assert.equal(receipt.result.state,'JOINED');
  assert.equal(receipt.receivedAt,original.context.now);
  assert.deepEqual(ok(await h.invoke(player,'foodReceipt',{matchId:h.matchId,commandId:request.commandId})).receipt,receipt);
  assert.deepEqual(await h.service.runDeadline(wake),{status:'unchanged'});
  assert.equal(records('journal/').filter(([,row])=>row.kind==='FOOD_COMMAND'&&row.request.commandId===request.commandId).length,1);
  assert.equal(records('foodInboxWake/').filter(([,row])=>row.bootstrap===true).length,1);
  const delivery=await h.service.projectFoodInboxDelivery(player,h.matchId);
  assert.equal(delivery.fresh,false);
  assert.equal(typeof delivery.startPendingTask,'function','the first operator stream can start the recovered JOIN');
  assert.equal(Object.hasOwn(delivery.snapshot,'startPendingTask'),false);
  assert.equal(await h.service.projectFoodInboxDelivery('unadmitted',h.matchId),null);
  assert.equal(records('foodInboxOwner/').length,0,'a projection by itself does not start the worker');
  assert.equal((await memory.transaction(tx=>tx.get(wakeKey))).status,'complete');
});
