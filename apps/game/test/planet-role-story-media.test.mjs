import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {test} from 'node:test';
import {mountRoleStory} from '../hosted/planet/role-story.mjs';

function mediaRig(privateFilm,{play,reduced=()=>false}={}){
 let now=0,frame=null,video=null,story={key:'same-seat',t:7000,playing:true,prepareDirect:true,
  skipped:false,playerCount:9,role:'doctor',character:'c8',contacts:[]};
 const seeks=[],changes=[];
 let playCalls=0;
 const host={isConnected:true,append:node=>{video=node;}};
 const win={location:{origin:'https://example.test'},performance:{now:()=>now},
  requestAnimationFrame:handler=>{frame=handler;return 1;},cancelAnimationFrame:()=>{frame=null;}};
 const doc={defaultView:win,visibilityState:'visible',hasFocus:()=>true,createElement(){
  let t=0;
  return {readyState:1,duration:20,paused:true,seeking:false,
   get currentTime(){return t;},
   set currentTime(value){t=value;seeks.push(value);this.seeking=true;this.readyState=1;},
   setAttribute(){},removeAttribute(){},load(){},remove(){video=null;},
   pause(){this.paused=true;},async play(){playCalls++;if(play)await play(this);this.paused=false;}};
 }};
 const player=mountRoleStory(doc,{sample:()=>story,slot:()=>host,reduced,onChange:()=>changes.push(player.state(story?.key)),
  load:async()=>({privateFilm})});
 return {player,doc,seeks,changes,get video(){return video;},get playCalls(){return playCalls;},
  project(value,{sync=true}={}){story=value===null?null:{...story,...value};if(sync)player.sync();},
  advance(ms){now+=ms;if(story)story={...story,t:story.t+ms};const next=frame;frame=null;next?.();},
 };
}

test('a browser that defers loading receives one playback request once the private cast is authorized',async()=>{
 const r=mediaRig(async()=>({url:'/role-films/046e71dc/doctor/mira.mp4',release(){}}));
 r.project({t:0,contacts:null,playing:false,castWindowConfirmed:false});
 await flush();
 r.video.readyState=0;
 r.advance(1);
 r.project({playing:true});
 r.advance(1);
 assert.equal(r.playCalls,0);
 r.project({contacts:[],castWindowConfirmed:true});
 r.advance(1);
 assert.equal(r.playCalls,1);
 assert.equal(r.player.state('same-seat'),'pending');
 await flush();
 r.video.readyState=4;
 r.advance(1);
 assert.equal(r.playCalls,1);
 assert.equal(r.player.state('same-seat'),'playing');
 r.player.dispose();
});

test('one transient clip failure retries the authorized cast and joins the running film window',async()=>{
 let selections=0,releases=0;
 const r=mediaRig(async()=>{
  if(++selections===1)throw Error('Transient clip load');
  return {url:'blob:https://example.test/private-film',release(){releases++;}};
 });
 r.player.sync();
 await flush();
 r.advance(249);
 assert.equal(selections,1);
 assert.equal(r.player.state('same-seat'),'pending');
 r.advance(1);
 await flush();
 r.advance(50);
 assert.deepEqual(r.seeks,[7.3]);
 await flush();
 r.video.seeking=false;
 r.video.readyState=2;
 r.advance(1);
 assert.equal(r.player.state('same-seat'),'playing');
 assert.equal(r.playCalls,1);
 r.player.dispose();
 assert.equal(releases,1);
});

test('a media element error releases its selection; a second failure stays on the card',async()=>{
 let selections=0,releases=0;
 const r=mediaRig(async()=>{
  selections++;
  return {url:'/role-films/046e71dc/private/alien.mp4',release(){releases++;}};
 });
 r.player.sync();
 await flush();
 const oldError=r.video.onerror;
 oldError();
 assert.equal(r.video,null);
 assert.equal(releases,1);
 r.advance(250);
 await flush();
 oldError();
 assert.ok(r.video);
 assert.equal(selections,2);
 r.video.onerror();
 r.advance(600);
 await flush();
 assert.equal(selections,2);
 assert.equal(releases,2);
 assert.equal(r.video,null);
 assert.equal(r.player.state('same-seat'),'missing');
 r.player.dispose();
});

test('a failed direct preload cannot retry before the server provides the cast in the film window',async()=>{
 let selections=0;
 const r=mediaRig(async()=>{
  if(++selections===1)throw Error('Transient clip load');
  return {url:'/role-films/046e71dc/private/alien.mp4',release(){}};
 });
 r.project({contacts:null,playing:false,castWindowConfirmed:false});
 await flush();
 r.advance(500);
 r.project({playing:true});
 await flush();
 assert.equal(selections,1);
 assert.equal(r.playCalls,0);
 r.project({contacts:[],castWindowConfirmed:true});
 await flush();
 assert.equal(selections,2);
 r.player.dispose();
});

