import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {setTimeout as sleep} from 'node:timers/promises';
import {deleteApp,initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {FOOD_TASK_PARAMETERS,PLANET_FOOD_TASK_ENGINE_PROFILE,PLANET_FOOD_TASK_PINS,PLANET_ROOM_DRAWING_ART_VERSION,
  PLANET_MATCH_SCREEN_PROJECTION,PlanetFoodClockResponseSchema,PlanetFoodStreamFrameSchema,PlanetSessionSnapshotSchema} from '@mothership/contracts';
import {createFirestorePlanetStore,PLANET_FOOD_OWNER_INBOX_PROFILE} from '../../dist/index.js';
import {foodInboxScopeKey} from '../../dist/planet-food-inbox.js';
import {assertLocalEmulators,createEmulatorIdentity,projectId} from '../../../../infra/firebase/test/helpers.mjs';

async function until(check,label,timeout=45_000,interval=500){
  const endsAt=performance.now()+timeout;
  do{
    const found=await check();
    if(found)return found;
    await sleep(interval);
  }while(performance.now()<endsAt);
  assert.fail('Timed out waiting for '+label);
}

test('two authenticated Food seats use a cold private Tasks owner and return once at the common deadline',{timeout:180_000},async t=>{
  const {functionsHost}=assertLocalEmulators();
  assert.ok(process.env.CLOUD_TASKS_EMULATOR_HOST,'The loopback Tasks emulator is required');
  assert.equal(process.env.MOTHERSHIP_PLANET_ENGINE_PROFILE,PLANET_FOOD_TASK_ENGINE_PROFILE);
  assert.equal(process.env.MOTHERSHIP_PLANET_SETUP_FLOW_VERSION,'3');
  assert.equal(process.env.MOTHERSHIP_PLANET_FOOD_AUTHORITY_PROFILE,PLANET_FOOD_OWNER_INBOX_PROFILE);
  assert.equal(process.env.MOTHERSHIP_PLANET_ASSET_MANIFEST_VERSION,PLANET_ROOM_DRAWING_ART_VERSION);
  const versions={...PLANET_FOOD_TASK_PINS,assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION};
  const app=initializeApp({projectId},'food-two-seat-return-'+randomUUID()),db=getFirestore(app);
  const store=createFirestorePlanetStore(db),saved=key=>store.readOnly(tx=>tx.get(key));
  const stopPresence=new AbortController(),stopWatches=new AbortController(),presence=[],watches=[];
  let host,matchId;
  const post=(identity,request,signals)=>fetch('http://'+functionsHost+'/'+projectId+'/us-central1/planetApi',{
    method:'POST',signal:AbortSignal.any(signals),
    headers:{'content-type':'application/json',origin:'http://localhost:5173',authorization:'Bearer '+identity.idToken},
    body:JSON.stringify(request),
  });
  async function invoke(identity,request,{allowEndedHeartbeat=false,cleanup=false}={}){
    const response=await post(identity,request,[AbortSignal.timeout(15_000),...(cleanup?[]:[t.signal])]);
    const body=await response.json();
    if(allowEndedHeartbeat&&body.ok===false&&body.error?.code==='NOT_ALLOWED')return null;
    assert.equal(response.status,200,request.operation+' returned HTTP '+response.status);
    assert.equal(body.ok,true,request.operation+' returned '+body.error?.code);
    return body.result;
  }
  const operation=(operation,fields)=>({operation,requestId:randomUUID(),...fields});
  const read=async identity=>PlanetSessionSnapshotSchema.parse(await invoke(identity,{
    operation:'read',matchId,projection:PLANET_MATCH_SCREEN_PROJECTION,
  }));
  async function watch({identity,own,scope}){
    const response=await post(identity,{operation:'foodWatch',...scope,projection:PLANET_MATCH_SCREEN_PROJECTION},
      [t.signal,stopWatches.signal,AbortSignal.timeout(50_000)]);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/^text\/event-stream/);
    let remaining='',first=false,firstFreshActiveMs=null;
    for await(const text of response.body.pipeThrough(new TextDecoderStream())){
      remaining+=text;
      const events=remaining.split('\n\n');
      remaining=events.pop();
      for(const event of events){
        if(!event.startsWith('data: '))continue;
        const frame=PlanetFoodStreamFrameSchema.parse(JSON.parse(event.slice(6)));
        assert.equal(frame.matchId,scope.matchId);
        assert.equal(frame.phaseId,scope.phaseId);
        assert.equal(frame.foodStepId,scope.foodStepId);
        if(frame.kind==='closed'){
          assert.ok(first,'SSE delivered the authorized live Task before closing');
          assert.notEqual(firstFreshActiveMs,null,'each phone received a fresh playable station before return');
          t.diagnostic(JSON.stringify({station:own.participantTask.selfControl,joinToFreshActiveMs:firstFreshActiveMs}));
          assert.equal(frame.reason,'phase-ended');
          return frame.snapshot;
        }
        assert.equal(frame.snapshot.foodPlayerView.seatId,own.seatId);
        assert.equal(frame.snapshot.foodPlayerView.participantTask.taskId,own.participantTask.taskId);
        if(firstFreshActiveMs===null&&frame.fresh&&frame.snapshot.foodPlayerView.participantTask.stage==='ACTIVE')
          firstFreshActiveMs=Date.now()-own.participantTask.startedAt;
        assert.deepEqual(frame.snapshot.versions,versions);
        first=true;
      }
    }
    assert.fail('Food watch closed without returning the authorized Session');
  }
  async function sendFood(identity,food,command){
    const request={schemaVersion:1,protocolVersion:3,matchId,phaseId:food.phaseId,foodStepId:food.step.stepId,
      round:food.round,commandId:randomUUID(),command};
    const {receipt}=await invoke(identity,{operation:'foodCommand',request});
    assert.equal(receipt.status,'accepted',command.type+' returned '+receipt.code);
    return receipt;
  }
  const press=(identity,food,input)=>sendFood(identity,food,{type:'TASK_PRESS',taskId:food.participantTask.taskId,
    controlSessionId:food.participantTask.controlSessionId,expectedControlRevision:food.participantTask.controlRevision,input});

  try{
    // Five idle humans fill the roster so no practice bot can win the two test seats' invitation.
    host=await createEmulatorIdentity();
    const players=await Promise.all(Array.from({length:7},()=>createEmulatorIdentity()));
    const [asker,partner]=players;
    assert.notEqual(asker.uid,partner.uid);
    const created=await invoke(host,operation('create',{playerCount:7}));
    matchId=created.matchId;
    for(const [index,identity]of players.entries()){
      const {admissionId}=await invoke(identity,operation('requestAdmission',{
        roomCode:created.roomCode,kind:'player',displayName:'Crew '+(index+1),
      }));
      await invoke(host,operation('approveAdmission',{matchId,admissionId}));
    }
    await invoke(host,operation('beginSetup',{matchId}));
    const reading=await until(async()=>{
      const snapshot=await read(asker);
      return snapshot.status==='reading'&&snapshot;
    },'timed reading');
    await sleep(Math.max(0,reading.setup.endsAt-Date.now()));
    for(const identity of players)await invoke(identity,operation('ready',{matchId}));
    const before=await until(async()=>{
      const snapshot=await read(asker);
      return snapshot.foodPlayerView?.step?.kind==='ASKING'&&snapshot;
    },'worker-opened Food invitation');
    const partnerBefore=await read(partner);
    assert.deepEqual(before.versions,versions);
    assert.deepEqual(partnerBefore.versions,versions);
    assert.ok(before.foodPlayerView.offers.some(offer=>offer.type==='TASK_ASK'
      &&offer.partnerSeatIds.includes(partnerBefore.selfSeatId)));
    await sendFood(asker,before.foodPlayerView,{type:'TASK_ASK',partnerSeatId:partnerBefore.selfSeatId});
    const offered=(await read(partner)).foodPlayerView;
    const answer=offered.offers.find(offer=>offer.type==='TASK_ANSWER');
    assert.ok(answer);
    const joined=await sendFood(partner,offered,{type:'TASK_ANSWER',answer:'JOIN',requestId:answer.requestId,
      requestRevision:answer.requestRevision});
    assert.equal(joined.result.state,'JOINED');

    // Nothing calls planetApi for this match between JOIN and the owner witness.
    const route=await saved('foodInboxRoute/'+matchId);
    assert.equal(route.closedAt,null);
    assert.equal((await saved('session/'+matchId)).foodAuthorityProfile,PLANET_FOOD_OWNER_INBOX_PROFILE);
    const scopeKey=foodInboxScopeKey(route.scope),ownerPath='foodInboxOwner/'+scopeKey;
    const owner=await until(()=>saved(ownerPath),'cold private Tasks owner',8_000,75);
    assert.equal(owner.epoch,1);
    const bootMs=owner.expiresAt-8_000-joined.receivedAt;
    assert.ok(bootMs>=0&&bootMs<8_000);
    const heartbeatCounts=[0,0],heartbeatsUntil=joined.receivedAt+FOOD_TASK_PARAMETERS.taskMs-1_000;
    for(const [index,identity]of [asker,partner].entries()){
      const maintain=(async()=>{
        while(!stopPresence.signal.aborted&&Date.now()<heartbeatsUntil){
          const renewed=await invoke(identity,{operation:'foodHeartbeat',matchId,taskId:route.scope.taskId},{allowEndedHeartbeat:true});
          if(!renewed){
            const after=await read(identity);
            assert.ok(after.foodPlayerView?.participantTask?.stage==='ENDED'||after.foodPublicView?.step===null,
              'A heartbeat refusal requires an already-ended Task');
            return;
          }
          assert.deepEqual(renewed,{renewed:true});
          heartbeatCounts[index]++;
          await sleep(600,undefined,{signal:stopPresence.signal}).catch(error=>{
            if(error.name!=='AbortError')throw error;
          });
        }
      })();
      maintain.catch(()=>{});
      presence.push(maintain);
    }

    const operators=await Promise.all([asker,partner].map(async identity=>{
      const snapshot=await read(identity),own=snapshot.foodPlayerView;
      for(const view of [snapshot,snapshot.publicView,snapshot.playerView,snapshot.foodPublicView,own])
        assert.deepEqual(view.versions,versions);
      assert.equal(own.seatId,snapshot.selfSeatId);
      assert.equal(own.participantTask.taskId,route.scope.taskId);
      assert.ok(own.participantTask.ownReturnPlacement);
      assert.deepEqual(snapshot.foodStream,{version:1,phaseId:own.phaseId,foodStepId:own.step.stepId});
      return {identity,own,scope:{matchId,...snapshot.foodStream}};
    }));
    assert.notEqual(operators[0].own.seatId,operators[1].own.seatId);
    assert.notEqual(operators[0].own.participantTask.controlSessionId,operators[1].own.participantTask.controlSessionId);
    const winch=operators.find(({own})=>own.participantTask.selfControl==='WINCH');
    const panel=operators.find(({own})=>own.participantTask.selfControl==='PANEL');
    assert.ok(winch&&panel);
    await Promise.all(operators.map(async operator=>{
      const response=await post(operator.identity,{operation:'foodClock',...operator.scope},[t.signal,AbortSignal.timeout(5_000)]);
      assert.equal(response.status,200);
      const clock=PlanetFoodClockResponseSchema.parse(await response.json());
      assert.deepEqual(clock.scope,operator.scope);
    }));
    for(const operator of operators){
      const returned=watch(operator);
      returned.catch(()=>{});
      watches.push(returned);
    }
    const returnsAt=winch.own.participantTask.returnsAt,phaseId=winch.own.phaseId;
    assert.equal(returnsAt-joined.receivedAt,FOOD_TASK_PARAMETERS.returnMs);
    assert.equal(panel.own.participantTask.returnsAt,returnsAt);

    async function offeredControl(operator,kind){
      return until(async()=>{
        const view=(await read(operator.identity)).foodPlayerView;
        return view.participantTask?.stage==='ACTIVE'&&view.offers.some(offer=>offer.type==='TASK_PRESS'
          &&offer.inputs.includes(kind))&&view;
      },operator.own.participantTask.selfControl+' '+kind,16_000,200);
    }
    const lift=await offeredControl(winch,'HOLD');
    const contact={kind:'HOLD',gestureSequence:1,crateId:lift.participantTask.crate.id};
    const down=await press(winch.identity,lift,{...contact,edge:'DOWN'});
    const releaseOffer=await offeredControl(panel,'PANEL_RELEASE');
    const release=await press(panel.identity,releaseOffer,{kind:'PANEL_RELEASE'});
    const held=await until(async()=>{
      const view=(await read(winch.identity)).foodPlayerView;
      return view.participantTask?.ownGesture.currentHolder?.sequence===contact.gestureSequence&&view;
    },'own Winch close context',5_000,200);
    await press(winch.identity,held,{...contact,edge:'UP'});
    assert.equal(down.result.effect,'APPLIED');
    assert.equal(release.result.effect,'APPLIED');

    // End heartbeat traffic before the common return. Firestore and the watches
    // only observe the boundary. An ordered HTTP read cannot complete it for the worker.
    await Promise.all(presence);
    assert.ok(heartbeatCounts.every(count=>count>0));
    const completed=await until(()=>saved('foodInboxResult/'+scopeKey),'private worker return',Math.max(1_000,returnsAt-Date.now()+10_000),100);
    assert.ok(completed.closedAt>=returnsAt);
    const final=await saved('session/'+matchId);
    assert.deepEqual(final.versions,versions);
    assert.deepEqual(final.state.versions,versions);
    assert.equal(final.state.phase.kind,'PRE_TURN');
    assert.equal(final.state.phase.startedAt,returnsAt);
    assert.equal(final.state.food.step,null);
    assert.equal((await saved('foodInboxRoute/'+matchId)).closedAt,completed.closedAt);
    assert.equal((await saved(ownerPath)).epoch,owner.epoch);
    const documents=await db.collection('planetDocuments').where('namespace','==','journal').get();
    const keys=documents.docs.map(doc=>doc.get('key')).filter(key=>key.startsWith('journal/'+matchId+'/'));
    const journal=await Promise.all(keys.map(saved));
    assert.equal(journal.filter(entry=>entry.kind==='DEADLINE'&&entry.context.phaseId===phaseId
      &&entry.context.now===returnsAt).length,1);

    for(const [operator,receipt]of [[winch,down],[panel,release]]){
      const returned=await read(operator.identity);
      assert.equal(returned.publicView.phase.startedAt,returnsAt);
      assert.equal(returned.publicView.board.checkpoint,'FOOD_RETURNED');
      assert.equal(returned.foodPlayerView.participantTask,null);
      assert.deepEqual(returned.versions,versions);
      assert.equal(returned.playerView.self.seatId,operator.own.seatId);
      assert.deepEqual((await invoke(operator.identity,{operation:'foodReceipt',matchId,commandId:receipt.commandId})).receipt,receipt);
    }
    for(const [index,snapshot]of (await Promise.all(watches)).entries()){
      assert.equal(snapshot.foodStream,undefined);
      assert.equal(snapshot.playerView.self.seatId,operators[index].own.seatId);
      assert.equal(snapshot.publicView.phase.startedAt,returnsAt);
      assert.deepEqual(snapshot.versions,versions);
    }
    assert.equal((await read(host)).foodPlayerView,null);
    t.diagnostic(JSON.stringify({bootMs,heartbeatCounts,controls:3,returnLagMs:completed.closedAt-returnsAt,
      artVersion:versions.assetManifestVersion,ownerEpoch:owner.epoch}));
  }finally{
    stopPresence.abort();
    stopWatches.abort();
    await Promise.allSettled([...presence,...watches]);
    if(matchId&&host)try{await invoke(host,operation('abort',{matchId}),{cleanup:true});}catch{/* Preserve the original failure. */}
    await db.terminate();
    await deleteApp(app);
  }
});
