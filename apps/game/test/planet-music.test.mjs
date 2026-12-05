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
    paused = true; playCount = 0; error = null;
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
  win.localStorage = {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)};
  const doc = new Target(), body = new Element(), audio = new Element(), button = new Element(), root = new Element();
  Object.assign(doc, {defaultView: win, visibilityState: 'visible', hasFocus: () => true, body,
    createElement: tag => tag === 'audio' ? audio : tag === 'button' ? button : new Element()});
  Object.assign(root, {ownerDocument: doc, parentElement: body, isConnected: true});
  const model = {matchId: null, connection: 'live', status: null, pendingAdmission: null};
  const music = mountLobbyMusic(root, {getModel: () => model}, song);
  return {win, doc, body, audio, root, storage, model, music, button};
}

test('one continuous neutral score covers public and private stages and the ending', async () => {
  const {model, music, audio, body, button} = fixture();
  music.sync(); await flush();
  assert.equal(audio.getAttribute('src'),song);
  assert.equal(button.getAttribute('aria-pressed'),'true');
  model.matchId = 'fresh';
  for (const status of ['lobby','choosing','reading','boarding','running','finished']) {
    Object.assign(model, {status}); music.sync();
    assert.deepEqual(body.children,[audio]);
  }
  assert.equal(audio.playCount,1);
  music.dispose(); assert.deepEqual(body.children,[]);
});

test('a saved mute survives screen changes and can be changed through Settings', async () => {
  const {model, music, doc, win, button, audio, storage} = fixture('off');
  model.status = 'running'; model.matchId = 'fresh';
  music.sync(); doc.send('click',{isTrusted:true});
  assert.equal(audio.playCount,0);
  music.mountControl(doc.body); button.send('click'); await flush();
  assert.equal(audio.playCount,1); assert.equal(storage.get(preference),'on');
  assert.equal(button.getAttribute('aria-label'),'Music'); assert.equal(button.getAttribute('aria-pressed'),'true');
  win.send('storage',{key:preference,newValue:'off'}); music.sync();
  assert.equal(audio.hasAttribute('src'),false);
  assert.equal(button.getAttribute('aria-pressed'),'false'); music.dispose();
});

test('a browser autoplay refusal waits for a trusted gesture and never blocks the next phase', async () => {
  const {model, doc, music, audio} = fixture();
  audio.start = () => Promise.reject(new Error('Autoplay denied'));
  music.sync(); await flush();
  Object.assign(model,{matchId:'fresh', status:'reading'}); music.sync();
  doc.send('click',{isTrusted:false}); doc.send('keydown',{isTrusted:true,key:'Tab'});
  assert.equal(audio.playCount,1); assert.equal(audio.hasAttribute('src'),false);
  delete audio.start; doc.send('touchend',{isTrusted:true}); await flush();
  assert.equal(audio.paused,false); assert.equal(audio.playCount,2);
  music.dispose(); doc.send('click',{isTrusted:true}); assert.equal(audio.playCount,2);
});

test('moving the one accessible toggle between Food and match Settings keeps the same playback and preference', async () => {
  const {music, audio, body, doc, button, storage} = fixture();
  const food = doc.createElement('span'), settings = doc.createElement('div');
  music.sync(); await flush();
  music.mountControl(food); music.mountControl(food);
  assert.deepEqual(food.children,[button]); assert.equal(button.id,'planet-music-control');
  button.send('click'); assert.deepEqual(body.children,[]);
  music.mountControl(settings);
  assert.deepEqual(food.children,[]); assert.deepEqual(settings.children,[button]);
  assert.equal(button.getAttribute('aria-pressed'),'false'); assert.equal(storage.get(preference),'off');
  button.send('click'); await flush(); assert.deepEqual(body.children,[audio]); music.dispose();
});

test('leave and reconnect release media and resume at the previous position only after authorization', async () => {
  const {model, root, doc, win, music, audio} = fixture();
  Object.assign(model,{matchId:'first',status:'running'}); music.sync(); await flush();
  audio.currentTime=21; win.send('blur'); music.sync();
  assert.equal(audio.hasAttribute('src'),false);
  Object.assign(model,{connection:'stale',status:null}); win.send('focus'); music.sync();
  assert.equal(audio.hasAttribute('src'),false);
  Object.assign(model,{connection:'live',status:'running'}); music.sync(); await flush();
  assert.equal(audio.currentTime,21); assert.equal(audio.playCount,2);
  doc.visibilityState='hidden'; doc.send('visibilitychange'); assert.equal(audio.hasAttribute('src'),false);
  root.inert=true; doc.visibilityState='visible'; doc.send('visibilitychange'); music.sync();
  assert.equal(audio.playCount,2);
  root.inert=false; Object.assign(model,{matchId:'other',status:'lobby'}); music.sync(); await flush();
  assert.equal(audio.currentTime,0);
  win.send('pagehide'); assert.equal(audio.hasAttribute('src'),false); music.dispose();
});

test('old play promises and a failed audio file cannot resurrect playback or retry every render', async () => {
  const {model, music, audio} = fixture();
  let resolve; audio.start = () => new Promise(yes=>{resolve=yes;});
  music.sync(); model.connection='error'; music.sync(); resolve(); await flush();
  assert.equal(audio.hasAttribute('src'),false);
  model.connection='live'; delete audio.start; music.sync(); await flush();
  audio.error = Error('decoder unavailable'); audio.send('error'); music.sync(); music.sync();
  assert.equal(audio.hasAttribute('src'),false); assert.equal(audio.playCount,2); music.dispose();
});
