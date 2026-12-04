import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS,PLANET_ROOM_DRAWING_ART_VERSION,PLANET_PHONE_OFFER_PINS,PLANET_PHONE_ENGINE_PROFILE,PLANET_GAME_PINS,PLANET_SYNC_PINS,PLANET_ORIGINAL_PINS,
 PlanetVersionsSchema,PlanetOfferSchema,PlanetSessionSnapshotSchema,PLANET_SETUP_FLOW_VERSION,
 PLANET_TIMED_READING_SETUP_FLOW_VERSION,PLANET_ROLE_CARD_DURATION_MS,PLANET_ROLE_FILM_DURATION_MS,
 PLANET_READING_DURATION_MS,PLANET_BOARDING_DURATION_MS,PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION,
 PLANET_PRIVATE_FILM_ROLE_CARD_DURATION_MS,PLANET_PRIVATE_FILM_ROLE_FILM_DURATION_MS,
 CrewCharacterIdSchema,planetSupportsPhase,planetTimedReadingDurations} from '../../packages/contracts/dist/index.js';
const versions=p=>({...p,assetManifestVersion:'synthetic-phone-contract-art'});
const copy=v=>structuredClone(v);
function snapshot(count=7,flow=3,status='reading'){
 const pins=flow===4?{...PLANET_FOOD_TASK_PINS,assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION}:versions(PLANET_GAME_PINS);
 return {matchId:'phone-contract',roomCode:'ABC123',versions:pins,setupFlowVersion:flow,
  status,playerCount:count,isHost:false,selfSeatId:null,admission:{requestId:'display-admission',kind:'display',status:'admitted'},
  members:Array.from({length:count},(_,i)=>({seatId:`seat-${i+1}`,displayName:`Crew ${i+1}`,characterId:CrewCharacterIdSchema.options[i],controller:'bot',ready:true})),
  pendingAdmissions:[],setup:status==='reading'?{id:'reading',startedAt:1000,roleFilmStartsAt:flow===4?11000:21000,endsAt:31000}:{id:'boarding',startedAt:31000,endsAt:41000},privateRole:null,publicView:null,playerView:null,
  ...(flow===4?{foodPublicView:null,foodPlayerView:null}:{})};
}
test('phone candidate explicitly inherits frozen1.1 canonical rules without relabeling the authority or creation default',()=>{
 const record=JSON.parse(readFileSync(new URL('../../docs/backend/planet-phone-interface-compatibility-2026-11-10.json',import.meta.url)));
 const bytes=readFileSync(new URL('../../'+record.canonicalAuthority.path,import.meta.url));
 assert.deepEqual(record.candidatePins,PLANET_PHONE_OFFER_PINS);assert.equal(record.creationProfile,PLANET_PHONE_ENGINE_PROFILE);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),PLANET_GAME_PINS.rulesetHash);
 assert.equal(JSON.parse(bytes).engine_version,'planet-game-1.1.0');assert.equal(PLANET_GAME_PINS.engineVersion,'planet-game-1.1.0');
 assert.equal(PLANET_PHONE_OFFER_PINS.rulesetHash,PLANET_GAME_PINS.rulesetHash);
 assert.equal(PLANET_PHONE_OFFER_PINS.rulesetVersion,PLANET_GAME_PINS.rulesetVersion);
 assert.equal(PLANET_SETUP_FLOW_VERSION,2);assert.equal(PLANET_TIMED_READING_SETUP_FLOW_VERSION,3);
});
test('only exactly registered candidate and historical tuples parse; unknown and mixed canonical rules fail closed',()=>{
 const pins=[PLANET_ORIGINAL_PINS,PLANET_SYNC_PINS,PLANET_GAME_PINS,PLANET_PHONE_OFFER_PINS];
 for(const p of pins)assert.deepEqual(PlanetVersionsSchema.parse(versions(p)),versions(p));
 for(const p of [PLANET_ORIGINAL_PINS,PLANET_SYNC_PINS])for(const key of ['rulesetVersion','rulesetHash'])
  assert.equal(PlanetVersionsSchema.safeParse({...versions(PLANET_PHONE_OFFER_PINS),[key]:p[key]}).success,false);
 for(const engineVersion of ['planet-game-1.2.1','planet-game-99'])assert.equal(PlanetVersionsSchema.safeParse({...versions(PLANET_PHONE_OFFER_PINS),engineVersion}).success,false);
 for(const p of [PLANET_GAME_PINS,PLANET_PHONE_OFFER_PINS]){
  assert.equal(planetSupportsPhase(versions(p),'NAV_SETTING'),true);assert.equal(planetSupportsPhase(versions(p),'NAV_TIE'),false);
  assert.equal(planetSupportsPhase(versions(p),'BLACKHOLE_PRESENTATION'),true);
 }
});
test('declaration choices are a bounded private declaration-offer field and remain optional in the historical shape',()=>{
 const offer={type:'DECLARE_HACK_SIDE',targetSeatIds:[],slotIds:[],windowIds:[],promiseTargetSeatIds:[]};
 assert.deepEqual(PlanetOfferSchema.parse(offer),offer);
 for(const declaredSides of [['Blue'],['Red'],['Blue','Red','Alien']])assert.deepEqual(PlanetOfferSchema.parse({...offer,declaredSides}).declaredSides,declaredSides);
 for(const declaredSides of [[],['Blue','Blue'],['Unknown'],['Blue','Red','Alien','Blue']])assert.equal(PlanetOfferSchema.safeParse({...offer,declaredSides}).success,false);
 for(const type of ['PANEL_CODE','MOVE','REQUEST_HACK'])assert.equal(PlanetOfferSchema.safeParse({...offer,type,declaredSides:['Blue']}).success,false);
});
for(const count of [7,8,9]){
 test(`${count}: saved flow3 exposes exact20s card plus10s film and independent10s boarding`,()=>{
  assert.equal(PLANET_ROLE_CARD_DURATION_MS,20000);assert.equal(PLANET_ROLE_FILM_DURATION_MS,10000);assert.equal(PLANET_READING_DURATION_MS,30000);
  for(const status of ['reading','boarding'])assert.deepEqual(PlanetSessionSnapshotSchema.parse(snapshot(count,3,status)),snapshot(count,3,status));
  assert.deepEqual(PlanetSessionSnapshotSchema.parse(snapshot(count,2,'boarding')),snapshot(count,2,'boarding'));
  for(const patch of [{startedAt:undefined},{roleFilmStartsAt:undefined},{roleFilmStartsAt:20999},{endsAt:30999},{startedAt:-1},{roleFilmStartsAt:21000.5}]){
   const v=snapshot(count);Object.assign(v.setup,patch);assert.equal(PlanetSessionSnapshotSchema.safeParse(v).success,false);
  }
 });
 test(`${count}: new timing cannot contaminate saved absent/2 packets, other stages or denied audiences`,()=>{
  const legacy=snapshot(count,2);legacy.setup={id:'reading',endsAt:31000};assert.deepEqual(PlanetSessionSnapshotSchema.parse(legacy),legacy);
  delete legacy.setupFlowVersion;assert.deepEqual(PlanetSessionSnapshotSchema.parse(legacy),legacy);
  assert.equal(PlanetSessionSnapshotSchema.safeParse(snapshot(count,2)).success,false);
  for(const status of ['choosing','boarding','running'])assert.equal(PlanetSessionSnapshotSchema.safeParse({...snapshot(count),status}).success,false);
  for(const flow of [1,5])assert.equal(PlanetSessionSnapshotSchema.safeParse({...snapshot(count),setupFlowVersion:flow}).success,false);
  const denied={...snapshot(count),admission:{requestId:'not-admitted',kind:'display',status:'pending'},members:[],setup:null};
  assert.deepEqual(PlanetSessionSnapshotSchema.parse(denied),denied);
  assert.equal(PlanetSessionSnapshotSchema.safeParse({...denied,setup:snapshot(count).setup}).success,false);
  const bad=copy(snapshot(count));bad.members[0].characterId=null;assert.equal(PlanetSessionSnapshotSchema.safeParse(bad).success,false);
 });
}


