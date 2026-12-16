import {disposeCrewMounts,setCrewMountActivity,setCrewPictureSurface} from '../crew-runtime.mjs';
import {PLANET_ACTION_LABELS,planetBlackholePresentation,planetPanelRequestText,planetHasPrivateFeedback} from '@mothership/presentation';
import {slotRects} from '../board-v2-drawing/fit-four.mjs';
import {BOARD_ROOMS,sceneOf,slotsOf,LOCATION_OF} from '../board-v2-drawing/slots-four.mjs';
import {boardV2SceneFrame,paintBoardV2} from '../board-v2-scene.mjs';
import {createBoardV2Films} from '../board-v2-films.mjs';
import {labelBox} from '../board-v2-drawing/label-box.mjs';
import {createBoardV2Blackout} from '../board-v2-blackout.mjs';
import {createBoardV2Capsule} from '../board-v2-capsule.mjs';
import {createPlanetRescuePainter} from './rescue.mjs';
import {createPlanetMotion,planetOutcomeWords,planetOutcomeTakesPrecedence} from './motion.mjs';
import {createPlanetLibrary} from './library.mjs';
import {createPlanetCinematic} from './cinematic.mjs';
import {phoneLayouts,phoneRoom,createBlackoutGeometry} from './phone-layout.mjs';
import {labelPhoneControl,phoneActionIcon} from './phone-controls.mjs';
import {createFoodUi} from './food-ui.mjs';
import {foodGauge} from './food-gauge.mjs';
import {FRAME} from '../scene-drawing/body.mjs';
import {INJURED} from '../scene-drawing/gestures.mjs';
import {outfitFor} from '../scene-drawing/wardrobe.mjs';
import {mountRoomScene,roomSceneFrame,roomScenePlaces,ROOM_SCENE_DEFAULTS} from '../../../../design/phone-ui/components/room-scene/room-scene.mjs';
import {mountPainted,paintedView} from '../../../../design/phone-ui/components/room-scene/painted.mjs';
import {fixedRoomLayer} from './fixed-rooms.mjs';
import {createRoomPictureCheck} from './room-picture-availability.mjs';
import {roomSceneArtReady,roomSceneHandlers,roomSceneInput,roomSceneInputKey,roomSceneKey,roomSceneLifecycle,roomSceneOverlays,roomScenePeople,roomSceneStatus,wantsRoomScene} from './room-scene-input.mjs';
import {mountPhoneShell} from '../../../../design/phone-ui/components/phone-shell/phone-shell.mjs';
import {connectShellLifecycle,createServerClock,ownPersonSeen,phaseClosed,shellFocusOrder,shellHandlers,shellHostSheet,shellInput,shellHeldEnter,shellOpenerKeeps,shellRuns,shellSheetEntered,shellSheetFocus,shellStatus,SHELL_SHEET_TITLE} from './shell-input.mjs';
import {mountActionCheck,mountActions,mountAfterRegister,mountOutcomeUnknown,mountPassNote,mountTargetList} from '../../../../design/phone-ui/components/actions/actions.mjs';
import {actionsCancel,actionsFlow,actionsHandlers,actionsHeard,actionsPart,actionsRefusal,foodTaskTile,holdActionsPick,supportsFoodTaskTile} from './actions-input.mjs';
import {mountPanels} from '../../../../design/phone-ui/components/panels/panels.mjs';
import {panelsHandlers,panelsPart,panelsView} from './panels-input.mjs';
import {mountPromises} from '../../../../design/phone-ui/components/promises/promises.mjs';
import {PROMISE_COMMANDS,promisesDrafting,promisesFlow,promisesHandlers,promisesPart,promisesRefusal,withoutRefusal} from './promises-input.mjs';
import {PHASE_CLOSED_WORDS,refusalStatus} from './refusal-words.mjs';
import {mountWindows} from '../../../../design/phone-ui/components/windows/windows.mjs';
import {windowsFlow,windowsHandlers,windowsPart} from './windows-input.mjs';
import {mountBallot,mountVoteResult,resultWords} from '../../../../design/phone-ui/components/vote/vote.mjs';
import {mountOfficeDecisions} from '../../../../design/phone-ui/components/office-decisions/office-decisions.mjs';
import {ballotTitle,decisionSeatId,matchDecision,voteResult} from './decisions-input.mjs';
import '../../../../design/phone-ui/components/vote/vote.css';
import '../../../../design/phone-ui/components/office-decisions/office-decisions.css';
import {privateMatchPart,matchPerson,talkCapsuleView} from './private-match-input.mjs';
import {mountCardSheet} from '../../../../design/phone-ui/components/card/card.mjs';
import {mountCaptainConsole} from '../../../../design/phone-ui/components/captain-console/captain-console.mjs';
import {mountCodeResult,mountFinalCode,mountScanGuess,mountScanResult} from '../../../../design/phone-ui/components/hacker/hacker.mjs';
import {mountPanelKeypad,mountPanelStatus} from '../../../../design/phone-ui/components/hospital-panel/hospital-panel.mjs';
import {mountCapsule,mountClaim,mountDeclare,mountTalkWait} from '../../../../design/phone-ui/components/private-talk/private-talk.mjs';
import {END_BEATS,mountEndScene} from '../../../../design/phone-ui/components/end-scene/end-scene.mjs';
import {mountEndRoles} from '../../../../design/phone-ui/components/end-roles/end-roles.mjs';
import '../../../../design/phone-ui/components/role-stage/role-card.css';
import '../../../../design/phone-ui/components/card/card.css';
import '../../../../design/phone-ui/components/captain-console/captain-console.css';
import '../../../../design/phone-ui/components/hacker/hacker.css';
import '../../../../design/phone-ui/components/hospital-panel/hospital-panel.css';
import '../../../../design/phone-ui/components/private-talk/private-talk.css';
import '../../../../design/phone-ui/components/end-scene/end-scene.css';
import '../../../../design/phone-ui/components/end-roles/end-roles.css';

// BEGIN round stamp, the pre-game connection's part 9 (release 4 of the owner's plan of 16 November 2026): Designer's
// round stamp (#288, "ROUND 1" over the room as Round 1 begins) on the shell's cover, with the shell connection's
// moment and clock (G18: roundStart, serverClock). Mounted while Round 1's Before turns shows the room; disposed when
// the window ends, the room view leaves, or the renderer is disposed. It takes no taps and draws nothing private.
import {mountRoundStamp} from '../../../../design/phone-ui/components/round-stamp/round-stamp.mjs';
import '../../../../design/phone-ui/components/round-stamp/round-stamp.css';
import {roundStampInput} from './pregame-input.mjs';
import {roundStart} from './shell-input.mjs';
// END round stamp

const number=id=>id?`Player ${id.slice(5)}`:'—';
const putBox=(node,r)=>{if(!r)return;for(const k of ['left','top','width','height'])if(Number.isFinite(r[k]))node.style[k]=`${r[k]}px`;};
const roomFor=slot=>BOARD_ROOMS.find(room=>slotsOf(room,9).some(s=>s.id===slot));
const [rigX,rigY,rigSide]=FRAME.box,[rigAnchorX,rigAnchorY]=FRAME.anchor;
/** Actions' parts by name (actions-input.mjs actionsPart), the sheets that are theirs alone, and the actions its tiles show. */
const ACTIONS_PARTS=Object.freeze({tiles:mountActions,list:mountTargetList,check:mountActionCheck,after:mountAfterRegister,unknown:mountOutcomeUnknown,pass:mountPassNote});
const ACTIONS_KINDS=new Set(['action-check','action-after','action-unknown','action-list','pass']);
const PRIVATE_PARTS=Object.freeze({card:mountCardSheet,'captain-console':mountCaptainConsole,
 'code-pick':mountFinalCode,'code-result':mountCodeResult,'scan-guess':mountScanGuess,'scan-result':mountScanResult,
 'panel-keypad':mountPanelKeypad,'panel-status':mountPanelStatus,'talk-declare':mountDeclare,'talk-wait':mountTalkWait,'talk-claim':mountClaim});
const SHEET_ONLY=new Set(['VOTE','SUBMIT_CODE','PANEL_CODE','APPOINT_OFFICER','BLOCK_MOVE',...PROMISE_COMMANDS]);

let paintedNightSequence=0;

