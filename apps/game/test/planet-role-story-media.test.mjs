import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {test} from 'node:test';
import {mountRoleStory} from '../hosted/planet/role-story.mjs';

function mediaRig(privateFilm){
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
   pause(){this.paused=true;},async play(){playCalls++;this.paused=false;}};
 }};
 const player=mountRoleStory(doc,{sample:()=>story,slot:()=>host,reduced:()=>false,onChange:()=>changes.push(player.state(story?.key)),
  load:async()=>({privateFilm})});
 return {player,doc,seeks,changes,get video(){return video;},get playCalls(){return playCalls;},
  project(value){story={...story,...value};player.sync();},
  advance(ms){now+=ms;story={...story,t:story.t+ms};const next=frame;frame=null;next();},
 };
}

test('a browser that defers loading receives one playback request once the private cast is authorized',async()=>{
 const r=mediaRig(async()=>({url:'/role-films/a97490cb/doctor/mira.mp4',release(){}}));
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
 r.video.readyState=4;
 r.advance(1);
 assert.equal(r.playCalls,1);
 assert.equal(r.player.state('same-seat'),'playing');
 r.player.dispose();
});

test('a late private film decodes one initial seek before clock correction resumes',async()=>{
 const r=mediaRig(async()=>({url:'/role-films/a97490cb/doctor/mira.mp4',release(){}}));
 r.player.sync();
 await flush();
 r.advance(20);
 assert.deepEqual(r.seeks,[7.02]);
 r.advance(350);
 r.video.seeking=false;
 r.advance(350);
 assert.deepEqual(r.seeks,[7.02]);
 r.video.readyState=2;
 r.advance(1);
 assert.equal(r.playCalls,1);
 assert.equal(r.player.state('same-seat'),'playing');
 r.player.dispose();
});

test('a preloaded direct film is released when the first film-window snapshot omits the cast',async()=>{
 let releases=0;
 const r=mediaRig(async()=>({url:'/role-films/a97490cb/doctor/mira.mp4',release(){releases++;}}));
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