test('timed reading helper resolves only the saved timed flows',()=>{
  assert.equal(PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION,4);
  assert.equal(PLANET_PRIVATE_FILM_ROLE_CARD_DURATION_MS,10_000);
  assert.equal(PLANET_PRIVATE_FILM_ROLE_FILM_DURATION_MS,20_000);
  assert.deepEqual(planetTimedReadingDurations(3),{cardMs:20_000,filmMs:10_000});
  assert.deepEqual(planetTimedReadingDurations(4),{cardMs:10_000,filmMs:20_000});
  for(const flow of [undefined,null,2,5,'4'])assert.equal(planetTimedReadingDurations(flow),null);
});

const privateFilmCharacters=['c9','c5','c2','c4','c8','c7','c1','c3','c6'];
const privateFilmContact=(index)=>({seatId:`seat-${index+1}`,characterId:privateFilmCharacters[index]});

function privateFilmSnapshot(count,role,contacts){
  const value=snapshot(count,4);
  value.selfSeatId='seat-1';
  value.admission={requestId:'player-admission',kind:'player',status:'admitted'};
  for(const [index,member] of value.members.entries()) member.characterId=privateFilmCharacters[index];
  value.members[0].controller='human';
  value.members[0].ready=false;
  value.privateRole={
    role,
    faction:role==='Alien'?'Alien':['Undercover','Hacker','Red Disabler'].includes(role)?'Red':'Blue',
    knowledge:{
      insiderSeatIds:role==='Insider'?contacts.map(contact=>contact.seatId):[],
      knownUndercoverSeatId:role==='Hacker'||role==='Red Disabler'?contacts[0]?.seatId??null:null,
      scanResults:[],
    },
  };
  value.privateRoleFilm={contacts};
  return value;
}

