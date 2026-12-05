import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import test from 'node:test';
import {mountLobbyMusic} from '../hosted/planet/lobby-music.mjs';

const song = '/lobby-music/cold-wake.mp3';
const preference = 'mothership:playtest:lobby-music';

function fixture(initialPreference) {
  class Target {
    events = new Map();
    addEventListener(type, fn) { this.events.set(type, fn); }
    removeEventListener(type) { this.events.delete(type); }
    send(type, extra = {}) { this.events.get(type)?.({type, target: this, ...extra}); }
  }
  class Element extends Target {
    attrs = new Map(); dataset = {}; children = []; currentTime = 0; readyState = 0;
    duration = 179; paused = true; muted = false; playCount = 0; error = null;
    contains(child) { return this === child || this.children.includes(child); }
    setAttribute(k,v) { this.attrs.set(k,v); }
    removeAttribute(k) { this.attrs.delete(k); }
    getAttribute(k) { return this.attrs.get(k); }
    hasAttribute(k) { return this.attrs.has(k); }
    set src(value) { this.setAttribute('src',value); }
    append(child) { child.remove(); this.children.push(child); child.parentNode = this; }
    prepend(child) { this.append(child); }
    appendChild(child) { this.append(child); return child; }
    replaceChildren(...children) { this.children = children; }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; }
    insertAdjacentHTML() {}
    play() { ++this.playCount; return this.start(); }
    pause() { this.paused = true; }
    load() { this.readyState = 0; this.currentTime = 0; }
    async start() { this.paused = false; this.readyState = 4; this.send('loadedmetadata'); }
    querySelector() { return null; }
    closest() { return null; }
  }
  const win = new Target(), storage = new Map([[preference, initialPreference]]);
  win.performance = {now: () => 1000};
  win.localStorage = {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)};
  const doc = new Target(), body = new Element(), audio = new Element(), button = new Element(), root = new Element();
  Object.assign(doc, {defaultView: win, visibilityState: 'visible', hasFocus: () => true, body,
    createElement: tag => tag === 'audio' ? audio : tag === 'button' ? button : new Element()});
  Object.assign(root, {ownerDocument: doc, parentElement: body, isConnected: true});
  const model = {matchId: null, connection: 'live', status: null, pendingAdmission: null};
  const music = mountLobbyMusic(root, {getModel: () => model}, song);
  return {win, doc, body, audio, root, storage, model, music, button};
}

test('phase changes, ordinary turns, Food, UI and static results never open the score by themselves', async () => {
  const {model,music,audio,body}=fixture();
  for(const status of [null,'lobby','choosing','reading','boarding','running','finished','aborted']){
    Object.assign(model,{status,matchId:status?'room':null});music.sync();await flush();
    assert.deepEqual(body.children,[]);assert.equal(audio.playCount,0);
  }
  music.dispose();
});

test('only the authorized playing story can sound on its phone; late, skipped, and covered films follow visible elapsed time', async () => {
  const {model,music,audio,body}=fixture();Object.assign(model,{matchId:'room',status:'reading',selfSeatId:null});
  music.frame('role',8000);await flush();assert.deepEqual(body.children,[]);
  model.selfSeatId='seat-2';music.frame('role',8140);await flush();assert.deepEqual(body.children,[audio]);assert.equal(audio.currentTime,8.14);
  music.frame('menu',null);assert.deepEqual(body.children,[audio]);music.frame('role',null);assert.deepEqual(body.children,[]);
  model.status='boarding';music.frame('boarding',2050);await flush();assert.equal(audio.currentTime,2.05);
  model.status='running';music.sync();assert.deepEqual(body.children,[]);music.dispose();
});

test('stalled, paused, seeking, hidden, and detached movies release the soundtrack; presented frames resume the right cue', async () => {
  const {doc,music,audio,body}=fixture();let onScreen=false,next=null;
  const v=doc.createElement('video');Object.assign(v,{paused:false,readyState:4,loop:false,requestVideoFrameCallback:f=>(next=f,1),cancelVideoFrameCallback:()=>{next=null;}});
  music.video('menu',v,()=>onScreen);assert.deepEqual(body.children,[]);
  next(0,{mediaTime:.15});await flush();assert.deepEqual(body.children,[]);
  onScreen=true;next(0,{mediaTime:.565});await flush();assert.equal(audio.currentTime,.565);
  v.send('waiting');assert.deepEqual(body.children,[]);v.seeking=true;next(0,{mediaTime:15});assert.deepEqual(body.children,[]);
  v.seeking=false;next(0,{mediaTime:15.2});await flush();assert.equal(audio.currentTime,15.2);
  v.paused=true;v.send('pause');assert.deepEqual(body.children,[]);music.video('menu',null);assert.equal(next,null);music.dispose();
});

