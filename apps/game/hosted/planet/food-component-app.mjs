import {createFoodHoldInput, createFoodTaskController, readPlanetFood, readPlanetView} from '@mothership/game';
import {foodGauge, mountFood, mountFoodNotice} from '../../../../design/phone-ui/components/food/food.mjs';
import {foodComponentInput, foodNoticeInput} from './food-component-input.mjs';

export {foodGauge as canonicalFoodGauge};

/** Keep live contacts and receipt recovery with the controller while Designer's surface draws its inputs. */
function mountCanonicalFoodSurface(root, controller, {identities, game, assets, preferences, renderer, readClock}) {
 const document = root.ownerDocument;
 const hold = createFoodHoldInput({down:() => controller.holdDown(), up:() => controller.holdUp(), held:() => {
  const {physicalHolding, needsContactOff} = controller.getModel();
  return physicalHolding || needsContactOff;
 }});
 const clock = {now:() => {
  const reading = readClock();
  return reading.status === 'synced' ? reading.serverNowMs : null;
 }};
 let chrome = {active:false, exclusive:false, top:null, bottom:null};
 function reportChrome(changes) {
  chrome = {...chrome, ...changes};
  renderer.foodSurface(chrome);
 }
 const component = mountFood(root, {assets, status:'concealed'}, {
  onHold(contact) {
   if ('pointerId' in contact) hold.pointerDown(contact.pointerId);
   else if ('key' in contact) hold.keyDown(contact.key, contact.repeat);
   else hold.assistiveClick();
  },
  onLetGo(contact) {
   if ('pointerId' in contact) hold.pointerUp(contact.pointerId);
   else hold.keyUp(contact.key);
  },
  onReleaseAll:() => hold.releaseAll(),
  onPress:name => controller.press(name),
  onAsk:seat => controller.ask(seat),
  onAnswer:answer => controller.answer(answer),
  onWithdraw:() => controller.withdraw(),
  onNavigate:target => renderer.navigate(target),
  onSurface:reportChrome,
  onBars:reportChrome,
 });
 let disposed = false, drawing = false, dirty = false, lastView = null, lastCommand = null, serial = 0;
 let textScale = preferences().textScale;
 function pressKey(commandId) {
  if (commandId !== lastCommand) { lastCommand = commandId; serial++; }
  return `press-${serial}`;
 }
 function refresh() {
  if (disposed) return;
  // Releasing a contact during a surface change can synchronously publish a new controller model.
  if (drawing) { dirty = true; return; }
  drawing = true;
  try {
   do {
    dirty = false;
    const model = controller.getModel(), prefs = preferences();
    const input = foodComponentInput(model, game.getModel(), {identities:identities(), boardMode:renderer.view, bars:renderer.bars(),
     clock, reducedMotion:prefs.reduced, pressKey});
    if (input.status === 'concealed') { lastView = null; lastCommand = null; }
    else {
     if (model.view === lastView) delete input.view;
     lastView = model.view;
    }
    component.update(input);
    if (prefs.textScale !== textScale) { textScale = prefs.textScale; component.relayout(); }
   } while (dirty);
  } finally { drawing = false; }
 }
 const stop = controller.subscribe(refresh), stopOrdinary = game.subscribe(refresh);
 document.addEventListener('mothership:preferences-change', refresh);
 return {openTasks:() => component.openTasks(), refresh, release:() => hold.releaseAll(),
  dispose() {
   if (disposed) return;
   disposed = true;
   stop(); stopOrdinary();
   document.removeEventListener('mothership:preferences-change', refresh);
   component.dispose();
   hold.dispose();
   lastView = lastCommand = null;
  },
 };
}

export function mountCanonicalFoodApp(root, {session,game,transport,binding,ports,recovery,assets,preferences,renderer}) {
 const readClock = () => transport.readClock?.() ?? {status:'unsynced'};
 const controller = createFoodTaskController(session.foodTransport(), {...ports,recovery}, {binding,readClock});
 const host = root.ownerDocument.createElement('div');
 root.append(host);
 let identities = transport.identities?.() ?? [];
 let view = mountCanonicalFoodSurface(host, controller, {identities:() => identities,game,assets,preferences,renderer,readClock});
 const stop = transport.listen({matchId:binding.matchId,seatId:binding.seatId}, {
  snapshot(snapshot) {
   const ordinary = readPlanetView(snapshot.value,binding.matchId,binding.seatId);
   const food = ordinary && readPlanetFood(snapshot,ordinary,binding.seatId);
   if (!ordinary || !food?.playerView) { controller.disconnect('authorization'); return; }
   identities = transport.identities?.() ?? identities;
   const accepted = controller.observe(food.playerView, {matchId:ordinary.matchId,versions:food.playerView.versions,
    phaseId:ordinary.phase.id,round:ordinary.round,serverNowMs:food.serverTimeMs}, snapshot.fresh);
   if (accepted && controller.getModel().canCheck) void controller.checkReceipts();
  },
  error:kind => controller.disconnect(kind ?? 'network'),
 });
 function detach() { view?.dispose(); view = null; host.remove(); }
 return {
  controller,recovery,detach,
  setVisible(value) { if (!value) view?.release(); controller.setVisible(value); },
  openTasks() { view?.openTasks(); },
  refresh() { view?.refresh(); },
  dispose() { detach(); stop(); controller.dispose(); },
 };
}

export function mountCanonicalFoodPublic(host, game, bars) {
 const notice = mountFoodNotice(host);
 let previous = null;
 const stop = game.subscribe(model => {
  const input = foodNoticeInput(model, bars().top);
  const key = JSON.stringify(input);
  if (key !== previous) { notice.update(input); previous = key; }
 });
 return {dispose() { stop(); notice.dispose(); host.remove(); }};
}
