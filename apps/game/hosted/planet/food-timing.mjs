// Optional, local User Timing marks for a two-operator playtest. Nothing is uploaded.
// The two devices share the match clock. Each mark keeps its clock uncertainty.
export function createFoodTiming(win, readClock) {
 if (new URLSearchParams(win.location.search).get('foodTiming') !== '1' || !win.performance?.mark) return null;
 const prefix = 'gamen.food.';
 let slot = 0, sequence = 0, activeInput = null, task = null, lastView = -1;
 let baseline = null, lifted = null, lastControl = null;
 function mark(stage, detail = {}) {
  if (!task || win.document.visibilityState === 'hidden') return;
  const clock = readClock();
  if (clock?.status !== 'synced') return;
  const name = prefix + (slot++ % 128);
  try {
   win.performance.clearMarks(name);
   win.performance.mark(name, {detail: {stage, taskStart:task.startedAt, control:task.selfControl,
    serverMs:clock.serverNowMs, uncertaintyMs:clock.uncertaintyMs, ...detail}});
  } catch { /* Older browsers can play without User Timing detail support. */ }
 }
 function panelFrame(current,{source,crate,control}) {
  if (!task || current.taskId !== task.taskId || task.selfControl !== 'PANEL' || win.document.visibilityState === 'hidden') return;
  const {id,generation,state}=current.crate;
  if(baseline&&(baseline.source!==source||baseline.id!==id||baseline.generation!==generation||!crate||
   baseline.width!==crate.width||baseline.height!==crate.height||baseline.below!==crate.below))baseline=null;
  if(crate&&state==='INTAKE')baseline={id,generation,source,...crate};
  else if(crate&&baseline&&lifted&&!lifted.seen&&['LIFTING','HELD'].includes(state)&&baseline.y-crate.y>=1){
   lifted.seen=true;mark('partner-moving-frame',{liftAt:lifted.at,source});
  }
  if (control !== lastControl) {
   lastControl=control;
   if(control==='release'||control==='lock')mark('panel-usable',{action:control,liftAt:lifted?.at??null,bladeAt:current.panel.blade.changedAt,source});
  }
 }
 function needsCrateFrame(current) {
  const {id,state}=current.crate;
  return state==='INTAKE'||lifted&&!lifted.seen&&baseline?.id===id&&['LIFTING','HELD'].includes(state);
 }
 return {
  intent(input, run) {
   const previous = activeInput;
   activeInput = {input, attempt:++sequence};
   try { mark('input', activeInput); return run(); }
   finally { activeInput = previous; }
  },
  transport(wire) {
   return {...wire, async command(request) {
    const c = request.command;
    const input = c.type === 'TASK_PRESS' && (c.input.kind === 'HOLD' ? 'HOLD_' + c.input.edge : c.input.kind);
    const trial = input && activeInput?.input === input ? activeInput : null, start = task?.startedAt;
    if (trial) mark('dispatch', trial);
    const reply = await wire.command(request);
    const receipt = reply?.receipt;
    if (trial && start === task?.startedAt) mark('receipt', {...trial,
     status:receipt?.status ?? 'unknown', acceptedAt:receipt?.status === 'accepted' ? receipt.receivedAt : null});
    return reply;
   }};
  },
  view(next) {
   if (!next || next.taskId !== task?.taskId) {
    lastView = -1; baseline = null; lifted = null; lastControl = null;
   }
   task = next;
   if (!task || task.selfControl !== 'PANEL' || task.revision <= lastView) return;
   lastView = task.revision;
   const lift = task.events.events.findLast(e => e.kind === 'LIFTED' && e.crateId === task.crate.id);
   if (lift && lift.cursor !== lifted?.cursor) {
    lifted = {cursor:lift.cursor, at:lift.at, seen:false};
    mark('partner-lift-view', {liftAt:lift.at});
   }
  },
  frame(current, nodes) {
   if (!task || current.taskId !== task.taskId || task.selfControl !== 'PANEL' || win.document.visibilityState === 'hidden') return;
   let crate=null;
   if(needsCrateFrame(current)){
    const piece = nodes.art.querySelector('[data-food-piece="crate"]');
    const rect = piece?.getBoundingClientRect(), scene = piece?.ownerSVGElement?.getBoundingClientRect();
    if(rect?.width>0&&rect.height>0&&scene?.width>0)crate={y:rect.top+rect.height/2-scene.top,width:scene.width,height:scene.height};
   }
   const b = nodes.buttons.get('food-panel-main');
   const control = b && !nodes.controls.inert && !b.hidden && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b.dataset.act : null;
   panelFrame(current,{source:'legacy-svg',crate,control});
  },
  needsCrateFrame,
  panelFrame,
  clearFrame(){baseline=null;lastControl=null;},
 };
}