test('legacy timeupdate fallback waits for advancing play, and leaves still or failed video quiet', async () => {
  const {doc,music,body,audio}=fixture();const v=doc.createElement('video');v.readyState=4;
  music.video('menu',v,()=>true);v.send('timeupdate');assert.deepEqual(body.children,[]);
  v.currentTime=2;v.send('timeupdate');assert.deepEqual(body.children,[]);
  v.paused=false;v.send('timeupdate');await flush();assert.equal(audio.currentTime,2);
  v.send('error');assert.deepEqual(body.children,[]);music.dispose();
});

test('saved mute, denied autoplay, interruption and re-entry never replay old cues', async () => {
  const {model,doc,win,music,button,audio,body,storage}=fixture('off');Object.assign(model,{status:'lobby',matchId:'one'});
  music.frame('menu',1000);await flush();assert.deepEqual(body.children,[]);assert.equal(button.getAttribute('aria-pressed'),'false');
  audio.start=()=>Promise.reject(Error('autoplay'));button.send('click');await flush();assert.equal(storage.get(preference),'on');assert.deepEqual(body.children,[]);
  delete audio.start;doc.send('click',{isTrusted:false});await flush();assert.deepEqual(body.children,[]);
  doc.send('touchend',{isTrusted:true});await flush();assert.deepEqual(body.children,[audio]);assert.equal(audio.currentTime,1);
  win.send('blur');assert.deepEqual(body.children,[]);win.send('focus');music.sync();assert.deepEqual(body.children,[]);
  model.status='running';music.frame('public-movie',2700);await flush();assert.equal(audio.currentTime,2.7);
  win.send('storage',{key:preference,newValue:'off'});assert.deepEqual(body.children,[]);win.send('pagehide');music.dispose();
});

test('a gesture on a quiet screen prepares the same Safari audio element silently without mounting a player', async () => {
  const {model,doc,music,button,audio,body}=fixture();Object.assign(model,{status:'running',matchId:'room'});
  let mutedWhenRequested;const start=audio.start.bind(audio);audio.start=()=>{mutedWhenRequested=audio.muted;return start();};
  doc.send('keydown',{isTrusted:true,key:'Tab'});assert.equal(audio.playCount,0);
  doc.send('click',{isTrusted:true});await flush();assert.equal(mutedWhenRequested,true);assert.deepEqual(body.children,[]);assert.equal(audio.hasAttribute('src'),false);
  music.mountControl(body);button.send('click');button.send('click');await flush();assert.deepEqual(body.children,[button]);
  music.frame('board-vignette',1510);await flush();assert.equal(audio.currentTime,1.51);assert.equal(mutedWhenRequested,false);music.dispose();
});


test('an overlapping public film takes precedence over a vignette and the vignette resumes at its actual position', async () => {
  const {music,model,audio,body}=fixture();Object.assign(model,{matchId:'room',status:'running'});music.sync();
  music.frame('board-vignette',2400);await flush();assert.equal(audio.currentTime,2.4);
  music.frame('public-movie',1200);await flush();assert.equal(audio.currentTime,1.2);
  music.frame('board-vignette',3000);assert.equal(audio.playCount,2);
  music.frame('public-movie',null);music.frame('board-vignette',4200);await flush();assert.deepEqual(body.children,[audio]);assert.equal(audio.currentTime,4.2);
  music.dispose();
});

