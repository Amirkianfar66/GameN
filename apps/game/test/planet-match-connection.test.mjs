import assert from 'node:assert/strict';
import test from 'node:test';
import {ids,planetView,rig} from './planet-support.mjs';
import {matchDecision} from '../hosted/planet/decisions-input.mjs';
import {actionsTiles} from '../hosted/planet/actions-input.mjs';
import {checkActions} from '../../../design/phone-ui/components/actions/actions.mjs';
import {privateMatchPart} from '../hosted/planet/private-match-input.mjs';

const options={status:'live',reducedMotion:false,cardView:'knowledge',cardHidden:false};
const offer=(type,targetSeatIds=[])=>({type,targetSeatIds,slotIds:[],windowIds:[]});
function rejected(r,code){
 r.transport.command=async ({command,...context})=>{
  r.sent.push(command);
  return {serverTimeMs:1000,receipt:{...context,status:'rejected',code}};
 };
}

test('an abstain refusal keeps the prior vote and its actual busy button',async()=>{
 const v=planetView();
 v.phase={...v.phase,kind:'CAPTAIN_ELECTION'};
 v.activeSeatId=null;v.offers=[offer('VOTE',ids)];
 const r=rig(v);await r.controller.start();r.controller.openPanel('vote');
 r.controller.begin('VOTE');r.controller.choose('seat-3');r.controller.choose('abstain');
 rejected(r,'NOT_ALLOWED');const sent=r.controller.confirm();
 const busy=matchDecision(r.read(),options);
 assert.equal(busy.input.busy,'abstain');assert.equal(busy.input.selected,3);
 await sent;
 assert.deepEqual(r.sent,[{type:'VOTE',targetSeatId:null}]);
 assert.equal(matchDecision(r.read(),options).input.selected,3);
 assert.equal(r.read().refusal.code,'NOT_ALLOWED');
 assert.equal(matchDecision(r.read(),options).input.error,'Your vote was not accepted.');
 r.controller.choose('seat-4');assert.equal(r.read().refusal,undefined);
 assert.equal(matchDecision(r.read(),options).input.selected,4);
 r.controller.dispose();
});

test('the appointment sheet keeps the Captain’s pick and uses projected notes only',async()=>{
 const v=planetView(),own=v.self.seatId;
 v.phase={id:'appoint',kind:'OFFICER_APPOINTMENT',startedAt:1000,endsAt:31000};v.activeSeatId=null;
 v.offices.captainSeatId=own;v.board.seats.find(s=>s.seatId===own).captain=true;
 v.offers=[offer('APPOINT_OFFICER',['seat-1','seat-2'])];
 v.officeNotes={type:'APPOINT_OFFICER',reasons:{[own]:'YOUR_SEAT'}};
 const r=rig(v);await r.controller.start();r.controller.begin('APPOINT_OFFICER');r.controller.choose('seat-2');
 rejected(r,'NOT_ALLOWED');await r.controller.confirm();
 const state=matchDecision(r.read(),options);
 assert.equal(state.input.chosen,2);assert.equal(state.input.seats[5].note,'You are Captain');
 assert.equal(state.frame.actions[0].reason,null);
 assert.equal(state.input.seats[6].note,null);
 assert.equal(state.input.error,'Your choice was not accepted.');
 assert.equal(r.read().refusal.code,'NOT_ALLOWED');r.controller.dispose();
});

test('a refused block retains the chosen player and gives the office sheet the choice wording',async()=>{
 const v=planetView(),own=v.self.seatId;
 v.phase={...v.phase,kind:'PRE_TURN',endsAt:16000};v.activeSeatId=null;
 v.offices.captainSeatId='seat-1';v.board.seats[0].captain=true;
 v.offices.officerSeatId=own;v.board.seats.find(s=>s.seatId===own).officer=true;
 v.offers=[offer('BLOCK_MOVE',['seat-2','seat-3'])];
 const r=rig(v);await r.controller.start();r.controller.begin('BLOCK_MOVE');r.controller.choose('seat-3');
 rejected(r,'NOT_ALLOWED');await r.controller.confirm();
 const state=matchDecision(r.read(),options);
 assert.deepEqual([state.input.view,state.input.chosen,state.input.error],['block',3,'Your choice was not accepted.']);
 r.controller.dispose();
});

