const COVERED_BY='.fs-card,.fs-panel,.fs-banner,.tb,.tabs,.sheet,.scrim';

/** The galley stencil in the released 2D crate rotates about the crate's center. */
function svgCrateFrame(svg) {
 const stamp=[...svg.querySelectorAll('g[transform^="rotate("]')].findLast(node=>node.children.length===2&&
  node.firstElementChild.getAttribute('opacity')==='0.85'&&node.lastElementChild.getAttribute('stroke-width')==='5');
 const pose=stamp?.getAttribute('transform').match(/^rotate\(([-.\d]+) ([-.\d]+) ([-.\d]+)\)$/);
 const matrix=svg.getScreenCTM();
 if(!pose||!matrix)return null;
 const centre=svg.createSVGPoint();centre.x=Number(pose[2]);centre.y=Number(pose[3]);
 const point=centre.matrixTransform(matrix),box=svg.getBoundingClientRect();
 return {x:point.x-box.left,y:point.y-box.top,width:box.width,height:box.height,below:0};
}

function visibleCrate(document,element,point) {
 if(!point||!element||element.closest('[hidden],[inert]'))return null;
 const {x,y,width,height,below}=point,box=element.getBoundingClientRect();
 if(![x,y,width,height,below].every(Number.isFinite)||x<0||y<0||x>=width||y>=height||box.width<=0||box.height<=0)return null;
 const px=x*box.width/width,py=y*box.height/height;
 const hit=document.elementFromPoint(box.left+px,box.top+py);
 if(!hit||!element.closest('.fs-screen')?.contains(hit)||hit.closest(COVERED_BY))return null;
 return {y:py,width:box.width,height:box.height,below};
}

function usablePanel(document,frame,food) {
 const button=frame.querySelector('#food-panel-main');
 if(!button||button.closest('[hidden],[inert],:disabled,[aria-disabled="true"]'))return null;
 const act=button.dataset.act;
 if(!(act==='release'&&food.canPanelRelease||act==='lock'&&food.canPanelLock))return null;
 const {left,top,width,height}=button.getBoundingClientRect();
 return width>0&&height>0&&button.contains(document.elementFromPoint(left+width/2,top+height/2))?act:null;
}

/** Local, opt-in observation after the component's render. The paint can still precede display scan-out. */
export function observeFoodSurfaceTiming(root,timing,model) {
 const document=root.ownerDocument,win=document.defaultView;
 let raf=null,painted=null;
 function readFrame() {
  raf=win.requestAnimationFrame(readFrame);
  const food=model(),current=food.view?.participantTask;
  if(document.visibilityState!=='visible'||!food.visible||!food.fresh||current?.selfControl!=='PANEL'){timing.clearFrame();return;}
  const frame=root.querySelector('.planet-food[data-food-component][data-screen="food-task"]:not([hidden])');
  if(!frame){timing.clearFrame();return;}
  const in3d=frame.hasAttribute('data-room3d'),source=in3d?'food-room3d':'food-svg';
  let crate=null;
  if(timing.needsCrateFrame(current)){
   if(in3d){
    const canvas=frame.querySelector('.fs-room-live'),drawn=painted?.task;
    if(canvas&&canvas===painted?.canvas&&drawn?.taskId===current.taskId&&drawn.revision===current.revision)
     crate=visibleCrate(document,canvas,painted.room.crateFrame());
   }else{
    const svg=frame.querySelector('.fs-view .fs-art svg');
    if(svg&&svg.getBoundingClientRect().width>0)crate=visibleCrate(document,svg,svgCrateFrame(svg));
   }
  }
  timing.panelFrame(current,{source,crate,control:usablePanel(document,frame,food)});
 }
 function stop(){
  if(raf!==null)win.cancelAnimationFrame(raf);
  raf=null;timing.clearFrame();
 }
 return {
  setActive(active){if(active){if(raf===null)raf=win.requestAnimationFrame(readFrame);}else stop();},
  trackRoom(room,canvas){
   if(typeof room.crateFrame!=='function')return room;
   let task=null;
   return {...room,
    update(next,at){room.update(next,at);task=next;},
    render(size){const drew=room.render(size);if(drew)painted={room,canvas,task};return drew;},
    dispose(){if(painted?.canvas===canvas)painted=null;room.dispose();},
   };
  },
  dispose(){stop();painted=null;},
 };
}
