import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {deleteApp,initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {
  CrewCharacterIdSchema,PLANET_FOOD_TASK_ENGINE_PROFILE,PLANET_ROOM_DRAWING_ART_VERSION,PlanetSessionSnapshotSchema,
} from '@mothership/contracts';
import {createPlanetService,PLANET_FOOD_OWNER_INBOX_PROFILE} from '../dist/index.js';
import {createFirestorePlanetStore} from '../dist/planet-store.js';
import {planetServiceHarness,ok,denied} from '../test/planet-service-helper.mjs';
import {assertLocalEmulators,projectId} from '../../../infra/firebase/test/helpers.mjs';

for(const delayed of [true,false])test(`Firestore choosing expiry settles once with two foreground readers and a ${delayed?'delayed':'racing'} deadline worker`,{timeout:30_000},async()=>{
  assertLocalEmulators();
  const app=initializeApp({projectId},'choosing-expiry-'+randomUUID()),db=getFirestore(app);
  const store=createFirestorePlanetStore(db),saved=key=>store.readOnly(tx=>tx.get(key));
  try{
    const h=await planetServiceHarness({store,count:7,humans:2,hostPlayerName:'Crew Host',setupFlowVersion:3,
      engineProfile:PLANET_FOOD_TASK_ENGINE_PROFILE,assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION,
      foodAuthorityProfile:PLANET_FOOD_OWNER_INBOX_PROFILE});
    const [hostPlayer,otherPlayer]=h.players;
    ok(await h.approve(await h.admission(h.display,'display','Table')));
    ok(await h.operation(h.host,'beginSetup',{matchId:h.matchId}));
    const chosen=CrewCharacterIdSchema.options[0];
    ok(await h.operation(hostPlayer,'chooseCharacter',{matchId:h.matchId,characterId:chosen}));
    const choosing=await h.current(),job=await h.currentJob();
    assert.equal(choosing.status,'choosing');
    assert.equal(choosing.members.find(member=>member.uid===otherPlayer).characterId,null);
    await h.service.dispatchDeadline(job.taskId,async()=>{});
    assert.equal((await saved('deadline/'+job.taskId)).status,'dispatched');

    const request={operation:'read',matchId:h.matchId,projection:'match-screens-1'};
    const reader=createPlanetService(h.options);
    const read=async(service,uid)=>PlanetSessionSnapshotSchema.parse(ok(await service.handle(uid,request)));
    h.setTime(choosing.setup.endsAt-1);
    const before=await read(h.service,hostPlayer);
    assert.equal(before.status,'choosing');
    assert.equal(before.privateRole,null);
    assert.equal((await h.current()).journalSequence,choosing.journalSequence);

    const readingStartsAt=choosing.setup.endsAt+17_000;
    h.setTime(readingStartsAt);
    denied(await reader.handle(h.nextId(),request));
    assert.equal((await h.current()).status,'choosing');

    const readBoth=()=>Promise.all([read(h.service,hostPlayer),read(reader,otherPlayer)]);
    let views;
    if(delayed){
      let allowWrite,writeReached;
      const waiting=new Promise(resolve=>{writeReached=resolve;});
      const release=new Promise(resolve=>{allowWrite=resolve;});
      const worker=createPlanetService({...h.options,store:{...store,transaction:async operation=>{
        // Hold the real worker before its first write so a foreground reader
        // must perform the overdue transition and publish an authorized view.
        writeReached();
        await release;
        return store.transaction(operation);
      }}});
      const work=worker.runDeadline(job);
      try{
        await Promise.race([waiting,work.then(()=>assert.fail('The deadline worker did not reach its write'))]);
        views=await readBoth();
        assert.deepEqual(views.map(view=>view.status),['reading','reading']);
      }finally{
        allowWrite();
        await work;
      }
      assert.deepEqual(await work,{status:'unchanged'});
    }else{
      const worker=createPlanetService(h.options);
      let delivery,late;
      [views,delivery,late]=await Promise.all([readBoth(),worker.runDeadline(job),
        h.operation(hostPlayer,'chooseCharacter',{matchId:h.matchId,characterId:CrewCharacterIdSchema.options[1]})]);
      assert.ok(['advanced','unchanged'].includes(delivery.status));
      denied(late,'NOT_ALLOWED');
    }
    assert.deepEqual(views.map(view=>view.status),['reading','reading']);

    const reading=await h.current();
    const interval={id:reading.setup.id,startedAt:readingStartsAt,roleFilmStartsAt:readingStartsAt+20_000,endsAt:readingStartsAt+30_000};
    assert.notEqual(reading.setup.id,choosing.setup.id);
    assert.notEqual(reading.setup.token,choosing.setup.token);
    assert.equal(reading.state,null);
    assert.equal(reading.setupFlowVersion,3);
    assert.equal(reading.members.find(member=>member.uid===hostPlayer).characterId,chosen);
    const seats=choosing.members.map(member=>member.seatId).sort();
    assert.deepEqual(reading.members.map(member=>member.seatId).sort(),seats);
    assert.equal(new Set(reading.members.map(member=>CrewCharacterIdSchema.parse(member.characterId))).size,seats.length);
    assert.deepEqual(Object.keys(reading.prepared.initialRooms).sort(),seats);
    assert.deepEqual([...reading.prepared.initialTurnOrder].sort(),seats);
    assert.equal(new Set(reading.prepared.roleOrder).size,seats.length);
    assert.deepEqual(Object.keys(reading.preparedState.roles).sort(),seats);
    assert.notEqual(views[0].selfSeatId,views[1].selfSeatId);
    for(const view of views){
      assert.deepEqual(view.setup,interval);
      assert.equal(view.playerView,null);
      const owner=h.options.engine.projectPlanetPlayer(reading.preparedState,view.selfSeatId);
      assert.deepEqual(view.privateRole,{role:owner.self.role,faction:owner.self.faction,knowledge:owner.knowledge});
    }
    const display=await read(reader,h.display);
    assert.deepEqual(display.setup,interval);
    assert.equal(display.selfSeatId,null);
    assert.equal(display.privateRole,null);
    assert.equal(display.playerView,null);

    const readingJob=await h.currentJob();
    assert.equal((await saved('deadline/'+job.taskId)).status,'complete');
    assert.equal((await saved('deadline/'+readingJob.taskId)).endsAt,interval.endsAt);
    const restarted=createPlanetService(h.options);
    assert.deepEqual(await restarted.runDeadline(job),{status:'unchanged'});
    assert.deepEqual(await Promise.all([read(restarted,hostPlayer),read(restarted,otherPlayer)]),views);
    assert.deepEqual(await h.current(),reading);
    const journal=await store.readOnly(tx=>Promise.all(Array.from({length:reading.journalSequence},(_,i)=>
      tx.get('journal/'+h.matchId+'/'+String(i+1).padStart(12,'0')))));
    const prepare=journal.filter(record=>record.kind==='PREPARE');
    assert.equal(prepare.length,1);
    assert.equal(prepare[0].context.now,readingStartsAt);
    assert.deepEqual(prepare[0].setup,reading.prepared);
    assert.equal(journal.some(record=>record.kind==='BOARDING_STARTED'||record.kind==='INITIALIZE'),false);
  }finally{
    await db.terminate();
    await deleteApp(app);
  }
});