test('a Code command needs Next, permits Back, and waits for the private projection to show its result',async()=>{
 const v=planetView();const r=rig(v);await r.controller.start();r.controller.openPanel('actions');
 r.controller.begin('SUBMIT_CODE',{manualCode:true});
 for(const seat of ids.slice(0,4))r.controller.choose(seat);
 assert.equal(privateMatchPart(r.read(),options).input.step,'pick');await r.controller.confirm();assert.equal(r.sent.length,0);
 r.controller.reviewCode(true);r.controller.reviewCode(false);r.controller.choose('seat-4');r.controller.choose('seat-5');
 r.controller.reviewCode(true);await r.controller.confirm();
 assert.deepEqual(r.sent[0].command,{type:'SUBMIT_CODE',seatIds:['seat-1','seat-2','seat-3','seat-5']});
 const waiting=structuredClone(v);waiting.viewRevision=2;waiting.offers=waiting.offers.filter(o=>o.type!=='SUBMIT_CODE');r.push(waiting);
 const pending=privateMatchPart(r.read(),options);
 assert.deepEqual([pending.name,pending.input.step,pending.input.interactive,pending.input.picks],['code-pick','confirm',false,['seat-1','seat-2','seat-3','seat-5']]);
 assert.deepEqual(pending.input.offered,ids);
 assert.deepEqual(pending.frame.actions.map(({id,busy,enabled})=>[id,!!busy,enabled]),[['back',false,false],['submit',true,true]]);
 const next=structuredClone(waiting);next.viewRevision=3;next.abilities.codeAttempted=true;r.push(next);
 assert.equal(privateMatchPart(r.read(),options).input.correct,false);
 assert.deepEqual(r.read().action.selected,[]);
 r.controller.openPanel('windows');assert.ok(!('codeResult' in r.read().privateArea));
 r.controller.dispose();
});

test('Scan permits a changed guess and shows only the accepted attempt’s projected answer',async()=>{
 const v=planetView(),r=rig(v);await r.controller.start();r.controller.openPanel('actions');
 r.controller.begin('SCAN');r.controller.choose('seat-5');r.controller.choose('Blue');r.controller.choose('Red');
 assert.equal(privateMatchPart(r.read(),options).input.guess,'Red');
 rejected(r,'NOT_ALLOWED');await r.controller.confirm();
 assert.equal(privateMatchPart(r.read(),options).input.error.text,'That was not accepted.');
 assert.deepEqual(r.read().action.selected,['seat-5','Red']);
 r.transport.command=async ({command,...context})=>({serverTimeMs:1000,receipt:{...context,status:'accepted',code:'REGISTERED'}});
 const next=structuredClone(v);next.viewRevision=2;next.knowledge.scanResults=[
  {round:5,targetSeatId:'seat-5',guess:'Blue',matched:false,inCode:null},
  {round:6,targetSeatId:'seat-5',guess:'Red',matched:true,inCode:false},
 ];next.offers=next.offers.filter(o=>o.type!=='SCAN');
 await r.controller.confirm();
 const pending=privateMatchPart(r.read(),options);
 assert.deepEqual([pending.name,pending.input.interactive,pending.input.target.seat,pending.input.guess],['scan-guess',false,'seat-5','Red']);
 assert.deepEqual(pending.frame.actions.map(({id,busy,enabled})=>[id,!!busy,enabled]),[['cancel',false,false],['scan',true,true]]);
 r.push(next);assert.equal(privateMatchPart(r.read(),options).input.inCode,false);
 assert.deepEqual(r.read().action.selected,[]);
 r.controller.openPanel('card');assert.equal(privateMatchPart(r.read(),options).input.knowledge.scanResults.length,2);
 r.controller.dismiss();assert.equal(r.read().privateArea,null);r.controller.dispose();
});


test('Actions accepts the projected injection count and keeps an unoffered role tile',async()=>{
 const v=planetView('Doctor');v.offers=[];
 const r=rig(v);await r.controller.start();r.controller.openPanel('actions');
 const tiles=checkActions({tiles:actionsTiles(r.read())}).tiles;
 assert.equal(tiles[0].type,'RESCUE');assert.equal(tiles[0].badge,2);
 assert.equal(tiles[0].state,'unavailable');
 r.controller.openPanel('panels');assert.equal(r.read().privateArea,null);r.controller.dispose();
});

