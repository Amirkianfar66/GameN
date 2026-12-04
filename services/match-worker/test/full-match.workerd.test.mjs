import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  CrewCharacterIdSchema,FOOD_TASK_PARAMETERS,PLANET_FOOD_TASK_PINS,PlanetResultSchema,
  PlanetSessionSnapshotSchema,parseFoodTaskReceipt,
} from '@mothership/contracts';
import { makeMatchFixture } from './workerd-fixture.mjs';

const host='journey-host',guest='journey-guest',display='journey-display',outsider='journey-outsider';

function success(answer){
  assert.equal(answer.ok,true,answer.error?.code);
  return answer.result;
}

function offersInput(view,input){
  return view.offers.some(offer=>offer.type==='TASK_PRESS'&&offer.inputs.includes(input));
}

test('workerd serves a full match, including Food delivery, an ordinary ballot and a legal finish', { timeout: 150_000 }, async t => {
  const actor = await makeMatchFixture(t);
  let now = 1_800_000_000_000;
  let sequence = 0;
  const id = () => `journey-${++sequence}`;
  const operation=(uid,operation,fields)=>actor.request(uid,{operation,requestId:id(),...fields});
  const created=success(await operation(host,'create',{playerCount:7,hostPlayerName:'Crew Host'}));
  const {matchId}=created;
  const snapshot=async uid=>PlanetSessionSnapshotSchema.parse(await actor.snapshot(uid,matchId));
  const forMatch=(uid,kind,fields={})=>operation(uid,kind,{matchId,...fields});
  const readOnlyAudience=async(owner,phase)=>{
    const table=await snapshot(display);
    assert.equal(table.status,phase);
    assert.equal(table.selfSeatId,null);
    assert.equal(table.privateRole,null);
    assert.equal(table.playerView,null);
    assert.equal(table.foodPlayerView,null);
    assert.deepEqual(table.publicView,owner.publicView);
    assert.deepEqual(table.foodPublicView,owner.foodPublicView);
    return table;
  };
  const advanceTo=async at=>{
    assert.ok(Number.isSafeInteger(at)&&at>=now,'fixture clock must advance monotonically');
    now=at;
    return actor.advance(now);
  };
  const phaseEnd = async view => {
    const phase = view.publicView.phase;
    assert.notEqual(phase.endsAt, null);
    let at = Math.max(now, phase.endsAt);
    for (let wake = 0; wake < 64; wake++) {
      const result = await advanceTo(at);
      const latest = await snapshot(host);
      if (latest.publicView.phase.id !== phase.id || latest.publicView.phase.endsAt !== phase.endsAt) return latest;
      const next = await actor.nextDueAt();
      const detail = `round ${latest.publicView.round} ${phase.kind} cutoff=${phase.endsAt} clock=${now} next=${next} attempted=${result.attempted}`;
      assert.notEqual(next, null, detail);
      if (next <= now) {
        // A single alarm deliberately limits the amount of overdue work it drains.
        assert.ok(result.attempted > 0, detail);
        continue;
      }
      // A timely invitation can outlive the public asking cutoff.
      assert.equal(phase.kind, 'FOOD_SUPPLY', detail);
      assert.equal(latest.foodPublicView?.step?.kind, 'ASKING', detail);
      assert.equal(latest.foodPublicView.step.someoneAsking, true, detail);
      assert.ok(next <= phase.endsAt + FOOD_TASK_PARAMETERS.answerMs, detail);
      at = next;
    }
    assert.fail(`due phase did not progress within the wake budget: ${phase.kind}`);
  };

  const lobby=await snapshot(host);
  assert.equal(lobby.status,'lobby');
  assert.equal(lobby.isHost,true);
  assert.equal(lobby.selfSeatId,'seat-1');
  assert.deepEqual(lobby.members.map(member=>[member.seatId,member.displayName,member.controller]),
    [['seat-1','Crew Host','human']]);
  assert.equal(await actor.snapshot(outsider,matchId),null);
  for(const [uid,kind,displayName] of [[guest,'player','Crew Guest'],[display,'display','Table']]){
    const admission=success(await operation(uid,'requestAdmission',{roomCode:created.roomCode,kind,displayName}));
    const pending=await snapshot(uid);
    assert.equal(pending.admission.status,'pending');
    assert.equal(pending.selfSeatId,null);
    assert.deepEqual(pending.members,[]);
    assert.deepEqual((await snapshot(host)).pendingAdmissions.map(row=>row.id),[admission.admissionId]);
    success(await forMatch(host,'approveAdmission',{admissionId:admission.admissionId}));
    assert.equal((await snapshot(uid)).admission.status,'admitted');
  }
  assert.equal((await snapshot(guest)).selfSeatId,'seat-2');
  success(await forMatch(host,'setBots',{count:5}));
  success(await forMatch(host,'beginSetup'));
  const choosing=await snapshot(host);
  assert.equal(choosing.status,'choosing');
  for(const [index,uid]of [host,guest].entries())success(await forMatch(uid,'chooseCharacter',{characterId:CrewCharacterIdSchema.options[index]}));
  await advanceTo(choosing.setup.endsAt);
  const roleViews=await Promise.all([snapshot(host),snapshot(guest)]);
  for(const view of roleViews){
    assert.equal(view.status,'reading');
    assert.equal(view.setup.startedAt,choosing.setup.endsAt);
    assert.equal(view.setupFlowVersion,4);
    assert.equal(view.setup.roleFilmStartsAt-view.setup.startedAt,10_000);
    assert.equal(view.setup.endsAt-view.setup.startedAt,30_000);
    assert.equal(view.members.length,7);
    assert.equal(new Set(view.members.map(member=>member.characterId)).size,7);
    assert.ok(view.privateRole);
    assert.equal(view.playerView,null);
  }
  assert.notEqual(roleViews[0].privateRole.role,roleViews[1].privateRole.role);
  await actor.restart();
  assert.deepEqual((await snapshot(host)).privateRole,roleViews[0].privateRole);
  assert.deepEqual((await snapshot(guest)).privateRole,roleViews[1].privateRole);
  assert.deepEqual(success(await actor.request(guest,{operation:'read',matchId,projection:'match-screens-1'})),roleViews[1]);
  await readOnlyAudience(roleViews[0],'reading');
  assert.equal((await forMatch(guest,'ready')).error?.code,'NOT_ALLOWED');
  await advanceTo(roleViews[0].setup.endsAt);
  for(const uid of [host,guest])success(await forMatch(uid,'ready'));
  const boarding=await snapshot(host);
  assert.equal(boarding.status,'boarding');
  assert.equal(boarding.privateRole,null);
  assert.equal(boarding.setup.endsAt-boarding.setup.startedAt,10_000);
  await advanceTo(boarding.setup.endsAt);

  const initial=await snapshot(host);
  assert.equal(initial.status,'running');
  assert.equal(initial.versions.engineVersion,PLANET_FOOD_TASK_PINS.engineVersion);
  assert.equal(initial.publicView.phase.kind,'FOOD_SUPPLY');
  assert.equal(initial.foodPublicView.step.kind,'ASKING');
  for (const uid of [host, guest]) {
    assert.equal((await snapshot(uid)).playerView.offers.some(offer => offer.type === 'PASS_TURN'), false);
  }
  assert.equal(initial.playerView.self.role,roleViews[0].privateRole.role);
  assert.equal((await snapshot(guest)).playerView.self.role,roleViews[1].privateRole.role);
  const contentBefore = await actor.snapshotContent(host, matchId);
  await actor.setClock(++now);
  const contentAfterClock = await actor.snapshotContent(host, matchId);
  assert.equal(contentAfterClock.serverNowMs, contentBefore.serverNowMs + 1);
  assert.equal(contentAfterClock.revision, contentBefore.revision);
  assert.equal(contentAfterClock.key, contentBefore.key);
  const pass=(uid,view,commandId=id())=>actor.request(uid,{operation:'command',request:{
    protocolVersion:3,matchId,phaseId:view.publicView.phase.id,commandId,command:{type:'PASS_TURN'},
  }}).then(success).then(value=>value.receipt);
  const refused=await pass(host,initial);
  assert.equal(refused.status,'rejected');
  assert.equal(refused.code,'PHASE_CLOSED');
  assert.equal((await snapshot(host)).publicView.phase.id,initial.publicView.phase.id);

  const foodRequest=(view,command)=>({schemaVersion:1,protocolVersion:3,matchId,phaseId:view.phaseId,
    foodStepId:view.step.stepId,round:view.round,commandId:id(),command});
  const foodCommand=async(uid,view,request)=>{
    const value=success(await actor.request(uid,{operation:'foodCommand',request}));
    const receipt=parseFoodTaskReceipt(value.receipt,request,view.seatId);
    assert.equal(receipt.status,'accepted',receipt.code);
    return receipt;
  };
  const foodView=async uid=>(await snapshot(uid)).foodPlayerView;
  const askingEndsAt = initial.foodPublicView.step.askingEndsAt;
  const lateAskAt = askingEndsAt - 1_000;
  await actor.setClock(now = lateAskAt);
  const aboutToAsk = await foodView(host);
  const available = aboutToAsk.offers.find(offer => offer.type === 'TASK_ASK');
  assert.ok(available?.partnerSeatIds.includes('seat-2'));
  await foodCommand(host, aboutToAsk, foodRequest(aboutToAsk, { type: 'TASK_ASK', partnerSeatId: 'seat-2' }));
  const contentAfterAsk = await actor.snapshotContent(host, matchId);
  assert.ok(contentAfterAsk.revision > contentAfterClock.revision);
  assert.notEqual(contentAfterAsk.key, contentAfterClock.key);
  await advanceTo(askingEndsAt);
  const stillAsking = await snapshot(host);
  assert.deepEqual(stillAsking.publicView.phase, initial.publicView.phase);
  assert.equal(stillAsking.foodPublicView.step.someoneAsking, true);
  assert.ok((await actor.snapshotContent(host, matchId)).revision > contentAfterAsk.revision);
  const answerEndsAt = lateAskAt + FOOD_TASK_PARAMETERS.answerMs;
  assert.equal((await foodView(guest)).invitation.answerEndsAt, answerEndsAt);
  const nextAfterCutoff = await actor.nextDueAt();
  assert.ok(nextAfterCutoff > askingEndsAt && nextAfterCutoff <= answerEndsAt);
  await advanceTo(answerEndsAt - 1);
  assert.equal(await actor.nextDueAt(), answerEndsAt);
  const invited = await foodView(guest);
  const answer = invited.offers.find(offer => offer.type === 'TASK_ANSWER');
  assert.ok(answer);
  assert.equal((await snapshot(display)).foodPlayerView,null);
  const joined=await foodCommand(guest,invited,foodRequest(invited,{
    type:'TASK_ANSWER',answer:'JOIN',requestId:answer.requestId,requestRevision:answer.requestRevision,
  }));
  assert.equal(joined.result.state,'JOINED');

  const own=await foodView(host),controls=[host,guest];
  if(own.participantTask.selfControl==='PANEL')controls.reverse();
  const [winch,panel]=controls;
  const winchView=await foodView(winch),panelView=await foodView(panel);
  assert.equal(winchView.participantTask.selfControl,'WINCH');
  assert.equal(panelView.participantTask.selfControl,'PANEL');
  assert.equal(panelView.participantTask.ownGesture,null);
  assert.notEqual(winchView.participantTask.controlSessionId,panelView.participantTask.controlSessionId);
  const task=winchView.participantTask,start=task.startedAt;
  assert.equal(start,joined.receivedAt);
  assert.equal(task.returnsAt-start,FOOD_TASK_PARAMETERS.returnMs);
  await readOnlyAudience(await snapshot(host),'running');

  const press=(view,input)=>{
    const current=view.participantTask;
    return foodRequest(view,{type:'TASK_PRESS',taskId:current.taskId,controlSessionId:current.controlSessionId,
      expectedControlRevision:current.controlRevision,input});
  };
  for(const offset of [1_000,2_000,3_000,3_900]){
    await advanceTo(start+offset);
    for(const uid of controls)success(await actor.request(uid,{operation:'foodHeartbeat',matchId,taskId:task.taskId}));
  }
  await advanceTo(start+3_999);
  const lift=await foodView(winch),contact={kind:'HOLD',gestureSequence:1,crateId:null};
  assert.ok(offersInput(lift,'HOLD'));
  await foodCommand(winch,lift,press(lift,{...contact,edge:'DOWN'}));
  await advanceTo(start+4_500);
  const release=await foodView(panel);
  assert.ok(offersInput(release,'PANEL_RELEASE'));
  await foodCommand(panel,release,press(release,{kind:'PANEL_RELEASE'}));
  await advanceTo(start+5_501);
  const lock=await foodView(panel);
  assert.ok(offersInput(lock,'PANEL_LOCK'));
  await foodCommand(panel,lock,press(lock,{kind:'PANEL_LOCK'}));
  await advanceTo(start+5_502);
  const lifted=await foodView(winch);
  await foodCommand(winch,lifted,press(lifted,{...contact,edge:'UP'}));
  await advanceTo(start+5_810);
  const [keyWinch,keyPanel]=await Promise.all(controls.map(foodView));
  assert.ok(offersInput(keyWinch,'KEY'));
  assert.ok(offersInput(keyPanel,'KEY'));
  await foodCommand(winch,keyWinch,press(keyWinch,{kind:'KEY'}));
  const lastKey=press(keyPanel,{kind:'KEY'});
  const delivered=await foodCommand(panel,keyPanel,lastKey);
  assert.deepEqual(await foodCommand(panel,keyPanel,lastKey),delivered);
  const won=await snapshot(host);
  assert.equal(won.foodPlayerView.participantTask.outcome.kind,'DELIVERED');
  assert.equal(won.foodPublicView.stock.doses,initial.foodPublicView.stock.doses+10);
  await advanceTo(task.returnsAt-1);
  assert.equal((await snapshot(host)).foodPublicView.step.kind,'AWAY');
  await actor.restart();
  await advanceTo(task.returnsAt);
  const returned=await snapshot(host);
  assert.equal(returned.publicView.phase.kind,'PRE_TURN');
  assert.equal(returned.publicView.phase.startedAt,task.returnsAt);
  assert.equal(returned.foodPlayerView.participantTask,null);
  assert.equal((await actor.advance(now)).advanced,0);
  assert.deepEqual(await snapshot(host),returned);
  assert.deepEqual(await foodCommand(panel,keyPanel,lastKey),delivered);
  assert.equal((await snapshot(host)).foodPublicView.stock.doses,initial.foodPublicView.stock.doses+10);

  let legalPass=false;
  for(let n=0;n<40&&!legalPass;n++){
    const view=await snapshot(host);
    if(view.publicView.phase.kind==='ORDINARY_TURN'&&['seat-1','seat-2'].includes(view.publicView.activeSeatId)){
      const uid=view.publicView.activeSeatId==='seat-1'?host:guest;
      const commandId=id(),receipt=await pass(uid,view,commandId);
      assert.equal(receipt.status,'accepted');
      assert.deepEqual(success(await actor.request(uid,{operation:'receipt',matchId,commandId})).receipt,receipt);
      legalPass=true;
    }else await phaseEnd(view);
  }
  assert.ok(legalPass,'a seated human can Pass during their ordinary turn');

  let voted=false,final=await snapshot(host);
  for(let n=0;n<250&&final.status!=='finished';n++){
    assert.equal(final.status,'running');
    const phase=final.publicView.phase;
    if (!voted && ['JAIL_VOTE','CAPTAIN_ELECTION'].includes(phase.kind)) {
      const eligible = [];
      for (const uid of [host,guest]) {
        if ((await snapshot(uid)).playerView.offers.some(offer => offer.type === 'VOTE')) eligible.push(uid);
      }
      if (eligible.length) {
        const uid=eligible[0],commandId=id();
        const ballot = success(await actor.request(uid,{operation:'command',request:{
          protocolVersion:3,matchId,phaseId:phase.id,commandId,command:{type:'VOTE',targetSeatId:null},
        }})).receipt;
        assert.equal(ballot.status,'accepted');
        assert.deepEqual(success(await actor.request(uid,{operation:'receipt',matchId,commandId})).receipt,ballot);
        voted=true;
      }
    }
    final = await phaseEnd(final);
  }
  assert.equal(final.status,'finished');
  assert.equal(voted,true,'a seated human can submit a ballot in an authorized voting phase');
  const outcome=PlanetResultSchema.parse(final.publicView.result);
  assert.ok(['ARRIVAL','NO_SURVIVORS'].includes(outcome.reason));
  assert.equal(final.publicView.endReveal.roles.length,7);
  assert.deepEqual((await snapshot(guest)).publicView.result,outcome);
  assert.deepEqual((await readOnlyAudience(final,'finished')).publicView.result,outcome);
  t.diagnostic(JSON.stringify({foodOutcome:'DELIVERED',dosesAdded:10,finalRound:final.publicView.round,
    gameOutcome:outcome.reason,winningDirection:outcome.winner}));
});
