import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate as settle} from 'node:timers/promises';
import {createPlanetSession,readPlanetServiceAnswer} from '../dist/index.js';
import {sessionScenario} from '../dev/planet/scenarios.mjs';
import {rig} from './planet-support.mjs';
function sessionRig(name='reading'){
 const base=rig(),requests=[],stores={resume:memory(),requests:memory(),rolePrivacy:memory()};let snapshot=sessionScenario(name,{now:1000}),uid='session-uid',lost=false,readDenied=false;
 const connection={mode:'synthetic',currentUid:()=>uid,signIn:async()=>uid,async request(request){requests.push(structuredClone(request));if(lost)return null;const answer=result=>({ok:true,serverTimeMs:base.ports.clock.now(),result});
  if(request.operation==='requestAdmission')snapshot.admission={requestId:request.requestId,kind:request.kind,status:'admitted'};
  if(request.operation==='read')return readDenied?{ok:false,serverTimeMs:base.ports.clock.now(),error:{code:'FORBIDDEN'}}:answer(structuredClone(snapshot));if(request.operation==='ready')snapshot.members.find(m=>m.seatId===snapshot.selfSeatId).ready=true;
  if(request.operation==='receipt')return answer({receipt:null});
  if(request.operation==='redeemRecovery')return answer({matchId:request.matchId,seatId:snapshot.selfSeatId});
  if(request.operation==='create')return answer({matchId:snapshot.matchId,roomCode:snapshot.roomCode});return answer({matchId:snapshot.matchId});}};
 const session=createPlanetSession(connection,base.ports,stores);
 return {session,connection,stores,ports:base.ports,requests,advance:base.advance,setLost:value=>{lost=value;},setReadDenied:value=>{readDenied=value;},setUid:value=>{uid=value;},get value(){return snapshot;},set value(v){snapshot=v;}};
}
function memory(){let value=null;return {load:()=>value,save:next=>{value=next;},clear:()=>{value=null;}};}

test('entry reconnect retries authentication, then the original saved room read',async t=>{
 const r=sessionRig('board');t.after(()=>r.session.dispose());
 const resume={protocolVersion:3,matchId:'planet-local',ownerUid:'session-uid',join:null};
 r.stores.resume.save(JSON.stringify(resume));
 let signIns=0;
 r.connection.signIn=async()=>{if(++signIns===1)throw Error('temporarily unavailable');return 'session-uid';};
 await r.session.start();
 assert.equal(r.session.getModel().connection,'error');
 assert.deepEqual(JSON.parse(r.stores.resume.load()),resume);
 r.setReadDenied(true);
 const again=r.session.reconnectEntry();
 assert.equal(r.session.getModel().connection,'connecting');
 await again;
 assert.equal(r.session.getModel().connection,'error');
 r.setReadDenied(false);
 await r.session.reconnectEntry();
 assert.equal(r.session.getModel().status,'running');
 assert.equal(r.session.getModel().selfSeatId,r.value.selfSeatId);
 assert.equal(signIns,2);
 assert.deepEqual(r.requests.map(({operation,matchId})=>[operation,matchId]),[['read','planet-local'],['read','planet-local']]);
});

test('entry reconnect does not consume an unresolved original request',async t=>{
 const r=sessionRig('board');t.after(()=>r.session.dispose());
 const original={operation:'create',requestId:'old-request-id',playerCount:7,hostPlayerName:'Crew'};
 r.stores.requests.save(JSON.stringify({ownerUid:'session-uid',request:original}));
 await r.session.start();
 assert.equal(r.session.getModel().uncertain,true);
 await r.session.reconnectEntry();
 assert.deepEqual(r.requests,[]);
 assert.equal(JSON.parse(r.stores.requests.load()).request.requestId,original.requestId);
 await r.session.retry();
 assert.deepEqual(r.requests[0],original);
});

test('R17 projects admitted setup and display time only; expiry never starts the client game',async()=>{
 const r=sessionRig(),s=r.value;s.setupFlowVersion=2;s.status='boarding';s.setup={id:'synthetic-boarding',startedAt:1000,endsAt:11000};s.privateRole=null;s.publicView=null;s.playerView=null;for(const member of s.members)member.ready=true;
 await r.session.start('planet-local');const model=r.session.getModel();assert.equal(model.status,'boarding');assert.equal(model.setupFlowVersion,2);assert.deepEqual(model.setup,s.setup);assert.equal(model.setupClock.status,'synced');assert.equal(model.ownRole,null);assert.equal(model.canReady,false);
 await r.advance(11000);assert.equal(r.session.getModel().status,'boarding');assert.equal(r.session.getModel().remainingMs,0);assert.equal(r.requests.some(q=>q.operation==='advance'||q.operation==='ready'),false);
 r.session.setVisible(false);assert.equal(r.session.getModel().setup,null);assert.equal(r.session.getModel().setupFlowVersion,null);assert.deepEqual(r.session.getModel().setupClock,{status:'unsynced'});assert.deepEqual(r.session.getModel().members,[]);r.session.dispose();
});

test('unknown explicit setup flow fails closed while historical reading keeps its old behavior',async()=>{
 const bad=sessionRig();bad.value.setupFlowVersion=3;await bad.session.start('planet-local');assert.equal(bad.session.getModel().connection,'error');assert.equal(bad.session.getModel().setup,null);assert.deepEqual(bad.session.getModel().members,[]);bad.session.dispose();
 const legacy=sessionRig();await legacy.session.start('planet-local');assert.equal(legacy.session.getModel().setupFlowVersion,null);assert.equal(legacy.session.getModel().status,'reading');legacy.session.revealRole(true);assert.equal(legacy.session.getModel().ownRole.role,'Hacker');legacy.session.dispose();
});

