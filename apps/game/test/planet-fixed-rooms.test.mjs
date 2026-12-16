import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_FOOD_TASK_PINS} from '@mothership/contracts';
import {fixedRoomLayer,jailView,privateView} from '../hosted/planet/fixed-rooms.mjs';
import {roomSceneInput} from '../hosted/planet/room-scene-input.mjs';
import {talkCapsuleView} from '../hosted/planet/private-match-input.mjs';

const versions = {...PLANET_FOOD_TASK_PINS,assetManifestVersion:'design-0.10.3'};
const size = {width:390,height:700};
const pair = [1,2].map(n=>({seat:'seat-'+n, character:'c'+n}));
const privateInput = {status:'live',viewer:'seat-1',pair,versions,size,reducedMotion:false};
const people = pair.map((p,i)=>({...p,slot:'J'+(i+1),health:'Healthy'}));
const jail = {status:'live',self:'seat-1',room:'jail',versions,people,lighting:'lit',size,reducedMotion:false};
const model = {
  surface:'player',ownSeatId:'seat-1',connection:'live',versions,playerCount:7,
  phase:{kind:'HACK',trusted:true},talk:{actorSeatId:'seat-1',targetSeatId:'seat-2'},
  board:{seats:people.map(p=>({seatId:p.seat,location:'Jail',slotId:p.slot,health:p.health,jailed:true}))},
  identities:pair.map(p=>({seatId:p.seat,characterId:p.character,displayName:'Test'})),
};
const protectedEntry = entry=>({...entry,get role(){throw Error('private data read');},get name(){throw Error('name read');}});
const tick = ()=>new Promise(resolve=>setImmediate(resolve));
function stage(){
  const mounts = new Set(), calls = [];
  const canvas = ()=>({
    style:{},dataset:{},setAttribute(){},get isConnected(){return mounts.has(this);},
    remove(){mounts.delete(this); this.parentNode=null;},
    cloneNode:canvas,getContext:()=>({drawImage(){calls.push('held');}}),
    replaceWith(other){this.remove();host.append(other);},
  });
  const host={isConnected:true,ownerDocument:{createElement:canvas,visibilityState:'visible',defaultView:{devicePixelRatio:3}},
    append(node){mounts.add(node);node.parentNode=this;}};
  const state={host,mounts,calls,updates:[],async load(kind){
    calls.push(kind);
    return async options=>{
      state.options=options;
      return {
        update(view){state.updates.push(view);return state.wait;},
        render(box){assert.deepEqual(box,{...size,dpr:2});calls.push('paint');return true;},
        dispose(){calls.push('dispose');},
        setReducedMotion(reduced){calls.push(reduced);},
      };
    };
  }};
  return state;
}
test('Jail and the two private chairs strip everything except the approved drawing fields',()=>{
  const input=roomSceneInput(model,{room:'jail',size});
  assert.deepEqual(jailView({...input,people:input.people.map(protectedEntry)}),{self:jail.self,lighting:'lit',people});
  for(const viewer of pair.map(p=>p.seat)){
    const view=talkCapsuleView({...model,ownSeatId:viewer},{...size,visible:true});
    assert.deepEqual(privateView({...privateInput,viewer,pair:view.pair.map(protectedEntry)}),{pair,self:viewer,lighting:'lit'});
  }
  assert.deepEqual(jailView(roomSceneInput({...model,dark:true,board:null},{room:'jail',size})),{people:[],self:jail.self,lighting:'dark'});
});
test('no Private Room for a display, bystander, stale or concealed phone, invalid pair or untrusted phase',()=>{
  for(const change of [{surface:'display'},{ownSeatId:'seat-3'},{concealed:true},{connection:'offline'},{phase:{kind:'HACK'}},{dark:true},{result:{}}])
    assert.equal(talkCapsuleView({...model,...change},{...size,visible:true}),null);
  for(const change of [{viewer:'seat-3'},{status:'stale'},{pair:[pair[0],pair[0]]},{pair:[pair[1],null]}])
    assert.equal(privateView({...privateInput,...change}),null);
  for(const room of ['command-room','room-a','room-b','hospital'])assert.equal(jailView({...jail,room}),null);
  assert.equal(jailView(roomSceneInput({...model,surface:'display'},{room:'jail',size})),null);
});
test('older room art stays on the original renderer and neither module loads',()=>{
  const s=stage();
  const old={...versions,assetManifestVersion:'design-0.10.2'};
  for(const [kind,input] of [['jail',jail],['private',privateInput]])
    fixedRoomLayer(kind,s.load).sync(s.host,{...input,versions:old});
  assert.deepEqual(s.calls,[]);
});
for(const [kind,input] of [['jail',jail],['private',privateInput]]){
  test(kind+': wait for the first paint, update motion, fall back on loss and do not retry during the failed mount',async()=>{
    const s=stage(), layer=fixedRoomLayer(kind,s.load);
    layer.sync(s.host,input);assert.equal(s.mounts.size,0);
    await tick();assert.equal(s.mounts.size,1);
    assert.deepEqual(Object.keys(s.options).sort(),['canvas','onLost','reducedMotion','versions']);
    assert.equal(s.options.canvas.style.pointerEvents,'none');
    layer.sync(s.host,input);layer.sync(s.host,{...input,reducedMotion:true});
    assert.deepEqual(s.calls,[kind,'paint',true,'paint']);
    s.options.onLost();layer.sync(s.host,input);await tick();
    assert.equal(s.mounts.size,0);assert.equal(s.calls.at(-1),'dispose');layer.clear();
    assert.equal(s.calls.filter(v=>v==='dispose').length,1);
  });
  test(kind+': failed WebGL import or detached scope cannot replace the original scene',async()=>{
    const s=stage(), fallback=fixedRoomLayer(kind,async()=>{throw Error('WebGL unavailable');});
    fallback.sync(s.host,input);await tick();assert.equal(s.mounts.size,0);
    const layer=fixedRoomLayer(kind,s.load);
    const pending=Promise.withResolvers();s.wait=pending.promise;
    layer.sync(s.host,input);await tick();layer.sync(s.host,{...input,status:'stale'});
    pending.resolve();await tick();
    assert.deepEqual(s.calls,[kind,'dispose']);assert.equal(s.mounts.size,0);
  });
}
test('a late lit Jail update cannot repaint people in a Blackout',async()=>{
  const s=stage(), layer=fixedRoomLayer('jail',s.load);
  const pending=Promise.withResolvers();s.wait=pending.promise;
  layer.sync(s.host,jail);await tick();
  layer.sync(s.host,{...jail,lighting:'dark',people:[]});
  pending.resolve();await tick();
  assert.deepEqual(s.calls,['jail','paint']);
  assert.deepEqual(s.updates.at(-1),{people:[],self:jail.self,lighting:'dark'});
});
test('the private clock freezes only an existing canvas, and leaving removes the held frame',async()=>{
  const s=stage(), layer=fixedRoomLayer('private',s.load);
  layer.sync(s.host,privateInput);layer.hold();await tick();assert.equal(s.mounts.size,0);
  layer.sync(s.host,privateInput);await tick();layer.hold();
  assert.deepEqual(s.calls.slice(-2),['held','dispose']);assert.equal(s.mounts.size,1);
  layer.clear();assert.equal(s.mounts.size,0);
});