test('Last Light uses one original non-looping mix and seeks to the visible frame after a local mute or reconnect', async () => {
  const {music,model,audio,body,button,win}=fixture();
  const original='/boarding-films/test/original.m4a';
  Object.assign(model,{matchId:'room',status:'boarding'});audio.duration=10;
  music.frame('last-light',3400,original);await flush();
  assert.deepEqual(body.children,[audio]);assert.equal(audio.getAttribute('src'),original);
  assert.equal(audio.loop,false);assert.equal(audio.currentTime,3.4);assert.equal(audio.playCount,1);
  music.frame('last-light',3450,original);music.frame('boarding',null);await flush();
  assert.equal(audio.playCount,1);
  button.send('click');await flush();assert.deepEqual(body.children,[]);
  music.frame('last-light',4620,original);button.send('click');await flush();
  assert.deepEqual(body.children,[audio]);assert.equal(audio.currentTime,4.62);
  win.send('blur');assert.deepEqual(body.children,[]);
  win.send('focus');music.sync();await flush();assert.deepEqual(body.children,[]);
  music.frame('last-light',6570,original);await flush();assert.equal(audio.currentTime,6.57);
  music.frame('last-light',null);await flush();assert.deepEqual(body.children,[]);
  model.status='running';music.frame('last-light',8000,original);await flush();assert.deepEqual(body.children,[]);
  music.dispose();
});

test('missing Last Light music cannot select another track, and a previous Dusk match keeps Cold Wake', async () => {
  const {music,model,audio,body}=fixture();
  Object.assign(model,{matchId:'one',status:'boarding'});
  music.frame('last-light',875);await flush();assert.deepEqual(body.children,[]);
  music.frame('last-light',1480,'/boarding-films/test/original.m4a');await flush();
  music.frame('last-light',null);assert.deepEqual(body.children,[]);
  Object.assign(model,{matchId:'old',status:'boarding'});music.sync();music.frame('boarding',5230);await flush();
  assert.equal(audio.getAttribute('src'),song);assert.equal(audio.loop,true);assert.equal(audio.currentTime,5.23);
  music.dispose();
});

test('preparing the Last Light score while reading stays silent, uses one source and releases that source on Skip', async () => {
  const {win,model,music,audio,body}=fixture();
  const original='/boarding-films/test/boarding.m4a', revoked=[], requests=[];
  win.URL={createObjectURL:()=> 'blob:prepared',revokeObjectURL:url=>revoked.push(url)};
  win.fetch=async (url,{signal})=>{requests.push({url,signal});return {ok:true,blob:async()=>new Blob(['score'])};};
  Object.assign(model,{matchId:'room',status:'reading',selfSeatId:'seat-1'});
  music.prepareBoarding(original);music.prepareBoarding(original);await flush();
  assert.deepEqual(requests.map(r=>r.url),[original]);assert.equal(audio.playCount,0);assert.deepEqual(body.children,[]);
  music.frame('role',2400);await flush();assert.equal(audio.getAttribute('src'),song);
  music.frame('role',null);await flush();assert.deepEqual(body.children,[]);
  model.status='boarding';music.frame('last-light',750,original);await flush();
  assert.deepEqual(body.children,[audio]);assert.equal(audio.getAttribute('src'),'blob:prepared');assert.equal(audio.currentTime,.75);
  music.frame('last-light',null);music.prepareBoarding(null);
  assert.equal(requests[0].signal.aborted,true);assert.deepEqual(revoked,['blob:prepared']);assert.deepEqual(body.children,[]);
  music.dispose();
});

test('muted, obsolete and failed soundtrack warmups leave no retained media or audible fallback on a quiet screen', async () => {
  const {win,model,music,button,audio,body}=fixture('off');
  Object.assign(model,{matchId:'one',status:'reading'});
  const original='/boarding-films/test/boarding.m4a', signals=[], revoked=[];
  let resolveFetch,created=0;
  win.fetch=(_url,{signal})=>{signals.push(signal);return new Promise(resolve=>{resolveFetch=resolve;});};
  win.URL={createObjectURL:()=> 'blob:mix-'+(++created),revokeObjectURL:url=>revoked.push(url)};
  music.prepareBoarding(original);assert.equal(signals.length,0);
  button.send('click');await flush();music.prepareBoarding(original);win.send('blur');
  resolveFetch({ok:true,blob:async()=>new Blob(['old'])});await flush();
  assert.equal(signals[0].aborted,true);assert.equal(created,0);assert.deepEqual(body.children,[]);
  win.send('focus');music.prepareBoarding(original);resolveFetch({ok:true,blob:async()=>new Blob(['score'])});await flush();
  model.status='boarding';music.frame('last-light',1100,original);await flush();assert.equal(audio.getAttribute('src'),'blob:mix-1');
  audio.error={code:4};audio.send('error');await flush();
  assert.equal(audio.getAttribute('src'),original);assert.equal(audio.currentTime,1.1);assert.deepEqual(revoked,['blob:mix-1']);
  button.send('click');assert.deepEqual(body.children,[]);music.dispose();
});
