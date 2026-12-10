import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS} from '@mothership/contracts';
import {FOOD_DEFAULTS,FOOD_NOTICE_DEFAULTS,nextFoodInput,nextFoodNoticeInput} from '../../../design/phone-ui/components/food/food-input.mjs';
import {foodNoticeInput,foodSurfaceInput,usesCanonicalFood} from '../hosted/planet/food-surface-input.mjs';

const versions={...PLANET_FOOD_TASK_PINS,assetManifestVersion:'design-0.10.3'};
const task={taskId:'task-1',winchSeatId:'seat-2',panelSeatId:'seat-1',selfControl:'PANEL',ownGesture:null};
const view={matchId:'match-1',seatId:'seat-1',round:2,phaseId:'food-phase',versions,viewRevision:3,step:null,
 stock:{doses:10},ownAvailability:{canAsk:false},partnerChoices:[],offers:[],invitation:null,requestClosures:[],participantTask:task,privateCursor:5,ownMeals:[]};
const ordinary={surface:'player',matchId:view.matchId,ownSeatId:view.seatId,round:view.round,panel:'board',promiseOfferCount:2,
 phase:{id:view.phaseId,kind:'PRE_TURN',remainingMs:456},activeSeatId:null,board:{seats:[{seatId:'seat-1',location:'Room B',slotId:'B2',health:'Healthy'}]},
 privateArea:{knowledge:{insiderSeatIds:['seat-2']}}};
const food={view,visible:true,fresh:true,canAsk:false,canAnswer:false,canWithdraw:false,canHold:false,canPanelRelease:false,canPanelLock:true,canKey:false,
 pendingCount:1,physicalHolding:false,needsContactOff:false,feedback:{commandId:'press-1',name:'RELEASE',status:'sending',recovered:false,receipt:null}};
const people=[{seatId:'seat-1',displayName:'Mira',characterId:'c8',role:'Hacker'},{seatId:'seat-2',displayName:'Leon',characterId:'c2'}];
const options={boardMode:'board',bars:{top:55,bottom:45},reducedMotion:true,showGameActions:true};
const input=(foodModel=food,matchModel=ordinary)=>nextFoodInput(FOOD_DEFAULTS,foodSurfaceInput(foodModel,matchModel,people,options));

test('only the exact new saved tuple selects canonical Food',()=>{
 assert.equal(usesCanonicalFood(versions),true);
 for(const release of ['design-0.9.0','design-0.10.0','design-0.10.1','design-0.10.2','design-0.10.4'])
  assert.equal(usesCanonicalFood({...versions,assetManifestVersion:release}),false);
 assert.equal(usesCanonicalFood({...versions,rulesetHash:'a'.repeat(64)}),false);
 assert.equal(usesCanonicalFood(null),false);
});

test('the Food surface gets the scoped task, public casting, current offers and actual receipt state',()=>{
 const next=input();
 assert.equal(next.status,'live');
 assert.deepEqual(next.view.participantTask,task);
 assert.notEqual(next.view.participantTask,view.participantTask);
 for(const key of ['phaseId','matchId','privateCursor','ownMeals'])assert.equal(Object.hasOwn(next.view,key),false);
 assert.deepEqual(next.people,[{seatId:'seat-1',name:'Mira',character:'c8'},{seatId:'seat-2',name:'Leon',character:'c2'}]);
 assert.deepEqual(next.board.seats,[{seatId:'seat-1',location:'Room B'}]);
 assert.deepEqual(next.viewer,{promiseOfferCount:2});
 assert.equal(next.can.panelLock,true);
 assert.equal(next.can.panelRelease,false);
 assert.equal(next.can.hold,false);
 assert.equal(next.sending.pendingCount,1);
 assert.deepEqual(next.sending.feedback,{key:'press-1',name:'RELEASE',status:'sending',recovered:false,request:null,closure:null});
 assert.deepEqual(next.navigation,{openPanel:'board',boardMode:'board',actions:'game'});
 assert.equal(foodSurfaceInput(food,ordinary,people,{...options,showGameActions:false}).navigation.actions,'tasks');
 assert.equal(next.reducedMotion,true);
});

test('a stale observation disables commands, and lost audience or phase clears the presentation',()=>{
 const stale=input({...food,fresh:false});
 assert.equal(stale.status,'stale');
 assert.ok(stale.view);
 for(const change of [{matchId:'another'},{ownSeatId:'seat-2'},{round:3},{phase:null},
  {phase:{...ordinary.phase,id:'superseding'}},{phase:{...ordinary.phase,kind:'ABORTED'}},{concealed:true},{dark:true},{surface:'display'}]){
  const concealed=input(food,{...ordinary,...change});
  assert.equal(concealed.status,'concealed');
  assert.equal(concealed.view,null);
  assert.deepEqual(concealed.people,[]);
  assert.deepEqual(concealed.can,FOOD_DEFAULTS.can);
  assert.deepEqual(concealed.sending,FOOD_DEFAULTS.sending);
 }
 assert.equal(input({...food,visible:false}).status,'concealed');
});

test('the public Food notice receives only the step label and stock',()=>{
 const model={surface:'display',connection:'live',food:{step:{kind:'ASKING',someoneAsking:true},stock:{doses:8}}};
 assert.deepEqual(nextFoodNoticeInput(FOOD_NOTICE_DEFAULTS,foodNoticeInput(model,55)),
  {status:'live',bars:{top:55},step:{kind:'ASKING'},stock:{doses:8}});
 const away={...model,food:{...model.food,step:{kind:'AWAY',awaySeatIds:['seat-1','seat-2'],returnsAt:123}}};
 assert.deepEqual(foodNoticeInput(away,55).step,{kind:'AWAY'});
 assert.deepEqual(foodNoticeInput({...away,concealed:true},55),{status:'concealed',bars:{top:55},step:null,stock:null});
});