test('autoplay refusal waits for the Play callback, which seeks to the latest authorized time',async()=>{
 let permitted=false,selections=0;
 const r=mediaRig(async()=>{
  selections++;
  return {url:'/role-films/046e71dc/private/alien.mp4',release(){}};
 },{play(){if(!permitted)throw new DOMException('Gesture required','NotAllowedError');}});
 r.player.sync();
 await flush();
 r.advance(10);
 await flush();
 assert.equal(r.player.state('same-seat'),'play-required');
 const video=r.video;
 r.advance(2000);
 assert.equal(r.playCalls,1);
 assert.equal(selections,1);
 permitted=true;
 r.player.play();
 assert.equal(r.playCalls,2);
 assert.deepEqual(r.seeks,[7.01,9.01]);
 assert.equal(r.player.state('same-seat'),'pending');
 r.player.play();
 assert.equal(r.playCalls,2);
 await flush();
 video.seeking=false;
 video.readyState=2;
 r.advance(1);
 assert.equal(r.video,video);
 assert.equal(r.player.state('same-seat'),'playing');
 r.player.dispose();
});

test('a withheld cast, different binding, expired window or Skip cannot authorize an old Play tap',async t=>{
 for(const [name,update] of [
  ['cast withheld',{contacts:null,castWindowConfirmed:false}],
  ['cast changed',{contacts:[{seatId:'seat-2',characterId:'c2'}]}],
  ['binding changed',{key:'another-seat'}],
  ['expired',null],
  ['skipped',{skipped:true}],
 ]){
  await t.test(name,async()=>{
   const r=mediaRig(async()=>({url:'/role-films/046e71dc/private/alien.mp4',release(){}}),
    {play(){throw new DOMException('Gesture required','NotAllowedError');}});
   r.player.sync();
   await flush();
   r.advance(1);
   await flush();
   assert.equal(r.player.state('same-seat'),'play-required');
   r.project(update,{sync:false});
   r.player.play();
   assert.equal(r.playCalls,1);
   r.player.dispose();
  });
 }
});

test('expiry and concealment both cancel a scheduled recovery',async t=>{
 for(const name of ['expiry','concealment']){
  await t.test(name,async()=>{
   let selections=0;
   const r=mediaRig(async()=>{selections++;throw Error('Transient clip load');});
   r.player.sync();
   await flush();
   if(name==='expiry')r.project(null,{sync:false});
   else r.doc.visibilityState='hidden';
   r.advance(500);
   await flush();
   assert.equal(selections,1);
   assert.equal(r.player.state('same-seat'),'pending');
   r.player.dispose();
  });
 }
});

test('Reduce Motion cancels a blocked start while Skip keeps its own state',async()=>{
 let reduce=false;
 const r=mediaRig(async()=>({url:'/role-films/046e71dc/private/alien.mp4',release(){}}),{
  reduced:()=>reduce,play(){throw new DOMException('Gesture required','NotAllowedError');},
 });
 r.player.sync();
 await flush();
 r.advance(1);
 await flush();
 assert.equal(r.player.state('same-seat'),'play-required');
 reduce=true;
 r.player.play();
 assert.equal(r.playCalls,1);
 r.player.sync();
 assert.equal(r.player.state('same-seat'),'reduced-motion');
 assert.equal(r.video,null);
 r.project({skipped:true});
 assert.equal(r.player.state('same-seat'),'skipped');
 r.player.dispose();
});

test('a late private film decodes one initial seek before clock correction resumes',async()=>{
 const r=mediaRig(async()=>({url:'/role-films/046e71dc/doctor/mira.mp4',release(){}}));
 r.player.sync();
 await flush();
 r.advance(20);
 await flush();
 assert.deepEqual(r.seeks,[7.02]);
 r.advance(800);
 r.video.seeking=false;
 r.advance(350);
 assert.deepEqual(r.seeks,[7.02]);
 r.video.readyState=2;
 r.advance(1);
 assert.equal(r.playCalls,1);
 assert.equal(r.player.state('same-seat'),'playing');
 assert.deepEqual(r.seeks,[7.02]);
 r.player.dispose();
});

test('a preloaded direct film is released when the first film-window snapshot omits the cast',async()=>{
 let releases=0;
 const r=mediaRig(async()=>({url:'/role-films/046e71dc/doctor/mira.mp4',release(){releases++;}}));
 r.project({contacts:null,playing:false,castWindowConfirmed:false});
 await flush();
 assert.ok(r.video);
 assert.equal(r.playCalls,0);
 r.project({playing:true,castWindowConfirmed:true});
 assert.equal(r.video,null);
 assert.equal(r.player.state('same-seat'),'missing');
 assert.equal(r.playCalls,0);
 assert.equal(releases,1);
 r.player.dispose();
});

test('a cast that completes after concealment releases its URL before creating a video',async()=>{
 let resolveFilm,releases=0;
 const r=mediaRig(()=>new Promise(resolve=>{resolveFilm=resolve;}));
 r.player.sync();
 await flush();
 r.doc.visibilityState='hidden';
 r.player.sync();
 resolveFilm({url:'blob:https://example.test/private-film',release(){releases++;}});
 await flush();
 assert.equal(r.video,null);
 assert.equal(releases,1);
 assert.equal(r.playCalls,0);
 r.player.dispose();
});
