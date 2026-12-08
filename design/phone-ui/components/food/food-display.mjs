// #231's participant words/instruments from an authorized Food view. Geometry
// guides describe the picture; only controller offers enable a command.
import {FOOD_TASK_PARAMETERS as P} from '@mothership/contracts';
import {foodPanelAt,foodCrateAt} from '@mothership/presentation';

const say=(tone,icon,text)=>({tone,icon,text});
export function foodDisplay(model,now,{reduced=false,names=()=>''}={}) {
 const task=model.view?.participantTask;if(!task)return null;
 const role=task.selfControl==='WINCH'?'winch':'panel',partnerRole=role==='winch'?'panel':'winch';
 const own=task.people.find(p=>p.seatId===model.view.seatId),partner=task.people.find(p=>p.seatId!==model.view.seatId);
 const p=foodPanelAt(task.panel,now,reduced),physical=foodCrateAt(task,now,reduced),c=task.crate;
 const target=c.state==='FALLING'?c.motion?.toHeight:null;
 const state=c.state==='LANDED'||target===.36?'landed':c.state==='SENT'?'sent':c.state==='INTAKE'||target===0?'intake':'hanging';
 const settled=c.motion===null||now>=c.motion.endsAt;
 const phase=task.stage==='BRIEFING'?'briefing':task.stage==='ENDED'?'ended':'running';
 // No warnings on either phone (the owner, 7 December 2026): nothing works out where a let-go would land or whether a
 // press is dangerous, and the engine's warning window (task.panel.warning) is not read. A kill can be a real mistake.
 const ahead=foodPanelAt(task.panel,now+P.warningMs);
 const warnings=[];
 const recent=task.events.events.filter(e=>e.at<=now&&now-e.at<1500);
 const v={task,role,partnerRole,partnerName:names(partner?.seatId),partnerSeatId:partner?.seatId,phase,
  you:own?.alive?'alive':'down',partner:!partner?.alive?'down':partner.online?'alive':'offline',offline:!model.fresh||!own?.online,
  secondsLeft:Math.max(0,Math.ceil((task.deadlineAt-now)/1000)),briefingLeft:Math.max(0,Math.ceil((task.runningAt-now)/1000)),
  panel:{...p,locked:task.panel.locked},crate:{...c,state,holder:c.holder==='WINCH'?'winch':c.holder==='BRAKE'?'brake':null,x:physical.x,settled,pending:role==='winch'&&state==='intake'&&!!task.ownGesture?.pendingIntent},
  keys:{you:!!own?.keyTurned,partner:!!partner?.keyTurned},broken:task.broken.length,warnings,goal:state==='intake'?0:5,recent,
  guide:{cut:false,drop:false,zone:null,steady:false,fall:null,leaving:!p.locked&&ahead.stop!==p.stop},buttons:[]};
 const enabled=phase==='running'&&model.fresh&&own?.alive&&own.online;
 const key=()=>({act:'key',label:own?.keyTurned?'Key turned':'Turn key',enabled:enabled&&model.canKey,next:enabled&&model.canKey,turned:!!own?.keyTurned});
 if(role==='panel'){
  const act=task.panel.locked?'release':'lock',available=act==='release'?model.canPanelRelease:model.canPanelLock;
  const next=state!=='landed'&&(state==='intake'?act==='release'||p.stop===0:act==='release'?p.stop!==5:p.stop===5&&!v.guide.leaving);
  const button={act,label:task.panel.locked?'RELEASE':'LOCK',enabled:enabled&&available,hazard:false,next:available&&next,stop:p.stop,leaving:act==='lock'&&v.guide.leaving};
  v.buttons=state==='landed'?[key(),button]:[button];
 }else if(state==='landed')v.buttons=[key()];
 else v.buttons=[{act:'hold',label:enabled&&c.holder==='WINCH'?'Holding':'Hold',enabled:enabled&&(model.canHold||model.physicalHolding||model.needsContactOff),
  holding:enabled&&c.holder==='WINCH',pending:enabled&&v.crate.pending,hazard:false,next:enabled&&!v.crate.pending&&c.holder!=='WINCH'&&(state==='intake'?p.locked&&p.stop===0&&settled:true),zone:null,fall:null}];
 v.hint=foodHint(v);return v;
}
export function foodControlSub(b,v,{sending=false}={}) {
 const partner=v.partnerName;
 if(sending)return 'Sending…';
 if(v.phase==='briefing')return 'After the briefing';
 if(v.phase==='ended')return 'The Task is over';
 if(v.you==='down')return 'You are out';
 if(!b.enabled&&v.offline)return 'Reconnecting…';
 if(b.act==='key')return b.turned?'Waiting for the other key':'Sends the crate down';
 if(b.act==='release'){
  if(b.enabled)return 'Starts the panel clicking';
  if(v.crate.state==='hanging')return 'Wait: the crate is rising';
  return v.crate.settled?`${partner} lifts it first`:'Wait: a new crate';
 }
 if(b.act==='lock'){
  if(b.stop===v.goal)return b.leaving?`Leaving ${v.goal+1}`:v.goal===0?'At 1: the hatch':'At 6: the platform';
  return b.stop===4?'At 5: over you':`At ${b.stop+1}`;
 }
 const home=v.panel.locked&&v.panel.stop===0;
 if(b.pending)return home?'Waiting for the crate':'Waiting for the hook';
 if(!b.enabled)return 'Wait: a new crate';
 if(!b.holding&&v.crate.state==='intake'&&!home)return 'Lifts when the hook stops at 1';
 if(!b.holding&&v.crate.state==='intake'&&!v.crate.settled)return 'Lifts when the crate is in';
 if(!b.holding)return v.crate.state==='hanging'?'Hold to take it back':'Press and hold to lift';
 if(!v.crate.settled)return 'Lifting: keep holding';
 return '';
}
function foodHint(v){
 const partner=v.partnerName,c=v.crate,p=v.panel,recent=v.recent;
 if(v.phase==='briefing')return say('quiet','timer',`The controls work in ${v.briefingLeft} s.`);
 if(v.phase==='ended')return say('quiet','info','The Task is over.');
 if(v.you==='down')return say('quiet','eliminated','You are out.');
 const stopped=recent.find(e=>e.kind==='STOPPED');
 if(stopped)return say('quiet','block',stopped.mechanism==='CUT'?"Stopped: the cab's buffer held.":'Stopped: the winch brake held.');
 if(v.partner==='offline')return say('quiet','offline',`${partner} is offline. The Task goes on.`);
 if(c.state==='landed'){
  if(v.keys.you)return say('quiet','key',`Key turned. Waiting for ${partner}.`);
  return v.partner==='down'?say('next','key',`${partner} is out. Turn your key alone.`):say('next','key','Landed. Turn your key.');
 }
 const broke=recent.some(e=>e.kind==='BROKEN'),back=recent.some(e=>e.kind==='RETURNED_TO_INTAKE'),home=p.locked&&p.stop===0;
 if(v.role==='panel'){
  if(c.state==='intake'){
   if(!c.settled)return say('quiet','hourglass',broke?'It broke. A new crate comes up.':'Wait: a new crate.');
   if(home)return say('quiet','hourglass',back?`Back in the hatch. ${partner} holds again.`:`Wait: ${partner} lifts the crate.`);
   if(!p.locked)return say('next','lock','Lock it over the hatch, at 1.');
   return say('next','release',broke?'Broken. Fetch a new one at 1.':'Release: fetch the crate at 1.');
  }
  if(c.holder!=='winch')return say('quiet','hourglass',`Wait: ${partner} takes it back.`);
  if(!c.settled)return say('quiet','hourglass','Wait: the crate is rising.');
  if(!p.locked)return say('next','lock','Lock it over the platform, at 6.');
  if(p.stop===5)return say('quiet','hourglass',`Locked. ${partner} lets go over it.`);
  if(p.stop===0)return say('next','release','Release the panel.');
  return say('next','release',`Locked at ${p.stop+1}. Release and try again.`);
 }
 if(c.state==='intake'){
  if(c.pending)return say('quiet','hourglass',home?'Keep holding till the crate is in.':'Keep holding till the hook comes.');
  if(!c.settled)return say('quiet','hourglass',broke?'It broke. A new crate comes up.':'Back in the hatch.');
  if(home)return say('next','move',broke?'Hold to lift the new crate.':back?'Hold again to lift it.':'Press and hold to lift it.');
  return say('quiet','hourglass',broke?`Broken. ${partner} fetches a new one.`:`Wait: ${partner} brings the hook.`);
 }
 if(c.holder!=='winch')return say('next','move','Hold again to take it back.');
 if(!c.settled)return say('quiet','hourglass','Lifting… keep holding.');
 if(p.locked&&p.stop===5)return say('quiet','move','Let go over the platform.');
 return say('quiet','hourglass',`Keep holding. ${partner} moves it.`);
}
