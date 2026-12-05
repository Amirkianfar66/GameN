import {publicCast} from '../../runtime/assets.mjs';
import {paintBoarding,WIDTH,HEIGHT} from '../../source/scene.mjs';
import {loadFilm,SHARED} from './assets.mjs';
import {paintGlanceLight} from './dressing.mjs';
import {frameTiming,heldFrame} from './timeline.mjs';

const handles=new WeakMap();
function release(state){if(--state.users===0)state.pack.dispose();}
export function prepareBoardingAtLastLight(doc,{roster}) {
  const names=publicCast(roster),state={doc,names,users:1,pack:loadFilm(doc,names)};
  const handle={ready:state.pack.ready,dispose(){if(handles.delete(handle))release(state);}};
  handles.set(handle,state);return handle;
}
function acquire(doc,roster,prepared) {
  const names=publicCast(roster),state=handles.get(prepared);
  if(state?.doc===doc&&state.names.join(',')===names.join(',')){state.users++;return state;}
  return {doc,names,users:1,pack:loadFilm(doc,names)};
}
export function createBoardingAtLastLightScene(holder,{roster,prepared}={}) {
  const doc=holder.ownerDocument,canvas=doc.createElement('canvas');
  canvas.className='boarding-at-last-light-film';
  canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('2d',{alpha:false});
  if(!g)throw new Error('Boarding needs a 2D canvas.');
  const state=acquire(doc,roster,prepared),{names,pack}=state;
  const stats={samples:0,shot:null,artworkReady:false,quality:'loading'};
  holder.append(canvas);
  let lastKey='',disposed=false;
  function paint(elapsedMs,{width,height,variant='full'}={}) {
    if(disposed||!Number.isFinite(elapsedMs))return;
    if(!(width>0&&height>0))({width,height}=holder.getBoundingClientRect());
    if(!(width>0&&height>0))return;
    const dpr=Math.min(2,doc.defaultView.devicePixelRatio||1);
    const unit=Math.max(1,Math.min(WIDTH/9,Math.round(Math.min(width/9,height/16)*dpr)));
    const real=Math.max(0,Math.min(299,Math.floor(elapsedMs*30/1000+1e-8)));
    const reduced=variant==='reduced',frame=reduced?heldFrame(real):real;
    const timing=frameTiming(frame),shot=timing.name;
    const key=[unit,variant,frame,pack.revision].join('/');
    if(key===lastKey)return;
    lastKey=key;
    if(canvas.width!==unit*9||canvas.height!==unit*16){canvas.width=unit*9;canvas.height=unit*16;}
    g.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    stats.samples++;stats.shot=shot;stats.artworkReady=false;stats.quality='loading';
    if(Object.hasOwn(SHARED,shot)){
      const sample=pack.common(shot,frame,reduced);
      if(sample.bitmap){
        if(sample.single)g.drawImage(sample.bitmap,0,0,WIDTH,HEIGHT);
        else g.drawImage(sample.bitmap,(sample.cell%sample.cols)*sample.cw,Math.floor(sample.cell/sample.cols)*sample.ch,
          sample.cw,sample.ch,0,0,WIDTH,HEIGHT);
        stats.artworkReady=true;stats.quality=sample.quality;return;
      }
    }else if(shot==='glance'&&pack.art.crew[names[0]].portrait){
      if(!reduced)pack.prewarm('launch-0');
      paintBoarding(g,pack.art,names,timing.sourceTime);
      paintGlanceLight(g,timing.progress);
      stats.artworkReady=true;stats.quality='full';return;
    }else if((shot==='exterior'||shot==='gangway')&&pack.dress){
      if(!reduced)pack.prewarm('step-0');
      if(shot==='exterior')pack.art.berth=pack.dress.dock(timing.local);
      else pack.art.threshold=pack.dress.ramp(timing.local);
      paintBoarding(g,pack.art,names,timing.sourceTime);
      stats.artworkReady=true;stats.quality='full';return;
    }
    // A cold or failed load leaves the screen owner's existing countdown in charge.
    g.fillStyle='#0c1115';g.fillRect(0,0,WIDTH,HEIGHT);
  }
  return {ready:pack.ready,stats,paint,
    dispose(){if(disposed)return;disposed=true;canvas.remove();canvas.width=canvas.height=1;release(state);}
  };
}
