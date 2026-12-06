import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS,PLANET_PHASE_DURATIONS} from '@mothership/contracts';
import {planetHasFood,planetPromiseTerms} from '@mothership/presentation';
import {cardPromiseHistory,cardResourceDetails,cardTrio} from '../hosted/planet/card-details.mjs';
import {privateMatchPart} from '../hosted/planet/private-match-input.mjs';
import * as card from '../../../design/phone-ui/components/card/card.mjs';
import {publicPlanet} from '../dev/planet/scenarios.mjs';
import {ids,planetView,rig} from './planet-support.mjs';
import {playerView,publicView} from '../../../tests/bootstrap/support/food-task-contract-fixture.mjs';

const offer = type => ({type,targetSeatIds:[],slotIds:[],windowIds:[]});
const identity = (seatId,i) => ({seatId,displayName:`Crew ${i+1}`,characterId:`c${9-i}`});
const opts = {status:'live',cardView:'knowledge',cardHidden:false,reducedMotion:true};
const historySupported = Object.hasOwn(card.CARD_SHEET_DEFAULTS,'promises');

function foodView(role,assetManifestVersion='design-0.10.2') {
 const view = planetView(role);
 view.versions = {...PLANET_FOOD_TASK_PINS,assetManifestVersion};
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
 const mounted = privateMatchPart(r.read(),opts).input;
 const checkedKnowledge = card.checkCardSheet(mounted).knowledge;
 if (historySupported) {
  assert.deepEqual(card.knowledgeRows(checkedKnowledge).trio,cardTrio(r.read()));
  assert.deepEqual(card.knowledgeRows(checkedKnowledge).facts,[]);
  assert.deepEqual(mounted.knowledge.trio.map(person=>Object.keys(person)),Array(3).fill(['seat','character']));
 } else {
  assert.equal(checkedKnowledge.trio,undefined);
  assert.deepEqual(card.knowledgeRows(checkedKnowledge).facts.map(row=>row.id),['trio']);
 }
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
 assert.deepEqual(rows.map(row=>row.id),['expired','refused','pending','mine-in','mine-out']);
 assert.deepEqual(model.privateArea.promises.map(p=>p.id),view.promises.map(p=>p.id));
 assert.deepEqual(rows.map(({direction,partner,kind,round,offer,status})=>[direction,partner.seat,kind,round,offer,status]),[
  ['received',5,'MEET_B',6,'expired',null],['given',8,'MEET_B',6,'declined',null],['received',2,'MEET_B',6,'offered',null],
  ['received',4,'MEET_B',6,'accepted','Condition not met'],['given',3,'MEET_B',6,'accepted','Pending'],
 ]);
 const connected = privateMatchPart(model,opts).input;
 if (historySupported) {
  const checked = card.checkCardSheet(connected);
  assert.deepEqual(checked.promises,rows);
  assert.equal(card.knowledgeRows(checked.knowledge).empty,true);
  const shown = card.promiseRows(checked.promises);
  assert.deepEqual(shown.map(row=>row.pill.text),['Expired','Declined','Offered','Condition not met','Pending']);
  assert.match(shown.at(-1).sub,/^To Crew 3/);
  assert.match(shown.at(-2).sub,/^From Crew 4/);
 } else assert.equal(connected.promises,undefined);
 assert.deepEqual(rows.find(row=>row.id==='mine-in').partner,{seat:4,character:'c6',name:'Crew 4'});
 assert.deepEqual(rows.map(row=>row.terms),view.promises.toReversed().map(planetPromiseTerms));
 assert.deepEqual(model.privateArea.offers,[]);
 assert.equal(r.sent.length,0);
 const updated = structuredClone(view);
 updated.viewRevision++;
 updated.promises[0].status = 'Fulfilled';
 r.push(updated);
 assert.equal(cardPromiseHistory(r.read()).at(-1).status,'Fulfilled');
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
 assert.deepEqual(byKind().weapons,{kind:'weapons',count:2});
 assert.deepEqual(byKind().injections,{kind:'injections',count:1});
 assert.deepEqual(byKind().move,{kind:'move',used:0,of:1,period:'round',available:true});
 const vote = structuredClone(view);
 vote.viewRevision++;
 vote.phase = {...view.phase,id:'vote',kind:'JAIL_VOTE'};
 vote.board.checkpoint = 'AFTER_BLACKOUT';
 vote.board.finalizedRound = view.round;
 vote.offers = [offer('VOTE')];
 vote.activeSeatId = null;
 r.push(vote);
 r.controller.openPanel('card');
 assert.deepEqual(byKind()['role-action'],{kind:'role-action',used:1,of:1,period:'round',available:false});
 assert.deepEqual(byKind().move,{kind:'move',used:0,of:1,period:'round',available:false});
 const input = privateMatchPart(r.read(),{...opts,cardView:'resources'}).input;
 if (historySupported) {
  const shown = Object.fromEntries(card.resourceRows(card.checkCardSheet(input).resources).map(row=>[row.kind,row]));
  assert.equal(shown['role-action'].value,'Used');
  assert.equal(shown.move.value,'Not used');
  assert.equal(shown.move.sub,'This round · Not available now');
  assert.equal(shown['role-action'].sub,shown.move.sub);
  assert.equal(shown.weapons.value,'2 held');
  assert.equal(shown.injections.value,'1 left');
 } else assert.equal(input.resources.find(row=>row.kind==='move').value,'Not available now');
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
 assert.equal(retainedRows['role-action'].used,0);
 assert.equal(retainedRows.move.used,1);
 assert.equal(retainedRows.injections.count,2);
 fork.controller.dispose();
});

