import {mountEntryConnection} from '../../../../design/phone-ui/components/entry-connection/entry-connection.mjs';
import {createEntryStartup} from './entry-startup.mjs';
import {createPlanetPreferences} from './preferences.mjs';
import {PLANET_MUSIC_PREFERENCE,readPlanetMusicPreference,savePlanetMusicPreference} from './music-preference.mjs';

const root=document.getElementById('planet-root');
const preferences=createPlanetPreferences(document);
let view=null,state='loading',musicEnabled=readPlanetMusicPreference(window);
const input=()=>{
 const {reducedMotion,deviceReduced,textScale}=preferences.state();
 return {state,reducedMotion,deviceReduced,textScale,musicEnabled};
};
const refreshPreferences=()=>view?.update(input());
const unsubscribe=preferences.subscribe(refreshPreferences);
const onStorage=event=>{
 if(event.key!==PLANET_MUSIC_PREFERENCE)return;
 musicEnabled=event.newValue!=='off';refreshPreferences();
};
window.addEventListener('storage',onStorage);
const hasSavedRoom=()=>{
 try{return window.sessionStorage.getItem('mothership:planet:resume')!==null;}
 catch{return false;}
};
function paint(next){
 state=next;
 if(view)view.update(input());
 else view=mountEntryConnection(root,input(),{
  onReconnect:()=>startup.reconnect(),
  onReducedMotion:preferences.setReducedMotion,
  onTextScale:preferences.setTextScale,
  onMusicChange(enabled){
   musicEnabled=enabled;savePlanetMusicPreference(window,enabled);refreshPreferences();
  },
 });
}

const startup=createEntryStartup({
 hasSavedRoom,paint,
 release(){view?.dispose();view=null;},
 async initialize({signal,sync,authenticate,moduleLoadFailed}){
  const response=await fetch('/preview-config.json',{cache:'no-store',redirect:'error',credentials:'omit',signal});
  if(!response.ok)throw new Error('configuration unavailable');
  const configuration=await response.json();
  let runtime;
  try{
   runtime=await Promise.all([import('../../dist/browser/planet-transport.js'),import('./app.mjs')]);
  }catch(error){moduleLoadFailed();throw error;}
  signal.throwIfAborted();
  authenticate();
  const [{createHostedPlanetConnection},{mountPlanetApp}]=runtime;
  const connection=createHostedPlanetConnection(configuration);
  try{
   return await mountPlanetApp(root,{connection,preferences,entry:{sync,musicEnabled:()=>musicEnabled}});
  }catch(error){
   await connection.dispose?.().catch(()=>{});
   throw error;
  }
 },
 reload:()=>window.location.reload(),
});
paint('loading');
window.addEventListener('pagehide',()=>{
 unsubscribe();window.removeEventListener('storage',onStorage);
 startup.dispose();preferences.dispose();
},{once:true});
void startup.start();