test('flow3 reveals its card on entry, uses the exact interval and still requires manual Ready',async()=>{
 const r=sessionRig();r.value.setupFlowVersion=3;r.value.setup={id:'timed-reading',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};
 await r.session.start('planet-local');assert.equal(r.session.getModel().connection,'live');assert.equal(r.session.getModel().ownRole.role,'Hacker');assert.deepEqual(r.session.getModel().setup,r.value.setup);
 await r.advance(25000);await r.session.refresh();assert.equal(r.session.getModel().canReady,false);assert.equal(r.session.getModel().ownRole.role,'Hacker');
 r.session.setVisible(false);assert.equal(r.session.getModel().ownRole,null);r.session.setVisible(true);await r.session.refresh();assert.equal(r.session.getModel().ownRole.role,'Hacker');assert.equal(r.session.getModel().setup.roleFilmStartsAt,21000);
 await r.advance(5001);await r.session.refresh();assert.equal(r.session.getModel().canReady,true);assert.equal(r.requests.some(q=>q.operation==='ready'||q.operation==='advance'),false);
 await r.session.operate({operation:'ready',matchId:'planet-local'});assert.equal(r.requests.filter(q=>q.operation==='ready').length,1);assert.equal(r.session.getModel().ownRole,null);r.session.dispose();
});
test('a saved flow cannot change within a match and malformed timed boundaries fail closed',async()=>{
 for(const setup of [{id:'x',endsAt:31000},{id:'x',startedAt:1000,roleFilmStartsAt:21001,endsAt:31000}]){const r=sessionRig();r.value.setupFlowVersion=3;r.value.setup=setup;await r.session.start('planet-local');assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().ownRole,null);r.session.dispose();}
 const r=sessionRig();await r.session.start('planet-local');r.value.setupFlowVersion=3;r.value.setup={id:'x',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};await r.session.refresh();assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().ownRole,null);r.session.dispose();
});
test('a timed reading interval cannot restart under the same setup identity',async()=>{
 const r=sessionRig();r.value.setupFlowVersion=3;r.value.setup={id:'timed',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};await r.session.start('planet-local');r.value.setup={id:'timed',startedAt:2000,roleFilmStartsAt:22000,endsAt:32000};await r.session.refresh();assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().ownRole,null);assert.equal(r.session.getModel().canReady,false);r.session.dispose();
});
test('explicit timed-role concealment survives failed reads, foreground and same-context reload until Reveal',async()=>{
 const r=sessionRig();r.value.setupFlowVersion=3;r.value.setup={id:'private-reading',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};await r.session.start('planet-local');assert.ok(r.session.getModel().ownRole);r.session.revealRole(false);assert.equal(r.session.getModel().ownRole,null);assert.deepEqual(JSON.parse(r.stores.rolePrivacy.load()),['session-uid','planet-local','private-reading','seat-6']);
 r.setReadDenied(true);await r.session.refresh();assert.equal(r.session.getModel().ownRole,null);r.setReadDenied(false);await r.session.refresh();assert.equal(r.session.getModel().ownRole,null);r.session.setVisible(false);r.session.setVisible(true);await r.session.refresh();assert.equal(r.session.getModel().ownRole,null);r.session.dispose();
 const reloaded=createPlanetSession(r.connection,r.ports,r.stores);await reloaded.start();assert.equal(reloaded.getModel().ownRole,null);reloaded.revealRole(true);assert.equal(reloaded.getModel().ownRole.role,'Hacker');assert.equal(r.stores.rolePrivacy.load(),null);reloaded.setVisible(false);reloaded.setVisible(true);await reloaded.refresh();assert.equal(reloaded.getModel().ownRole.role,'Hacker');reloaded.dispose();
});
test('explicit conceal clears for a different reading identity; corrupt privacy state never auto-reveals',async()=>{
 const r=sessionRig();r.value.setupFlowVersion=3;r.value.setup={id:'first-reading',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};await r.session.start('planet-local');r.session.revealRole(false);r.value.setup.id='different-reading';await r.session.refresh();assert.equal(r.session.getModel().ownRole.role,'Hacker');assert.equal(r.stores.rolePrivacy.load(),null);r.session.dispose();
 const bad=sessionRig();bad.value.setupFlowVersion=3;bad.value.setup={id:'reading',startedAt:1000,roleFilmStartsAt:21000,endsAt:31000};bad.stores.rolePrivacy.save('bad JSON');await bad.session.start('planet-local');assert.equal(bad.session.getModel().ownRole,null);bad.session.revealRole(true);assert.equal(bad.session.getModel().ownRole.role,'Hacker');assert.equal(bad.stores.rolePrivacy.load(),null);bad.session.dispose();
});

test('30-second minimum role reading and Ready require server-confirmed time; role starts concealed',async()=>{
 const r=sessionRig();await r.session.start('planet-local');assert.equal(r.session.getModel().ownRole,null);assert.equal(r.session.getModel().canReady,false);
 await r.session.operate({operation:'ready',matchId:'planet-local'});assert.equal(r.requests.some(x=>x.operation==='ready'),false);
 r.session.revealRole(true);assert.equal(r.session.getModel().ownRole.role,'Hacker');await r.advance(30001);await r.session.refresh();assert.equal(r.session.getModel().canReady,true);
 await r.session.operate({operation:'ready',matchId:'planet-local'});assert.equal(r.session.getModel().ownRole,null);assert.equal(r.session.getModel().status,'reading');assert.equal(r.session.getModel().canReady,false);r.session.dispose();
});
test('30-second character choice expires without a client-side role deal or automatic Ready',async()=>{
 const r=sessionRig('choosing');await r.session.start('planet-local');assert.equal(r.session.getModel().canChoose,true);await r.session.operate({operation:'chooseCharacter',matchId:'planet-local',characterId:'c6'});
 await r.advance(30001);await r.session.refresh();assert.equal(r.session.getModel().canChoose,false);assert.equal(r.session.getModel().status,'choosing');assert.equal(r.session.getModel().ownRole,null);assert.equal(r.requests.some(x=>x.operation==='ready'),false);r.session.dispose();
});
function selectionRig(endsAt=1250){
 const r=sessionRig('choosing');
 r.value.setupFlowVersion=3;r.value.setup.endsAt=endsAt;
 return r;
}
function readingAt(startedAt){
 const reading=sessionScenario('reading');
 reading.setupFlowVersion=3;
 reading.setup={id:'timed-reading',startedAt,roleFilmStartsAt:startedAt+20000,endsAt:startedAt+30000};
 return reading;
}
function holdNextRead(r){
 const request=r.connection.request;
 let release;
 const held=new Promise(resolve=>{release=resolve;});
 r.connection.request=async input=>{
  r.connection.request=request;
  const response=await request(input);
  return (await held)??response;
 };
 return release;
}

