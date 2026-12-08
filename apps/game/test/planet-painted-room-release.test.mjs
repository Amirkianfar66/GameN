import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS, PLANET_BLACKOUT_PINS} from '@mothership/contracts';
import {roomArtFor, roomSceneInput, wantsRoomScene} from '../hosted/planet/room-scene-input.mjs';
import {ROOM_SCENE_DEFAULTS, roomSceneFrame, roomSceneView, viewOfFrame} from '../../../design/phone-ui/components/room-scene/room-scene.mjs';

const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion:'design-0.10.3'};
const model = {surface:'player', playerCount:9, connection:'live', concealed:false, dark:false,
  versions, ownSeatId:'seat-1', activeSeatId:'seat-1', phase:{kind:'ORDINARY_TURN'}, identities:[], offices:{},
  board:{seats:[{seatId:'seat-1', slotId:'B4', location:'Room B', health:'Healthy'}]}};
const options = {room:'room-b', size:{width:390,height:714}};

test('only the authorized release selects each player’s view; an unseated viewer has view A',()=>{
  assert.equal(roomArtFor(versions),'room-views-1.1.0');
  for (const design of ['design-0.10.0','design-0.10.1','design-0.10.2']) {
    assert.equal(roomArtFor({...versions,assetManifestVersion:design}),'room-drawing-1.0.0');
  }
  assert.equal(roomArtFor({...PLANET_BLACKOUT_PINS,assetManifestVersion:versions.assetManifestVersion}),null);
  for (const [room,label,prefix] of [['room-a','Room A','A'],['room-b','Room B','B']]) {
    const seats = Array.from({length:5},(_,i)=>({seatId:'seat-'+(i+1),location:label,slotId:prefix+(i+1),health:'Healthy'}));
    for (const [n,seat] of seats.entries()) {
      const input=roomSceneInput({...model,board:{seats},ownSeatId:seat.seatId},{...options,room});
      assert.equal(roomSceneView(input),'ABCDE'[n]);
    }
    const display=roomSceneInput({...model,surface:'display',ownSeatId:null,board:{seats}},{...options,room});
    assert.equal(roomSceneView(display),'A');
    assert.equal(display.control,null); assert.equal(display.targets,null); assert.equal(display.interactive,false);
  }
  for(const surface of ['display','player'])assert.equal(wantsRoomScene({surface,room:'room-b',view:'board'}),false);
  assert.equal(wantsRoomScene({surface:'display',room:'room-b',view:'room'}),false);
});

test('the painted room retains its lit viewpoint through Blackout; all other rooms keep their wider camera',()=>{
  const input={...ROOM_SCENE_DEFAULTS,...roomSceneInput(model,options)};
  const lit=roomSceneFrame({...input,hold:'one'});
  const dark=roomSceneFrame({...input,hold:'one',lighting:'dark',people:[]},lit);
  assert.equal(viewOfFrame(lit),'D'); assert.equal(viewOfFrame(dark),'D');
  assert.equal(lit.k,dark.k); assert.equal(lit.tx,dark.tx); assert.equal(lit.ty,dark.ty);
  for(const room of ['command-room','jail','hospital']){
    const state={...ROOM_SCENE_DEFAULTS,...roomSceneInput(model,{...options,room})};
    assert.equal(roomSceneView(state),null); assert.equal(roomSceneFrame(state).zoom,0.8);
  }
});
