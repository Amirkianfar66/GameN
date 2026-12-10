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
   // A resting sample must predate the witnessed lift, even after reconnects.
   if (current.crate.state === 'INTAKE' || lifted && !lifted.seen && baseline?.id === current.crate.id) {
    const piece = nodes.art.querySelector('[data-food-piece="crate"]');
    const rect = piece?.getBoundingClientRect(), scene = piece?.ownerSVGElement?.getBoundingClientRect();
    if (rect?.width > 0 && rect.height > 0 && scene?.width > 0) {
     const centre = rect.top + rect.height / 2 - scene.top;
     if (current.crate.state === 'INTAKE') baseline = {id:current.crate.id, centre, width:scene.width, height:scene.height};
     else if (baseline.width !== scene.width || baseline.height !== scene.height) baseline = null;
     else if (baseline.centre - centre >= 1) {
      lifted.seen = true; mark('partner-moving-frame', {liftAt:lifted.at});
     }
    }
   }
   const b = nodes.buttons.get('food-panel-main');
   const act = b && !nodes.controls.inert && !b.hidden && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b.dataset.act : null;
   if (act !== lastControl) {
    lastControl = act;
    if (act === 'release' || act === 'lock') mark('panel-usable', {action:act, liftAt:lifted?.at ?? null, bladeAt:current.panel.blade.changedAt});
   }
  }
 };
}