test('the first visible choosing zero reads immediately and renders the authorized timed role',async t=>{
 const r=selectionRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(249);
 assert.equal(r.session.getModel().remainingMs,1);
 assert.equal(r.requests.length,1);
 r.value=readingAt(1250);
 const frames=[];
 r.session.subscribe(({status,remainingMs,choosingClosed,ownRole})=>frames.push([status,remainingMs,choosingClosed,ownRole?.role??null]));
 await r.advance(1);await settle();
 assert.deepEqual(frames,[['choosing',1,false,null],['choosing',0,false,null],['reading',30000,false,'Hacker']]);
 assert.deepEqual(r.requests.map(q=>q.operation),['read','read']);
 assert.deepEqual(r.session.getModel().setup,r.value.setup);
 assert.equal(r.session.getModel().canReady,false);
});

test('an older choosing reply queues one deadline read, then an expired server window returns to normal polling',async t=>{
 const r=selectionRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(200);
 const release=holdNextRead(r),olderRead=r.session.refresh();await settle();
 await r.advance(50);await settle();
 assert.equal(r.session.getModel().remainingMs,0);
 assert.equal(r.session.getModel().ownRole,null);
 assert.equal(r.session.getModel().choosingClosed,false);
 assert.equal(r.requests.length,2,'no parallel read while the older reply is pending');
 release();await olderRead;
 assert.equal(r.requests.length,3,'one fresh read follows the older choosing reply');
 assert.equal(r.session.getModel().status,'choosing');
 assert.equal(r.session.getModel().ownRole,null);
 assert.equal(r.session.getModel().canChoose,false);
 assert.equal(r.session.getModel().choosingClosed,true);
 await r.advance(1999);await settle();
 assert.equal(r.requests.length,3,'expired display ticks do not enqueue more reads');
 r.value=readingAt(3250);
 await r.advance(1);await settle();
 assert.deepEqual(r.requests.map(q=>q.operation),['read','read','read','read']);
 assert.equal(r.session.getModel().ownRole.role,'Hacker');
});

test('the early deadline read preserves an already scheduled poll while the server is still choosing',async t=>{
 const r=selectionRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 await r.advance(250);await settle();
 assert.equal(r.requests.length,2);
 assert.equal(r.session.getModel().choosingClosed,true);
 await r.advance(1749);await settle();
 assert.equal(r.requests.length,2);
 r.value=readingAt(3000);
 await r.advance(1);await settle();
 assert.equal(r.requests.length,3);
 assert.equal(r.session.getModel().ownRole.role,'Hacker');
});

test('an in-flight read that already delivers the role cancels the queued choosing refresh',async t=>{
 const r=selectionRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(200);
 const release=holdNextRead(r),olderRead=r.session.refresh();await settle();
 await r.advance(50);
 assert.equal(r.session.getModel().remainingMs,0);
 r.value=readingAt(1250);
 release({ok:true,serverTimeMs:1250,result:r.value});await olderRead;
 assert.equal(r.session.getModel().ownRole.role,'Hacker');
 assert.equal(r.requests.length,2);
});

test('a different choosing phase or signed-in identity cannot inherit a pending deadline refresh',async t=>{
 for(const change of ['phase','identity']){
  const r=selectionRig();t.after(()=>r.session.dispose());
  await r.session.start('planet-local');await r.advance(200);
  const release=holdNextRead(r),olderRead=r.session.refresh();await settle();
  await r.advance(50);
  assert.equal(r.session.getModel().remainingMs,0);
  if(change==='phase'){
   r.value.setup={id:'another-choosing',endsAt:31250};
   release({ok:true,serverTimeMs:1250,result:r.value});
  }else{
   r.setUid('different-uid');
   release({ok:true,serverTimeMs:1250,result:readingAt(1250)});
  }
  await olderRead;
  assert.equal(r.requests.length,2,change);
  assert.equal(r.session.getModel().ownRole,null);
  assert.equal(r.session.getModel().setup?.id,change==='phase'?'another-choosing':undefined);
 }
});

test('the reading response proves the card start even when the synchronized clock lower bound lags',async t=>{
 const r=selectionRig(1280);t.after(()=>r.session.dispose());
 const initial=holdNextRead(r),starting=r.session.start('planet-local');await settle();
 await r.advance(30);
 initial({ok:true,serverTimeMs:1015,result:r.value});await starting;
 const release=holdNextRead(r);
 await r.advance(250);await settle();
 assert.equal(r.requests.length,2);
 await r.advance(40);
 r.value=readingAt(1320);
 release({ok:true,serverTimeMs:1320,result:r.value});await settle();
 const model=r.session.getModel();
 assert.ok(model.setupClock.serverNowMs-model.setupClock.uncertaintyMs<model.setup.startedAt);
 assert.equal(model.ownRole.role,'Hacker');
 assert.equal(model.remainingMs,30000);
 assert.deepEqual(model.setup,r.value.setup);
});

function waitRig(name='board'){
 const r=sessionRig(name),waits=[];
 r.connection.phaseWait=(input,signal)=>new Promise((resolve,reject)=>waits.push({input,signal,resolve,reject}));
 return {...r,waits};
}
function turnId(r,id){
 r.value.publicView.phase.id=id;
 if(r.value.playerView)r.value.playerView.phase.id=id;
}

