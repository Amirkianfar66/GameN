import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_CANONICAL_FOOD_ART_VERSION, PLANET_FOOD_TASK_PINS, PLANET_PHONE_OFFER_PINS,
 PLANET_ROOM_DRAWING_ART_VERSION, resolvePlanetReleaseCapabilities} from '@mothership/contracts';
import {FOOD_CLOSURE_KEYS, FOOD_VIEW_KEYS, nextFoodInput, nextFoodNoticeInput} from '../../../design/phone-ui/components/food/food-input.mjs';
import {foodComponentInput, foodNoticeInput, usesCanonicalFood} from '../hosted/planet/canonical-food-input.mjs';
import fixtures from '../dev/phone/food/native-fixtures.json' with {type:'json'};

const packet = fixtures.cases.find(entry => entry.id === 'food-panel-03').native.initial.value;
const model = {
 visible:true, fresh:true, view:packet.foodPlayerView, clock:{status:'synced'},
 canAsk:false, canAnswer:false, canWithdraw:false, canHold:false, canPanelRelease:true, canPanelLock:false, canKey:false,
 pendingCount:0, physicalHolding:false, needsContactOff:false, feedback:null,
};
const ordinary = {...packet.playerView, panel:'board', ownSeatId:packet.selfSeatId, promiseOfferCount:2};
const options = {identities:packet.members, boardMode:'room', bars:{top:52,bottom:72}, clock:{now:() => 12345},
 reducedMotion:false, pressKey:() => 'press-1'};

test('only the persisted Food presentation successor selects the canonical consumer', () => {
 const successor = {...PLANET_FOOD_TASK_PINS, assetManifestVersion:PLANET_CANONICAL_FOOD_ART_VERSION};
 assert.equal(usesCanonicalFood(successor), true);
 assert.equal(resolvePlanetReleaseCapabilities(successor)?.roomDrawing, 'room-drawing-1.0.0');
 assert.equal(usesCanonicalFood({...PLANET_FOOD_TASK_PINS, assetManifestVersion:'design-0.9.0'}), false);
 assert.equal(usesCanonicalFood({...PLANET_FOOD_TASK_PINS, assetManifestVersion:PLANET_ROOM_DRAWING_ART_VERSION}), false);
 assert.equal(usesCanonicalFood({...PLANET_FOOD_TASK_PINS, assetManifestVersion:'design-0.8.0'}), false);
 assert.equal(usesCanonicalFood({...PLANET_FOOD_TASK_PINS, assetManifestVersion:'design-unregistered'}), false);
 assert.equal(usesCanonicalFood({...PLANET_PHONE_OFFER_PINS, assetManifestVersion:PLANET_CANONICAL_FOOD_ART_VERSION}), false);
});

test('Food receives approved drawing inputs without account, envelope or original receipt fields', () => {
 const result = {kind:'REQUEST', requestId:'synthetic-request', state:'PENDING', requestRevision:9};
 const feedback = {commandId:'synthetic-original', name:'request', status:'accepted', recovered:true, receipt:{status:'accepted',result}};
 const input = nextFoodInput(undefined, foodComponentInput({...model, feedback}, ordinary, options));
 assert.deepEqual(Object.keys(input.view), FOOD_VIEW_KEYS);
 assert.deepEqual(Object.keys(input.board.seats[0]), ['seatId','location']);
 assert.deepEqual(Object.keys(input.board.phase), ['kind','remainingMs']);
 assert.deepEqual(input.sending.feedback, {key:'press-1', name:'request', status:'accepted', recovered:true,
  request:{requestId:'synthetic-request',state:'PENDING'}, closure:null});
 assert.equal(input.viewer.promiseOfferCount, 2);
 const anotherSeat = foodComponentInput(model, {...ordinary, ownSeatId:'seat-9'}, options);
 assert.equal(anotherSeat.viewer.promiseOfferCount, 0);
});

test('an authorization loss conceals the surface and a stale authorized view retains its drawing context', () => {
 const requestClosure = {requestId:'synthetic-request', state:'EXPIRED', round:3, foodStepId:'synthetic-step',
  volunteerSeatId:'seat-1', partnerSeatId:'seat-2', closedAt:12345, requestRevision:9};
 const feedback = {commandId:'synthetic-original', name:'Join', status:'rejected', recovered:true,
  receipt:{status:'rejected',requestClosure}};
 const stale = nextFoodInput(undefined, foodComponentInput({...model, fresh:false, feedback}, ordinary, options));
 assert.equal(stale.status, 'stale');
 assert.deepEqual(Object.keys(stale.sending.feedback.closure), FOOD_CLOSURE_KEYS);
 const withheld = foodComponentInput({...model, view:null, feedback}, ordinary, options);
 assert.deepEqual(withheld, {status:'concealed'});
 const concealed = nextFoodInput(stale, withheld);
 assert.equal(concealed.view, null);
 assert.equal(concealed.sending.feedback, null);
 assert.equal(concealed.viewer.promiseOfferCount, 0);
 assert.deepEqual(foodComponentInput({...model,visible:false,feedback}, ordinary, options), withheld);
});

test('the shared Food notice receives only step kind and finalized public stock', () => {
 const food = packet.foodPublicView;
 assert.deepEqual(nextFoodNoticeInput(undefined, foodNoticeInput({food,connection:'live'}, 52)), {
  status:'live', step:{kind:food.step.kind}, stock:{doses:food.stock.doses}, bars:{top:52},
 });
 assert.equal(foodNoticeInput({food,connection:'stale'}, 52).status, 'stale');
 assert.equal(foodNoticeInput({food,connection:'live',concealed:true}, 52).status, 'concealed');
});
