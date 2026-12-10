import {resolvePlanetReleaseCapabilities} from '@mothership/contracts';
import {FOOD_CLOSURE_KEYS,FOOD_VERSION,FOOD_VIEW_KEYS} from '../../../../design/phone-ui/components/food/food-input.mjs';

export function usesCanonicalFood(versions) {
 return resolvePlanetReleaseCapabilities(versions)?.foodSurface===FOOD_VERSION;
}

const pick=(value,keys)=>Object.fromEntries(keys.map(key=>[key,value[key]]));

export function scopedFoodView(food, ordinary) {
 const view=food.view;
 if(!food.visible||!view||ordinary.concealed||ordinary.dark||ordinary.result||ordinary.surface!=='player' ||
    view.matchId!==ordinary.matchId||view.seatId!==ordinary.ownSeatId||view.round!==ordinary.round||view.phaseId!==ordinary.phase?.id ||
    ['FINISHED','ABORTED'].includes(ordinary.phase.kind))return null;
 return view;
}

function displayFeedback(feedback) {
 if(!feedback)return null;
 const {commandId:key,name,status,recovered,receipt}=feedback;
 return {key,name,status,recovered,
  request:receipt?.status==='accepted'&&receipt.result.kind==='REQUEST'?pick(receipt.result,['requestId','state']):null,
  closure:receipt?.status==='rejected'&&receipt.requestClosure?pick(receipt.requestClosure,FOOD_CLOSURE_KEYS):null};
}

/** Adapt the validated own-seat view. Ordinary board and cast inputs carry public details only. */
export function foodSurfaceInput(food,ordinary,identities,{boardMode,bars,reducedMotion,showGameActions=false}) {
 const view=scopedFoodView(food,ordinary);
 if(!view)return {status:'concealed',view:null,people:[],board:{},viewer:{},sending:{},can:{}};
 const {phase}=ordinary;
 return {
  status:food.fresh?'live':'stale',view:pick(view,FOOD_VIEW_KEYS),
  people:identities.map(({seatId,displayName,characterId})=>({seatId,name:displayName,character:characterId})),
  board:{seats:ordinary.board?.seats.map(({seatId,location})=>({seatId,location}))??[],activeSeatId:ordinary.activeSeatId,
   phase:{kind:phase.kind,remainingMs:view.participantTask?null:phase.remainingMs}},
  viewer:{promiseOfferCount:ordinary.promiseOfferCount},
  can:{ask:food.canAsk,answer:food.canAnswer,withdraw:food.canWithdraw,hold:food.canHold,panelRelease:food.canPanelRelease,panelLock:food.canPanelLock,key:food.canKey},
  sending:{feedback:displayFeedback(food.feedback),pendingCount:food.pendingCount,physicalHolding:food.physicalHolding,needsContactOff:food.needsContactOff},
  navigation:{openPanel:ordinary.panel,boardMode,actions:showGameActions?'game':'tasks'},bars,reducedMotion,
 };
}

/** A seatless display needs only the public Food step label and stock count. */
export function foodNoticeInput(model,top) {
 const status=model.concealed?'concealed':model.connection==='live'?'live':'stale';
 const food=status==='live'?model.food:null;
 return {status,bars:{top},step:food?.step?{kind:food.step.kind}:null,stock:food?{doses:food.stock.doses}:null};
}
