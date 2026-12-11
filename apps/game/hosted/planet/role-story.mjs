import {CREW} from '../crew-drawing/crew.mjs';

const BASE='/role-films/046e71dc';
const START_RETRY_MS=250;
const players=new WeakMap();
const sign=id=>Object.hasOwn(CREW,id)?CREW[id].sign.toLowerCase():null;
const contactsFor=story=>story.contacts??(story.prepareDirect?[]:null);
const noCast=story=>story.playing&&story.castWindowConfirmed&&story.contacts===null;
const canPlay=story=>!!story?.playing&&story.contacts!==null;

/** Match identifiers and roles of other players never enter the casting library. */
export function roleStoryCast({playerCount,role,character,contacts}){
 if(!Array.isArray(contacts))return null;
 const self=sign(character);
 const cast=contacts.map(contact=>({seat:Number(contact.seatId.slice(5)),character:sign(contact.characterId)}));
 if(!self||cast.some(contact=>!contact.character))return null;
 return {players:playerCount,role,self,contacts:cast};
}

function loadPlayer(doc){
 const current=players.get(doc);
 if(current)return current;
 const pending=new Promise((resolve,reject)=>{
  const script=doc.createElement('script');
  script.src=BASE+'/film-player.js';
  script.async=true;
  script.onload=()=>{
   script.remove();
   const player=doc.defaultView.GameNFilms;
   if(typeof player?.privateFilm==='function')resolve(player);
   else reject(new Error('Role film player unavailable'));
  };
  script.onerror=()=>{script.remove();reject(new Error('Role film player unavailable'));};
  doc.head.append(script);
 }).catch(error=>{players.delete(doc);throw error;});
 players.set(doc,pending);
 return pending;
}

function mediaUrl(value,origin){
 try{
  const url=new URL(value,origin);
  if(url.origin!==origin||url.username||url.password||url.search||url.hash)return null;
  if(url.protocol==='blob:'||url.pathname.startsWith(BASE+'/')&&url.pathname.endsWith('.mp4'))return url.href;
 }catch{}
 return null;
}