/** Native consumer renderer: public scene DTOs feed approved pure drawings, never legacy wire views. */
export function mountPlanetRenderer(root,controller,{cinematics=[],music=null,returnToLobby=null,settings=null,food=null,reconnect=null,hostSheet=null}={}){
 const document=root.ownerDocument,win=document.defaultView;
 const library=createPlanetLibrary(document);
 const el=(tag,text=null,cls=null)=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,act,value=null)=>{const n=el('button',text);n.type='button';n.dataset.planetAction=act;if(value!==null)n.dataset.value=value;return n;};
 root.classList.add('ms-shell','planet-app');root.dataset.boardLayout='board-v2';root.dataset.screen='match';
 // The match's frame is Designer's phone shell (design/phone-ui/components/phone-shell; the owner's plan of
 // 16 November 2026, release 2): its top bar, tabs, target bar, chip, banners, toast and the docked sheet's
 // frame. This renderer gives it this phone's input (shell-input.mjs), mounts the stage in it, the game's own
 // sheet content in its sheet body and Food's gauge beside its clock, and owns its lifecycle.
 // What the old header also said for screen readers stays, unseen: the offices, the shared checkpoint and the
 // current step (#ms-action-step, which the board's position targets name as their description).
 const facts=el('div',null,'ms-visually-hidden planet-match-facts'),offices=el('small'),checkpoint=el('small',null,'planet-shared-checkpoint'),instruction=el('p');
 instruction.id='ms-action-step';facts.append(offices,checkpoint,instruction);
 const foodUi=createFoodUi(document),foodClock=foodUi.h('span.planet-food.fs-clock.food-native-clock');let gaugeDoses=null;
 const stage=el('main',null,'planet-stage');stage.setAttribute('aria-label','Ship view');
 const holder=el('div',null,'bv2-mount planet-board'),targets=el('div',null,'planet-targets');
 // The room scene's host: the room area between the bars, under the holder (which lays today's films over it).
 const sceneHost=el('div',null,'planet-room-scene');sceneHost.hidden=true;Object.assign(sceneHost.style,{position:'absolute',left:'0px',top:'0px'});
 // The game's own sheet content, in the shell's sheet body after Designer's part for that sheet, if any (release 3:
 // Actions' parts, actions-input.mjs); the sheets whose components have not come yet keep it.
 const sheetBody=el('div',null,'planet-sheet-body ms-private__panel');
 const status=el('p',null,'planet-status');status.setAttribute('role','status');
 const words=el('p',null,'ms-visually-hidden');words.setAttribute('aria-live','polite');
 const rosterText=el('ul',null,'ms-visually-hidden');rosterText.setAttribute('aria-label','Authorized board facts');
 const scrollSpace=el('div',null,'planet-scroll-space');scrollSpace.setAttribute('aria-hidden','true');
 const shellHost=el('div',null,'planet-shell-host');
 // The frozen Food port's shared display places its banner under `.planet-header` (food-app.mjs mountFoodPublic):
 // an empty, unseen box the height of the shell's top bar keeps that place.
 const barMeasure=el('div',null,'planet-header planet-bar-measure');barMeasure.setAttribute('aria-hidden','true');
 stage.append(sceneHost,holder,targets,scrollSpace);root.replaceChildren(shellHost,barMeasure,words,rosterText,facts);
 const media=win.matchMedia('(prefers-reduced-motion: reduce)'),motion=createPlanetMotion({transitDurationMs:cinematics.find(c=>c.name==='transit')?.durationMs??0}),capsule=createBoardV2Capsule(),blackout=createBoardV2Blackout(),films=createBoardV2Films(root,holder),rescue=createPlanetRescuePainter(holder),cinematic=createPlanetCinematic(holder,cinematics,music?(movie,visible)=>music.video('public-movie',movie,visible):undefined);
 let checkpointText='';
 let model=null,layout=null,frame=null,raf=null,disposed=false,more=false,uiKey=null,lastPanel='board',sceneMode='room',currentRoom='room-a',allLayouts=null;
 let foodSurface={active:false,exclusive:false,top:null,bottom:null};
 const blackoutGeometry=createBlackoutGeometry();let targetKey=null,lastOwnRoom=null,lastOwnTalk=null;
 let scene=null,sceneOn=false,sceneKey=null,sceneInput=null,sceneMarks=null,sceneRunning=true,blurred=false;
 // The shell's state here: its last input, the frame of its open sheet, the board's List, the round last seen
 // live (the reconnecting bar names it), a toast (kept, so it shows its whole time once), its layout, and the
 // model painted before this one (a phase that closed under an open choice is told from the two: phaseClosed()).
 let shellKey=null,shellFrame=null,listOpen=false,listKey=null,lastRound=null,ownSeen=null,seenVersions=null,toast=null,shellRunning=true,shellStage=null,choosing=false,opener=null,before=null,sheetWas=null,sheetNow=null,sheetEntered=false,confirmWas=false,pressed=null;
 // The match's trusted server time (G18), observed on each model: the round stamp's clock, with shell-input.mjs roundStart().
 const serverClock=createServerClock({monotonic:()=>win.performance.now()});
 // Actions (release 3): this phone's own pick in its action (actions-input.mjs actionsFlow), and the part mounted
 // in the shell's sheet body for Actions' sheet ({ name, key, host, input, mount }).
 let flow=null,part=null;
 // Promises (release 3): this phone's own view and draft in the promises component's sheet (promises-input.mjs promisesFlow).
 let promises=null;
 // Windows (release 3): this phone's own drawing, Show and the drawing just shown, in the windows component's sheet
 // (windows-input.mjs windowsFlow). Dropped when hidden, put away or concealed, as the game's own local drawings were.
 let windows=null;
 let decision=null,privatePart=null,skippedBlock=null,voteCover=null,talkStage=null,terminal=null;
 let cardView='card',cardHidden=false,hospitalFromPanels=false;
 // A refused command's words in the open sheet (R2 with A3): they go at the player's next intent, any tap in the sheet
 // or out of it (`calm`); `said` is the last words shown there, which the status line then doesn't repeat
 // (refusal-words.mjs refusalStatus).
 let said=null;
 const calm=()=>{if(actionsRefusal(flow))flow=null;promises=withoutRefusal(promises);};
 // The shell's own element (its mount's `element`) holds its controls: the sheet's footer actions and the controls
 // the focus returns to are found there by their intents.
 // The confirm step's action, Actions' Register or the game's confirm, once that step is reached in a sheet that stays
 // (renderUI). While the shell holds the focus on its root, a control of its own has just ended and the shell's hand-back
 // follows this render: it goes first. No drawn state reaches this wait under #307's title rule (the match check's
 // mutations); it is kept for the order (the Lead Designer, 19 November 2026).
 const focusConfirm=id=>{
  if(document.activeElement===shell.element)return;
  const selector=id?'[data-value="'+id+'"]':':is([data-value="register"],[data-value="confirm"])';
  const action=shell.element?.querySelector('[data-intent="sheet-action"]'+selector);
  if(action&&!action.disabled&&action.getAttribute('aria-disabled')!=='true')action.focus({preventScroll:true});
 };
 // Where the focus goes (the Lead Designer, 18 November 2026; shell-input.mjs shellSheetEntered() and shellSheetFocus()).
 // Another sheet opened or took the place of the one before: its title (`focusTitle`, at the shell's change, below),
 // unless a tab, the round button, Promises or the menu opened it and has the focus: that control keeps it. The same
 // sheet stays and one of its own controls ended: its footer, Close, Back. No sheet open afterwards: as before.
 // `sheetWas` and `sheetNow` are the open sheet's id before and after the shell's last change.
 const focusTitle=()=>shell.element?.querySelector(SHELL_SHEET_TITLE)?.focus({preventScroll:true});
 const focusBack=ended=>{const pick=shellFocusOrder(opener,{choosing,sheet:shellSheetFocus(ended,sheetWas,sheetNow)}).map(css=>shell.element?.querySelector(css)).find(Boolean);pick?.focus({preventScroll:true});};
 const openPanel=(panel,fromPanels=false)=>{
  hospitalFromPanels=panel==='hospital'&&fromPanels;
  more=false;calm();controller.openPanel(panel);
 };
 const begin=type=>{more=false;calm();controller.begin(type,{manualCode:type==='SUBMIT_CODE'});};
 const dismiss=()=>{more=false;listOpen=false;calm();controller.dismiss();};
 const openFoodTasks=()=>{dismiss();food?.openTasks();};
 const foodTaskFor=current=>supportsFoodTaskTile?foodTaskTile(current,!!food,!blurred&&food?.canOpenTasks(current)===true):null;
 // Every tap that chooses goes through Actions' handlers: they keep this phone's pick (the model has none at the
 // check, A2) and replay a move's room and position (actions-input.mjs actionsHandlers).
 const actions=actionsHandlers({model:()=>controller.getModel(),begin,choose:value=>controller.choose(value),confirm:()=>controller.confirm(),dismiss,openPanel,
  openFoodTask:openFoodTasks,foodTaskFor,
  hold:pick=>{flow=holdActionsPick(flow,controller.getModel(),pick);},focusReturn:()=>focusBack(),live:()=>!disposed&&!!model});
 // The Panels tab's rows open the game's own panels, as its buttons did (panels-input.mjs panelsHandlers).
 const panelTaps=panelsHandlers({openPanel:panel=>openPanel(panel,true),focusReturn:()=>focusBack(),live:()=>!disposed&&!!model});
 // The Promises sheet's taps change this phone's view and draft, then paint; Offer, Accept and Decline make the
 // controller's own draft and confirm it (promises-input.mjs promisesHandlers).
 const promiseTaps=promisesHandlers({model:()=>controller.getModel(),flow:()=>promises,setFlow:next=>{promises=next;render(controller.getModel());},
  begin,choose:value=>controller.choose(value),confirm:()=>controller.confirm(),focusReturn:()=>focusBack(),live:()=>!disposed&&!!model});
 // The Windows sheet's drawing is kept as the component reports it, then paints; Show makes the controller's own
 // draft of it and confirms it (windows-input.mjs windowsHandlers).
 const windowTaps=windowsHandlers({model:()=>controller.getModel(),flow:()=>windows,setFlow:next=>{windows=next;render(controller.getModel());},
  showDrawing:(windowId,drawing)=>controller.showDrawing(windowId,drawing),confirm:()=>controller.confirm(),focusReturn:()=>focusBack(),live:()=>!disposed&&!!model});
 const choose=value=>actions.choose(value);
 function chooseDecision(type,value){
  if(controller.getModel().action?.type!==type)begin(type);
  if(controller.getModel().action?.type===type)controller.choose(value);
 }
 function chooseAndFocus(type,value,button){
  chooseDecision(type,value);
  const action=controller.getModel().action;
  if(action?.type===type&&action.canConfirm&&action.selected.includes(value))focusConfirm(button);
 }
 function confirmDecision(type){if(controller.getModel().action?.type===type)void controller.confirm();}
 const paintCurrent=()=>render(controller.getModel());
 const privateTaps={
  onView:view=>{cardView=view;paintCurrent();},
  onShow:()=>{cardHidden=false;paintCurrent();},
  onGuess:side=>controller.choose(side),
  onSide:side=>chooseDecision('DECLARE_HACK_SIDE',side),
  onPick:seat=>{const type=privatePart?.name==='panel-keypad'?'PANEL_CODE':'SUBMIT_CODE';chooseDecision(type,typeof seat==='number'?decisionSeatId(seat):seat);},
  onPlate:plate=>begin(plate==='release'?'CAPTAIN_RELEASE':'CAPTAIN_EJECT'),
  onFocusReturn:()=>focusBack(),
  action(id,sheetId){
   if(privatePart?.frame.id!==sheetId)return false;
   switch(privatePart.name){
    case 'card':if(id==='hide'){cardHidden=true;paintCurrent();}break;
    case 'scan-guess':if(id==='scan')confirmDecision('SCAN');else if(id==='cancel')begin('SCAN');break;
    case 'code-pick':if(id==='next'||id==='back')controller.reviewCode(id==='next');else if(id==='submit')confirmDecision('SUBMIT_CODE');break;
    case 'panel-keypad':if(id==='submit')confirmDecision('PANEL_CODE');break;
    case 'talk-declare':if(id==='declare'&&privatePart.input.selected){chooseDecision('DECLARE_HACK_SIDE',privatePart.input.selected);confirmDecision('DECLARE_HACK_SIDE');}break;
    case 'captain-console':if(id==='cancel')openPanel('captain');else if(id==='release'||id==='eject')confirmDecision(id==='release'?'CAPTAIN_RELEASE':'CAPTAIN_EJECT');break;
    default:if(id==='done')dismiss();
   }
   return true;
  },
 };
 const decisionTaps={
  onSelect:seat=>chooseAndFocus('VOTE',decisionSeatId(seat),'vote'),
  onChoose:seat=>{
   const type=model.privateArea?.office?.type;
   if(type==='APPOINT_OFFICER'||type==='BLOCK_MOVE')chooseAndFocus(type,decisionSeatId(seat),type==='APPOINT_OFFICER'?'appoint':'block');
  },
  onDirection:direction=>{chooseDecision('CHOOSE_NAV_DIRECTION',direction);confirmDecision('CHOOSE_NAV_DIRECTION');},
  onFocusReturn:()=>focusBack(),
  action(id,sheetId){
   if(decision?.frame.id!==sheetId||privatePart)return privateTaps.action(id,sheetId);
   if(sheetId==='ballot'){
    const picked=decision.input.selected;
    if(id==='abstain'||id==='vote'&&picked){chooseDecision('VOTE',id==='abstain'?'abstain':decisionSeatId(picked));confirmDecision('VOTE');}
   }else if(id==='appoint')confirmDecision('APPOINT_OFFICER');
   else if(id==='acknowledge'){begin('CONFIRM_NAVIGATION');confirmDecision('CONFIRM_NAVIGATION');}
   else if(id==='block')confirmDecision('BLOCK_MOVE');
   else if(id==='skip'&&decision.input.view==='block'&&model.action?.step!=='sending'){skippedBlock=model.phase.id;dismiss();}
   return true;
  },
 };
 // Cancel: back to the tiles (a refused Register's held check too, R2), a move back to choosing, or only closed
 // (actionsCancel); the rest as before.
 const cancel=where=>{if(model.action?.type==='SCAN'){openPanel('actions');return;}const next=actionsCancel(controller.getModel(),{where,flow});if(next==='tiles'){flow=null;openPanel('actions');}else if(next==='restart')actions.onTile('MOVE');else dismiss();};
 const shell=mountPhoneShell(shellHost,{},shellHandlers({
  live:()=>!disposed&&!!model,
  openPanel,begin,
  confirm:()=>void controller.confirm(),
  dismiss,
  retry:()=>void controller.retry(),
  checkReceipt:()=>void controller.checkReceipt(),
  cancelTarget:()=>cancel('target'),
  cancelCheck:()=>cancel('check'),
  toggleView:()=>{calm();switchView();},
  showBoard:()=>{calm();sceneMode='board';uiKey=null;render(controller.getModel());},
  openList:()=>{calm();listOpen=true;render(controller.getModel());},
  closeList:()=>{calm();listOpen=false;render(controller.getModel());},
  reconnect:()=>reconnect?.(),
  layout:()=>render(controller.getModel()),
  // `pressed` is the shell control pressed in this task: it is gone again before anything else can open a sheet.
  opened:detail=>{opener=detail;pressed=detail;queueMicrotask(()=>{if(pressed===detail)pressed=null;});},
  focusReturn:ended=>focusBack(ended),
  // The host sheet (hostSheet: { frame(), mount(body), action(id), back(), close(), toast() }), while it is the open sheet.
  host:hostSheet&&{open:()=>shellFrame?.kind==='host',action:id=>{hostSheet.action(id);if(model)render(controller.getModel());},
   back:()=>{hostSheet.back();uiKey=null;if(model)render(controller.getModel());},close:()=>hostSheet.close()},
  // The Promises sheet's footer (Next, Back, Offer, Accept, Decline) and the Back in its head (release 3).
  promises:{action:id=>promiseTaps.action(id),back:()=>promiseTaps.back()},
  // The Windows sheet's footer (Show, Done); its Back returns to Panels, as every panel page's (release 3).
  windows:{action:id=>windowTaps.action(id)},
  decisions:decisionTaps,
 }));
 shell.stage.append(stage);
 // The status line and first-round stamp use the shell's cover below its controls.
 shell.slot('cover').append(status);
 // BEGIN round stamp (part 9): one stamp at most, keyed on what it draws; it runs while the shell runs.
 let roundStamp=null,roundStampKey=null,roundStampRunning=true;
 function syncRoundStamp(status){
  const next=roundStampInput(roundStart(model),{clock:serverClock.current(),status,reducedMotion:reduced(),room:sceneMode==='room'});
  if(!next){disposeRoundStamp();return;}
  const key=JSON.stringify({...next,clock:next.clock!==null});
  if(!roundStamp){roundStamp=mountRoundStamp(shell.slot('cover'),next);roundStampKey=key;roundStampRunning=true;}
  else if(key!==roundStampKey){roundStampKey=key;roundStamp.update(next);}
  if(shellRunning!==roundStampRunning){roundStampRunning=shellRunning;if(shellRunning)roundStamp.resume();else roundStamp.suspend();}
 }
 function disposeRoundStamp(){if(!roundStamp)return;roundStamp.dispose();roundStamp=null;roundStampKey=null;}
 // END round stamp
 const rects=(room,count,panel)=>sceneMode==='room'?allLayouts.roomPresses[room]:allLayouts.boardPresses[room];
 const reduced=()=>model?.motion==='reduced'||document.documentElement.dataset.motion==='reduced'||media.matches;
 const completeArt=()=>{const loaded=new Set((document.documentElement.dataset.art??'').split(' '));return ['public-board','player-ui','roles','scene-art','abilities','board-v2-art','board-v2-motion-art','board-v2-films-art'].every(name=>loaded.has(name));};
 const artForRoom=room=>room==='hospital'?
  [{id:'back',cssVar:'--board-v2-film-scenes-hospital-ward-four-back',sceneDepth:-1000},...Object.entries(sceneOf(room,model.playerCount).layers).map(([id,layer])=>({id,cssVar:`--board-v2-film-scenes-hospital-ward-four-${id}`,sceneDepth:layer.depth}))]:
  [{id:'back',cssVar:`--bm-scene-${room}-back`,sceneDepth:-1000},...Object.entries(sceneOf(room,model.playerCount).layers).map(([id,layer])=>({id,cssVar:`--bm-scene-${room}-${id.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}`,sceneDepth:layer.depth}))];
 const addText=(text,tag='p')=>sheetBody.append(el(tag,text));
 const beginButton=type=>{const b=labelPhoneControl(button(PLANET_ACTION_LABELS[type],'begin',type),PLANET_ACTION_LABELS[type],phoneActionIcon(type));b.id=`planet-action-${type}`;b.classList.add('planet-action-tile');return b;};
 // An action's body. Its name is the sheet's title and its Pass, Vote or Register is the sheet's footer action
 // (shell-input.mjs shellSheet); choosing on the scene or the board shows the target bar instead.
 function renderAction(){
  const action=model.action;
  if(!action.confirmation)addText(action.prompt);
  if(action.confirmation)addText(action.confirmation);
  if(action.type==='PANEL_CODE')sheetBody.append(library.panelConsole(model,model.privateArea));
  const choices=el('div',null,['PANEL_CODE','SUBMIT_CODE'].includes(action.type)?'planet-number-grid':'planet-choice-grid');
  const visibleChoices=action.type==='DECLARE_HACK_SIDE'&&action.step==='faction'?['Blue','Red','Alien'].map(value=>({value,label:value})):action.choices;
  for(const choice of visibleChoices){const b=button(choice.label,'choose',choice.value);b.id=`planet-choice-${choice.value}`;b.disabled=!action.choices.some(c=>c.value===choice.value);library.decorateChoice(b,action,choice);choices.append(b);}sheetBody.append(choices);
 }
 /** The game's own content for the shell's open sheet (`sheetFrame`, from shellSheet); its title, Back, Close and footer are the shell's. */
 function renderUI(sheetFrame){
  const focus=document.activeElement?.id,onTitle=!!document.activeElement?.matches?.(SHELL_SHEET_TITLE);
  sheetBody.replaceChildren();
  if(model.concealed){more=false;return;}
  if(!sheetFrame)return;
  const p=model.privateArea;
  // Actions' own sheets are its parts' alone (syncSheetPart): "Outcome unknown", the check, After Register, Pass and its List.
  if(ACTIONS_KINDS.has(sheetFrame.kind)){/* Nothing of the game's. */}
  // The board's List (sheet 29) for the other actions: the same choice as text, which the old target bar carried as "Target list".
  else if(sheetFrame.kind==='target-list'){for(const choice of model.action.choices)if(/^seat-[1-9]$/.test(choice.value)){const who=model.identities.find(i=>i.seatId===choice.value),b=button(`${who?.displayName??choice.label} · ${number(choice.value)}`,'choose',choice.value);b.id=`planet-list-${choice.value}`;sheetBody.append(b);}}
  else if(sheetFrame.kind==='private-match'){
   if(privatePart?.name==='card'&&!cardHidden&&p?.role){
    const abilities=p.abilities;
    if(cardView==='knowledge'&&p.role.name==='Engineer'&&abilities?.engineerCapture){
     const capture=abilities.engineerCapture;
     addText(`Captured in Round ${capture.round}: ${capture.seatIds.map(number).join(', ') || 'no players'}.`);
    }
    if(cardView==='resources'){
     if(p.role.name==='Hacker'&&abilities?.scanBlockedThroughRound!=null&&model.round<=abilities.scanBlockedThroughRound)
      addText('Scan blocked through Round '+abilities.scanBlockedThroughRound+'.');
     for(const grant of abilities?.protectionGrants??[])
      addText('Protection for '+number(grant.targetSeatId)+' from Round '+grant.activeFromRound+': '+(grant.consumed?'consumed':'registered')+'.');
     const file=library.roleFile(model,p);if(file)sheetBody.append(file);
    }
   }
  }
  else if(sheetFrame.kind==='action')renderAction();
  else if(sheetFrame.kind==='settings')settings?.(sheetBody);
  else if(sheetFrame.kind==='host')hostSheet?.mount(sheetBody);
  else if(sheetFrame.kind==='dark'){addText('People and windows are hidden.');if(model.panel==='actions')for(const o of p?.offers??[])sheetBody.append(beginButton(o.type));}
  else if(sheetFrame.kind==='expired'){/* The title says it: waiting for the server. */}
  // Keep the Tasks row for the prior Actions component. Players still gets the public away status.
  else if(sheetFrame.kind==='panels'){
   const view=panelsView(model);
   if(view==='list'&&!supportsFoodTaskTile&&food&&model.food)sheetBody.append(button('Tasks','food-tasks'));
   if(view==='players'&&model.food?.step?.kind==='AWAY')for(const seat of model.board?.seats??[]){const who=model.identities.find(i=>i.seatId===seat.seatId);addText(`${number(seat.seatId)} · ${who?.displayName??''} · ${model.food.step.awaySeatIds.includes(seat.seatId)?'Away on the Food Supply Task':`${seat.location??'Off board'} · ${seat.health}${seat.jailed?' · Detained':''}`}`);}
  }
  // Promises are the promises component's alone (syncSheetPart): the list, the six kinds, Jail Vote's player, the terms and an incoming offer.
  else if(sheetFrame.kind==='promises'){/* Nothing of the game's. */}
  // Windows are the windows component's alone (syncSheetPart): this room's windows, the drawing box and the shown drawing.
  else if(sheetFrame.kind==='windows'){/* Nothing of the game's. */}
  else if(sheetFrame.kind==='navigation'){
   const setting=planetHasPrivateFeedback(model.versions)&&model.phase?.kind==='NAV_SETTING';if(setting)addText('The course is being set.');if(p?.navigation){const picture=library.route(p.navigation);if(picture)sheetBody.append(picture);addText(`Position: ${p.navigation.position}`);if(!setting)addText(`Final direction: ${p.navigation.direction??'awaiting resolution'}`);if(p.offers?.some(o=>o.type==='CHOOSE_NAV_DIRECTION'))sheetBody.append(beginButton('CHOOSE_NAV_DIRECTION'));if(p.offers?.some(o=>o.type==='CONFIRM_NAVIGATION'))sheetBody.append(beginButton('CONFIRM_NAVIGATION'));}
   else addText('Current route and direction are private to the offices.');
  }else if(sheetFrame.kind==='hospital'){
   addText('One patient attempt with the Doctor’s original player number. A registered request resolves later.');
   if(model.board?.seats.some(s=>s.seatId===model.ownSeatId&&s.location==='Hospital'&&s.health!=='Eliminated'))sheetBody.append(library.panelConsole(model,p));
   const requestText=planetPanelRequestText(p?.panelRequest);if(requestText)addText(requestText);
   if(p?.panelAttemptSpent){if(!requestText)addText('Your panel attempt is spent.');}else if(p?.offers?.some(o=>o.type==='PANEL_CODE'))sheetBody.append(beginButton('PANEL_CODE'));else addText('The panel is not currently available.');
  }else if(sheetFrame.kind==='actions'){
   if(!supportsFoodTaskTile&&food&&model.food)sheetBody.append(button('Tasks','food-tasks'));
  }
  mountSheetBody();
  // A choice made inside a sheet that stays the same sheet (a name in the ballot) moves on to its confirm action, as
  // before: from the sheet's title too, once, when that step is reached. A sheet that has just opened leaves the
  // focus where the shell's change put it (its title, or the control that opened it), and so does every later
  // drawing of it.
  const confirmNow=model.action?.step==='confirm',reached=confirmNow&&!confirmWas&&!sheetEntered;confirmWas=confirmNow;
  if(focus&&!(onTitle&&reached)&&root.querySelector(`[id="${CSS.escape(focus)}"]`))root.querySelector(`[id="${CSS.escape(focus)}"]`).focus({preventScroll:true});
  else if(reached)focusConfirm();
 }
 /** The game's content goes in the shell's sheet body, after the sheet's Designer part; with none, it leaves. A new sheet (a new id) starts with an empty body. */
 function mountSheetBody(){const body=shell.sheetBody;if(body&&sheetBody.childNodes.length){if(sheetBody.parentNode!==body)body.append(sheetBody);}else sheetBody.remove();}
 /**
  * The open sheet's Designer part: Actions' for Actions' sheet (actions-input.mjs actionsPart), the panels
  * component for the Panels tab (panels-input.mjs panelsPart), or the promises component for Promises
  * (promises-input.mjs promisesPart). Mounted in the shell's sheet body, first, on entering
  * its sheet or step; updated on its input; disposed on another step, another sheet, or when the sheet closes, as it
  * does when concealed or reconnecting, since the model then withholds the panel and the action.
  */
 function syncSheetPart(status){
  const selected=privatePart??decision;
  const decided=selected?.frame.id===shellFrame?.id?selected:null;
  const want=decided??actionsPart(model,{frame:shellFrame,flow,reducedMotion:reduced(),foodTask:foodTaskFor(model)})??panelsPart(model,{frame:shellFrame,status,reducedMotion:reduced()})
   ??promisesPart(model,{frame:shellFrame,flow:promises,status,reducedMotion:reduced()})
   ??windowsPart(model,{frame:shellFrame,flow:windows,status,reducedMotion:reduced()}),host=shell.sheetBody;
  if(part&&(!want||!host||part.name!==want.name||part.key!==want.key||part.host!==host))closeSheetPart();
  if(!want||!host)return;
  const key=JSON.stringify(want.input);
  if(!part){
   const mount=want.name==='panels'?mountPanels(host,want.input,panelTaps):want.name==='promises'?mountPromises(host,want.input,promiseTaps)
    :want.name==='windows'?mountWindows(host,want.input,windowTaps)
    :want.name==='ballot'?mountBallot(host,want.input,decisionTaps)
    :want.name==='office'?mountOfficeDecisions(host,want.input,decisionTaps)
    :PRIVATE_PARTS[want.name]?PRIVATE_PARTS[want.name](host,want.input,privateTaps):ACTIONS_PARTS[want.name](host,want.input,actions);
   part={name:want.name,key:want.key,host,input:key,mount};
   host.prepend(part.mount.element);if(!shellRunning)part.mount.suspend?.();
  }else if(key!==part.input){part.input=key;part.mount.update(want.input);}
 }
 function closeSheetPart(){if(!part)return;part.mount.dispose();part=null;}
 const privateRoom=fixedRoomLayer('private'),jailRoom=fixedRoomLayer('jail');
 function closeTalkStage(){privateRoom.clear();talkStage?.mount.dispose();talkStage=null;}
 const capsuleVisible=()=>!model.concealed&&!blurred&&document.visibilityState==='visible'&&win.navigator.onLine!==false;
 function syncTalkStage(status){
  const {stage:size,covered}=shell.layout();
  const view=talkCapsuleView(model,{...size,visible:status==='live'&&capsuleVisible()});
  if(talkStage&&talkStage.scope!==view?.scope)closeTalkStage();
  if(!view)return;
  if(view.expired){
   // The deadline closes the private controls. Only an already mounted picture of this pair can wait for the room.
   if(talkStage&&!talkStage.held){talkStage.held=true;privateRoom.hold();talkStage.mount.suspend();}
   return;
  }
  const {pair,scope}=view;
  const key=JSON.stringify([pair,size,covered,model.versions,model.ownSeatId,reduced()]);
  const input={status,pair,size,covered:covered.bottom,viewer:model.ownSeatId,versions:model.versions,reducedMotion:reduced(),clock:serverClock.current(),interactive:false};
  if(!talkStage)talkStage={scope,key,held:false,mount:mountCapsule(shell.stage,input)};
  else if(talkStage.key!==key){talkStage.key=key;talkStage.mount.update(input);}
  privateRoom.sync(talkStage.mount.element,input);
  if(talkStage.held){talkStage.held=false;if(shellRunning)talkStage.mount.resume();}
  else if(!shellRunning)talkStage.mount.suspend();
 }
 function closeTerminal(){
  if(!terminal)return;
  terminal.observer?.disconnect();terminal.roles.dispose();terminal.scene.dispose();terminal=null;
 }
 function syncTerminal(active,status){
  if(!active){closeTerminal();return;}
  const {stage:size,safe}=shell.layout();
  if(size.width<=0||size.height<=0)return;
  const clock=serverClock.current(),window={id:model.phase.id,startedAt:model.phase.startedAt};
  const sceneInput={window,clock,result:model.result,round:model.round,size,safe:{top:safe.top},status,reducedMotion:reduced()};
  const reveal=model.endReveal;
  const roster=reveal?.roles.map(({seatId})=>matchPerson(model,seatId))??[];
  const teams=Object.fromEntries((model.board?.seats??[]).filter(seat=>seat.revealedFaction&&roster.some(person=>person.seat===seat.seatId))
   .map(seat=>[seat.seatId,seat.revealedFaction]));
  const rolesInput={window,clock,reveal,roster,teams,viewer:model.ownSeatId,versions:model.versions,status,
   safe:{bottom:safe.bottom},interactive:!!returnToLobby?.enabled(),reducedMotion:reduced(),
   showAt:model.result.reason==='ARRIVAL'?END_BEATS.arrival.words:END_BEATS.none.words};
  if(!terminal){
   const scene=mountEndScene(shell.stage,sceneInput);
   const roles=mountEndRoles(shell.slot('cover'),{...rolesInput,clear:{top:scene.layout()?.titleBottom??null}},
    {onReturnToLobby:()=>returnToLobby?.activate(),onFocusReturn:()=>focusBack()});
   const observer=win.ResizeObserver?new win.ResizeObserver(()=>roles.update({clear:{top:scene.layout()?.titleBottom??null}})):null;
   const title=scene.element.querySelector('.ms-es-title');if(title)observer?.observe(title);
   terminal={scene,roles,observer};
  }else{
   terminal.scene.update(sceneInput);
   terminal.roles.update({...rolesInput,clear:{top:terminal.scene.layout()?.titleBottom??null}});
  }
  if(!shellRunning){terminal.scene.suspend();terminal.roles.suspend();}
 }
 function closeVoteCover(){voteCover?.mount.dispose();voteCover=null;}
 function syncVoteCover(result){
  if(voteCover&&voteCover.key!==result?.key)closeVoteCover();
  if(!result)return;
  const key=JSON.stringify(result.input);
  if(!voteCover)voteCover={key:result.key,input:key,mount:mountVoteResult(shell.slot('cover'),result.input)};
  else if(key!==voteCover.input){voteCover.input=key;voteCover.mount.update(result.input);}
 }
 /** The first tab: Board and Room switch the view on this phone only (today's Board button); it never sends a move. */
 function switchView(){sceneMode=sceneMode==='room'?'board':'room';if(sceneMode==='room'&&!model.action&&lastOwnRoom)currentRoom=lastOwnTalk?'capsule':lastOwnRoom;uiKey=null;if(model.action)render(controller.getModel());else controller.dismiss();}
 /** The shell's own motion (a toast, a long press) runs only while the page shows and the window has the focus. */
 function syncShellActivity(){const run=shellRuns({visible:document.visibilityState==='visible',blurred});if(run!==shellRunning){shellRunning=run;if(run){shell.resume();part?.mount.resume?.();if(!talkStage?.held)talkStage?.mount.resume();terminal?.scene.resume();terminal?.roles.resume();}else{shell.suspend();part?.mount.suspend?.();if(!talkStage?.held)talkStage?.mount.suspend();terminal?.scene.suspend();terminal?.roles.suspend();}}}
 // The room view on a player's phone is the room scene's (design/phone-ui/components/room-scene; the
 // owner, 15 November 2026, for all five rooms). This renderer gives it the room's inputs, sends its taps
 // to the controller and owns its lifecycle; the board view, the capsule and the display stay on paintBoardV2.
 function retireBoardPaint(){films.clear();rescue.clear();cinematic.clear();clearBlocks();disposeCrewMounts(holder);holder._boardV2Paint?.board?.remove();holder.replaceChildren();delete holder._boardV2Paint;}
 const roomPictures=createRoomPictureCheck(win);
 let paintedNight=null;
 function clearPaintedNight(){paintedNight?.layer.remove();paintedNight=null;}
 function closeScene(){jailRoom.clear();roomPictures.clear();clearPaintedNight();if(!scene)return;scene.dispose();scene=null;sceneKey=null;sceneInput=null;sceneMarks=null;sceneRunning=true;}
 function syncSceneActivity(){if(!scene)return;const run=document.visibilityState==='visible'&&!blurred&&!model?.concealed&&!foodSurface.exclusive;if(run!==sceneRunning){sceneRunning=run;if(run)scene.resume();else{jailRoom.clear();scene.suspend();}}}
 function paintScene(){
  const size=shellStage??{width:allLayouts.width,height:allLayouts.stageHeight};
  putBox(sceneHost,{left:0,top:0,...size});
  // The shell's boxes over the room (room scene 0.6.0): a choice's bar and the "Other rooms · n" chip, measured where
  // the shell draws them, in the scene's own pixels. Offered people and positions step clear of them.
  const overlays=roomSceneOverlays(sceneHost.getBoundingClientRect(),[...shellHost.querySelectorAll('.ms-ps-target,.ms-ps-chip')].map(node=>node.getBoundingClientRect()));
  const input=roomSceneInput(model,{room:currentRoom,size,dark:blackout.sample()?.dark===true,reducedMotion:reduced(),interactive:!foodSurface.active,artReady:roomSceneArtReady(document.documentElement.dataset),monotonic:()=>win.performance.now(),flow,overlays});
  // The pack hides the room's own control under a docked sheet (the shell's handoff, "A sheet").
  if(shellFrame)input.control=null;
  if(!scene){
   // The scene hands the focus back when its focused person or position goes: with a sheet open (the check a choice
   // opened), to that sheet's title; otherwise as the shell's own hand-back goes, Cancel first while choosing. The
   // jump to Register is gone (the Lead Designer, 18 November 2026).
   scene=mountRoomScene(sceneHost,input,roomSceneHandlers({choose,openPanel,focusNext:()=>{if(shellFrame)focusTitle();else focusBack();}}));
   sceneKey=roomSceneKey(model);sceneInput=roomSceneInputKey(input);sceneRunning=true;syncSceneActivity();
  }else{const key=roomSceneInputKey(input);if(key!==sceneInput){sceneInput=key;scene.update(input);}}
  roomPictures.inspect(scene,input);
  if(sceneRunning&&!sceneHost.hidden&&!talkStage&&!terminal&&input.room==='jail')jailRoom.sync(scene.element,input);
  else jailRoom.clear();
  return sceneOverlay(input);
 }
 /** Today's films and effects in the scene's own films container (room-scene 0.4.0), which makes no stacking
  * context, so their z-indexes interleave with the room as on the board: one section per room, the current
  * one framed by the scene's layout(), the others by its framing and hidden, as the board's other rooms were. */
 function sceneOverlay(input){
  const shown=scene.layout(),insets=ROOM_SCENE_DEFAULTS.insets,count=model.playerCount;
  let owned=holder._boardV2Paint;
  if(!owned?.scene){
   const board=el('div',null,'planet-scene-films');Object.assign(board.style,{position:'absolute',pointerEvents:'none'});
   owned=holder._boardV2Paint={scene:true,board,rooms:new Map(),actors:new Map(),capsuleActors:new Map()};
  }
  if(owned.board.parentNode!==scene.films)scene.films.append(owned.board);putBox(owned.board,{left:0,top:0,...input.size});
  // The scene's people as the films see the board's actors: a detached stub each, whose figure a film hides
  // (a stand-in) or moves (the recoil). sceneFilmMarks() reads them back for the scene to draw.
  const here=new Set(shown.people.map(p=>String(p.seat)));
  for(const seat of here)if(!owned.actors.has(seat)){const actor=el('div');actor.append(el('span',null,'bv2-figure'));owned.actors.set(seat,actor);}
  for(const seat of owned.actors.keys())if(!here.has(seat))owned.actors.delete(seat);
  const away=new Set(model.food?.step?.kind==='AWAY'?model.food.step.awaySeatIds:[]);
  const seats=(model.board?.seats??[]).filter(s=>!away.has(s.seatId)).map(s=>({...s,...model.identities.find(i=>i.seatId===s.seatId)}));
  const rooms=[],presses={},boxes={},panels={};
  for(const room of BOARD_ROOMS){
   const here=room===currentRoom,slots=slotsOf(room,count);let f,panel,places;
   if(here){f={k:shown.frame.k,tx:shown.frame.tx,ty:shown.frame.ty};panel={width:shown.frame.panel.width,height:shown.frame.panel.height,cap:insets.top,pad:insets.bottom};places=shown.places.map(p=>({id:p.slot,left:p.left,top:p.top,side:p.side}));}
   else{const state={room,roster:count,size:input.size,insets,people:roomScenePeople(model,room),lighting:'lit',hold:null,roomArt:input.roomArt},framed=roomSceneFrame(state,null);
    f={k:framed.k,tx:framed.tx,ty:framed.ty};panel=framed.panel;places=roomScenePlaces(state,framed).map(p=>({id:p.id,left:p.left,top:p.top,side:p.side}));}
   presses[room]=places.map(p=>{const slot=slots.find(s=>s.id===p.id);return {...p,press:[f.tx+slot.pressAt[0]*f.k,f.ty+slot.pressAt[1]*f.k],badge:[f.tx+slot.badgeAt[0]*f.k,f.ty+slot.badgeAt[1]*f.k],frame:f};});
   // Who is where in the current room only while the scene's lit room shows them (layout().people).
   const present=here?new Set(shown.people.map(p=>String(p.seat))):null;
   const figures=seats.filter(s=>s.location===LOCATION_OF[room]&&(!present||present.has(s.seatId))).flatMap(s=>{
    const slot=slots.find(x=>x.id===s.slotId),rect=presses[room].find(r=>r.id===s.slotId);if(!slot||!rect)return [];
    const unit=slot.scale*f.k,gesture=s.health==='Eliminated'?slot.down:s.health==='Injured'?`${slot.gesture}${INJURED}`:slot.gesture;
    return [{seatId:s.seatId,slotId:slot.id,characterId:s.characterId,displayName:s.displayName,health:s.health,location:s.location,jailed:s.jailed===true,gesture,outfit:outfitFor(s.location),mirror:slot.mirror,depth:slot.depth,slot,sceneFrame:f,
     body:{left:f.tx+slot.at[0]*f.k-(rigAnchorX-rigX)*unit,top:f.ty+slot.at[1]*f.k-(rigAnchorY-rigY)*unit,side:rigSide*unit},press:rect,name:{left:rect.left+rect.side/2,top:Math.min(panel.height-panel.pad-26,rect.top+rect.side-2)}}];
   });
   rooms.push({room,panel,frame:f,figures,layers:[]});boxes[room]={left:0,top:0,...input.size};panels[room]=panel;
   let section=owned.rooms.get(room);
   if(!section){section=el('div',null,'planet-scene-room');section.dataset.room=room;section.setAttribute('aria-hidden','true');Object.assign(section.style,{position:'absolute',overflow:'hidden',pointerEvents:'none'});owned.rooms.set(room,section);owned.board.append(section);}
   putBox(section,{left:0,top:0,width:panel.width,height:panel.height});section.hidden=!here;
  }
  return {input,sceneFrame:shown.frame,frame:{rooms,problems:[]},layout:{fits:true,board:{shell:{border:0,top:0},navTop:input.size.height,boxes,panels},contentHeight:input.size.height},rects:room=>presses[room],people:shown.people};
 }
 /** The films' stand-ins and the recoil, read back from the actor stubs, for the scene to draw (room-scene 0.4.0). */
 function sceneFilmMarks(){
  const owned=holder._boardV2Paint;if(!scene||!owned?.scene)return;
  const standIns=[];let brace=null;
  for(const [seat,actor]of owned.actors){const figure=actor.firstChild,moved=/^(-?[\d.]+)px (-?[\d.]+)px$/.exec(figure.style.translate);
   if(figure.style.visibility==='hidden')standIns.push(seat);if(moved&&(Number(moved[1])||Number(moved[2])))brace={seat,dx:Number(moved[1]),dy:Number(moved[2])};}
  const key=JSON.stringify([standIns,brace]);if(key!==sceneMarks){sceneMarks=key;scene.update({standIns,brace});}
 }
 function visibleForScore(node){
  if(!node?.isConnected||node.closest('[hidden],[inert]')||node.style.opacity==='0')return false;
  const box=node.getBoundingClientRect(),clip=shell.stage.getBoundingClientRect();
  return box.width>0&&box.height>0&&box.left<clip.right&&box.right>clip.left&&box.top<clip.bottom&&box.bottom>clip.top;
 }
 function scoreBoard(sample,capsuleFrame){
  const event=sample.items.find(entry=>entry.occurrence?.audience.kind==='public'&&
   (entry.kind==='medical'&&entry.clinical==='HEALED'?rescue:films).hasVisibleEvent(entry.event.eventId,visibleForScore));
  if(event)return event.t;
  if(capsuleFrame.animate&&['result','exit'].includes(capsuleFrame.stage)&&visibleForScore(holder._boardV2Paint?.capsule))return capsuleFrame.t;
  return null;
 }
 function paint(){
  if(disposed||!model)return;raf=null;
  if(stage.hidden){
   cinematic.clear();music?.frame('board-vignette',null);
   // The canonical ending exposes its last drawn frame. Its no-winner field and its held poster are quiet.
   const frame=music&&terminal?.scene.frame();
   const playing=frame?.kind==='arrival'&&frame.shown&&frame.running&&!frame.still&&!frame.reduced
    &&frame.status==='live'&&shellRunning&&visibleForScore(terminal.scene.element);
   music?.frame('arrival',playing?frame.t:null);
   if(playing)raf=win.requestAnimationFrame(paint);
   return;
  }
  music?.frame('arrival',null);
  const sample=motion.sample();films.beforePaint();clearBlocks();
  const view=frame&&layout?.fits&&sceneOn?paintScene():null,shown=view?.frame??frame,where=view?.layout??layout,presses=view?view.rects:rects;
  if(frame&&layout?.fits){
   if(!view){
    const choosing=SHEET_ONLY.has(model.action?.type)?[]:model.action?.choices??[],choices=choosing.filter(c=>/^seat-[1-9]$/.test(c.value)).map(c=>({...c,label:`${model.identities.find(i=>i.seatId===c.value)?.displayName??number(c.value)} · ${number(c.value)}`,id:`planet-seat-${c.value}`}));
    paintBoardV2(holder,frame,layout.board.boxes,{artForRoom,choices,marks:model.action&&!SHEET_ONLY.has(model.action.type)?{picked:model.action.selected,numbered:['SUPPLY','SUBMIT_CODE'].includes(model.action.type)}:null,capsule:model.dark?null:capsule.sample(),canMove:model.surface==='player'&&sceneMode==='board',blackout:blackout.sample(),versions:model.versions,reducedMotion:reduced()});
    for(const [id,node]of holder._boardV2Paint?.rooms??[])node.hidden=sceneMode==='room'&&id!==currentRoom;
    if(holder._boardV2Paint?.capsule)holder._boardV2Paint.capsule.hidden=sceneMode==='room'&&currentRoom!=='capsule';
    paintNight();
    for(const heading of holder.querySelectorAll('button[data-move-room]')){const available=!model.dark&&model.canMove&&model.moveRooms.includes(heading.dataset.moveRoom);heading.disabled=!available;heading.setAttribute('aria-disabled',String(!available));heading.setAttribute('aria-label',`Move to ${heading.dataset.moveRoom}${available?'':', unavailable'}`);}
   }
   const seats=(model.board?.seats??[]).map(seat=>({...seat,...model.identities.find(i=>i.seatId===seat.seatId)}));
   root.dataset.phoneView=model.panel==='card'?'actions':model.panel;
   films.paint({sample:{...sample,items:sample.items.filter(entry=>entry.kind!=='medical'||entry.clinical!=='HEALED')},frame:shown,board:{playerCount:model.playerCount},seats,geometry:{sceneOf,slotsOf,slotRects:presses},layout:where,enabled:completeArt()&&model.connection==='live'&&!model.concealed&&!model.phase?.expired,dark:model.dark||blackout.sample()?.dark===true,privateOpen:model.panel==='card',time:performance.now(),versions:model.versions});
   rescue.paint({entries:sample.items,frame:shown,seats,enabled:completeArt()&&model.connection==='live'&&!model.concealed&&!model.phase?.expired,dark:model.dark||blackout.sample()?.dark===true});
   // The Blackout film in the scene (sheet 30): its darkness while the scene is lit, and no markers.
   if(view){
    paintNight(shown,presses,view.input.lighting==='lit'&&!view.sceneFrame.view,false);
    paintRoomFlicker(view.input,view.sceneFrame);
   }
   for(const room of shown.rooms){const parent=holder._boardV2Paint?.rooms.get(room.room);if(!parent)continue;
    for(const slot of presses(room.room,model.playerCount,room.panel).filter(s=>['A1','A2','B1','B2'].includes(s.id))){let mark=parent.querySelector(`[data-library-station="${slot.id}"]`);if(!mark){mark=el('span',null,'planet-window-station');mark.dataset.libraryStation=slot.id;mark.setAttribute('aria-hidden','true');parent.append(mark);}mark.hidden=model.dark;putBox(mark,{left:slot.left+slot.side*.25,top:slot.top+slot.side*.7,width:slot.side*.5,height:slot.side*.3});}
   }
   // In the room scene its tags show the offices and its "Blocked" pill the Officer's block (room scene 0.6.0).
   if(!view){
    for(const actor of holder.querySelectorAll('.bv2-actor')){
     const seat=model.board?.seats.find(s=>s.seatId===actor.dataset.seat);let badge=actor.querySelector('.planet-office-badge');
     const label=[model.offices?.captainSeatId===actor.dataset.seat?'Captain':null,model.offices?.officerSeatId===actor.dataset.seat?'Officer':null].filter(Boolean).join(' · ');
     if(label){if(!badge){badge=el('b',null,'planet-office-badge');actor.append(badge);}badge.textContent=label;badge.dataset.officer=String(model.offices?.officerSeatId===actor.dataset.seat);const figure=frame.rooms.flatMap(r=>r.figures).find(f=>f.seatId===actor.dataset.seat);if(figure){badge.style.left=`${figure.press.left}px`;badge.style.top=`${figure.press.top-11}px`;badge.style.right='auto';}}else badge?.remove();
     let blocked=actor.querySelector('.planet-move-block');if(model.offices?.blockedSeatId===actor.dataset.seat){if(!blocked){blocked=el('span',null,'planet-move-block');blocked.setAttribute('aria-hidden','true');actor.append(blocked);}const figure=frame.rooms.flatMap(r=>r.figures).find(f=>f.seatId===actor.dataset.seat);if(figure){blocked.style.left=`${figure.press.left+figure.press.side-16}px`;blocked.style.top=`${figure.press.top}px`;}}else blocked?.remove();
    }
   }
  }
  if(!frame||!layout?.fits)rescue.clear();
  const scoreVisible=!!music&&model.connection==='live'&&!model.concealed&&!model.dark&&!blurred&&document.hasFocus()
   &&!foodSurface.active&&!foodSurface.exclusive&&!shellFrame&&!voteCover&&!reduced()&&!holder.hidden;
  const vignette=scoreVisible&&frame&&layout?.fits?scoreBoard(sample,capsule.sample()):null;
  music?.frame('board-vignette',vignette);
  const cinematicAnimating=cinematic.paint({visibleForMusic:scoreVisible?visibleForScore:null,model:{matchId:model.matchId,connection:model.connection,concealed:model.concealed||!document.hasFocus(),dark:model.dark,phase:model.phase,navigation:model.navigation,result:model.result},sample:{nowMs:sample.nowMs,special:sample.special.filter(e=>e.kind==='transit'&&e.occurrence?.audience.kind==='public').map(e=>({kind:e.kind,t:e.t}))},frame:shown,layout:where,reduced:reduced()});
  const blackhole=planetBlackholePresentation(model),synced=blackhole!==null||!model.concealed&&!model.dark&&sample.special.some(effect=>effect.kind==='blackhole');
  root.dataset.syncCue=String(synced);checkpoint.textContent=checkpointText+(blackhole?(blackhole.status==='presenting'?' · Ship synchronized':' · Waiting for server'):synced?' · BLACKHOLE synced':'');
  for(const effect of sample.special)if(effect.kind==='blocked')paintBlock(effect,shown);
  if(view)sceneFilmMarks();
  setCrewMountActivity(holder,model.connection==='live'&&!model.concealed&&!model.dark&&!model.phase?.expired);
  if(sample.animate||capsule.sample().animate||blackout.sample()?.animate||cinematicAnimating)raf=win.requestAnimationFrame(paint);
 }
 function clearBlocks(){for(const node of holder.querySelectorAll('.bv2-block-fx'))node.remove();for(const figure of holder.querySelectorAll('.bv2-figure'))figure.style.translate='0px 0px';
  const owned=holder._boardV2Paint;if(owned?.scene){for(const node of owned.board.querySelectorAll('.bv2-block-fx'))node.remove();for(const actor of owned.actors.values())actor.firstChild.style.translate='0px 0px';}}
 function paintBlock(effect,shown=frame){
  if(model.dark||blackout.sample()?.dark)return;
  const room=shown?.rooms.find(r=>r.figures.some(f=>f.seatId===effect.subjectId)),figure=room?.figures.find(f=>f.seatId===effect.subjectId),parent=holder._boardV2Paint?.rooms.get(room?.room);if(!figure||!parent)return;
  const f=effect.blockFrame,rect=figure.press,center=[rect.left+rect.side/2,rect.top+rect.side/2],group=el('div',null,'bv2-block-fx');group.dataset.blockId=effect.occurrence.id;group.setAttribute('aria-hidden','true');parent.append(group);
  const layer=(variable,opacity,scale=1)=>{const node=el('span');node.style.backgroundImage=`var(${variable})`;node.style.opacity=String(opacity);node.style.transform=`scale(${scale})`;putBox(node,{left:center[0]-rect.side,top:center[1]-rect.side,width:rect.side*2,height:rect.side*2});group.append(node);};
  layer('--board-v2-motion-fx-impact-1',f.star.on?1:0,f.star.scale);layer(`--board-v2-motion-fx-shield-${Math.max(1,f.shield.frame)}`,f.shield.opacity,f.shield.scale);layer('--board-v2-motion-fx-block-ring',f.ring.opacity,f.ring.scale);layer(`--board-v2-motion-fx-block-particles-${Math.max(1,f.particles.frame)}`,f.particles.opacity);
  const label=el('strong','ATTACK BLOCKED'),width=Math.min(128,room.panel.width-4),height=32,place=labelBox({rect:{...rect,press:center},panel:room.panel,size:[width,height],caption:{left:0,top:0,width:room.panel.width,height:room.panel.cap}});putBox(label,{...place,width,height});label.style.opacity=String(f.label.opacity);label.style.transform=`scale(${f.label.scale})`;group.append(label);
  for(const node of holder._boardV2Paint.actors.get(effect.subjectId)?.querySelectorAll('.bv2-figure')??[])node.style.translate=`${f.brace[0]}px ${f.brace[1]}px`;
 }
 // The two pre-cut dips and the fade back share the film's opacity. Paint its dark
 // picture from the same authorized camera as the lit one, including the actual windows.
 function paintRoomFlicker(input,framed){
  const opacity=blackout.sample()?.film.darkness??0;
  if(!framed.view||opacity<=0||input.lighting!=='lit'||input.status!=='live'||scene.element.hasAttribute('data-unavailable')){
   clearPaintedNight();return;
  }
  const key=JSON.stringify([input.room,framed.view,framed.k,framed.tx,framed.ty,input.size.width,input.size.height]);
  if(paintedNight?.key!==key){
   clearPaintedNight();
   const layer=el('div',null,'bv2-night-layer');
   layer.dataset.paintedNight=framed.view;layer.setAttribute('aria-hidden','true');layer.style.inset='0';
   scene.films.append(layer);
   const view=paintedView(input.room,input.roomArt,framed.view);
   const {skies}=mountPainted(document,layer,{room:input.room,view,frame:framed,size:input.size,dark:true,id:'planet-painted-night-'+(++paintedNightSequence)});
   const litSkies=[...scene.element.querySelectorAll('.ms-rs-layers .ms-rs-sky')];
   for(const sky of skies){
    const sameOpening=litSkies.find(n=>n.dataset.opening===sky.parentElement.dataset.opening);
    const lit=sameOpening?.getAnimations?.({subtree:true})[0];
    for(const animation of sky.getAnimations?.({subtree:true})??[]){
     if(lit?.currentTime!=null)animation.currentTime=lit.currentTime;
     if(lit?.playState!=='running')animation.pause();
    }
   }
   paintedNight={key,layer};
  }
  paintedNight.layer.style.opacity=String(opacity);
 }
 // The Blackout film (S1): the rooms' darkness and the position markers. In the room scene (sheet 30) only
 // the darkness is drawn, and only while the scene is lit (the flicker, the lights' return): in the dark the
 // scene's own lights-out picture is that darkness, and a layer over it would hide its windows (z 2802).
 // Sheet 30 has no markers; the Disabler's positions are the scene's own offered positions.
 function paintNight(shown=frame,presses=rects,darkness=true,markers=true){
  const night=blackout.sample();
  for(const room of shown?.rooms??[]){const section=holder._boardV2Paint?.rooms.get(room.room);if(!section)continue;
   for(const node of section.querySelectorAll('[data-planet-night]'))node.remove();
   if(!night)continue;
   if(darkness){const layer=el('span',null,'bv2-night-layer');layer.dataset.planetNight='dark';layer.setAttribute('aria-hidden','true');layer.style.backgroundImage=`var(${room.room==='hospital'?'--board-v2-film-lighting-hospital-ward-four-dark':`--board-v2-motion-${room.room}-dark`})`;layer.style.opacity=String(night.film.darkness);putBox(layer,{left:room.frame.tx,top:room.frame.ty,width:1024*room.frame.k,height:768*room.frame.k});section.append(layer);}
   if(markers)for(const r of presses(room.room,model.playerCount,room.panel)){const marker=el('span',null,'bv2-night-layer');marker.dataset.planetNight='marker';marker.dataset.slot=r.id;marker.setAttribute('aria-hidden','true');marker.style.backgroundImage=`var(--board-v2-motion-marker-${night.film.markers.style})`;marker.style.opacity=String(night.film.markers.opacity);putBox(marker,{left:r.left,top:r.top,width:r.side,height:r.side});section.append(marker);}
  }
 }
 function renderTargets(){
  targets.replaceChildren();const action=model.action;if(!layout?.fits||!action)return;
  for(const choice of action.choices){
   if(action.type==='MOVE'&&action.step==='targets')continue;
   const room=roomFor(choice.value);if(!room||!['MOVE','SELECT_BLACKOUT_SLOT'].includes(action.type))continue;
   // In the room view the room scene draws this viewer's offered positions.
   if(sceneMode==='room')continue;
   const r=rects(room,model.playerCount,layout.board.panels[room]).find(s=>s.id===choice.value),b=layout.board.boxes[room];
   const target=button(choice.label,'choose',choice.value);target.className='bv2-slot-target';target.id=`planet-slot-${choice.value}`;target.setAttribute('aria-label',`Choose ${action.type==='SELECT_BLACKOUT_SLOT'?'fixed':'empty'} position ${choice.label}`);target.setAttribute('aria-describedby','ms-action-step');putBox(target,{left:b.left+layout.board.shell.border+r.left,top:b.top+layout.board.shell.border+r.top,width:r.side,height:r.side});targets.append(target);
  }
  const absent=action.choices.filter(c=>/^seat-[1-9]$/.test(c.value)&&!model.board?.seats.find(s=>s.seatId===c.value)?.location);
  if(absent.length){const memorial=el('div',null,'planet-offboard');memorial.append(el('span','Off board'));for(const choice of absent)memorial.append(button(choice.label,'choose',choice.value));targets.append(memorial);}
 }
 function render(next){
  if(disposed)return;model=next;
  // The crew's pictures are drawn for the match's versions. Without a current state the model has none, so while the
  // connection isn't live the surface keeps the versions last given: the viewer's own portrait on the Card tab, kept as
  // last seen, stays the same picture, as the last room stays in the stage. Live, it is the model's own, as before.
  if(model.connection==='live'&&model.versions)seenVersions=model.versions;
  setCrewPictureSurface(root,model.versions??(model.connection!=='live'?seenVersions:null));
  root.dataset.planetPanel=model.panel;root.dataset.connection=model.connection;root.dataset.surface=model.surface;root.dataset.mode=model.mode;root.dataset.motion=reduced()?'reduced':'normal';root.dataset.blackout=model.dark?'dark':'none';root.dataset.phase=model.phase?.kind??'';
  root.dataset.ownTurn=String(!model.dark&&model.activeSeatId===model.ownSeatId);
  if(model.connection==='live'&&Number.isSafeInteger(model.round))lastRound=model.round;
  // The viewer's own person as last given, for the Card tab while the connection isn't live (shell-input.mjs ownPersonSeen).
  ownSeen=ownPersonSeen(ownSeen,model);
  serverClock.observe(model);
  // `promises` is still the paint before's flow here: a Promise drafted then is an open choice too (the Lead, 18 November).
  const closed=phaseClosed(before,model,{drafting:promisesDrafting(promises)});before=model;
  // Only the exact Food tuple supplies these sanitized public facts. Ordinary
  // phones and the display get the same gauge, beside the shell's clock; no private Task is consulted.
  const clockSlot=shell.slot('clock');
  if(model.food&&!model.concealed&&model.connection==='live'){
   if(foodClock.parentElement!==clockSlot)clockSlot.append(foodClock);
   const doses=model.food.stock.doses;
   if(doses!==gaugeDoses){foodClock.querySelector('.fs-food')?.remove();foodClock.append(foodGauge(foodUi,doses));gaugeDoses=doses;}
  }else if(foodClock.isConnected){foodClock.remove();foodClock.querySelector('.fs-food')?.remove();gaugeDoses=null;}
  offices.textContent=model.dark?'':`Captain ${number(model.offices?.captainSeatId)} · Officer ${number(model.offices?.officerSeatId)}${model.offices?.blockedSeatId?` · Move blocked: ${number(model.offices.blockedSeatId)}`:''}`;
  checkpoint.textContent=model.dark?'Blackout':model.boardLabel??'';
  if(model.phase?.kind==='NAV_SETTING')checkpoint.textContent=(model.boardLabel?`${model.boardLabel} · `:'')+'The course is being set.';
  if(model.action?.prompt)checkpoint.textContent=model.action.prompt;
  checkpointText=checkpoint.textContent;
  instruction.textContent=model.action?.prompt??(model.dark?'Blackout':model.result?`${model.result.winner??'No team'} · ${model.result.reason.replaceAll('_',' ')}${model.result.alienCoWinner?' · Alien co-victory':''}`:'');
  rosterText.replaceChildren();for(const seat of model.board?.seats??[]){const identity=model.identities.find(i=>i.seatId===seat.seatId);rosterText.append(el('li',`${number(seat.seatId)}${identity?.displayName?`, ${identity.displayName}`:''}: ${seat.health}, ${seat.location??'off board'}${seat.slotId?`, ${seat.slotId}`:''}${seat.jailed?', detained':''}${model.food?.step?.kind==='AWAY'&&model.food.step.awaySeatIds.includes(seat.seatId)?', away on the Food Supply Task':''}${model.offices?.captainSeatId===seat.seatId?', Captain':''}${model.offices?.officerSeatId===seat.seatId?', Officer':''}${seat.health==='Injured'&&seat.medical&&seat.medical.rescueOpportunity!=='CLOSED'&&seat.rescueDueAfterRound!==null?`, Rescue possible through Round ${seat.rescueDueAfterRound}`:''}.`));}
  if(lastPanel!==model.panel){more=false;lastPanel=model.panel;if(model.panel!=='card'){cardView='card';cardHidden=false;}if(model.panel!=='hospital')hospitalFromPanels=false;}
  const ownRoom=phoneRoom(model.board?.seats.find(s=>s.seatId===model.ownSeatId)?.location);
  if(ownRoom&&ownRoom!==lastOwnRoom){currentRoom=ownRoom;lastOwnRoom=ownRoom;}
  const ownTalk=!model.dark&&model.phase?.kind==='HACK'&&model.ownSeatId&&[model.talk?.actorSeatId,model.talk?.targetSeatId].includes(model.ownSeatId)?model.talk.id:null;
  if(ownTalk!==lastOwnTalk){currentRoom=ownTalk?'capsule':ownRoom??lastOwnRoom??currentRoom;if(ownTalk)sceneMode='room';lastOwnTalk=ownTalk;}
  if(model.surface==='display')sceneMode='board';
  // Promises choose in their own sheet (release 3): their commands never choose on the scene or the board.
  const targeting=model.action&&['targets','slots'].includes(model.action.step)&&!SHEET_ONLY.has(model.action.type);
  const nextTargetKey=targeting?`${model.phase.id}:${model.action.type}:${model.action.step}:${model.action.selected.join(',')}`:null;
  if(nextTargetKey&&targetKey!==nextTargetKey){
   // A move: the viewer's own room's positions in the room view (sheet 20; Actions' Move tile chooses it), or the
   // board's, where the board's room captions choose another room. The view it began in stays.
   if(model.action.type==='MOVE'){if(sceneMode==='room'&&model.action.step==='slots'){const chosen=phoneRoom(model.action.selected[0]);if(chosen)currentRoom=chosen;}}
   else if(model.action.type==='SELECT_BLACKOUT_SLOT'){currentRoom=phoneRoom(model.privateArea?.blackoutTargeting?.boundRoom)??currentRoom;sceneMode='room';}
   else {const rooms=[...new Set(model.action.choices.map(c=>phoneRoom(model.board?.seats.find(s=>s.seatId===c.value)?.location)).filter(Boolean))];if(rooms.length===1){currentRoom=rooms[0];sceneMode='room';}else sceneMode='board';}
  }targetKey=nextTargetKey;
  // The board's List belongs to one choosing step: it ends with it.
  const nextListKey=model.action&&model.phase?`${model.phase.id}:${model.action.type}:${model.action.step}`:null;if(nextListKey!==listKey){listOpen=false;listKey=nextListKey;}
  root.dataset.foodChrome=String(foodSurface.active);
  // The shell: this phone's input (shell-input.mjs). While the Food surface owns the chrome (active, or its
  // Task over the whole screen) the shell is concealed under it: its bars keep their shape as empty material,
  // with no name, time or control, as today's header and nav were hidden and inert.
  flow=actionsFlow(flow,model);promises=promisesFlow(promises,model);windows=windowsFlow(windows,model);
  const decisionOpts={status:blurred?'concealed':shellStatus(model,{food:foodSurface}),reducedMotion:reduced(),skippedBlock};
  if(skippedBlock&&model.phase&&model.phase.id!==skippedBlock)skippedBlock=null;
  if(model.concealed||blurred){cardView='card';cardHidden=false;}
  const successorArt=(document.documentElement.dataset.art??'').split(' ').includes('successor');
  decision=matchDecision(model,decisionOpts);
  privatePart=privateMatchPart(model,{...decisionOpts,cardView,cardHidden,successorArt,hospitalBack:hospitalFromPanels});
  const isTerminal=decisionOpts.status==='live'&&!!model.result&&['FINISHED','ABORTED'].includes(model.phase?.kind);
  const voteCoverInput=voteResult(model,decisionOpts);
  const input=shellInput(model,{view:sceneMode,room:currentRoom,food:foodSurface,reducedMotion:reduced(),lastRound,listOpen,closed,flow,promises,windows,decision:privatePart?.frame??decision?.frame,seen:ownSeen,seenVersions});
  const ballotBar=voteCoverInput?.bar??ballotTitle(model,decisionOpts);
  if(ballotBar)input.bar={...input.bar,...ballotBar};
  if(isTerminal){input.edge=true;input.bar=null;input.tabs=null;input.target=null;input.chip=null;}
  input.sheet=shellHostSheet(input.sheet,hostSheet?.frame()??null);
  // The host sheet's own toast (Copied, a receipt), once, when the game gives none.
  const nextToast=input.toast??hostSheet?.toast?.()??null;if(nextToast)toast=nextToast;
  if(input.status==='concealed')toast=null;else input.toast=toast;
  shellFrame=input.sheet;choosing=!!input.target;
  // The shared display's status line and a message stay the game's; while the reconnecting banner shows, it says it.
  // Concealed, it hides itself, as everything of this viewer's in the shell does. While Actions' "Outcome unknown"
  // is open, its notice says it, with the command named: one message, not two (the Lead, 17 November). A refused
  // command's words in the open sheet (R2) say it there, and once they go, the line doesn't say them again (`said`).
  const ownError=privatePart?.input.error?.text??(privatePart?.name==='panel-status'&&model.refusal?.code==='NO_INJECTION'?model.refusal.text:null);
  const decisionError=decision&&input.sheet?.kind===decision.frame.kind?decision.input.error:null;
  const noted=decisionError??ownError??(input.sheet?.kind==='action-check'?actionsRefusal(flow):input.sheet?.kind==='promises'?promisesRefusal(promises):null);
  const quieted=refusalStatus(said,model,noted);said=quieted.said;
  const ballotAnnouncesClosure=input.sheet?.kind==='ballot'&&decision?.input.mode==='closed'&&model.message===PHASE_CLOSED_WORDS;
  status.textContent=model.dark?'':model.message??'';status.hidden=!status.textContent||model.action?.prompt===model.message||input.banner?.kind==='reconnecting'||input.status==='concealed'||input.sheet?.kind==='action-unknown'||quieted.quiet||ballotAnnouncesClosure;
  const nextShellKey=JSON.stringify(input);sheetEntered=false;
  if(nextShellKey!==shellKey){shellKey=nextShellKey;sheetWas=sheetNow;sheetNow=input.sheet?.id??null;
   const at=document.activeElement?.closest?.('[data-intent]'),held=at&&shell.element?.contains(at)&&!at.closest('.ms-ps-sheet')?{intent:at.dataset.intent,value:at.dataset.value??null}:null;
   shell.update(input);
   // Another sheet opened, or took the place of the one before: the focus goes to its title. The tab, round button,
   // Promises or menu that was pressed for it keeps the focus when it has it.
   if(shellSheetEntered(sheetWas,sheetNow)){sheetEntered=true;if(!(at?.isConnected&&shellOpenerKeeps(pressed,held)))focusTitle();}}
  syncShellActivity();syncSheetPart(input.status);syncVoteCover(voteCoverInput);mountSheetBody();
  syncTalkStage(decisionOpts.status);syncTerminal(isTerminal,decisionOpts.status);
  stage.hidden=isTerminal||!!talkStage;
  // At Actions' After Register the unseen step and checkpoint say its headline, as drawn (A16, the Lead, 17 November).
  const heard=actionsHeard(model,{frame:shellFrame,flow});if(heard){checkpointText=heard;checkpoint.textContent=heard;instruction.textContent=heard;}
  syncRoundStamp(input.status);
  // The bars' heights and the stage come from the shell: its layout() is measured after the update above. The
  // private talk's two buttons cover the stage's foot, which the board's layout keeps clear.
  const shellBars=shell.layout()??{size:{width:win.innerWidth,height:win.innerHeight},bars:{top:0,bottom:0},covered:{bottom:0}};
  shellStage=shellBars.stage??null;
  // A collapsed stage can report zero through onLayout. Preserve the room mount and its held frame until it has a box.
  const roomWaitingForLayout=shellStage!==null&&!(shellStage.width>0&&shellStage.height>0)&&wantsRoomScene({surface:model.surface,view:sceneMode,room:currentRoom});
  const top=shellBars.bars.top,bottom=Math.max(shellBars.bars.bottom,shellBars.covered.bottom);
  root.style.setProperty('--phone-top',`${top}px`);
  // Keep this coordinate-only cache through conceal/reconnect. Fresh phase data or
  // disposal retires it; no people, names, identities or private selections enter it.
  allLayouts=model.playerCount&&!roomWaitingForLayout?blackoutGeometry.read(model.phase?.kind==='BLACKOUT'?model.presentation?.blackout?.windowId:null,()=>phoneLayouts({width:shellBars.size.width,height:shellBars.size.height,top,nav:bottom},model.playerCount)):null;
  if(allLayouts)root.style.setProperty('--phone-top',`${allLayouts.top}px`);
  layout=allLayouts?.[sceneMode]??null;
  // While the model withholds the room (hidden, or reconnecting) a mounted scene stays and takes only its
  // status: its frame, held through a Blackout window, survives, as the board's coordinate cache does.
  const step=roomSceneLifecycle({mounted:!!scene,key:sceneKey},model,{view:sceneMode,room:currentRoom,fits:!!layout?.fits||(roomWaitingForLayout&&!!scene)}),nextScene=!['none','dispose'].includes(step);
  if(nextScene!==sceneOn){sceneOn=nextScene;retireBoardPaint();if(!sceneOn)closeScene();}
  if(step==='remount'){closeScene();retireBoardPaint();}
  if(step==='status'){jailRoom.clear();const status=roomSceneStatus(model);if(sceneInput!==`viewless:${status}`){sceneInput=`viewless:${status}`;scene.update({status});}}
  sceneHost.hidden=!sceneOn||foodSurface.exclusive||roomWaitingForLayout;if(sceneHost.hidden)jailRoom.clear();holder.style.pointerEvents=sceneOn?'none':'';syncSceneActivity();
  holder.hidden=model.concealed||foodSurface.exclusive||!layout?.fits;stage.inert=foodSurface.exclusive;
  if(layout?.fits){
   holder.style.height=`${layout.contentHeight}px`;holder.style.width=`${allLayouts.width}px`;targets.style.width=`${allLayouts.width}px`;targets.style.height=`${layout.contentHeight}px`;stage.dataset.view=sceneMode;
   // Absence filters drawing only; canonical seats, identities and commands stay complete.
   const away=new Set(model.food?.step?.kind==='AWAY'?model.food.step.awaySeatIds:[]);
   const seats=(model.board?.seats??[]).filter(s=>!away.has(s.seatId)).map(s=>({...s,...model.identities.find(i=>i.seatId===s.seatId),...(s.seatId===model.ownSeatId?{displayName:'You'}:{})}));
   const frames=sceneMode==='room'?allLayouts.roomFrames:allLayouts.boardFrames,presses=sceneMode==='room'?allLayouts.roomPresses:allLayouts.boardPresses;
   frame=boardV2SceneFrame(model.playerCount,seats,{panels:layout.board.panels,pressAreas:presses,geometry:{sceneOf,slotsOf,frameScene:(_scene,_panel,room)=>frames[room]}});
   if(frame.problems.length){frame=null;if(sceneOn){closeScene();retireBoardPaint();}holder.replaceChildren(el('p','The authorized board placement could not be drawn.'));}
  }else {frame=null;holder.replaceChildren();}
  const key=JSON.stringify([model.versions,model.panel,more,model.action,model.privateArea,model.recovery,model.concealed,model.phase?.expired,model.phase?.id,model.round,model.result,model.dark,model.identities,sceneMode,currentRoom,model.canMove,shellFrame?.id??null,listOpen,cardView,cardHidden]);
  if(key!==uiKey){uiKey=key;renderUI(shellFrame);}renderTargets();
  rosterText.hidden=foodSurface.exclusive||isTerminal;facts.hidden=isTerminal;
  // The board scrolls between the shell's bars when it is taller than the stage; no room, figure or
  // fixed-slot coordinate moves for it.
  scrollSpace.style.height=`${layout?.contentHeight??0}px`;
  const clock=model.presentation?{current:model.connection==='live'&&!model.phase.expired,kind:model.phase.kind,phaseId:model.phase.id,nowMs:model.presentation.nowMs,startedAt:model.presentation.startedAt,endsAt:model.presentation.endsAt}:null;
  const waitingForReturn=clock===null&&model.connection==='live'&&!model.dark&&model.phase?.kind==='HACK'&&model.phase.trusted&&model.phase.expired;
  const capsuleClock=waitingForReturn?{...model.phase,phaseId:model.phase.id,current:false}:clock;
  const talk=model.talk&&capsuleClock?{hackId:model.talk.id,actorSeatId:model.talk.actorSeatId,targetSeatId:model.talk.targetSeatId,stage:model.phase.kind,phaseId:model.phase.id,current:capsuleClock.current,startedAt:capsuleClock.startedAt,endsAt:capsuleClock.endsAt,elapsedMs:capsuleClock.nowMs-capsuleClock.startedAt}:null;
  blackout.update(clock,model.presentation?.blackout?{...model.presentation.blackout,snapshotId:model.presentation.blackout.windowId}:null,{visible:!model.concealed&&document.visibilityState==='visible',reducedMotion:reduced()});
  capsule.update(talk,capsuleClock,{visible:capsuleVisible(),reducedMotion:reduced(),waitingForReturn});
  if(planetOutcomeTakesPrecedence(model))capsule.settle();
  motion.update(model,{reducedMotion:reduced(),visible:completeArt()&&document.visibilityState==='visible',focused:document.hasFocus()});
  const text=voteCoverInput?resultWords(voteCoverInput.input).announce:(model.presentation?.events??[]).filter(e=>e.expiresAt>model.presentation.nowMs).map(planetOutcomeWords).join(' ');if(words.textContent!==text)words.textContent=text;
  if(raf!==null)win.cancelAnimationFrame(raf);paint();
 }
 const onClick=e=>{
  const target=e.target.closest('button');if(!target||!root.contains(target)||target.disabled)return;
  if(target.dataset.moveRoom){if(sceneMode!=='board'||model.dark||!model.canMove||!model.moveRooms.includes(target.dataset.moveRoom))return;calm();controller.begin('MOVE');controller.choose(target.dataset.moveRoom);return;}
  if(target.dataset.intent==='action/choose'){choose(target.dataset.value);return;}
  const action=target.dataset.planetAction,value=target.dataset.value;
  if(action==='food-tasks'){if(!supportsFoodTaskTile)openFoodTasks();return;}
  // The game's own buttons go through the closures above, which also clear a refused command's words (calm, R2).
  if(action==='panel'){if(value==='board'){calm();switchView();}else openPanel(value==='more'?'panels':value);}
  if(action==='begin')begin(value);
  if(action==='choose')choose(value);
  if(action==='confirm')void controller.confirm();
  if(action==='close')dismiss();
 };
 // Escape closes what is open, as today's Close; the shell moves the focus to itself when the focused control ends.
 // A held key repeats: a repeated Enter presses nothing, so it can't press what the first press put in its place.
 const onKey=e=>{if(shellHeldEnter(e,e.target)){e.preventDefault();return;}if(e.key==='Escape')dismiss();};
 const onVisibility=()=>{controller.setVisible(document.visibilityState==='visible');syncSceneActivity();syncShellActivity();if(document.visibilityState!=='visible'){closeTalkStage();motion.cancel();capsule.settle();blackout.settle();films.clear();rescue.clear();cinematic.clear();clearBlocks();windows=null;if(raf!==null)win.cancelAnimationFrame(raf);raf=null;}};
 const onMotion=()=>{motion.cancel();capsule.settle();blackout.settle();films.clear();rescue.clear();cinematic.clear();clearBlocks();if(raf!==null)win.cancelAnimationFrame(raf);raf=null;if(model)render(controller.getModel());};
 const onArt=()=>{uiKey=null;if(model)render(controller.getModel());};
 // A blur is not the player's intent (a notification can blur the window for an instant): the sheets close, a refused
 // command's words with them, and the status line may say those words once more, as nothing showed them last (R2).
 const onBlur=()=>{blurred=true;closeTalkStage();syncSceneActivity();syncShellActivity();calm();said=null;controller.dismiss();motion.cancel();capsule.settle();blackout.settle();films.clear();rescue.clear();cinematic.clear();clearBlocks();windows=null;if(raf!==null)win.cancelAnimationFrame(raf);raf=null;};
 const onFocus=()=>{blurred=false;if(model)render(controller.getModel());syncSceneActivity();syncShellActivity();};
 const onResize=()=>{uiKey=null;if(model)render(controller.getModel());};
 // The shell reports its bars' and stage's sizes (onLayout), which replaced the old bars' ResizeObserver.
 const disconnect=connectShellLifecycle({doc:document,win,media,root},{click:onClick,keydown:onKey,visibility:onVisibility,art:onArt,preferences:onResize,motion:onMotion,resize:onResize,blur:onBlur,focus:onFocus});
 win.addEventListener('offline',closeTalkStage);
 const stop=controller.subscribe(render);
 return {get view(){return sceneMode;},bars(){const bars=disposed?null:shell.layout()?.bars;return {top:bars?.top??0,bottom:bars?.bottom??0};},
  foodSurface(next){if(JSON.stringify(next)===JSON.stringify(foodSurface))return;foodSurface=next;uiKey=null;if(model)render(controller.getModel());},
  foodTaskChanged(){if(!disposed&&shellFrame?.kind==='actions')syncSheetPart(shellStatus(model,{food:foodSurface}));},
  navigate(next){calm();if(next==='switch'){sceneMode=sceneMode==='room'?'board':'room';if(sceneMode==='room'&&lastOwnRoom)currentRoom=lastOwnTalk?'capsule':lastOwnRoom;uiKey=null;controller.dismiss();}else controller.openPanel(next);},
  terminalChanged:paintCurrent,
  settingsChanged(){if(model?.panel==='settings'){uiKey=null;render(controller.getModel());}},
  dispose(){
   if(disposed)return;disposed=true;music?.frame('board-vignette',null);music?.frame('arrival',null);stop();closeScene();closeSheetPart();closeVoteCover();closeTalkStage();closeTerminal();disposeRoundStamp();disconnect();win.removeEventListener('offline',closeTalkStage);
   blackoutGeometry.clear();if(raf!==null)win.cancelAnimationFrame(raf);disposeCrewMounts(holder);motion.dispose();capsule.dispose();blackout.dispose();films.dispose();rescue.dispose();cinematic.dispose();windows=null;shell.dispose();delete root.dataset.crewArt;root.replaceChildren();
  }};
}
