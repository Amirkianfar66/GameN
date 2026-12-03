import assert from 'node:assert/strict';
import {PLANET_CANONICAL_FOOD_ART_VERSION,PLANET_FOOD_TASK_ENGINE_PROFILE,PLANET_FOOD_TASK_PINS,
  PLANET_ROOM_DRAWING_ART_VERSION} from '@mothership/contracts';
import {denied,ok,planetServiceHarness} from './planet-service-helper.mjs';
import {enterTimedPlanetBoarding} from './planet-timed-reading-helper.mjs';

const frozenFoodArt='design-0.9.0';

async function exerciseSavedMatch(store,createdArt,restartedArt){
  const h=await planetServiceHarness({humans:7,store,assetManifestVersion:createdArt,
    setupFlowVersion:3,engineProfile:PLANET_FOOD_TASK_ENGINE_PROFILE});
  const expected={...PLANET_FOOD_TASK_PINS,assetManifestVersion:createdArt};
  const replacedOptions={assetManifestVersion:restartedArt};
  const player=h.players[0];
  const control=()=>store.transaction(tx=>tx.get('foodIngressControl/'+h.matchId));
  const readWithPin=async uid=>{
    const snapshot=await h.read(uid);
    for(const view of [snapshot,snapshot.publicView,snapshot.playerView,snapshot.foodPublicView,snapshot.foodPlayerView])
      assert.deepEqual(view?.versions,expected,'The exact saved Food tuple reaches every authorized view');
    assert.equal(snapshot.foodPlayerView.seatId,snapshot.selfSeatId);
    return snapshot;
  };
  assert.deepEqual((await h.read(player)).versions,expected);
  const {session:boarding}=await enterTimedPlanetBoarding(h);
  assert.deepEqual(boarding.prepared.versions,expected);
  assert.deepEqual(boarding.preparedState.versions,expected);

  h.reload(replacedOptions);
  h.setTime(boarding.setup.endsAt);
  assert.equal((await h.service.runDeadline(await h.currentJob())).status,'advanced');
  assert.equal(await control(),null,'The implementation must not preseed a running Food read');

  const ordered=await readWithPin(player);
  assert.equal(ordered.publicView.phase.kind,'FOOD_SUPPLY');
  const first=await control();
  assert.equal(first?.processedSequence,1,'The first read enters and drains ordered ingress');
  assert.equal(first.nextSequence,2);
  assert.deepEqual(await readWithPin(player),ordered);
  assert.deepEqual(await control(),first,'The settled read does not admit another ingress entry');

  const recovery=ok(await h.operation(h.host,'issueRecovery',{matchId:h.matchId,seatId:ordered.selfSeatId}));
  const replacement=h.nextId();
  ok(await h.operation(replacement,'redeemRecovery',{matchId:h.matchId,recoveryCode:recovery.recoveryCode}));
  h.reload(replacedOptions);
  denied(await h.invoke(player,'read',{matchId:h.matchId}));

  const before=await control();
  const recovered=await readWithPin(replacement);
  assert.equal(recovered.selfSeatId,ordered.selfSeatId);
  assert.deepEqual(await control(),before,'Recovered viewers can also use the fast read');
  h.setTime(recovered.publicView.phase.endsAt);
  assert.equal((await readWithPin(replacement)).publicView.phase.kind,'PRE_TURN');
  const after=await control();
  assert.equal(after.nextSequence,before.nextSequence+1,'The due boundary forces ordered admission after recovery');
  assert.equal(after.processedSequence,after.nextSequence-1);
  const persisted=await h.current();
  assert.deepEqual(persisted.versions,expected);
  assert.deepEqual(persisted.state.versions,expected);
  return h;
}

export async function verifyFoodArtPinPersistence(store){
  const variants=[
    [frozenFoodArt,PLANET_CANONICAL_FOOD_ART_VERSION],
    [PLANET_ROOM_DRAWING_ART_VERSION,PLANET_CANONICAL_FOOD_ART_VERSION],
    [PLANET_CANONICAL_FOOD_ART_VERSION,PLANET_ROOM_DRAWING_ART_VERSION],
  ];
  const matches=[];
  for(const [createdArt,restartedArt] of variants)
    matches.push({createdArt,match:await exerciseSavedMatch(store,createdArt,restartedArt)});
  assert.equal(new Set(matches.map(({match})=>match.matchId)).size,variants.length);
  for(const {createdArt,match} of matches)
    assert.deepEqual((await match.current()).versions,{...PLANET_FOOD_TASK_PINS,assetManifestVersion:createdArt});
}