test('a true phase-wait hint coalesces one read behind an older read and polls before reopening the same turn',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 assert.deepEqual(r.waits.map(w=>w.input),[{operation:'phaseWait',matchId:'planet-local',phaseId:r.value.publicView.phase.id}]);
 const release=holdNextRead(r),oldRead=r.session.refresh();await settle();
 r.waits[0].resolve('changed');await settle();
 assert.equal(r.requests.length,2,'the pending read is retained');
 assert.equal(r.session.getModel().matchViewKind,'ORDINARY_TURN');
 release();await oldRead;
 assert.equal(r.requests.length,3,'the hint causes one fresh read, never a command');
 assert.ok(r.requests.every(q=>q.operation==='read'));
 assert.equal(r.waits.length,1,'an early read that still sees the turn cannot rearm');
 await r.advance(1999);await settle();
 assert.equal(r.waits.length,1);
 await r.advance(1);await settle();
 assert.equal(r.requests.length,4);
 assert.equal(r.waits.length,2,'the later regular authorized poll reopened the same turn');
});

test('a phase hint waits for the real lifetime of a locally timed-out ordinary read',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 const release=holdNextRead(r),oldRead=r.session.refresh();await settle();
 r.waits[0].resolve('changed');await settle();
 await r.advance(8000);await oldRead;
 assert.equal(r.session.getModel().connection,'stale');
 assert.equal(r.requests.length,2,'a UI timeout does not free the ordinary read lane');
 release();await settle();
 assert.equal(r.requests.length,3,'the hint dispatches when the old transport actually settled');
 assert.equal(r.session.getModel().connection,'live');
});

test('a phase-wait hint is satisfied when the older read already installs another authorized turn',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 const release=holdNextRead(r),oldRead=r.session.refresh();await settle();
 r.waits[0].resolve('changed');await settle();
 turnId(r,'next-turn');
 release({ok:true,serverTimeMs:1000,result:r.value});await oldRead;
 assert.equal(r.requests.length,2,'the old hint did not follow the phase change');
 assert.equal(r.waits.length,2);
 assert.equal(r.waits[1].input.phaseId,'next-turn');
});

test('a phase wait re-arms after its server timeout while the ordinary snapshot poll continues alongside',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(20_000);await settle();
 assert.equal(r.requests.length,2);
 assert.equal(r.waits.length,1);
 assert.equal(r.waits[0].signal.aborted,false);
 r.waits[0].resolve('unchanged');await settle();
 assert.equal(r.waits.length,1);
 await r.advance(250);await settle();
 assert.equal(r.waits.length,2);
});

test('phase waits are bounded independently and failure backoff cannot spin',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(26_000);await settle();
 assert.equal(r.waits[0].signal.aborted,true);
 assert.equal(r.waits.length,1);
 for(let i=0;i<4;i++){await r.advance(250);await settle();}
 assert.equal(r.waits.length,2);
 r.waits[1].resolve(null);await settle();
 for(let i=0;i<7;i++){await r.advance(250);await settle();}
 assert.equal(r.waits.length,2);
 await r.advance(250);await settle();
 assert.equal(r.waits.length,3);
});

test('an unsupported route disables the optional wait for the connection and retains ordinary polling',async t=>{
 const r=waitRig('display');t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 assert.equal(r.waits.length,1,'an admitted shared display can wait on public turn identity');
 r.waits[0].resolve('unsupported');await settle();
 turnId(r,'later-turn');
 await r.advance(2000);await settle();
 assert.equal(r.requests.length,2);
 assert.equal(r.waits.length,1);
});

test('a denied wait neither acknowledges the turn nor replaces its normal authorized view',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 r.waits[0].resolve('denied');await settle();
 assert.equal(r.requests.length,1,'a denial is not a changed hint');
 await r.advance(1500);await settle();
 assert.equal(r.waits.length,1);
 r.setReadDenied(true);await r.advance(500);await settle();
 assert.equal(r.session.getModel().connection,'error');
 assert.equal(r.session.getModel().status,null);
 assert.equal(r.waits.length,1);
});

test('conceal, phase/identity change and disposal cancel in-flight waits and fence late hints',async t=>{
 const r=waitRig();t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 turnId(r,'another-turn');await r.session.refresh();
 assert.equal(r.waits[0].signal.aborted,true);
 const reads=r.requests.length;
 r.waits[0].resolve('changed');await settle();
 assert.equal(r.requests.length,reads);
 r.session.setVisible(false);
 assert.equal(r.waits[1].signal.aborted,true);
 r.session.setVisible(true);await r.session.refresh();await settle();
 assert.equal(r.waits.length,3);
 r.setUid('different-uid');await r.advance(250);await settle();
 assert.equal(r.waits[2].signal.aborted,true);
 assert.equal(r.session.getModel().status,null);
 const other=waitRig();await other.session.start('planet-local');other.session.dispose();
 assert.equal(other.waits[0].signal.aborted,true);
});

test('only an agreed authorized ordinary turn starts a phase wait',async t=>{
 for(const name of ['reading','host','finished','board']){
  const r=waitRig(name);t.after(()=>r.session.dispose());
  if(name==='board')r.value.playerView.phase.id='different-private-phase';
  await r.session.start('planet-local');
  assert.equal(r.waits.length,0,name);
 }
});

test('ordinary zero requests one bounded fresh read and keeps the original later poll',async t=>{
 const r=sessionRig('board');t.after(()=>r.session.dispose());
 await r.session.start('planet-local');
 await r.advance(r.value.publicView.phase.endsAt-r.ports.clock.now()-250);await settle();
 assert.equal(r.ports.clock.now(),r.value.publicView.phase.endsAt-250);
 const reads=r.requests.length;
 await r.advance(249);await settle();
 assert.equal(r.requests.length,reads);
 await r.advance(1);await settle();
 assert.equal(r.requests.length,reads+1);
 await r.advance(1749);await settle();
 assert.equal(r.requests.length,reads+1,'zero is consumed once');
 await r.advance(1);await settle();
 assert.equal(r.requests.length,reads+2,'ordinary scheduled poll stayed where it was');
});