test('the final Code does not make the round allowance available and Promise quotas follow the authorized ledger on reopen',async () => {
 const view = foodView('Hacker');
 view.offers = [offer('SUBMIT_CODE')];
 view.promises = [draft('offered',view.self.seatId,'seat-3','offered'),draft('declined','seat-4',view.self.seatId,'declined')];
 const r = await openCard(view);
 const line = kind => cardResourceDetails(r.read()).find(row=>row.kind===kind);
 assert.equal(r.read().privateArea.offers[0].type,'SUBMIT_CODE');
 assert.equal(line('role-action').available,false);
 assert.equal(line('role-action').used,0);
 assert.deepEqual(line('promises'),{kind:'promises',given:0,received:0,period:'match'});
 const restored = structuredClone(view);
 restored.viewRevision++;
 restored.promises[0].accepted = true;
 restored.promises[0].offerStatus = 'accepted';
 restored.promiseQuota.given = true;
 r.controller.dispose();
 const sameSeat = await openCard(restored);
 assert.deepEqual(cardResourceDetails(sameSeat.read()).find(row=>row.kind==='promises'),{kind:'promises',given:1,received:0,period:'match'});
 if (historySupported) {
  const connected = privateMatchPart(sameSeat.read(),{...opts,cardView:'resources'}).input;
  const row = card.resourceRows(card.checkCardSheet(connected).resources).find(row=>row.kind==='promises');
  assert.equal(row.value,'Given 1/1 · Received 0/1');
  assert.equal(row.sub,'This match');
 }
 sameSeat.controller.dispose();
});

test('older rulesets retain their original Card inputs',async () => {
 const view = planetView(),r = await openCard(view);
 assert.equal(cardResourceDetails(r.read()),null);
 assert.equal(r.read().privateArea.promises,undefined);
 assert.equal(privateMatchPart(r.read(),opts).input.promises,historySupported?null:undefined);
 const resources = privateMatchPart(r.read(),{...opts,cardView:'resources'}).input.resources;
 assert.ok(resources.every(row=>typeof row.value==='string'));
 r.controller.dispose();
});

test('the accepted Food ruleset supplies the same private data across its registered art versions',async () => {
 for (const art of ['design-0.9.0','design-0.10.0','design-0.10.1','design-0.10.2']) {
  const r = await openCard(foodView('Supplier',art)),model = r.read();
  assert.deepEqual(model.privateArea.promises,[]);
  assert.equal(cardResourceDetails(model).find(line=>line.kind==='move').used,0);
  const connected = privateMatchPart(model,opts).input;
  assert.deepEqual(connected.promises,historySupported?[]:undefined);
  r.controller.dispose();
 }
});

test('Hide, another Card view, concealment and a change of viewer release portraits and private Promise history',async () => {
 const view = foodView('Insider'),self = view.self.seatId;
 view.knowledge.insiderSeatIds = ['seat-8','seat-2','seat-5'];
 view.promises = [draft('own',self,'seat-3','accepted','Fulfilled')];
 const r = await openCard(view),model = r.read();
 const shown = card.checkCardSheet(privateMatchPart(model,opts).input);
 if (historySupported) {
  assert.equal(shown.knowledge.trio.length,3);
  assert.equal(shown.promises.length,1);
  for (const change of [{cardHidden:true},{cardView:'card'},{cardView:'resources'}]) {
   const updated = card.nextCardSheetInput(shown,privateMatchPart(model,{...opts,...change}).input);
   assert.equal(updated.knowledge,null);
   assert.equal(updated.promises,null);
  }
  for (const update of [{viewer:7},{status:'concealed'}]) {
   const cleared = card.nextCardSheetInput(shown,update);
   assert.equal(cleared.knowledge,null);
   assert.equal(cleared.promises,null);
  }
 } else assert.equal(shown.promises,undefined);
 assert.equal(privateMatchPart(model,{...opts,status:'concealed'}),null);
 r.controller.dispose();
});