/** Owns the private media element. The canonical stage owns the card, clock, Play and Skip controls. */
export function mountRoleStory(doc,{sample,slot,reduced,onChange,onVideo,load=loadPlayer}){
 const win=doc.defaultView;
 let active=null,raf=null,film='pending',filmKey=null,disposed=false;
 const visible=()=>doc.visibilityState==='visible'&&doc.hasFocus();
 const authorized=(binding,attempt)=>{
  if(disposed||active!==binding||binding.attempt!==attempt||!binding.host.isConnected||!visible()||reduced()||slot()!==binding.host)return null;
  const next=sample();
  if(next?.key!==binding.key||next.skipped||noCast(next)||binding.inWindow&&!canPlay(next)
    ||JSON.stringify(contactsFor(next))!==binding.castKey)return null;
  return next;
 };

 function setFilm(next,key=null){
  if(next===film&&key===filmKey)return;
  film=next;filmKey=key;
  onChange();
 }
 function detach(binding){
  const attempt=binding.attempt;
  binding.attempt=null;
  const video=attempt?.video;
  if(video){
   onVideo?.(null);
   video.onerror=null;
   video.pause();
   video.removeAttribute('src');
   video.load();
   video.remove();
  }
  attempt?.selection?.release();
 }
 function drop(){
  if(raf!==null){win.cancelAnimationFrame(raf);raf=null;}
  const previous=active;active=null;
  if(previous)detach(previous);
 }
 function clear(){
  drop();
  setFilm('pending');
 }
 function failed(binding,attempt,retry=true){
  const story=authorized(binding,attempt);
  if(!story)return;
  detach(binding);
  if(retry&&!binding.retried){
   binding.retryAt=win.performance.now()+START_RETRY_MS;
   setFilm('pending');
  }else{
   binding.failed=true;
   if(story.playing)setFilm('missing',binding.key);
  }
 }
 async function prepare(binding,cast){
  const attempt={video:null,selection:null,play:'idle',positioned:false,lastSeek:-Infinity};
  binding.attempt=attempt;
  try{
   const player=await load(doc);
   if(!authorized(binding,attempt)||!cast)return;
   const selected=await player.privateFilm(cast,BASE);
   if(!authorized(binding,attempt)){selected.release();return;}
   attempt.selection=selected;
   const url=mediaUrl(selected.url,win.location.origin);
   if(!url){failed(binding,attempt,false);return;}
   const video=doc.createElement('video');
   video.className='planet-role-story';
   video.playsInline=true;
   video.muted=true;
   video.defaultMuted=true;
   video.preload='auto';
   video.setAttribute('aria-hidden','true');
   video.onerror=()=>failed(binding,attempt);
   attempt.video=video;
   binding.host.append(video);
   onVideo?.(video,()=>canPlay(authorized(binding,attempt))&&film==='playing'&&binding.host.parentElement?.dataset.shown==='');
   video.src=url;
  }catch{failed(binding,attempt);}
 }
 function position(attempt,story,now){
  const video=attempt.video,time=Math.min(story.t/1000,Math.max(0,video.duration-.04));
  // Let the first seek decode before trying to correct drift.
  if(video.readyState>=1&&!attempt.positioned&&Number.isFinite(time)){
   attempt.positioned=true;
   if(time>.05){video.currentTime=time;attempt.lastSeek=now;}
  }
  return time;
 }
 function start(binding,attempt,story){
  attempt.play='requested';
  attempt.positioned=false;
  attempt.lastSeek=-Infinity;
  const refused=error=>{
   if(!canPlay(authorized(binding,attempt)))return;
   if(error?.name==='NotAllowedError'){
    attempt.play='blocked';
    setFilm('play-required',binding.key);
   }else failed(binding,attempt);
  };
  // Call play on the element in this turn, including when a trusted tap is
  // needed to unlock metadata. The layer remains hidden until the seek decodes.
  try{
   void attempt.video.play().then(()=>{
    if(canPlay(authorized(binding,attempt)))attempt.play='accepted';
   },refused);
   position(attempt,story,win.performance.now());
  }catch(error){refused(error);}
 }
 function play(){
  const binding=active,attempt=binding?.attempt;
  if(attempt?.play!=='blocked')return;
  const story=authorized(binding,attempt);
  if(!canPlay(story))return;
  start(binding,attempt,story);
  if(attempt.play==='requested')setFilm('pending');
 }
 function nextFrame(){
  if(raf===null)raf=win.requestAnimationFrame(()=>{raf=null;sync();});
 }
 function sync(){
  if(disposed)return;
  const story=visible()?sample():null,host=story&&slot();
  if(!story||!host?.isConnected){clear();return;}
  const reduceMotion=reduced();
  if(story.skipped||reduceMotion||noCast(story)){
   drop();
   if(story.playing)setFilm(story.skipped?'skipped':reduceMotion?'reduced-motion':'missing',story.key);
   else {setFilm('pending');nextFrame();}
   return;
  }
  const contacts=contactsFor(story),castKey=JSON.stringify(contacts);
  const inWindow=canPlay(story);
  if(active?.key!==story.key||active.host!==host||active.castKey!==castKey||active.inWindow&&!inWindow){
   clear();
   const binding={key:story.key,castKey,host,inWindow,attempt:null,failed:false,retried:false,retryAt:null};
   active=binding;
   void prepare(binding,roleStoryCast({...story,contacts}));
  }
  const binding=active,attempt=binding.attempt,video=attempt?.video;
  binding.inWindow=inWindow;
  if(story.playing&&binding.failed)setFilm('missing',story.key);
  if(inWindow){
   const now=win.performance.now();
   if(binding.retryAt!==null&&now>=binding.retryAt){
    binding.retried=true;
    binding.retryAt=null;
    void prepare(binding,roleStoryCast({...story,contacts}));
   }else if(video&&attempt.play==='idle'){
    start(binding,attempt,story);
   }else if(video&&attempt.play!=='blocked'){
    const time=position(attempt,story,now);
    if(attempt.positioned&&attempt.play==='accepted'&&!video.seeking&&video.readyState>=2&&!video.paused){
     if(film==='playing'&&!video.ended&&now-attempt.lastSeek>=750&&Math.abs(video.currentTime-time)>.35){
      video.currentTime=time;attempt.lastSeek=now;
     }else setFilm('playing',story.key);
    }
   }
  }
  nextFrame();
 }
 return {
  sync,clear,play,
  state:key=>key&&key===filmKey?film:'pending',
  dispose(){disposed=true;clear();},
 };
}