test('ordinary zero coalesces behind an in-flight turn read',async t=>{
 const r=sessionRig('board');t.after(()=>r.session.dispose());
 await r.session.start('planet-local');await r.advance(r.value.publicView.phase.endsAt-r.ports.clock.now()-250);await settle();
 const release=holdNextRead(r),oldRead=r.session.refresh();await settle();
 const reads=r.requests.length;
 await r.advance(250);await settle();
 assert.equal(r.requests.length,reads);
 release();await oldRead;
 assert.equal(r.requests.length,reads+1);
});

test('hide immediately removes role, identity and recovery secret; foreground requires a fresh read',async()=>{
 const r=sessionRig();await r.session.start('planet-local');r.session.revealRole(true);assert.ok(r.session.getModel().ownRole);r.session.setVisible(false);assert.equal(r.session.getModel().ownRole,null);assert.deepEqual(r.session.getModel().members,[]);
 r.session.setVisible(true);await r.session.refresh();assert.equal(r.session.getModel().ownRole,null);r.session.dispose();
});
test('unknown public setup request survives reload with identical request ID and body, without role knowledge',async()=>{
 const r=sessionRig('host');r.setLost(true);await r.session.start();await r.session.operate({operation:'create',playerCount:9});assert.equal(r.session.getModel().uncertain,true);const original=r.requests.find(x=>x.operation==='create');
 const saved=r.stores.requests.load();assert.ok(!saved.includes('Hacker'));assert.ok(!saved.includes('knowledge'));r.session.dispose();r.setLost(false);
 const resumed=createPlanetSession(r.connection,r.ports,r.stores);await resumed.start();assert.equal(resumed.getModel().uncertain,true);await resumed.retry();assert.deepEqual(r.requests.filter(x=>x.operation==='create').at(-1),original);assert.equal(resumed.getModel().matchId,'planet-local');resumed.dispose();
});
test('public game feed receives only the public view and neutral identities',async()=>{
 const r=sessionRig('board');await r.session.start('planet-local');const transport=r.session.gameTransport('display');const binding=await transport.authenticate();assert.equal(binding.seatId,null);let delivered=null;
 const stop=transport.listen({matchId:'planet-local',seatId:null},{snapshot:s=>{delivered=s.value;},error(){}});assert.equal(delivered.board.kind,'FINALIZED');assert.equal(delivered.self,undefined);assert.equal(delivered.promises,undefined);assert.equal(delivered.windows,undefined);assert.equal(transport.identities().length,9);stop();r.session.dispose();
});
test('session audience mismatch and changed binding fail closed',async()=>{
 const r=sessionRig('board');await r.session.start('planet-local');r.value.selfSeatId='seat-1';await r.session.refresh();assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().members.length,0);assert.equal(r.session.getModel().ownRole,null);r.session.dispose();
});
test('session and game views cannot activate artwork from different otherwise valid pins',async()=>{
 const r=sessionRig('board');r.value.publicView.versions.assetManifestVersion='design-0.5.0';await r.session.start('planet-local');assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().versions,null);assert.equal(r.session.getModel().members.length,0);r.session.dispose();
});
test('server answer reader refuses malformed wrappers and does not surface raw diagnostics',()=>{
 assert.equal(readPlanetServiceAnswer({ok:true,serverTimeMs:1000,result:{},debug:'raw'}),null);assert.equal(readPlanetServiceAnswer({ok:false,serverTimeMs:1000,error:{code:'raw secret'}}),null);assert.equal(readPlanetServiceAnswer({ok:true,serverTimeMs:NaN,result:{}}),null);
});
test('a registered join waits across forbidden reads and accepts only matching admitted display standing',async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'display',displayName:'Screen'});
 assert.deepEqual(r.session.getModel().pendingAdmission,{kind:'display',roomCode:'PLANET',status:null});assert.equal(r.session.getModel().status,null);assert.match(r.session.getModel().message,/Waiting for the server to confirm admission/);assert.deepEqual(r.session.getModel().members,[]);
 const saved=r.stores.resume.load();assert.equal(JSON.parse(saved).ownerUid,'session-uid');assert.ok(!saved.includes('Hacker'));r.session.dispose();
 const resumed=createPlanetSession(r.connection,r.ports,r.stores);await resumed.start();assert.equal(resumed.getModel().pendingAdmission.kind,'display');
 r.setReadDenied(false);await resumed.refresh();assert.equal(resumed.getModel().status,'running');assert.equal(resumed.getModel().pendingAdmission,null);assert.equal((await resumed.gameTransport('display').authenticate()).seatId,null);assert.ok(resumed.gameTransport('display').identities().length);assert.equal(JSON.parse(r.stores.resume.load()).join.requestId,r.value.admission.requestId);
 resumed.setVisible(false);assert.equal(resumed.getModel().pendingAdmission,null);resumed.dispose();
});
test('an assigned player seat confirms membership while a pending join never supplies a seat',async()=>{
 const r=sessionRig('board');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'player',displayName:'Player'});
 assert.equal(r.session.getModel().selfSeatId,null);r.setReadDenied(false);await r.session.refresh();assert.equal(r.session.getModel().pendingAdmission,null);assert.equal(r.session.getModel().selfSeatId,'seat-6');assert.equal((await r.session.gameTransport('player').authenticate()).seatId,'seat-6');r.session.dispose();
});
test('join context cannot be inherited by a different signed-in identity',async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'display',displayName:'Screen'});r.session.dispose();r.setUid('other-user');
 const resumed=createPlanetSession(r.connection,r.ports,r.stores);await resumed.start();assert.equal(resumed.getModel().connection,'error');assert.equal(resumed.getModel().pendingAdmission,null);assert.deepEqual(resumed.getModel().members,[]);resumed.dispose();
});
test('join names use the shared Unicode code-point limit and give useful feedback before sending',async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();const action={operation:'requestAdmission',roomCode:'PLANET',kind:'display'};
 for(const displayName of ['x'.repeat(13),'   ','bad\u0000name']){await r.session.operate({...action,displayName});assert.match(r.session.getModel().message,/1–12 characters/);}
 assert.equal(r.requests.length,0);const displayName='😀'.repeat(12);await r.session.operate({...action,displayName});assert.equal(r.requests.find(x=>x.operation==='requestAdmission').displayName,displayName);r.session.dispose();
});
test('seat recovery reads the server-confirmed match and never persists the recovery secret',async()=>{
 const r=sessionRig('board');r.value.admission=null;await r.session.start();const recoveryCode='private-recovery-code-123';await r.session.operate({operation:'redeemRecovery',matchId:'planet-local',recoveryCode});
 assert.equal(r.session.getModel().matchId,'planet-local');assert.equal(r.session.getModel().selfSeatId,'seat-6');assert.equal(r.session.getModel().uncertain,false);assert.equal(r.stores.requests.load(),null);assert.ok(!r.stores.resume.load().includes(recoveryCode));r.session.dispose();
});
test('the draft seat-only recovery reply cannot approve a match or replace the original request',async()=>{
 const r=sessionRig('board'),original=r.connection.request,redeems=[];r.connection.request=async request=>{if(request.operation!=='redeemRecovery')return original(request);redeems.push(structuredClone(request));return {ok:true,serverTimeMs:r.ports.clock.now(),result:{seatId:'seat-6'}};};
 await r.session.start();const recoveryCode='private-recovery-code-123';await r.session.operate({operation:'redeemRecovery',matchId:'planet-local',recoveryCode});
 assert.equal(r.session.getModel().uncertain,true);assert.equal(r.session.getModel().matchId,null);assert.equal(r.session.getModel().selfSeatId,null);assert.match(r.session.getModel().message,/recovery result could not be verified/);assert.equal(r.stores.requests.load(),null);assert.equal(r.stores.resume.load(),null);
 await r.session.retry();assert.equal(redeems.length,2);assert.deepEqual(redeems[1],redeems[0]);r.session.dispose();
});