test('a closed vote receipt uses the ballot state and an own ballot replaces a refusal',async()=>{
 const v=planetView();v.phase={...v.phase,kind:'CAPTAIN_ELECTION'};v.activeSeatId=null;v.offers=[offer('VOTE',ids)];
 const r=rig(v);await r.controller.start();r.controller.openPanel('vote');r.controller.begin('VOTE');r.controller.choose('seat-3');
 rejected(r,'PHASE_CLOSED');await r.controller.confirm();
 const closed=matchDecision(r.read(),options);
 assert.equal(r.read().phase.remainingMs,0);
 assert.equal(closed.input.mode,'closed');assert.equal(closed.input.error,null);
 assert.equal(closed.input.selected,null);assert.equal(closed.frame.actions[0].label,'Voting closed');
 const next={...v,viewRevision:2,ownBallot:{phaseId:v.phase.id,targetSeatId:null}};
 r.push(next);
 assert.deepEqual(matchDecision(r.read(),options).input.own,{abstained:true});
 assert.equal(matchDecision(r.read(),options).input.error,null);
 r.controller.dispose();
});

test('a missing offer waits for an eligible voter and shows a watch ballot only to a spectator',async()=>{
 const v=planetView();v.phase={...v.phase,kind:'JAIL_VOTE'};v.activeSeatId=null;v.offers=[];
 const voter=rig(v);await voter.controller.start();voter.controller.openPanel('vote');
 const waiting=matchDecision(voter.read(),options);
 assert.equal(voter.read().canVote,false);
 assert.equal(waiting.input.mode,'open');assert.equal(waiting.input.interactive,false);
 assert.deepEqual(waiting.frame.actions.map(({id,enabled})=>({id,enabled})),[{id:'abstain',enabled:false},{id:'vote',enabled:false}]);
 voter.controller.begin('VOTE');await voter.controller.confirm();assert.equal(voter.sent.length,0);

 const watching=rig({...v,ballot:{...v.ballot,eligibleVoters:ids.filter(id=>id!==v.self.seatId)}});
 await watching.controller.start();watching.controller.openPanel('vote');
 const watch=matchDecision(watching.read(),options);
 assert.equal(watching.read().canVote,false);
 assert.equal(watch.input.mode,'cannot');assert.equal(watch.frame.actions[0].id,'cannot');
 watching.controller.dispose();

 voter.push({...v,viewRevision:2,offers:[offer('VOTE',ids)]});
 assert.equal(matchDecision(voter.read(),options).input.interactive,true);
 voter.push({...v,viewRevision:3});
 await voter.advance(v.phase.endsAt-voter.ports.clock.now());
 assert.equal(matchDecision(voter.read(),options).input.mode,'closed');
 voter.controller.dispose();
});

test('Card carries a private capture and shared injection count with no sample facts',async()=>{
 const v=planetView('Engineer');v.abilities.engineerSpent=true;v.abilities.engineerCapture={round:6,seatIds:['seat-1']};
 const r=rig(v);await r.controller.start();r.controller.openPanel('card');
 assert.deepEqual(privateMatchPart(r.read(),options).input.card.facts,[]);
 assert.equal(privateMatchPart(r.read(),{...options,cardView:'card'}).input.guide,r.read().privateArea.role.guide);
 assert.equal(privateMatchPart(r.read(),options).input.knowledge,null,'the supplement supplies the private capture, so the empty message stays out');
 assert.equal(privateMatchPart({...r.read(),surface:'display'},options),null);
 assert.equal(privateMatchPart(r.read(),{...options,status:'concealed'}),null);
 r.controller.dismiss();assert.equal(r.read().privateArea,null);r.controller.dispose();

 const doctor=rig(planetView('Doctor'));await doctor.controller.start();doctor.controller.openPanel('card');
 const resources=privateMatchPart(doctor.read(),{...options,cardView:'resources'}).input.resources;
 assert.deepEqual(resources.find(line=>line.kind==='injections'),{kind:'injections',value:'2 of 2'});
 doctor.controller.dispose();
});

test('checking an original refusal restores an offered pick without drawing the uncertain draft',async()=>{
 const v=planetView();v.phase={...v.phase,kind:'CAPTAIN_ELECTION'};v.activeSeatId=null;v.offers=[offer('VOTE',ids)];
 const r=rig(v);await r.controller.start();r.controller.openPanel('vote');r.controller.begin('VOTE');r.controller.choose('seat-3');
 let context;
 r.transport.command=async ({command,...ids})=>{context=ids;r.sent.push(command);return null;};
 await r.controller.confirm();assert.equal(r.read().action,null);assert.ok(r.read().recovery.canCheck);
 r.transport.receipt=async ()=>({serverTimeMs:1000,receipt:{...context,status:'rejected',code:'NOT_ALLOWED'}});
 await r.controller.checkReceipt();
 assert.equal(matchDecision(r.read(),options).input.selected,3);
 assert.equal(matchDecision(r.read(),options).input.error,'Your vote was not accepted.');
 assert.equal(r.sent.length,1);r.controller.dispose();
});
