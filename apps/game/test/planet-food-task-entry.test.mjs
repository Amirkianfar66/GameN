import assert from 'node:assert/strict';
import test from 'node:test';
import {actionsHandlers,actionsPart,foodTaskTile} from '../hosted/planet/actions-input.mjs';

const food = {stock:{doses:2},step:{kind:'AWAY',awaySeatIds:['seat-2','seat-3']}};
const base = {
 surface:'player',ownSeatId:'seat-1',activeSeatId:'seat-4',panel:'actions',connection:'live',
 round:3,phase:{trusted:true,expired:false},food,privateArea:{actionContext:{role:'Supplier'},offers:[{type:'SUPPLY'}]},
};
const frame = {kind:'actions'};

test('the Food Task navigation is available out of turn and independent of Supply',()=>{
 const foodTask = foodTaskTile(base,true);
 const {input} = actionsPart(base,{frame,foodTask});
 assert.deepEqual(input.foodTask,{enabled:true,reason:null});
 assert.equal(input.turn,'other');
 assert.equal(input.tiles.filter(tile=>tile.type==='SUPPLY').length,1);
 assert.equal(Object.hasOwn(actionsPart(base,{frame}).input,'foodTask'),false);
 assert.deepEqual(base.food.step.awaySeatIds,['seat-2','seat-3']);
 const calls = [];
 const handlers = actionsHandlers({model:()=>base,begin:type=>calls.push(type),openFoodTask:()=>calls.push('open')});
 handlers.onTile('SUPPLY');
 handlers.onFoodTask();
 assert.deepEqual(calls,['SUPPLY','open']);
});

test('a late Food tile tap cannot open over a different panel, concealment, or a pending original',()=>{
 let model = base,opened = 0;
 const handlers = actionsHandlers({model:()=>model,openFoodTask:()=>opened++});
 for (const change of [
  {panel:'panels'},{concealed:true},{surface:'display'},{ownSeatId:null},{food:undefined},
  {connection:'stale'},{phase:{trusted:true,expired:true}},{phase:{trusted:false,expired:false}},
  {dark:true},{action:{step:'sending'}},{recovery:{status:'unknown'}},{result:{reason:'ARRIVAL'}},
 ]) {
  model = {...base,...change};
  handlers.onFoodTask();
 }
 assert.equal(opened,0);
 assert.equal(foodTaskTile(base,false),null);
 assert.equal(foodTaskTile({...base,surface:'display'},true),null);
 assert.equal(foodTaskTile({...base,recovery:{status:'unknown'}},true).enabled,false);
 model = base;
 handlers.onFoodTask();
 assert.equal(opened,1);
});