for(const count of [7,8,9]){
  test(`${count}: flow4 reuses exact setup fields with 10s card, 20s film and 10s boarding`,()=>{
    for(const status of ['reading','boarding']){
      const value=snapshot(count,4,status);
      assert.deepEqual(PlanetSessionSnapshotSchema.parse(value),value);
      if(status==='boarding')assert.equal(value.setup.endsAt-value.setup.startedAt,PLANET_BOARDING_DURATION_MS);
    }
    const original=snapshot(count,3);
    const successor=snapshot(count,4);
    assert.equal(PlanetSessionSnapshotSchema.safeParse({...successor,versions:{...successor.versions,assetManifestVersion:'design-0.9.0'}}).success,false);
    assert.equal(PlanetSessionSnapshotSchema.safeParse({...original,setupFlowVersion:4}).success,false);
    assert.equal(PlanetSessionSnapshotSchema.safeParse({...successor,setupFlowVersion:3}).success,false);
    for(const patch of [{startedAt:undefined},{roleFilmStartsAt:undefined},{roleFilmStartsAt:10999},{endsAt:30999}]){
      assert.equal(PlanetSessionSnapshotSchema.safeParse({...successor,setup:{...successor.setup,...patch}}).success,false);
    }
    const denied={...successor,admission:{requestId:'unapproved',kind:'player',status:'pending'},members:[],setup:null};
    assert.deepEqual(PlanetSessionSnapshotSchema.parse(denied),denied);
  });

  test(`${count}: flow4 validates the complete per-role contact shape and order`,()=>{
    const [second,third,fourth]=[1,2,3].map(privateFilmContact);
    const expected={
      Insider:[third,fourth,second],
      Undercover:count===7?[second]:[second,third],
      Hacker:count===9?[second,third]:[second],
      ...(count>7?{'Red Disabler':count===8?[second]:[second,third]}:{}),
      ...(count===9?{Engineer:[]}:{}),
      Doctor:[],Supplier:[],'Blue Disabler':[],Alien:[],
    };
    for(const [role,contacts] of Object.entries(expected)){
      const value=privateFilmSnapshot(count,role,contacts);
      assert.deepEqual(PlanetSessionSnapshotSchema.parse(value),value,role);
      const wrongCount=copy(value);
      wrongCount.privateRoleFilm.contacts=contacts.length?contacts.slice(1):[second];
      assert.equal(PlanetSessionSnapshotSchema.safeParse(wrongCount).success,false,role);
      if(contacts.length>1){
        const wrongOrder=copy(value);
        wrongOrder.privateRoleFilm.contacts.reverse();
        assert.equal(PlanetSessionSnapshotSchema.safeParse(wrongOrder).success,false,role);
      }
    }
  });
}

test('the flow4 private descriptor requires an admitted own human seat and exact public character bindings',()=>{
  const [second,third,fourth]=[1,2,3].map(privateFilmContact);
  const own=privateFilmSnapshot(7,'Insider',[third,fourth,second]);
  const ready=copy(own);
  ready.members[0].ready=true;
  assert.equal(PlanetSessionSnapshotSchema.safeParse(ready).success,false);
  delete ready.privateRoleFilm;
  assert.deepEqual(PlanetSessionSnapshotSchema.parse(ready),ready);
  const host=copy(own);
  Object.assign(host,{isHost:true,admission:null});
  assert.deepEqual(PlanetSessionSnapshotSchema.parse(host),host);
  const invalid=[
    value=>{ value.setupFlowVersion=3; value.setup.roleFilmStartsAt=21000; },
    value=>{ value.status='boarding'; value.setup={id:'boarding',startedAt:31000,endsAt:41000}; },
    value=>{ value.status='running'; value.setup=null; },
    value=>{ value.selfSeatId=null; },
    value=>{ value.members[0].controller='bot'; },
    value=>{ value.members[0].characterId=null; },
    value=>{ value.privateRole=null; },
    value=>{ value.admission.kind='display'; },
    value=>{ value.admission.status='pending'; },
    value=>{ value.privateRoleFilm.selfCharacterId='c1'; },
    value=>{ value.privateRoleFilm.contacts[0]=privateFilmContact(0); },
    value=>{ value.privateRoleFilm.contacts[0]=privateFilmContact(8); },
    value=>{ value.privateRole.knowledge.insiderSeatIds[0]='seat-7'; },
    value=>{ value.privateRoleFilm.contacts[0]=value.privateRoleFilm.contacts[1]; },
    value=>{ value.privateRoleFilm.contacts[0].characterId='c7'; },
    value=>{ value.privateRoleFilm.contacts[0].role='Undercover'; },
    value=>{ value.privateRoleFilm.role='Insider'; },
  ];
  for(const modify of invalid){
    const value=copy(own);
    modify(value);
    assert.equal(PlanetSessionSnapshotSchema.safeParse(value).success,false,modify.toString());
  }
});


test('the film roster cannot contradict the own card or introduce unavailable roles',()=>{
  const hacker=privateFilmSnapshot(8,'Hacker',[privateFilmContact(1)]);
  hacker.privateRole.knowledge.knownUndercoverSeatId='seat-3';
  assert.equal(PlanetSessionSnapshotSchema.safeParse(hacker).success,false);
  for(const [count,role] of [[7,'Red Disabler'],[7,'Engineer'],[8,'Engineer']])
    assert.equal(PlanetSessionSnapshotSchema.safeParse(privateFilmSnapshot(count,role,[])).success,false);
});
