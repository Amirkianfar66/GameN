import assert from 'node:assert/strict';
import test from 'node:test';
import {createRoomPictureCheck} from '../hosted/planet/room-picture-availability.mjs';

function example() {
  const requests = [], updates = [];
  const input = {roomArt:'room-views-1.1.0', room:'room-a', size:{width:390,height:714}, lighting:'lit', status:'live', artReady:true};
  const page = {dataset:{artSettled:'true'}};
  const values = {
    '--rv-plate':'url("/art/room-views-1.1.0/room-a/a/plate.webp")',
    '--rv-mask':'url("https://example.test/art/room-views-1.1.0/room-a/a/mask.webp")',
  };
  const scene = {layout:()=>({frame:{view:'A'}}), element:{
    ownerDocument:{documentElement:page}, hasAttribute:()=>updates.at(-1)?.artReady === false,
    querySelectorAll:()=>[{style:{backgroundImage:'var(--rv-plate)'}}, {style:{maskImage:'var(--rv-mask)'}}],
  }, update:next=>updates.push(next)};
  const check=createRoomPictureCheck({location:new URL('https://example.test/planet/'),
    getComputedStyle:()=>({getPropertyValue:p=>values[p]}),
    Image:class { decode(){return new Promise((ok,fail)=>requests.push({url:this.src,ok,fail}));} }});
  return {input,page,scene,check,requests,updates,values};
}

test('the actual plate and mask are checked once; a decode failure selects the canonical fallback',async()=>{
  const {check,scene,input,requests,updates}=example();
  check.inspect(scene,input); check.inspect(scene,input);
  assert.equal(requests.length,2);
  assert.ok(requests.every(r=>new URL(r.url).origin==='https://example.test'));
  requests[0].ok(); requests[1].fail(); await Promise.resolve();
  assert.deepEqual(updates,[{artReady:false}]);
  check.inspect(scene,input); assert.equal(requests.length,2);
});

test('a late decode failure cannot affect the next room, historical pin, or a concealed surface',async()=>{
  for (const later of ['room-b','pinned','concealed','disposed']) {
    const {check,scene,input,requests,updates}=example();
    check.inspect(scene,input);
    if(later==='disposed')check.clear();
    else check.inspect(scene,{...input,...(later==='room-b'?{room:later}:later==='pinned'?{roomArt:'room-drawing-1.0.0'}:{status:later})});
    requests[0].fail(); await Promise.resolve();
    assert.deepEqual(updates,[],later);
  }
  const {check,scene,input,requests,page,values,updates}=example();
  page.dataset.artSettled='false'; check.inspect(scene,input);
  assert.equal(requests.length,0);
  page.dataset.artSettled='true'; values['--rv-plate']='';
  check.inspect(scene,input); assert.deepEqual(updates,[{artReady:false}]); assert.equal(requests.length,0);
});
