import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFoodTiming} from '../hosted/planet/food-timing.mjs';
import {summarizeFoodTiming} from '../dev/phone/food-partner-timing.mjs';

function operator(control,enabled=true) {
 const marks=new Map();let now=1000;
 const win={location:{search:enabled?'?foodTiming=1':''},document:{visibilityState:'visible'},performance:{
  clearMarks:name=>marks.delete(name),mark:(name,{detail})=>marks.set(name,{...detail,localMs:now}),
 }};
 const timing=createFoodTiming(win,()=>({status:'synced',serverNowMs:now,uncertaintyMs:7}));
 const task={startedAt:1,taskId:'private-task',revision:2,selfControl:control,
  panel:{blade:{changedAt:1}},crate:{id:'private-crate',state:'INTAKE'},events:{events:[]}};
 timing?.view(task);
 return {timing,task,set:at=>{now=at;},marks:()=>[...marks.values()]};
}

test('trace pairs an actual lift and a visible moving frame, separately from panel readiness',async()=>{
 assert.equal(operator('PANEL',false).timing,null);
 const w=operator('WINCH'),p=operator('PANEL');
 let y=200;
 const box={width:100,height:100,top:0};
 const piece={getBoundingClientRect:()=>({...box,top:y}),ownerSVGElement:{getBoundingClientRect:()=>box}};
 const button={dataset:{act:'release'},getAttribute:()=>null};
 const nodes={art:{querySelector:()=>piece},controls:{inert:false},buttons:new Map()};
 p.timing.frame(p.task,nodes);
 const wire=w.timing.transport({command:async()=>({receipt:{status:'accepted',receivedAt:1050}})});
 await w.timing.intent('HOLD_DOWN',()=>wire.command({command:{type:'TASK_PRESS',input:{kind:'HOLD',edge:'DOWN'}}}));
 const moving={...p.task,revision:3,crate:{...p.task.crate,state:'LIFTING'},events:{events:[{kind:'LIFTED',crateId:'private-crate',at:1050,cursor:4}]}};
 p.set(1100);p.timing.view(moving);p.timing.frame(moving,nodes);
 y-=0.5;p.set(1116);p.timing.frame(moving,nodes);
 y-=0.7;p.set(1132);p.timing.frame(moving,nodes);
 nodes.buttons.set('food-panel-main',button);p.set(1500);p.timing.frame(moving,nodes);
 const report=summarizeFoodTiming(w.marks(),p.marks());
 assert.equal(report.paired,1);assert.equal(report.trials[0].inputToPartnerFrameMs,132);
 assert.equal(report.trials[0].clockUncertaintyMs,14);assert.equal(report.trials[0].viewToMovingFrameMs,32);
 assert.equal(report.trials[0].inputToReleaseUsableMs,500);
 assert.ok(!JSON.stringify(p.marks()).includes('private-'));
 assert.equal(summarizeFoodTiming(w.marks(),[]).missing,1);
});