function denyAdmission(value,status){return {...value,isHost:false,selfSeatId:null,admission:{...value.admission,status},members:[],pendingAdmissions:[],setup:null,privateRole:null,publicView:null,playerView:null};}
for(const status of ['pending','declined','closed'])test(`${status} standing carries no admitted data and never authenticates a game feed`,async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'display',displayName:'Table'});const original=JSON.parse(r.stores.resume.load()).join;
 r.value=denyAdmission(r.value,status);r.setReadDenied(false);await r.session.refresh();assert.equal(r.session.getModel().pendingAdmission.status,status);assert.equal(r.session.getModel().status,null);assert.equal(r.session.getModel().versions,null);assert.deepEqual(r.session.getModel().members,[]);assert.deepEqual(r.session.gameTransport('display').identities(),[]);await assert.rejects(r.session.gameTransport('display').authenticate());assert.deepEqual(JSON.parse(r.stores.resume.load()).join,original);r.session.dispose();
});
for(const patch of [{requestId:'another-request'},{kind:'player'},null])test(`pending display rejects unbound standing ${JSON.stringify(patch)}`,async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'display',displayName:'Table'});r.value.admission=patch===null?null:{...r.value.admission,...patch};r.setReadDenied(false);await r.session.refresh();assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().status,null);assert.equal(r.session.getModel().ownRole,null);assert.deepEqual(r.session.getModel().members,[]);await assert.rejects(r.session.gameTransport('display').authenticate());r.session.dispose();
});
test('an unavailable or revoked admitted display loses its feed without becoming a new pending requester',async()=>{
 const r=sessionRig('display');await r.session.start('planet-local');let errors=0;const stop=r.session.gameTransport('display').listen({matchId:'planet-local',seatId:null},{snapshot(){},error(){errors++;}});r.setReadDenied(true);await r.session.refresh();assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().pendingAdmission,null);assert.deepEqual(r.session.getModel().members,[]);assert.ok(errors>0);await assert.rejects(r.session.gameTransport('display').authenticate());stop();r.session.dispose();
});
test('verified recovery clears the original display request and accepts only the returned member seat',async()=>{
 const r=sessionRig('display');r.setReadDenied(true);await r.session.start();await r.session.operate({operation:'requestAdmission',roomCode:'PLANET',kind:'display',displayName:'Table'});assert.ok(JSON.parse(r.stores.resume.load()).join);r.value=sessionScenario('board',{now:1000});r.value.admission=null;r.setReadDenied(false);await r.session.operate({operation:'redeemRecovery',matchId:'planet-local',recoveryCode:'private-recovery-code-123'});assert.equal(r.session.getModel().selfSeatId,'seat-6');assert.equal(r.session.getModel().pendingAdmission,null);assert.equal(JSON.parse(r.stores.resume.load()).join,null);assert.equal((await r.session.gameTransport('player').authenticate()).seatId,'seat-6');r.session.dispose();
});
test('a recovery result cannot bind a different subsequent snapshot seat',async()=>{
 const r=sessionRig('board'),request=r.connection.request;r.value.admission=null;r.connection.request=async body=>body.operation==='redeemRecovery'?{ok:true,serverTimeMs:1000,result:{matchId:'planet-local',seatId:'seat-5'}}:request(body);await r.session.start();await r.session.operate({operation:'redeemRecovery',matchId:'planet-local',recoveryCode:'private-recovery-code-123'});assert.equal(r.session.getModel().connection,'error');assert.equal(r.session.getModel().selfSeatId,null);assert.deepEqual(r.session.getModel().members,[]);r.session.dispose();
});

