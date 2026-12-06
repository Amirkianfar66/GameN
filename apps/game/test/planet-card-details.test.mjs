import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS,PLANET_PHASE_DURATIONS} from '@mothership/contracts';
import {planetHasFood,planetPromiseTerms} from '@mothership/presentation';
import {cardPromiseHistory,cardResourceDetails,cardTrio} from '../hosted/planet/card-details.mjs';
import {privateMatchPart} from '../hosted/planet/private-match-input.mjs';
import {publicPlanet} from '../dev/planet/scenarios.mjs';
import {ids,planetView,rig} from './planet-support.mjs';
import {playerView,publicView} from '../../../tests/bootstrap/support/food-task-contract-fixture.mjs';

const offer = type => ({type,targetSeatIds:[],slotIds:[],windowIds:[]});
const identity = (seatId,i) => ({seatId,displayName:`Crew ${i+1}`,characterId:`c${9-i}`});
const opts = {status:'live',cardView:'knowledge',cardHidden:false,reducedMotion:true};

function foodView(role) {
 const view = planetView(role);
 view.versions = {...PLANET_FOOD_TASK_PINS,assetManifestVersion:'design-0.10.2'};
 view.board.checkpoint = 'ROUND_FINALIZED';
 view.offers = [];
 return view;
}

function draft(id,giverSeatId,recipientSeatId,offerStatus,status='Pending') {
 return {id,giverSeatId,recipientSeatId,round:6,kind:'MEET_B',targetSeatId:null,electionId:null,
  accepted:offerStatus==='accepted',offerStatus,status};
}

async function openCard(view,options) {
 const r = rig(view,options);
 r.transport.identities = () => ids.map(identity);
 if (planetHasFood(view.versions)) {
  const listen = r.transport.listen;
  r.transport.listen = (audience,handlers) => listen(audience,{...handlers,snapshot:snapshot=>{
   const next = snapshot.value, serverTimeMs = r.ports.clock.now();
   const scope = {versions:next.versions,matchId:next.matchId,round:next.round,phaseId:next.phase.id,
    viewRevision:next.viewRevision,serverNowMs:serverTimeMs,step:null};
   const food = {publicView:{...publicView(next.playerCount),...scope},serverTimeMs};
   if (audience.seatId) {
    food.playerView = {...playerView(next.playerCount),...scope,seatId:audience.seatId,participantTask:null,offers:[],
     ownAvailability:{canAsk:false,reason:'NOT_IN_STEP'},
     partnerChoices:ids.slice(0,next.playerCount).filter(seatId=>seatId!==audience.seatId)
      .map(seatId=>({seatId,available:false,reason:'NOT_AVAILABLE_NOW'}))};
   }
   handlers.snapshot({...snapshot,food});
  }});
 }
 await r.controller.start();
 assert.equal(r.read().connection,'live');
 r.controller.openPanel('card');
 return r;
}

test('only the authorized trio joins to public portraits, in neutral seat order',async () => {
 const view = foodView('Insider');
 view.knowledge.insiderSeatIds = ['seat-8','seat-2','seat-5'];
 const r = await openCard(view);
 assert.deepEqual(cardTrio(r.read()),[
  {seat:2,character:'c8'},{seat:5,character:'c5'},{seat:8,character:'c2'},
 ]);
 assert.equal(cardTrio({...r.read(),identities:ids.slice(0,5).map(identity)}),null);
 r.controller.dismiss();
 assert.equal(cardTrio(r.read()),null);
 r.controller.dispose();
});

test('both directions and each current outcome remain readable with empty starting knowledge',async () => {
 const view = foodView('Supplier'),own = view.self.seatId;
 view.promises = [
  draft('mine-out',own,'seat-3','accepted'),
  draft('mine-in','seat-4',own,'accepted','Condition not met'),
  draft('pending','seat-2',own,'offered'),
  draft('refused',own,'seat-8','declined'),
  draft('expired','seat-5',own,'expired'),
 ];
 view.promiseQuota = {given:true,received:true};
 const r = await openCard(view);
 const model = r.read(), rows = cardPromiseHistory(model);
 assert.deepEqual(model.privateArea.knowledge,{insiderSeatIds:[],knownUndercoverSeatId:null,scanResults:[]});
 assert.deepEqual(rows.map(({direction,partner,outcome})=>[direction,partner.seat,outcome]),[
  ['given',3,'Pending'],['received',4,'Condition not met'],['received',2,'Offered'],['given',8,'Declined'],['received',5,'Expired'],
 ]);
 assert.deepEqual(rows[1].partner,{seat:4,character:'c6',name:'Crew 4'});
 assert.deepEqual(rows.map(row=>row.terms),view.promises.map(planetPromiseTerms));
 assert.deepEqual(model.privateArea.offers,[]);
 assert.equal(r.sent.length,0);
 const updated = structuredClone(view);
 updated.viewRevision++;
 updated.promises[0].status = 'Fulfilled';
 r.push(updated);
 assert.equal(cardPromiseHistory(r.read())[0].outcome,'Fulfilled');
 r.controller.dismiss();
 assert.deepEqual(cardPromiseHistory(r.read()),[]);
 r.controller.openPanel('card');
 r.controller.setVisible(false);
 assert.deepEqual(cardPromiseHistory(r.read()),[]);
 assert.equal(privateMatchPart(r.read(),opts),null);
 r.controller.dispose();
});

