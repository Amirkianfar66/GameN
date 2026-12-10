import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFoodTiming} from '../hosted/planet/food-timing.mjs';
import {observeFoodSurfaceTiming} from '../hosted/planet/food-surface-timing.mjs';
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
 assert.equal(report.trials[0].frameSurface,'legacy-svg');
 assert.equal(report.trials[0].inputToReleaseUsableMs,500);
 assert.ok(!JSON.stringify(p.marks()).includes('private-'));
 assert.equal(summarizeFoodTiming(w.marks(),[]).missing,1);
});

test('a change of renderer, crate generation or framing requires a new resting sample',()=>{
 const p=operator('PANEL'),intake={...p.task,crate:{...p.task.crate,generation:1}};
 const point={y:200,width:390,height:744,below:.14};
 const moving=crate=>({...intake,revision:3,crate:{...intake.crate,state:'LIFTING',...crate},events:{events:[{kind:'LIFTED',crateId:'private-crate',at:1020,cursor:4}]}});
 for(const change of [{source:'food-room3d'},{below:.20},{generation:2}]){
  p.timing.view(null);p.timing.view(intake);
  p.timing.panelFrame(intake,{source:'food-svg',crate:point,control:null});
  const lift=moving(change.generation?{generation:change.generation}:{});p.timing.view(lift);
  p.timing.panelFrame(lift,{source:change.source??'food-svg',crate:{...point,y:195,below:change.below??point.below},control:null});
 }
 assert.equal(p.marks().filter(m=>m.stage==='partner-moving-frame').length,0);
 p.timing.view(null);p.timing.view(intake);
 p.timing.panelFrame(intake,{source:'food-room3d',crate:point,control:null});
 const lift=moving({});p.timing.view(lift);
 p.timing.panelFrame(lift,{source:'food-room3d',crate:{...point,y:198.9},control:'release'});
 const snapshots=p.marks().filter(m=>['partner-moving-frame','panel-usable'].includes(m.stage));
 assert.deepEqual(snapshots.map(m=>[m.stage,m.source]),[['partner-moving-frame','food-room3d'],['panel-usable','food-room3d']]);
});

test('the 3D surface never samples the underneath SVG and a covered control is not usable',()=>{
 const box={left:0,top:0,width:390,height:744},target={closest:()=>null},surface={contains:node=>node===target};
 const canvas={closest:selector=>selector==='.fs-screen'?surface:null,getBoundingClientRect:()=>box};
 const button={dataset:{act:'release'},closest:()=>null,getBoundingClientRect:()=>box,contains:node=>node===target};
 const frame={hasAttribute:key=>key==='data-room3d',querySelector(selector){
  if(selector==='.fs-room-live')return canvas;
  assert.equal(selector,'#food-panel-main');return button;
 }};
 let next=null,hit=null;
 const document={visibilityState:'visible',elementFromPoint:()=>hit,defaultView:{requestAnimationFrame(callback){next=callback;return 1;},cancelAnimationFrame(){next=null;}}};
 const {task}=operator('PANEL'),recorded=[];
 const timing={needsCrateFrame:()=>true,panelFrame:(_task,frame)=>recorded.push(frame),clearFrame(){}};
 const observer=observeFoodSurfaceTiming({ownerDocument:document,querySelector:()=>frame},timing,
  ()=>({view:{participantTask:task},visible:true,fresh:true,canPanelRelease:true}));
 observer.setActive(true);next();
 assert.deepEqual(recorded[0],{source:'food-room3d',crate:null,control:null});
 let canPaint=false;
 const projected=observer.trackRoom({update(){},render(){return canPaint;},dispose(){},crateFrame:()=>({x:100,y:150,width:390,height:744,below:.14})},canvas);
 projected.update(task,1000);assert.equal(projected.render(box),false);next();assert.equal(recorded.at(-1).crate,null);
 canPaint=true;assert.equal(projected.render(box),true);
 hit=target;
 next();assert.deepEqual(recorded.at(-1),{source:'food-room3d',crate:{y:150,width:390,height:744,below:.14},control:'release'});
 projected.dispose();observer.dispose();assert.equal(next,null);
});