// A durable operation commits once before its response is lost or UNAVAILABLE.
// Subsequent attempts must use the original key/body to receive the cached result.
async function unresolvedRig(operation,first='UNAVAILABLE'){
 const r=sessionRig(operation==='ready'?'reading':'host'),original=r.connection.request,attempts=[],secret='private-recovery-code-123';let durable=null,commits=0;
 if(operation==='issueRecovery'){r.value=sessionScenario('display',{now:1000});r.value.isHost=true;r.value.admission=null;}
 if(operation==='redeemRecovery')r.value.admission=null;
 const replies=[first,'RATE_LIMITED','success'];
 r.connection.request=async request=>{
  if(request.operation!==operation)return original(request);
  attempts.push(structuredClone(request));
  if(durable===null){
   commits++;durable=await original(request);
   if(operation==='issueRecovery')durable={...durable,result:{recoveryCode:secret,expiresAt:901000}};
   if(operation==='redeemRecovery'){r.value=sessionScenario('board',{now:r.ports.clock.now()});r.value.admission=null;durable={...durable,result:{matchId:request.matchId,seatId:r.value.selfSeatId}};}
  }else assert.deepEqual(request,attempts[0],'the durable result is keyed to the original request');
  const reply=replies.shift()??'success';
  return reply==='success'?durable:reply==='lost'?null:{ok:false,serverTimeMs:r.ports.clock.now(),error:{code:reply}};
 };
 await r.session.start(['ready','issueRecovery'].includes(operation)?'planet-local':undefined);
 if(operation==='ready'){await r.advance(30001);await r.session.refresh();assert.equal(r.session.getModel().canReady,true);}
 const action=operation==='create'?{operation,playerCount:9}:operation==='ready'?{operation,matchId:'planet-local'}:operation==='issueRecovery'?{operation,matchId:'planet-local',seatId:'seat-6'}:{operation,matchId:'planet-local',recoveryCode:secret};
 return {...r,action,attempts,secret,replies,commits:()=>commits};
}
function assertNoRecoverySecrets(r){for(const value of [r.stores.requests.load(),r.stores.resume.load()]){assert.ok(!value?.includes(r.secret));assert.ok(!value?.includes('recoveryCode'));assert.ok(!value?.includes('privateRole'));}}
for(const operation of ['create','ready','issueRecovery','redeemRecovery'])for(const first of ['UNAVAILABLE','lost'])test(`${operation}: committed ${first}, rate-limited retry and cached success retain the exact request`,async()=>{
 const r=await unresolvedRig(operation,first);
 try{
  await r.session.operate(r.action);assert.equal(r.commits(),1);assert.equal(r.session.getModel().uncertain,true);assert.match(r.session.getModel().message,/outcome unknown/);assert.equal(r.session.getModel().recoveryCode,null);assertNoRecoverySecrets(r);
  const saved=r.stores.requests.load();if(operation==='redeemRecovery')assert.equal(saved,null);else assert.deepEqual(JSON.parse(saved).request,r.attempts[0]);
  const count=r.requests.length;await r.session.operate({operation:'create',playerCount:7});assert.equal(r.requests.length,count,'competing lifecycle operation is blocked');
  await r.session.retry();assert.equal(r.session.getModel().uncertain,true);assert.match(r.session.getModel().message,/Please wait, then retry the same request/);assert.equal(r.stores.requests.load(),saved);assert.deepEqual(r.attempts[1],r.attempts[0]);assertNoRecoverySecrets(r);
  await r.session.operate(r.action);assert.equal(r.attempts.length,2,'a new operation cannot replace the uncertain original');
  await r.session.retry();assert.equal(r.session.getModel().uncertain,false);assert.equal(r.stores.requests.load(),null);assert.equal(r.commits(),1);assert.deepEqual(r.attempts,[r.attempts[0],r.attempts[0],r.attempts[0]]);assertNoRecoverySecrets(r);
  if(operation==='create')assert.equal(r.session.getModel().matchId,'planet-local');
  if(operation==='ready')assert.equal(r.session.getModel().members.find(m=>m.seatId==='seat-6').ready,true);
  if(operation==='issueRecovery')assert.equal(r.session.getModel().recoveryCode,r.secret);
  if(operation==='redeemRecovery')assert.equal(r.session.getModel().selfSeatId,'seat-6');
 }finally{r.session.dispose();}
});
for(const operation of ['create','ready','issueRecovery'])test(`${operation}: an unresolved public request survives reload and a later rate limit`,async()=>{
 const r=await unresolvedRig(operation);let resumed=null;
 try{
  await r.session.operate(r.action);const saved=r.stores.requests.load();assert.ok(saved);assertNoRecoverySecrets(r);r.session.dispose();
  resumed=createPlanetSession(r.connection,r.ports,r.stores);await resumed.start();assert.equal(resumed.getModel().uncertain,true);assert.equal(r.stores.requests.load(),saved);
  await resumed.operate({operation:'create',playerCount:7});assert.equal(r.attempts.length,1);
  await resumed.retry();assert.equal(resumed.getModel().uncertain,true);assert.equal(r.stores.requests.load(),saved);assertNoRecoverySecrets(r);
  await resumed.retry();assert.equal(resumed.getModel().uncertain,false);assert.equal(r.stores.requests.load(),null);assert.equal(r.commits(),1);assert.deepEqual(r.attempts,[r.attempts[0],r.attempts[0],r.attempts[0]]);assertNoRecoverySecrets(r);
  if(operation==='issueRecovery')assert.equal(resumed.getModel().recoveryCode,r.secret);
 }finally{r.session.dispose();resumed?.dispose();}
});
for(const rejection of ['NOT_ALLOWED','FORBIDDEN'])test(`a later ${rejection} cannot settle an earlier unknown operation`,async()=>{
 const r=await unresolvedRig('create');r.replies[1]=rejection;
 try{await r.session.operate(r.action);const saved=r.stores.requests.load();await r.session.retry();assert.equal(r.session.getModel().uncertain,true);assert.equal(r.stores.requests.load(),saved);await r.session.retry();assert.equal(r.session.getModel().uncertain,false);assert.equal(r.commits(),1);assert.deepEqual(r.attempts,[r.attempts[0],r.attempts[0],r.attempts[0]]);}finally{r.session.dispose();}
});
for(const rejection of ['NOT_ALLOWED','RATE_LIMITED'])test(`a definitive first ${rejection} rejection permits a later new operation`,async()=>{
 const r=sessionRig('host'),original=r.connection.request,attempts=[];let reject=true;
 r.connection.request=async request=>{if(request.operation==='create'){attempts.push(structuredClone(request));if(reject)return {ok:false,serverTimeMs:1000,error:{code:rejection}};}return original(request);};
 try{await r.session.start();await r.session.operate({operation:'create',playerCount:9});assert.equal(r.session.getModel().uncertain,false);assert.equal(r.stores.requests.load(),null);reject=false;await r.session.operate({operation:'create',playerCount:7});assert.equal(r.session.getModel().matchId,'planet-local');assert.notEqual(attempts[1].requestId,attempts[0].requestId);assert.equal(attempts[1].playerCount,7);}finally{r.session.dispose();}
});
for(const result of [{},{recoveryCode:''},{recoveryCode:'x'.repeat(15)},{recoveryCode:'x'.repeat(129)},{recoveryCode:42},null])test(`malformed issued recovery success remains retryable: ${JSON.stringify(result)}`,async()=>{
 const r=await unresolvedRig('issueRecovery'),original=r.connection.request;let malformed=true;
 r.connection.request=async request=>request.operation==='issueRecovery'&&malformed?(r.attempts.push(structuredClone(request)),{ok:true,serverTimeMs:1000,result}):original(request);
 try{
  await r.session.operate(r.action);assert.equal(r.session.getModel().uncertain,true);assert.equal(r.session.getModel().recoveryCode,null);assert.match(r.session.getModel().message,/issued recovery code could not be verified/);assertNoRecoverySecrets(r);
  const saved=r.stores.requests.load();assert.deepEqual(JSON.parse(saved).request,r.attempts[0]);malformed=false;r.replies.splice(0,r.replies.length,'RATE_LIMITED','success');
  await r.session.retry();assert.equal(r.session.getModel().uncertain,true);assert.equal(r.stores.requests.load(),saved);await r.session.retry();assert.equal(r.session.getModel().uncertain,false);assert.equal(r.session.getModel().recoveryCode,r.secret);assert.deepEqual(r.attempts,[r.attempts[0],r.attempts[0],r.attempts[0]]);assertNoRecoverySecrets(r);
 }finally{r.session.dispose();}
});

