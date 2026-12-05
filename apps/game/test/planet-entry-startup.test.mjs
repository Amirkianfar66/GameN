import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEntryStartup} from '../hosted/planet/entry-startup.mjs';
import {PLANET_MUSIC_PREFERENCE,readPlanetMusicPreference,savePlanetMusicPreference} from '../hosted/planet/music-preference.mjs';

const idle={connection:'live',matchId:null,status:null};
const connecting={...idle,connection:'connecting'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function setup(initialize,{saved=false}={}){
 const history=[];
 const entry=createEntryStartup({initialize,hasSavedRoom:()=>saved,paint:state=>history.push(state),
  release:()=>history.push('released'),reload:()=>history.push('reload')});
 return {entry,history};
}

test('a configuration or construction failure retries the same bootstrap path once',async()=>{
 for(const saved of [false,true]){
  let calls=0;
  const {entry,history}=setup(async ({authenticate,sync})=>{
   if(++calls===1)throw Error('configuration unavailable');
   await tick();
   authenticate();
   assert.equal(sync(saved?{...idle,matchId:'owned',status:'lobby'}:idle),false);
   return {dispose(){}};
  },{saved});
  await entry.start();
  assert.deepEqual(history,['failed']);
  entry.reconnect();entry.reconnect();
  assert.deepEqual(history,['failed',saved?'reconnecting':'connecting']);
  await tick();
  assert.equal(history.at(-1),'released');
  assert.equal(calls,2);
  entry.dispose();
 }
});

test('retry of an unavailable module reloads the same document after the pending state',async()=>{
 const {entry,history}=setup(async ({moduleLoadFailed})=>{
  moduleLoadFailed();throw Error('module unavailable');
 },{saved:true});
 await entry.start();
 entry.reconnect();
 assert.deepEqual(history,['failed','reconnecting','reload']);
});

test('a saved room stays at entry until its first authorized snapshot',async()=>{
 let update,retries=0;
 const {entry,history}=setup(async ({authenticate,sync})=>{
  authenticate();
  const retry=()=>{retries++;update({...connecting,matchId:'owned'});};
  update=model=>sync(model,retry);
  return {dispose(){}};
 },{saved:true});
 await entry.start();
 assert.equal(update({...idle,matchId:'owned'}),true);
 assert.equal(history.at(-1),'reconnecting');
 assert.equal(update({...idle,matchId:'owned',connection:'stale'}),true);
 assert.equal(history.at(-1),'failed');
 entry.reconnect();entry.reconnect();
 assert.equal(retries,1);
 assert.equal(history.at(-1),'reconnecting');
 const running={...idle,matchId:'owned',status:'running'};
 assert.equal(update(running),false);
 assert.equal(history.at(-1),'released');
 assert.equal(update({...running,connection:'stale',status:null}),false);
 assert.equal(update({...running,connection:'error',status:null}),false);
 assert.equal(history.at(-1),'released');
});

test('a saved original request and an admission wait take over the entry cover',async()=>{
 for(const context of [{uncertain:true},{pendingAdmission:{kind:'display',status:null}}]){
  let update;
  const {entry,history}=setup(async ({sync})=>{
   update=model=>sync(model,()=>assert.fail('The entry must not intercept this retry.'));
   return {dispose(){}};
  });
  await entry.start();
  assert.equal(update({...connecting,...context}),false);
  entry.reconnect();
  assert.deepEqual(history,['released']);
 }
});

test('disposing while initialization awaits prevents a late cover or application from taking over',async()=>{
 let finish,initializeSignal,lateDisposals=0;
 const {entry,history}=setup(({signal,authenticate})=>new Promise(resolve=>{
  initializeSignal=signal;finish=()=>{authenticate();resolve({dispose(){lateDisposals++;}});};
 }));
 const start=entry.start();entry.dispose();
 assert.equal(initializeSignal.aborted,true);
 finish();await start;
 assert.deepEqual(history,['released']);
 assert.equal(lateDisposals,1);
});

test('entry and lobby use the same music preference and tolerate restricted storage',()=>{
 const values=new Map();
 const win={localStorage:{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}};
 assert.equal(readPlanetMusicPreference(win),true);
 savePlanetMusicPreference(win,false);
 assert.equal(values.get(PLANET_MUSIC_PREFERENCE),'off');
 assert.equal(readPlanetMusicPreference(win),false);
 assert.equal(readPlanetMusicPreference({get localStorage(){throw Error('disabled');}}),true);
});
