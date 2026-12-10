import {createFoodHoldInput} from '@mothership/game';
import {mountFood,mountFoodNotice} from '../../../../design/phone-ui/components/food/food.mjs';
import {foodNoticeInput,foodSurfaceInput,scopedFoodView} from './food-surface-input.mjs';
import {observeFoodSurfaceTiming} from './food-surface-timing.mjs';

export function mountCanonicalFood(root,controller,{game,identities,assets,preferences,renderer,readClock,timing,musicControl,showGameActions}) {
 const document=root.ownerDocument,win=document.defaultView;
 const frames=timing?observeFoodSurfaceTiming(root,timing,()=>controller.getModel()):null;
 const intent=(name,run)=>timing?timing.intent(name,run):run();
 const hold=createFoodHoldInput({down:()=>intent('HOLD_DOWN',()=>controller.holdDown()),up:()=>intent('HOLD_UP',()=>controller.holdUp()),
  held:()=>{const food=controller.getModel();return food.physicalHolding||food.needsContactOff;}});
 let disposed=false,updating=false,ownershipQueued=false,active=false,exclusive=false,top=null,bottom=null;
 const last=new Map();
 const activeTask=()=>{
  const food=controller.getModel(),task=scopedFoodView(food,game.getModel())?.participantTask;
  return task&&food.fresh&&food.clock.status==='synced'&&food.clock.serverNowMs<task.returnsAt?task.taskId:null;
 };
 const room3d=async options=>{
  const taskId=activeTask();
  const current=()=>!disposed&&options.canvas.isConnected&&document.visibilityState==='visible'&&win.navigator.onLine!==false&&activeTask()===taskId;
  if(!taskId||!current()||!/^c[1-9]$/.test(options.characters.winch)||!/^c[1-9]$/.test(options.characters.panel))return null;
  const {createFoodRoom3d}=await import('../../../../design/phone-ui/components/food-room3d/food-room3d.mjs');
  if(!current())return null;
  const room=await createFoodRoom3d(options);
  if(current())return frames?frames.trackRoom(room,options.canvas):room;
  room.dispose();
  return null;
 };
 function ownership() {
  if(disposed||ownershipQueued)return;
  ownershipQueued=true;
  win.queueMicrotask(()=>{
   ownershipQueued=false;
   if(!disposed)renderer.foodSurface({active,exclusive,top,bottom});
  });
 }
 const mount=mountFood(root,{status:'concealed',assets,room3d,slot:musicControl??null,
  clock:{now(){const reading=readClock();return reading.status==='synced'?reading.serverNowMs:null;}}},{
  onHold(contact){if(contact.assistive)hold.assistiveClick();else if(contact.key)hold.keyDown(contact.key,contact.repeat);else hold.pointerDown(contact.pointerId);},
  onLetGo(contact){if(contact.key)hold.keyUp(contact.key);else hold.pointerUp(contact.pointerId);},
  onReleaseAll:hold.releaseAll,
  onPress:action=>intent(action,()=>controller.press(action)),
  onAsk:seatId=>controller.ask(seatId),onAnswer:answer=>controller.answer(answer),onWithdraw:()=>controller.withdraw(),
  onNavigate:next=>renderer.navigate(next),
  onSurface(next){({active,exclusive}=next);frames?.setActive(active&&exclusive);ownership();},onBars(next){({top,bottom}=next);ownership();},
 });
 function refresh() {
  if(disposed)return;
  if(updating){win.queueMicrotask(refresh);return;}
  const options={boardMode:renderer.view,bars:renderer.bars(),reducedMotion:!!preferences().reduced,showGameActions};
  const input=foodSurfaceInput(controller.getModel(),game.getModel(),identities(),options),changes={};
  // Match and seat are fixed for this mount. The controller rejects conflicting bodies at the same Food revision.
  for(const [key,value] of Object.entries(input)){
   const stamp=key==='view'?value?.viewRevision??null:JSON.stringify(value);
   if(last.get(key)!==stamp){last.set(key,stamp);changes[key]=value;}
  }
  if(!Object.keys(changes).length)return;
  updating=true;
  try {mount.update(changes);} finally {updating=false;}
 }
 const relayout=()=>{refresh();mount.relayout();};
 const stopFood=controller.subscribe(refresh),stopGame=game.subscribe(refresh);
 document.addEventListener('mothership:preferences-change',relayout);
 document.fonts?.addEventListener('loadingdone',relayout);
 return {refresh,openTasks:()=>mount.openTasks(),release:hold.releaseAll,dispose(){
  if(disposed)return;
  disposed=true;stopFood();stopGame();hold.dispose();mount.dispose();frames?.dispose();
  renderer.foodSurface({active:false,exclusive:false,top:null,bottom:null});
  document.removeEventListener('mothership:preferences-change',relayout);
  document.fonts?.removeEventListener('loadingdone',relayout);
 }};
}

export function mountCanonicalFoodNotice(root,game) {
 const notice=mountFoodNotice(root);
 const stop=game.subscribe(model=>{
  const top=root.parentElement?.querySelector('.planet-header')?.getBoundingClientRect().height??0;
  notice.update(foodNoticeInput(model,top));
 });
 return {dispose(){stop();notice.dispose();}};
}
