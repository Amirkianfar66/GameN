import {roleCaptions,rolePageText} from '../pregame-films/roles/film.mjs';
import {createPregameScene} from './pregame-scene.mjs';
import {createBoardingAtDuskScene,prepareBoardingAtDusk} from '../../../../design/boarding-night-passage/runtime/player.mjs';
import '../../../../design/boarding-night-passage/runtime/player.css';
import {ENTRY_TITLE_MARKUP} from '../../../../design/phone-ui/components/main-menu/entry-title.mjs';
import '../../../../design/phone-ui/components/main-menu/entry-title.css';
import './pregame.css';

const duskKey=film=>film?.kind==='boarding'&&film.duskCastKey?JSON.stringify([film.key,film.duskCastKey]):null;

/** One presentation surface; every exit destroys the private scene, captions and retained bindings. */
export function mountPregamePresentation(root,controller,{
 preferences=()=>({reduced:false}),boardingFilm=()=>null,boardingWindow=()=>null,onBoardingStart,onBoardingEnd,onEntryEnd,onFilmFrame,legacyBoarding=()=>false,
}={}){
 const document=root.ownerDocument,win=document.defaultView,media=win.matchMedia('(prefers-reduced-motion: reduce)');
 let overlay=null,picture=null,captions=null,words=null,skip=null,scene=null,key=null,raf=null,disposed=false,lastPaint=-Infinity,previousFocus=null,previousInert=false,slotSize=null;
 let boardingFade=null,entryTimer=null,duskBinding=null,duskPainted=false,failedDusk=null,warm=null;
 const el=(tag,className)=>{const n=document.createElement(tag);n.className=className;return n;};
 function clearWarm(){warm?.handle?.dispose();warm=null;}
 function warmDusk({key,roster}){
  if(warm?.key===key)return;
  clearWarm();warm={key,handle:null};
  // Warming public artwork is optional. A fresh boarding stage can still try to load it.
  try{warm.handle=prepareBoardingAtDusk(document,{roster});}catch{}
 }
 function clear({keepWarm=false}={}){
  onFilmFrame?.('title',null);onFilmFrame?.('boarding',null);onFilmFrame?.('legacy-role',null);
  const endedBoarding=overlay||boardingFade?null:picture;
  const endedEntry=overlay?.dataset.pregame==='brand';
  boardingFade=null;
  duskBinding=null;duskPainted=false;
  if(!keepWarm)clearWarm();
  if(entryTimer!==null){win.clearTimeout(entryTimer);entryTimer=null;}
  if(raf!==null)win.cancelAnimationFrame(raf);raf=null;scene?.dispose();scene=null;key=null;
  if(overlay){overlay.replaceChildren();overlay.remove();overlay=null;root.inert=previousInert;if(previousFocus?.isConnected&&document.hasFocus()&&document.visibilityState==='visible')previousFocus.focus({preventScroll:true});}
  picture=null;captions=null;words=null;skip=null;previousFocus=null;slotSize=null;
  if(endedBoarding)onBoardingEnd?.(endedBoarding);
  if(endedEntry)onEntryEnd?.();
 }
 function mount(film,slot,castKey){
  const prepared=castKey&&warm?.key===film.duskCastKey?warm.handle:null;
  clear({keepWarm:!!prepared});key=film.key;lastPaint=-Infinity;
  const options=film.kind==='role'?{role:film.role,character:film.character,seat:film.seat}:film.kind==='boarding'?{roster:film.roster}:{};
  if(slot){
   picture=slot;
   picture.setAttribute('aria-hidden','true');
   mountScene(film.kind,options,castKey,prepared);
   return;
  }
  previousFocus=document.activeElement;previousInert=root.inert;
  overlay=el('section','pregame-overlay');overlay.dataset.pregame=film.kind;
  // The seatless host keeps the original setup surface until the public picture is ready.
  if(castKey)overlay.hidden=true;
  else root.inert=true;
  if(film.kind==='brand'){
   overlay.setAttribute('role','status');
   overlay.dataset.entryMotion=preferences().reduced||media.matches?'reduced':'full';
   overlay.innerHTML=ENTRY_TITLE_MARKUP;
   const titleCue=event=>{
    const showing=controller.sample();
    if(event.animationName==='ms-entry-type'&&showing?.kind==='brand'&&overlay?.dataset.entryMotion==='full'){
     onFilmFrame?.('title',event.type==='animationstart'?showing.t:null);
    }
   };
   for(const event of ['animationstart','animationend','animationcancel'])overlay.addEventListener(event,titleCue);
   root.after(overlay);
   return;
  }
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',film.kind==='role'?'Your role film':'The crew boards the ship');
  picture=el('div','pregame-picture-root');picture.setAttribute('aria-hidden','true');captions=el('div','pregame-captions');captions.setAttribute('aria-hidden','true');words=el('p','pregame-screen-reader');words.setAttribute('role','status');words.setAttribute('aria-live','polite');
  overlay.append(picture,captions,words);
  if(film.kind==='role'){skip=el('button','pregame-skip');skip.type='button';skip.textContent='Skip film';skip.addEventListener('click',()=>{controller.skip();sync(true)});overlay.append(skip);}
  overlay.addEventListener('keydown',event=>{if(!skip)return;if(event.key==='Escape'){event.preventDefault();controller.skip();sync(true);}else if(event.key==='Tab'){event.preventDefault();skip.focus();}});
  mountScene(film.kind,options,castKey,prepared);root.parentNode.insertBefore(overlay,root.nextSibling);skip?.focus({preventScroll:true});
 }
 function mountScene(kind,options,castKey,prepared){
  if(!castKey){scene=createPregameScene(picture,{kind,options});return;}
  duskBinding=castKey;
  try{scene=createBoardingAtDuskScene(picture,{...options,prepared});}finally{clearWarm();}
 }
 const foreground=()=>document.visibilityState==='visible'&&document.hasFocus();
 const visibleBoardingSlot=slot=>slot?.isConnected&&slot===boardingFilm()&&foreground();
 const visibleBoardingWindow=slot=>visibleBoardingSlot(slot)?boardingWindow():null;
 function boardingPlaying(){
  const film=controller.sample();
  if(film?.kind!=='boarding')return false;
  const castKey=duskKey(film);
  return castKey===null||castKey===duskBinding&&duskPainted;
 }
 function skipBoarding(){
  const film=controller.sample(),slot=picture;
  const binding=film?.kind==='boarding'&&film.key===key?visibleBoardingWindow(slot):null;
  controller.skip();onFilmFrame?.('boarding',null);
  if(binding){
   // The stage hides Skip now. Keep the last public picture in its own fading layer.
   onBoardingEnd?.(slot);
   const animation=slot.parentElement?.getAnimations?.().find(value=>value.transitionProperty==='opacity');
   if(animation)boardingFade={binding,animation};
  }
  sync(true);
 }
 function nextFrame(){
  if(raf===null)raf=win.requestAnimationFrame(()=>{raf=null;sync();});
 }
 function sync(force=false){
  if(disposed)return;
  const film=controller.sample();
  if(!film){
   if(boardingFade?.animation.playState==='running'&&visibleBoardingWindow(picture)===boardingFade.binding){
    nextFrame();
    return;
   }
   const warmup=controller.boardingWarmup();
   clear({keepWarm:!!warmup});
   if(warmup)warmDusk(warmup);
   return;
  }
  const slot=film.kind==='boarding'?boardingFilm():null;
  const castKey=duskKey(film);
  if(film.kind==='boarding'){
   if(!slot&&!legacyBoarding()){clear();return;}
   if(castKey&&(castKey===failedDusk||!foreground()||slot&&!slot.isConnected)){clear();return;}
  }
  try{
   if(key!==film.key||(slot?picture!==slot:!overlay)||duskBinding!==castKey)mount(film,slot,castKey);
   if(film.kind==='brand'){
    // A preference change can finish the reveal. Keep the original entry deadline.
    if(overlay.dataset.entryMotion==='full'&&(preferences().reduced||media.matches)){overlay.dataset.entryMotion='reduced';onFilmFrame?.('title',null);}
    if(entryTimer===null)entryTimer=win.setTimeout(()=>{
     entryTimer=null;
     sync();
    },Math.max(1,Math.ceil(film.durationMs-film.t)));
    return;
   }
   const now=win.performance.now();
   if(force||now-lastPaint>=1000/30){
    if(slot&&(force||!slotSize)){
     const {width,height}=slot.getBoundingClientRect();
     if(width>0&&height>0)slotSize={width,height};
    }
    if(castKey&&slot&&!slotSize){nextFrame();return;}
    const {width,height}=slotSize??{width:win.innerWidth,height:win.innerHeight};
    const variant=preferences().reduced||media.matches?'reduced':'full';
    scene.paint(film.t,{width,height,variant});
    // Let the countdown cover a cold load. Once a full shot is visible, the
    // released player owns its own still when a later shot is missing media.
    if(castKey&&!duskPainted&&scene.stats.artworkReady){
     duskPainted=true;
     if(overlay){overlay.hidden=false;root.inert=true;}
     else onBoardingStart?.(slot);
    }
    const visibleShot=variant==='full'&&foreground()&&picture?.isConnected
     &&(!castKey||scene.stats.artworkReady)&&(overlay?!overlay.hidden:slot?.parentElement?.dataset.shown==='');
    onFilmFrame?.(film.kind==='role'?'legacy-role':'boarding',visibleShot?film.t:null);
    if(overlay){
     const boxes=film.kind==='role'?roleCaptions(film.t,{width,height,role:film.role,variant}):[];
     while(captions.children.length>boxes.length)captions.lastChild.remove();
     boxes.forEach((box,i)=>{let node=captions.children[i];if(!node){node=el('p','pregame-caption');captions.append(node);}const text=box.lines.join('\n');if(node.textContent!==text)node.textContent=text;node.style.left=`${box.x}px`;node.style.top=`${box.y-(1-box.drop)*10}px`;node.style.opacity=String(box.opacity);node.style.transform=`rotate(${box.tilt}deg)`;});
     const text=film.kind==='role'?rolePageText(film.t,{role:film.role,variant}):'The crew boards the ship.';if(words.textContent!==text)words.textContent=text;
    }
    lastPaint=now;
   }
  }catch{
    // A failed drawing is a local dismissal, with no service command or changed deadline.
   if(castKey)failedDusk=castKey;
   else controller.skip();
   clear();return;
  }
  nextFrame();
 }
 const preference=()=>sync(true),resize=()=>sync(true);
 media.addEventListener('change',preference);document.addEventListener('mothership:preferences-change',preference);win.addEventListener('resize',resize);
 return {sync,clear,boardingPlaying,skipBoarding,get stats(){return scene?.stats??null},dispose(){disposed=true;clear();media.removeEventListener('change',preference);document.removeEventListener('mothership:preferences-change',preference);win.removeEventListener('resize',resize);}};
}
