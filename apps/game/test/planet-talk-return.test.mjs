import assert from 'node:assert/strict';
import test from 'node:test';
import {createBoardV2Capsule} from '../hosted/board-v2-capsule.mjs';
import {talkCapsuleView} from '../hosted/planet/private-match-input.mjs';
import {shellBar,shellTabs} from '../hosted/planet/shell-input.mjs';
import {planetView,rig} from './planet-support.mjs';

const surface = {visible:true,width:390,height:700};
const makeTalk = () => {
 const view = planetView();
 view.hackSession = {id:'talk',actorSeatId:'seat-6',targetSeatId:'seat-7'};
 view.phase = {...view.phase,id:'talk-phase',kind:'HACK'};
 view.offers = [{type:'OFFER_PROMISE',targetSeatIds:['seat-7'],slotIds:[],windowIds:[]}];
 return view;
};

test('the verified Talk at zero still identifies the same artwork scope after closing every private interaction',async () => {
 const r = rig(makeTalk(),{now:60900});
 await r.controller.start();
 r.controller.openPanel('promises');
 const before = r.read(), mounted = talkCapsuleView(before,surface);
 assert.ok(mounted);
 assert.equal(mounted.expired,false);
 assert.equal(before.panel,'promises');
 await r.advance(100);
 const expired = r.read();
 assert.equal(expired.phase.remainingMs,0);
 assert.equal(expired.connection,'live');
 assert.equal(expired.privateArea,null);
 assert.equal(expired.action,null);
 assert.equal(expired.panel,'board');
 assert.equal(talkCapsuleView(expired,surface).scope,mounted.scope);
 assert.equal(talkCapsuleView(expired,surface).expired,true);
 assert.deepEqual(shellTabs(expired).enabled,{promises:false,'my-card':false});
 assert.equal(shellBar(expired).promises.enabled,false);
 r.controller.openPanel('card');
 r.controller.begin('OFFER_PROMISE');
 assert.equal(r.read().panel,'board');
 assert.equal(r.sent.length,0);
 const next = makeTalk();
 next.viewRevision++;
 next.hackSession = null;
 next.phase = {id:'next-turn',kind:'ORDINARY_TURN',startedAt:61000,endsAt:121000};
 next.offers = [];
 r.push(next);
 assert.equal(talkCapsuleView(r.read(),surface),null);
 r.controller.openPanel('card');
 assert.equal(r.read().panel,'card');
 r.controller.dispose();
});

test('a held capsule requires the same visible player, authorization, pair and positive stage',async () => {
 const r = rig(makeTalk(),{now:60900});
 await r.controller.start();
 const before = r.read(), original = talkCapsuleView(before,surface);
 assert.ok(original);
 for (const change of [{connection:'stale'},{connection:'error'},{concealed:true},{surface:'display'},
  {ownSeatId:'seat-3'},{dark:true},{talk:null},{board:null},{phase:{...before.phase,trusted:false}}]) {
  assert.equal(talkCapsuleView({...before,...change},surface),null);
 }
 assert.equal(talkCapsuleView(before,{...surface,visible:false}),null);
 assert.equal(talkCapsuleView(before,{...surface,height:0}),null);
 for (const change of [{matchId:'other-match'},{ownSeatId:'seat-7'},
  {talk:{...before.talk,id:'new-talk'}},{talk:{...before.talk,targetSeatId:'seat-8'}},
  {phase:{...before.phase,id:'another-phase'}}]) {
  assert.notEqual(talkCapsuleView({...before,...change},surface).scope,original.scope);
 }
 r.setUid('new-identity');
 await r.advance(100);
 assert.equal(talkCapsuleView(r.read(),surface),null);
 r.controller.dispose();
});

test('the board exit samples its existing schedule across an expired view and drops the pose on interruption',() => {
 const talk = {hackId:'talk',actorSeatId:'seat-6',targetSeatId:'seat-7',stage:'HACK',phaseId:'talk-phase',
  current:true,startedAt:1000,endsAt:61000,elapsedMs:59900};
 const during = {current:true,kind:'HACK',phaseId:talk.phaseId,startedAt:1000,endsAt:61000,nowMs:60900};
 const expired = {...during,current:false,nowMs:61151};
 const returned = {current:true,kind:'ORDINARY_TURN',phaseId:'next-turn',startedAt:61000,endsAt:121000,nowMs:61170};
 let now = 0;
 const capsule = createBoardV2Capsule({now:()=>now});
 capsule.update(talk,during);
 const held = capsule.update({...talk,current:false},expired,{waitingForReturn:true});
 assert.equal(held.stage,'talk');
 assert.equal(held.animate,false);
 assert.equal(held.t,60_000);
 const exit = capsule.update(null,returned);
 assert.equal(exit.stage,'exit');
 assert.equal(exit.t,170);
 now += 2060;
 assert.equal(capsule.sample().stage,'idle');
 for (const options of [{visible:false},{reducedMotion:true},{}]) {
  capsule.update(talk,during);
  capsule.update(options.visible===false||options.reducedMotion ? {...talk,current:false} : null,
   expired,{waitingForReturn:true,...options});
  assert.equal(capsule.update(null,returned).stage,'idle');
 }
 capsule.dispose();
});
