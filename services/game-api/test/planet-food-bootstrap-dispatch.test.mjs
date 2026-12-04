import assert from 'node:assert/strict';
import test from 'node:test';
import {setImmediate as tick} from 'node:timers/promises';
import {createPlanetFoodInbox, foodInboxScopeKey} from '../dist/planet-food-inbox.js';
import {createPlanetFoodInboxWorker} from '../dist/planet-food-inbox-worker.js';
import {memoryPlanetStore} from './planet-service-helper.mjs';

const scope = {version:'food-inbox-1',matchId:'match',phaseId:'phase',taskId:'task'};

async function fixture(step) {
  const memory = memoryPlanetStore();
  const store = {...memory,readOnly:memory.transaction,nextFoodInboxIntent:async()=>null,
    transaction:operation=>memory.transaction(tx=>operation({...tx,create:tx.set}))};
  let now = 42_000, id = 0;
  const inbox = createPlanetFoodInbox(store,()=>now);
  const worker = createPlanetFoodInboxWorker({store,inbox,clock:()=>now,newId:()=>String(++id),step});
  await store.transaction(tx=>{
    worker.setRoute(tx,{scope,cutoverThrough:3,bindingEpoch:0,closedAt:null});
    worker.stage(tx,scope,'join',now,{bootstrap:true});
  });
  const key = memory.export().find(([key])=>key.startsWith('foodInboxWake/'))[0];
  const saved = key=>store.readOnly(tx=>tx.get(key));
  return {inbox,worker,store,saved,wake:(await saved(key)).wake,at:value=>{now=value;}};
}

test('JOIN starts its one owner while the queue is parked; trigger redelivery and a 95 s late callback are harmless',async()=>{
  let applying = 0;
  const finished = Promise.withResolvers(),queued = Promise.withResolvers();
  const f = await fixture(async()=>{applying++;await finished.promise;return {closed:true,nextAt:null};});
  const enqueue = () => queued.promise;
  const delivered = f.inbox.dispatch(f.wake.id,enqueue,f.worker.runFoodInbox);
  for(let n=0;n<25&&!applying;n++)await tick();
  assert.equal(applying,1,'the Food owner must run before queue acknowledgement or callback');
  const ownerKey='foodInboxOwner/'+foodInboxScopeKey(scope);
  assert.equal((await f.saved(ownerKey)).epoch,1);
  await Promise.all([
    f.inbox.dispatch(f.wake.id,enqueue,f.worker.runFoodInbox),
    f.worker.runFoodInbox(f.wake),
  ]);
  assert.equal(applying,1);
  finished.resolve();queued.resolve();
  assert.equal(await delivered,true);
  f.at(f.wake.wakeAt+95_000);
  await f.worker.runFoodInbox(f.wake);
  assert.equal(applying,1);
  assert.equal((await f.saved(ownerKey)).epoch,1);
});

test('a trigger retry can start an acknowledged bootstrap, while ordinary intake and handled wakes never start inline',async()=>{
  let applying=0;
  const f=await fixture(async()=>{applying++;return {closed:true,nextAt:null};});
  assert.equal(await f.inbox.dispatch(f.wake.id,async()=>{}),true);
  const unexpected=async()=>assert.fail('an acknowledged wake cannot enqueue again');
  assert.equal(await f.inbox.dispatch(f.wake.id,unexpected,f.worker.runFoodInbox),false);
  assert.equal(applying,1);
  const other={...f.wake,id:'ordinary-intake'};
  await f.store.transaction(tx=>f.inbox.stageWake(tx,other));
  assert.equal(await f.inbox.dispatch(other.id,async()=>{},unexpected),true);
  assert.equal(await f.inbox.dispatch(f.wake.id,unexpected,unexpected),false);
  assert.equal(applying,1);
});

test('a failed attempt to start retains the ordinary queued callback',async()=>{
  let applying=0,queued;
  const f=await fixture(async()=>{applying++;return {closed:true,nextAt:null};});
  await assert.rejects(f.inbox.dispatch(f.wake.id,async w=>{queued=w;},async()=>{throw Error('startup fault');}),/startup fault/);
  assert.deepEqual(queued,f.wake);
  assert.equal((await f.saved('foodInboxWake/'+f.wake.id)).status,'dispatched');
  await f.worker.runFoodInbox(queued);
  assert.equal(applying,1);
});

test('a stream can only claim the saved JOIN, and its disconnect transfers work to one durable continuation',async()=>{
  const stepped=Promise.withResolvers(),unblock=Promise.withResolvers();
  let passes=0;
  const f=await fixture(async()=>{
    if(++passes===1){stepped.resolve();await unblock.promise;return 'again';}
    return {closed:true,nextAt:null};
  });
  const lifetime=new AbortController();
  await f.worker.runPendingJoin(scope,f.wake.wakeAt+1,lifetime.signal);
  assert.equal(passes,0,'a different start time does not create a wake');
  const owner=f.worker.runPendingJoin(scope,f.wake.wakeAt,lifetime.signal);
  await stepped.promise;
  await f.inbox.dispatch(f.wake.id,async()=>{},f.worker.runFoodInbox);
  lifetime.abort();unblock.resolve();await owner;
  const previous=await f.saved('foodInboxOwner/'+foodInboxScopeKey(scope));
  assert.equal(previous.epoch,1);assert.equal(previous.expiresAt,0);
  const resumed=f.store.export().find(([,v])=>v?.continuationFor===previous.id)?.[1];
  assert.ok(resumed,'disconnect saved a continuation for the same task');
  await f.inbox.dispatch(resumed.wake.id,async()=>{},f.worker.runFoodInbox);
  assert.equal(passes,2);
  assert.equal((await f.saved('foodInboxOwner/'+foodInboxScopeKey(scope))).epoch,2);
});
