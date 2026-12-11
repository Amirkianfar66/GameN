import {CREW} from '../crew-drawing/crew.mjs';

const BASE='/role-films/046e71dc';
const players=new WeakMap();
const sign=id=>Object.hasOwn(CREW,id)?CREW[id].sign.toLowerCase():null;
const contactsFor=story=>story.contacts??(story.prepareDirect?[]:null);
const noCast=story=>story.playing&&story.castWindowConfirmed&&story.contacts===null;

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

/** Owns only the private media element. The canonical stage owns the card, clock and Skip. */
export function mountRoleStory(doc,{sample,slot,reduced,onChange,onVideo,load=loadPlayer}){
 const win=doc.defaultView;
 let active=null,raf=null,film='pending',filmKey=null,disposed=false;
 const visible=()=>doc.visibilityState==='visible'&&doc.hasFocus();
 const current=binding=>{
  if(disposed||active!==binding||!binding.host.isConnected||!visible()||reduced()||slot()!==binding.host)return false;
  const next=sample();
  return next?.key===binding.key&&!next.skipped&&!noCast(next)&&JSON.stringify(contactsFor(next))===binding.castKey;
 };

 function setFilm(next,key=null){
  if(next===film&&key===filmKey)return;
  film=next;filmKey=key;
  onChange();
 }
 function detach(binding){
  const video=binding.video;
  if(video){
   onVideo?.(null);
   video.onerror=null;
   video.pause();
   video.removeAttribute('src');
   video.load();
   video.remove();
   binding.video=null;
  }
  binding.selection?.release();
  binding.selection=null;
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
 function failed(binding){
  if(!current(binding))return;
  binding.failed=true;
  detach(binding);
  if(sample()?.playing)setFilm('missing',binding.key);
 }
 async function prepare(binding,cast){
  try{
   const player=await load(doc);
   if(!current(binding)||!cast)return;
   const selected=await player.privateFilm(cast,BASE);
   if(!current(binding)){selected.release();return;}
   binding.selection=selected;
   const url=mediaUrl(selected.url,win.location.origin);
   if(!url)throw new Error('Role film URL unavailable');
   const video=doc.createElement('video');
   video.className='planet-role-story';
   video.playsInline=true;
   video.muted=true;
   video.defaultMuted=true;
   video.preload='auto';
   video.setAttribute('aria-hidden','true');
   video.onerror=()=>failed(binding);
   binding.video=video;
   binding.host.append(video);
   onVideo?.(video,()=>current(binding)&&film==='playing'&&binding.host.parentElement?.dataset.shown==='');
   video.src=url;
  }catch{failed(binding);}
 }
 function nextFrame(){
  if(raf===null)raf=win.requestAnimationFrame(()=>{raf=null;sync();});
 }
 function sync(){
  if(disposed)return;
  const story=visible()?sample():null,host=story&&slot();
  if(!story||!host?.isConnected){clear();return;}
  if(story.skipped||reduced()||noCast(story)){
   drop();
   if(story.playing)setFilm(story.skipped?'skipped':'missing',story.key);
   else {setFilm('pending');nextFrame();}
   return;
  }
  const contacts=contactsFor(story),castKey=JSON.stringify(contacts);
  if(active?.key!==story.key||active.host!==host||active.castKey!==castKey){
   clear();
   const binding={key:story.key,castKey,host,video:null,selection:null,failed:false,positioned:false,playStarted:false,lastSeek:-Infinity};
   active=binding;
   void prepare(binding,roleStoryCast({...story,contacts}));
  }
  const binding=active,video=binding.video;
  if(story.playing){
   if(binding.failed)setFilm('missing',story.key);
   else if(story.contacts!==null&&video){
    // A mobile browser may defer even metadata until play() asks it to load.
    // The private cast and the server's film window authorize that request.
    if(!binding.playStarted){
     binding.playStarted=true;
     void video.play().catch(()=>failed(binding));
    }
    const time=Math.min(story.t/1000,Math.max(0,video.duration-.04));
    const now=win.performance.now();
    // Let the first seek decode before trying to correct drift. Repeated seeks
    // against a moving deadline can otherwise keep a late phone at HAVE_METADATA.
    if(video.readyState>=1&&!binding.positioned&&Number.isFinite(time)){
     binding.positioned=true;
     if(time>.05){video.currentTime=time;binding.lastSeek=now;}
    }
    if(binding.positioned&&!video.seeking&&video.readyState>=2){
     if(!video.ended&&now-binding.lastSeek>=750&&Math.abs(video.currentTime-time)>.35){
      video.currentTime=time;binding.lastSeek=now;
     }
     if(!video.paused)setFilm('playing',story.key);
    }
   }
  }else if(video&&!video.paused){
   video.pause();
   binding.positioned=false;
   binding.playStarted=false;
   setFilm('pending');
  }
  nextFrame();
 }
 return {
  sync,clear,
  state:key=>key&&key===filmKey?film:'pending',
  dispose(){disposed=true;clear();},
 };
}