test('shared display and another viewer never receive the pair’s Card history',async () => {
 const view = foodView('Doctor'),r = await openCard(view);
 assert.deepEqual(cardPromiseHistory(r.read()),[]);
 const differentPair = draft('not-my-pair','seat-1','seat-3','accepted','Fulfilled');
 assert.deepEqual(cardPromiseHistory({...r.read(),privateArea:{...r.read().privateArea,promises:[differentPair]}}),[]);
 r.push({...view,viewRevision:2,promises:[differentPair]});
 assert.equal(r.read().privateArea,null,'a mismatched incoming private view is rejected at the app boundary');
 r.controller.dispose();

 const display = await openCard(publicPlanet(view),{display:true});
 assert.equal(display.read().surface,'display');
 assert.equal(display.read().privateArea,null);
 assert.equal(privateMatchPart(display.read(),opts),null);
 display.controller.dispose();
});

test('verified round usage survives voting and follows the retained ledger across Sync',async () => {
 const view = foodView('Doctor');
 view.self.ordinaryWeapons = 2;
 view.abilities.injectionsRemaining = 1;
 view.self.roleActionSpent = true;
 view.offers = [offer('MOVE')];
 const r = await openCard(view);
 const byKind = () => Object.fromEntries(cardResourceDetails(r.read()).map(line=>[line.kind,line]));
 assert.deepEqual(byKind().weapons,{kind:'weapons',value:'2',period:'Held now',availability:null});
 assert.deepEqual(byKind().injections,{kind:'injections',value:'1',period:'Remaining now',availability:null});
 assert.deepEqual(byKind().move,{kind:'move',value:'0/1 used',period:'This round',availability:'Available'});
 const vote = structuredClone(view);
 vote.viewRevision++;
 vote.phase = {...view.phase,id:'vote',kind:'JAIL_VOTE'};
 vote.board.checkpoint = 'AFTER_BLACKOUT';
 vote.board.finalizedRound = view.round;
 vote.offers = [offer('VOTE')];
 vote.activeSeatId = null;
 r.push(vote);
 r.controller.openPanel('card');
 assert.deepEqual(byKind()['role-action'],{kind:'role-action',value:'1/1 used',period:'This round',availability:'Not available now'});
 assert.deepEqual(byKind().move,{kind:'move',value:'0/1 used',period:'This round',availability:'Not available now'});
 r.controller.dispose();

 const fork = await openCard(view);
 const retained = structuredClone(view);
 retained.viewRevision = 2;
 retained.phase = {id:'sync',kind:'BLACKHOLE_PRESENTATION',startedAt:1000,endsAt:1000+PLANET_PHASE_DURATIONS.BLACKHOLE_PRESENTATION};
 retained.board.checkpoint = 'PRE_BLACKOUT';
 retained.board.finalizedRound = view.round;
 retained.activeSeatId = null;
 retained.offers = [];
 retained.self.roleActionSpent = false;
 retained.self.movementSpent = true;
 retained.abilities.injectionsRemaining = 2;
 fork.push(retained);
 fork.controller.openPanel('card');
 const retainedRows = Object.fromEntries(cardResourceDetails(fork.read()).map(line=>[line.kind,line]));
 assert.equal(retainedRows['role-action'].value,'0/1 used');
 assert.equal(retainedRows.move.value,'1/1 used');
 assert.equal(retainedRows.injections.value,'2');
 fork.controller.dispose();
});

test('the final Code does not make the round allowance available and Promise quotas follow the authorized ledger on reopen',async () => {
 const view = foodView('Hacker');
 view.offers = [offer('SUBMIT_CODE')];
 view.promises = [draft('offered',view.self.seatId,'seat-3','offered'),draft('declined','seat-4',view.self.seatId,'declined')];
 const r = await openCard(view);
 const line = kind => cardResourceDetails(r.read()).find(row=>row.kind===kind);
 assert.equal(r.read().privateArea.offers[0].type,'SUBMIT_CODE');
 assert.equal(line('role-action').availability,'Not available now');
 assert.equal(line('role-action').value,'0/1 used');
 assert.deepEqual(line('promises'),{kind:'promises',value:'Given 0/1 · Received 0/1',period:'This match',availability:null});
 const restored = structuredClone(view);
 restored.viewRevision++;
 restored.promises[0].accepted = true;
 restored.promises[0].offerStatus = 'accepted';
 restored.promiseQuota.given = true;
 r.controller.dispose();
 const sameSeat = await openCard(restored);
 assert.equal(cardResourceDetails(sameSeat.read()).find(row=>row.kind==='promises').value,'Given 1/1 · Received 0/1');
 sameSeat.controller.dispose();
});

test('older rulesets retain their original Card inputs',async () => {
 const view = planetView(),r = await openCard(view);
 assert.equal(cardResourceDetails(r.read()),null);
 assert.equal(r.read().privateArea.promises,undefined);
 assert.equal(privateMatchPart(r.read(),opts).input.promiseHistory,undefined);
 r.controller.dispose();
});
