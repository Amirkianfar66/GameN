import {createFoodTaskController,readPlanetView,readPlanetFood} from '@mothership/game';
import {foodPackageCount,foodPackagesText} from '@mothership/presentation';
import {mountFoodRenderer} from './food-render.mjs';
import {createFoodUi} from './food-ui.mjs';
import {createFoodTiming} from './food-timing.mjs';
import {foodTaskViewReady,supportsFoodTaskTile} from './actions-input.mjs';
import {usesCanonicalFood} from './food-surface-input.mjs';
import {mountCanonicalFood,mountCanonicalFoodNotice} from './food-surface.mjs';

/** Bind both Food surfaces to the existing session feed, never a second poller. */
export function mountFoodApp(root,{session,game,transport,binding,versions,ports,recovery,assets,preferences,renderer,musicControl}){
 const readClock=()=>transport.readClock?.()??{status:'unsynced'};
 const timing=createFoodTiming(root.ownerDocument.defaultView,readClock),wire=session.foodTransport();
 const controller=createFoodTaskController(timing?timing.transport(wire):wire,{...ports,recovery},{binding,readClock});
 let identities=transport.identities?.()??[],view=null,disposed=false;
 const foodRoot=root.ownerDocument.createElement('div');root.append(foodRoot);
 const canOpenTasks=ordinary=>!!view&&foodTaskViewReady(ordinary,controller.getModel());
 view=usesCanonicalFood(versions)
  ?mountCanonicalFood(foodRoot,controller,{game,identities:()=>identities,assets,preferences,renderer,readClock,timing,musicControl,showGameActions:supportsFoodTaskTile})
  :mountFoodRenderer(foodRoot,controller,{identities:()=>identities,ordinary:()=>game.getModel(),assets,preferences,musicControl,timing,showGameActions:supportsFoodTaskTile,
   navigate:next=>renderer.navigate(next),settings:()=>renderer.navigate('settings'),surface:next=>renderer.foodSurface(next),boardMode:()=>renderer.view,bars:()=>renderer.bars()});
 const stopEntry=supportsFoodTaskTile?controller.subscribe(()=>renderer.foodTaskChanged?.()):null;
 const stop=transport.listen({matchId:binding.matchId,seatId:binding.seatId},{snapshot:s=>{
  const ordinary=readPlanetView(s.value,binding.matchId,binding.seatId),food=ordinary&&readPlanetFood(s,ordinary,binding.seatId);
  if(!ordinary||!food?.playerView){timing?.view(null);controller.disconnect('authorization');return;}
  identities=transport.identities?.()??identities;
  timing?.view(s.fresh?food.playerView.participantTask:null);
  if(controller.observe(food.playerView,{matchId:ordinary.matchId,versions:food.playerView.versions,phaseId:ordinary.phase.id,round:ordinary.round,serverNowMs:food.serverTimeMs},s.fresh)){
   if(controller.getModel().canCheck)void controller.checkReceipts();
  }
 },error:kind=>{timing?.view(null);controller.disconnect(kind??'network');}});
 return {controller,recovery,setVisible(value){if(!value){view?.release();timing?.view(null);}controller.setVisible(value);},
  canOpenTasks,
  openTasks(){view?.openTasks();},refresh(){view?.refresh();},
  detach(){view?.dispose();view=null;foodRoot.remove();},
  dispose(){if(disposed)return;disposed=true;stopEntry?.();view?.dispose();view=null;stop();controller.dispose();foodRoot.remove();}};
}

/** A display receives only neutral Food facts. No own-seat controller or cards. */
export function mountFoodPublic(root,game,versions){
 if(usesCanonicalFood(versions))return mountCanonicalFoodNotice(root,game);
 const document=root.ownerDocument,ui=createFoodUi(document),frame=ui.h('div.planet-food.ph');root.classList.add('planet-food-host');root.append(frame);
 let previous=null,doses=null;
 const stop=game.subscribe(model=>{
  if(!model.food||model.concealed||model.connection!=='live'){frame.hidden=true;return;}
  frame.hidden=false;const f=model.food,delta=doses===null?0:f.stock.doses-doses;doses=f.stock.doses;
  if(delta>0)previous=`Food stock: ${foodPackagesText(doses)} (+${foodPackageCount(delta)})`;
  else if(delta<0)previous=null;
  const top=root.parentElement?.querySelector('.planet-header')?.getBoundingClientRect().height??0;
  const node=f.step?.kind==='AWAY'?ui.banner({icon:'supply',title:'Two players are away on the Food Supply Task',sub:'The board shows who. They come back when its time is up; the Task shows on their phones only.'})
   :previous?ui.toast(previous,'supply'):null;
  frame.replaceChildren(...(node?[ui.h('div.fs-banner',{style:{top:`${top+44}px`}},node)]:[]));
 });
 return {dispose(){stop();frame.remove();}};
}
