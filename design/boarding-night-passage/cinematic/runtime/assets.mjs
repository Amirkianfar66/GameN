import {WALK_ATLAS, EYELIDS} from '../../runtime/media-spec.mjs';
import {MEDIA_DIRECTORY} from './media-spec.mjs';
import {createDockLighting} from './dressing.mjs';

export const SHARED = Object.freeze({step: [126,160], launch: [195,251], orbit: [251,300]});
const chunks = Object.entries(SHARED).flatMap(([name,[start,end]]) =>
  Array.from({length:Math.ceil((end-start)/6)},(_,i)=>name+'-'+i));

export function loadFilm(doc,names) {
  const view=doc.defaultView, base=new URL('/'+MEDIA_DIRECTORY+'/',doc.location.href);
  const controller=new view.AbortController();
  const images=new Map(), compressed=new Map(), active=new Map(), pending=new Set(), surfaces=[];
  const crew=Object.fromEntries(names.map(name=>[name,{}]));
  const art={atlas:WALK_ATLAS,crew};
  let revision=0,disposed=false,dress=null;
  function readImage(relative,priority) {
    return new Promise(resolve=>{
      if(disposed) {resolve(null);return;}
      const image=new view.Image();
      image.decoding='async';image.fetchPriority=priority;
      function settle(value) {
        if(!pending.delete(cancel)) return;
        image.onload=image.onerror=null;resolve(value);
      }
      function cancel() {settle(null);image.removeAttribute('src');}
      pending.add(cancel);
      image.onload=async()=>{
        try {if(image.decode)await image.decode();settle(disposed?null:image);}
        catch {settle(null);}
      };
      image.onerror=()=>settle(null);
      image.src=new URL(relative,base).href;
    });
  }
  async function asset(key,relative,apply,priority='auto') {
    const image=await readImage(relative,priority);
    if(!image||disposed)return false;
    images.set(key,image);
    if(apply)apply(image);
    revision++;
    return true;
  }
  function newCanvas(width,height) {
    const c=doc.createElement('canvas');c.width=width;c.height=height;surfaces.push(c);return c;
  }
  const main=[asset('berth','berth.webp',null,'high'),asset('threshold','threshold.webp',null,'high')];
  for(const [index,name] of names.entries()){
    const depth=names.length-1-index, level=depth<2?'near':depth<5?'middle':'far';
    main.push(asset('walk/'+name,'crew/'+name+'/walk-'+level+'.webp',image=>{crew[name].walk=image;},'high'));
  }
  const walkReady=Promise.all(main).then(values=>{
    if(!disposed&&values.every(Boolean))dress=createDockLighting(newCanvas,images.get('berth'),images.get('threshold'));
    revision++;return Boolean(dress);
  });
  const first=names[0];
  const face=asset('portrait','crew/'+first+'/portrait.webp',image=>{crew[first].portrait=image;});
  let lids=Promise.resolve(true);
  if(EYELIDS[first])lids=asset('eyelids','crew/'+first+'/eyelids.webp',image=>{
    crew[first].blink=image;crew[first].eyes=EYELIDS[first];
  });
  const small=Object.keys(SHARED).map(name=>asset(name,'shots/'+name+'-preview.webp'));
  const held=asset('orbit-held','shots/orbit-held.webp');
  function getBlob(key) {
    if(!compressed.has(key)){
      const url=new URL('shots/'+key+'.webp',base).href;
      const promise=view.fetch(url,{signal:controller.signal,credentials:'same-origin',priority:'low'}).then(response=>
        response.ok?response.blob():null).catch(()=>null);
      compressed.set(key,promise);
    }
    return compressed.get(key);
  }
  function drop(entry) {
    if(entry.bitmap?.close)entry.bitmap.close();
    entry.bitmap=null;
  }
  function request(key) {
    if(active.has(key)||disposed)return;
    const entry={bitmap:null};
    active.set(key,entry);
    (async()=>{
      const blob=await getBlob(key);
      if(disposed||active.get(key)!==entry)return;
      let bitmap=null;
      if(blob&&view.createImageBitmap){
        try {bitmap=await view.createImageBitmap(blob);} catch { /* The same-origin image decoder is the fallback. */ }
      }
      if(!bitmap&&!disposed&&active.get(key)===entry)bitmap=await readImage('shots/'+key+'.webp','high');
      if(disposed||active.get(key)!==entry){bitmap?.close?.();return;}
      entry.bitmap=bitmap;revision++;
    })().catch(()=>{if(!disposed)revision++;});
  }
  function keep(keys) {
    for(const [key,entry] of active)if(!keys.includes(key)){drop(entry);active.delete(key);}
    keys.forEach(request);
  }
  let warmed=false;
  async function warm() {
    if(warmed||disposed)return;
    warmed=true;
    let next=0;
    async function lane() {while(!disposed&&next<chunks.length)await getBlob(chunks[next++]);}
    await Promise.all([lane(),lane(),lane()]);
  }
  // Limit decoded HD memory to the current and next six-frame strips. The small
  // sheets remain available for frame-accurate late entry while HD is decoding.
  function common(shot,frame,reduced) {
    if(reduced){keep([]);return {bitmap:images.get('orbit-held'),single:true,quality:'held'};}
    const relative=frame-SHARED[shot][0],index=Math.floor(relative/6),key=shot+'-'+index;
    const next=chunks[chunks.indexOf(key)+1];
    keep(next?[key,next]:[key]);void warm();
    const hd=active.get(key)?.bitmap;
    if(hd)return {bitmap:hd,cw:648,ch:1152,cols:3,cell:relative%6,quality:'full'};
    return {bitmap:images.get(shot),cw:144,ch:256,cols:8,cell:relative,quality:'preview'};
  }
  const ready=Promise.all([walkReady,face,lids,held,...small]).then(values=>{
    if(!disposed&&!view.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      if(!active.size)keep(['step-0']);
      void warm();
    }
    return !disposed&&values.every(Boolean);
  });
  return {art, images, ready, common,
    get revision(){return revision;},
    get dress(){return dress;},
    prewarm(key){keep([key]);void warm();},
    dispose(){
      if(disposed)return;disposed=true;controller.abort();
      for(const cancel of [...pending])cancel();
      for(const entry of active.values())drop(entry);
      active.clear();compressed.clear();images.clear();
      for(const name of names)delete crew[name];
      for(const c of surfaces)c.width=c.height=1;
      surfaces.length=0;dress=null;
    }
  };
}
