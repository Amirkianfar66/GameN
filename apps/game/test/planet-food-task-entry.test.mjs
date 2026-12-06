import assert from 'node:assert/strict';
import test from 'node:test';
import * as actions from '../../../design/phone-ui/components/actions/actions.mjs';
import {actionsHandlers,actionsPart,foodTaskTile,foodTaskViewReady,supportsFoodTaskTile} from '../hosted/planet/actions-input.mjs';

const food = {stock:{doses:2},step:{kind:'AWAY',awaySeatIds:['seat-2','seat-3']}};
const base = {
 surface:'player',ownSeatId:'seat-1',activeSeatId:'seat-4',panel:'actions',connection:'live',
 matchId:'review-room',round:3,phase:{id:'ordinary-turn',trusted:true,expired:false},food,
 privateArea:{actionContext:{role:'Supplier'},offers:[{type:'SUPPLY'}]},
};
const frame = {kind:'actions'};
const taskFor = model => foodTaskTile(model,true,true);

test('the Food Task navigation is available out of turn and independent of Supply',()=>{
 const foodTask = taskFor(base);
 const {input} = actionsPart(base,{frame,foodTask});
 if (supportsFoodTaskTile) {
  assert.deepEqual(input.foodTask,{enabled:true,reason:null});
  const tile = actions.foodTaskTile(input.foodTask);
  assert.equal(tile.intent,'food-task');
  assert.equal(tile.name,'Food Task');
  assert.equal(tile.state,'available');
 } else assert.equal(input.foodTask,undefined);
 assert.equal(input.turn,'other');
 assert.equal(input.tiles.filter(tile=>tile.type==='SUPPLY').length,1);
 const withoutFood = actionsPart(base,{frame}).input;
 const updated = actions.nextActionsInput(actions.checkActions(input),withoutFood);
 assert.equal(updated.foodTask,supportsFoodTaskTile?null:undefined);
 assert.deepEqual(base.food.step.awaySeatIds,['seat-2','seat-3']);
 const calls = [];
 const handlers = actionsHandlers({model:()=>base,begin:type=>calls.push(type),openFoodTask:()=>calls.push('open'),foodTaskFor:taskFor});
 handlers.onTile('SUPPLY');
 handlers.onFoodTask();
 assert.deepEqual(calls,['SUPPLY','open']);
});

test('a late Food tile tap cannot open over a different panel, concealment, or a pending original',()=>{
 let model = base,opened = 0;
 const handlers = actionsHandlers({model:()=>model,openFoodTask:()=>opened++,foodTaskFor:taskFor});
 for (const change of [
  {panel:'panels'},{concealed:true},{surface:'display'},{ownSeatId:null},{food:undefined},
  {connection:'stale'},{phase:{trusted:true,expired:true}},{phase:{trusted:false,expired:false}},
  {dark:true},{action:{step:'sending'}},{recovery:{status:'unknown'}},{result:{reason:'ARRIVAL'}},
 ]) {
  model = {...base,...change};
  handlers.onFoodTask();
 }
 assert.equal(opened,0);
 assert.equal(foodTaskTile(base,false,false),null);
 assert.equal(taskFor({...base,surface:'display'}),null);
 assert.equal(taskFor({...base,recovery:{status:'unknown'}}).enabled,false);
 model = base;
 handlers.onFoodTask();
 assert.equal(opened,1);
});

test('the tile and its callback wait for the same current own-seat Food view',()=>{
 let model = base,scoped = {visible:true,fresh:true,view:null},opened = 0;
 const foodTaskFor = current => foodTaskTile(current,true,foodTaskViewReady(current,scoped));
 const handlers = actionsHandlers({model:()=>model,openFoodTask:()=>opened++,foodTaskFor});
 const enabled = () => {
  const offered = foodTaskFor(model);
  const {input} = actionsPart(model,{frame,foodTask:offered});
  assert.deepEqual(input.foodTask,supportsFoodTaskTile ? offered : undefined);
  return offered.enabled;
 };
 assert.equal(enabled(),false);
 handlers.onFoodTask();

 const view = {matchId:model.matchId,seatId:model.ownSeatId,phaseId:model.phase.id,round:model.round,participantTask:null};
 scoped = {...scoped,view};
 assert.equal(enabled(),true);
 handlers.onFoodTask();
 assert.equal(opened,1);

 model = {...model,phase:{...model.phase,id:'new-turn'}};
 assert.equal(enabled(),false);
 handlers.onFoodTask();
 scoped = {...scoped,view:{...view,phaseId:model.phase.id}};
 assert.equal(enabled(),true);
 handlers.onFoodTask();
 assert.equal(opened,2);

 for (const change of [{fresh:false},{visible:false},{view:{...view,phaseId:model.phase.id,seatId:'seat-3'}},
  {view:{...view,phaseId:model.phase.id,participantTask:{}}}]) {
  const prior = scoped;
  scoped = {...scoped,...change};
  assert.equal(enabled(),false);
  handlers.onFoodTask();
  scoped = prior;
 }
 assert.equal(opened,2);
});