for(const terminal of ['finished','aborted'])test(`${terminal}: returning to lobby clears only settled local session state and makes no service mutation`,async()=>{
 const r=sessionRig(terminal);let resumed=null;
 try{
  await r.session.start('planet-local');assert.equal(r.session.getModel().canReturnToLobby,true);assert.ok(r.stores.resume.load());const before=r.requests.length;
  assert.equal(r.session.returnToLobby(),true);assert.equal(r.requests.length,before);assert.equal(r.session.getModel().matchId,null);assert.equal(r.session.getModel().status,null);assert.equal(r.session.getModel().versions,null);assert.deepEqual(r.session.getModel().members,[]);assert.equal(r.session.getModel().connection,'live');assert.equal(r.session.getModel().canReturnToLobby,false);assert.equal(r.stores.resume.load(),null);assert.equal(r.stores.requests.load(),null);assert.equal(r.ports.unresolved.load(),null);
  r.session.dispose();resumed=createPlanetSession(r.connection,r.ports,r.stores);await resumed.start();assert.equal(resumed.getModel().matchId,null);assert.equal(r.requests.length,before,'reload does not read the old match');await resumed.operate({operation:'create',playerCount:7});assert.equal(r.requests.filter(x=>x.operation==='create').length,1,'a new lobby operation is available');
 }finally{r.session.dispose();resumed?.dispose();}
});
for(const reason of ['running','stale','hidden','foreign-uid','unsettled-command','unsettled-lifecycle'])test(`return to lobby is forbidden during ${reason}`,async()=>{
 const r=sessionRig(reason==='running'?'board':'finished');
 try{
  await r.session.start('planet-local');
  if(reason==='stale'){r.setReadDenied(true);await r.session.refresh();}
  if(reason==='hidden')r.session.setVisible(false);
  if(reason==='foreign-uid')r.setUid('another-uid');
  if(reason==='unsettled-command')r.ports.unresolved.save(JSON.stringify({protocolVersion:3,matchId:'planet-local',phaseId:'old-phase',commandId:'pending-command',ownerUid:'session-uid',seatId:'seat-6'}));
  if(reason==='unsettled-lifecycle'){r.setLost(true);await r.session.operate({operation:'issueRecovery',matchId:'planet-local',seatId:'seat-6'});assert.equal(r.session.getModel().uncertain,true);}
  const saved=[r.stores.resume.load(),r.stores.requests.load(),r.ports.unresolved.load()],before=r.requests.length;assert.equal(r.session.getModel().canReturnToLobby,false);assert.equal(r.session.returnToLobby(),false);assert.deepEqual([r.stores.resume.load(),r.stores.requests.load(),r.ports.unresolved.load()],saved);assert.equal(r.requests.length,before);
 }finally{r.session.dispose();}
});
test('a sending lifecycle operation blocks terminal return until its definitive response',async()=>{
 const r=sessionRig('finished'),original=r.connection.request;let release;
 r.connection.request=async request=>request.operation==='issueRecovery'?new Promise(resolve=>{release=resolve;}):original(request);
 try{await r.session.start('planet-local');const sending=r.session.operate({operation:'issueRecovery',matchId:'planet-local',seatId:'seat-6'});await Promise.resolve();assert.equal(r.session.getModel().busy,true);assert.equal(r.session.returnToLobby(),false);release({ok:false,serverTimeMs:1000,error:{code:'NOT_ALLOWED'}});await sending;assert.equal(r.session.getModel().canReturnToLobby,true);}finally{r.session.dispose();}
});
