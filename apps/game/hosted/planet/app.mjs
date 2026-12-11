import {setCrewPictureSurface} from '../crew-runtime.mjs';
import {createPlanetSession,createPlanetController,createPlanetPregame,readFoodRecovery} from '@mothership/game';
import {planetHasLibraryArt,planetHasFood} from '@mothership/presentation';
import {loadArt} from '../art.mjs';
import {mountPlanetRenderer} from './render.mjs';
import {roomArtFor} from './room-scene-input.mjs';
import {createPlanetLibraryAssets} from './art.mjs';
import {PLANET_LIBRARY_MEDIA} from './library-assets.mjs';
import {mountPregamePresentation} from './pregame.mjs';
import {mountRoleStory} from './role-story.mjs';
import {createPlanetPreferences} from './preferences.mjs';
import {PREGAME_MEDIA} from './pregame-media.mjs';
import {mountLobbyMusic} from './lobby-music.mjs';
import './lobby-music.css';
import {mountFoodApp,mountFoodPublic} from './food-app.mjs';
import {createFoodAssets} from './food-assets.mjs';
import {labelPhoneControl} from './phone-controls.mjs';
// BEGIN pre-game connection (release 4 of the owner's plan of 16 November 2026): Designer's pre-game components.
import {createPregameScreens} from './pregame-screens.mjs';
import {createMatchSettings} from './match-settings.mjs';
import {keptArt} from './pregame-input.mjs';
// END pre-game connection
import '../comic-tokens.css';
import '../comic.css';
import '../comic-layout.css';
import '../claude-phone-kit.css';
import '../board-v2.css';
import './planet.css';
import '../crew-runtime.css';
import './phone.css';
// The room view's room scene (design/phone-ui/components/room-scene): its styles, scoped under .ms-room-scene.
import '../../../../design/phone-ui/components/room-scene/room-scene.css';
// The match's frame, Designer's phone shell (design/phone-ui/components/phone-shell): its styles and the kit's, scoped under .ms-phone-shell.
import '../../../../design/phone-ui/components/phone-shell/phone-shell.css';
// Actions, Designer's Actions component (design/phone-ui/components/actions): its styles and the gameplay parts', scoped under .ms-actions.
import '../../../../design/phone-ui/components/actions/actions.css';
// The Panels tab, Designer's panels component (design/phone-ui/components/panels): its styles, scoped under .ms-panels.
import '../../../../design/phone-ui/components/panels/panels.css';
// Promises, Designer's promises component (design/phone-ui/components/promises): its styles, scoped under .ms-promises.
import '../../../../design/phone-ui/components/promises/promises.css';
// Windows, Designer's windows component (design/phone-ui/components/windows): its styles, scoped under .ms-windows.
import '../../../../design/phone-ui/components/windows/windows.css';

/** Both production and the explicit development harness mount this same consumer. */
export async function mountPlanetApp(root,{connection,matchId,entry=null,allowSynthetic=false,ports:injectedPorts=null,stores:injectedStores=null,preferences:injectedPreferences=null}={}){
 if(!connection||connection.mode==='synthetic'&&!allowSynthetic)throw new TypeError('An authenticated Planet connection is required');
 const document=root.ownerDocument,win=document.defaultView;
 const store=key=>({load:()=>win.sessionStorage.getItem(key),save:value=>win.sessionStorage.setItem(key,value),clear:()=>win.sessionStorage.removeItem(key)});
 const ports=injectedPorts??{clock:{now:()=>win.performance.now()},scheduler:{setTimeout:(f,ms)=>win.setTimeout(f,ms),clearTimeout:h=>win.clearTimeout(h)},ids:{next:()=>win.crypto.randomUUID()},unresolved:store('mothership:planet:command')};
 const stores=injectedStores??{resume:store('mothership:planet:resume'),requests:store('mothership:planet:requests'),rolePrivacy:store('mothership:planet:role-privacy')};
 // Enable only after the backend serving this preview understands the fixed profile.
 const projection=import.meta.env?.VITE_PLANET_MATCH_SCREENS==='1'?'match-screens-1':undefined;
 const session=createPlanetSession(connection,ports,stores,projection);
 let recoveringEntry=true;
 try{recoveringEntry=!!matchId||stores.resume.load()!==null||stores.requests.load()!==null||ports.unresolved.load()!==null;}catch{}
 const preferences=injectedPreferences??createPlanetPreferences(document),pregame=createPlanetPregame(ports.clock,store('mothership:planet:films-seen'),{skipEntry:recoveringEntry,skipRoleOnEntry:recoveringEntry});
 const libraryAssets=createPlanetLibraryAssets(document);
 // Uniform art loading never holds admission, recovery, Ready eligibility or the server clock.
 const commonArt=loadArt('player',document).catch(()=>{});
 let game=null,renderer=null,gameRoot=null,key=null,model=null,disposed=false,abortConfirm=false,unsubscribe=null,roleOpen=false,lastStatus=null,sessionKey=null;
 let setupSettings=false,recoveryShown=false,food=null,foodPublic=null,foodAssets=null;
 // BEGIN pre-game connection (part 8): the match's Settings sheet and Host controls, one manager per match.
 let matchSettings=null;
 // The art's last versions for the match the session names (keptArt): kept while that match's data is withheld.
 let artSeen=null;
 // END pre-game connection
 const entryDraft={roomCode:'',displayName:'',kind:'player'};
 // BEGIN pre-game connection: the menu, Display settings, host, join, recover, characters, the role stage and boarding.
 let music=PREGAME_MEDIA&&!entry?mountLobbyMusic(root,session,PREGAME_MEDIA.musicUrl):null;
 const screens=createPregameScreens(root,{session,preferences,draft:entryDraft,media:PREGAME_MEDIA,hooks:{
  lobbyVideo:(movie,visible)=>music?.video('menu',movie,visible),
  rerender:()=>{sessionKey=null;if(model)render(session.getModel());},
  boardingPlaying:()=>presentation.boardingPlaying(),
  skipBoarding:()=>presentation.skipBoarding(),
  roleStoryState:()=>roleStory.state(pregame.story()?.key),
  playRoleStory:()=>roleStory.play(),
  skipRoleStory:()=>{pregame.skipStory();roleStory.sync();},
  // As today's recovery form did: no role film replays for a recovered seat.
  beforeRecover:()=>{pregame.suppressRolePlayback();roleStory.clear();presentation.clear();}}});
 const roleStory=mountRoleStory(document,{sample:pregame.story,slot:()=>screens.roleFilm,
  reduced:()=>preferences.get().reduced,
  onVideo:(movie,visible)=>music?.video('role',movie,visible),
  onChange:()=>{if(!disposed&&screens.screen==='role')screens.sync(session.getModel());}});
 const presentation=mountPregamePresentation(root,pregame,{
  preferences:preferences.get,onFilmFrame:(...frame)=>music?.frame(...frame),onBoardingWarmup:source=>music?.prepareBoarding(source),
  onEntryEnd:syncPregameMedia,
  boardingFilm:()=>screens.boardingFilm,
  boardingWindow:()=>{
   const {connection:state,status,uncertain,matchId,selfSeatId,setup,setupClock}=session.getModel();
   if(state!=='live'||status!=='boarding'||uncertain||!setup||setupClock.status!=='synced')return null;
   if(setupClock.serverNowMs+setupClock.uncertaintyMs>=setup.endsAt)return null;
   return JSON.stringify([matchId,selfSeatId,setup.id,setup.startedAt,setup.endsAt]);
  },
  onBoardingStart:holder=>{if(holder===screens.boardingFilm)screens.sync(session.getModel());},
  onBoardingEnd:holder=>{if(holder===screens.boardingFilm)screens.sync(session.getModel(),{boardingEnded:true});},
  // The seatless host keeps the existing setup screen (G15).
  legacyBoarding:()=>model?.isHost===true&&model.selfSeatId===null,
 });
 function syncPregameMedia(){
  if(!music||disposed)return;
  screens.syncLobbyFilm(model?.connection==='live'&&document.hasFocus()&&!root.closest('[hidden],[inert]'));
  music.sync();
 }
 const stopLobbyFilm=()=>screens.syncLobbyFilm(false);
 if(PREGAME_MEDIA)win.addEventListener('pagehide',stopLobbyFilm);
 // END pre-game connection
 const el=(tag,text=null)=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;return n;};
 const button=(label,run)=>{const b=el('button',label);b.type='button';b.addEventListener('click',run);return b;};
 const operate=action=>void session.operate(action);
 const foodPending=()=>!!food&&(food.controller.getModel().pendingCount>0||food.controller.getModel().recoveryBlocked);
 const foodBinding=()=>({uid:connection.currentUid(),matchId:model.matchId,seatId:model.selfSeatId});
 const foodRecoveryStore=binding=>stores.food?.(binding)??store(`mothership:planet:food:${JSON.stringify([binding.uid,binding.matchId,binding.seatId])}`);
 const hasSavedFood=()=>{if(!planetHasFood(model?.versions)||!model.selfSeatId)return false;const binding=foodBinding();try{const raw=foodRecoveryStore(binding).load();return raw!==null&&readFoodRecovery(raw,binding).entries.length>0;}catch{return true;}};
 const hasCommandRecovery=()=>{try{return foodPending()||hasSavedFood()||ports.unresolved.load()!==null||!!game?.getModel().recovery||game?.getModel().action?.step==='sending';}catch{return true;}};
 function canReturnToLobby(){
  const s=session.getModel();
  if(!s.canReturnToLobby||hasCommandRecovery())return false;
  // Legacy and setup aborts use the admitted session as their authority.
  if(s.status==='aborted'&&s.matchViewKind===null)return true;
  const g=game?.getModel();
  return !g||g.connection==='live'&&!g.concealed&&g.phase?.trusted;
 }
 function returnToLobby(){
  if(!canReturnToLobby())return;
  try{food?.recovery.clear();}catch{return;}
  screens.ui.mode='menu';screens.ui.lastOp=null;screens.ui.join.tried=false;
  Object.assign(screens.ui.recover,{matchId:'',codeLength:0,pending:null,recovered:null});
  abortConfirm=false;roleOpen=false;setupSettings=false;recoveryShown=false;
  Object.assign(entryDraft,{roomCode:'',displayName:'',kind:'player'});
  session.returnToLobby();
 }
 function returnButton(){const b=button('Return to lobby',returnToLobby);b.id='planet-return-lobby';b.className='planet-return-lobby';return b;}
 function lobbyView(){
  const content=screens.setupHost();
  root.dataset.setupStatus=model.status??'entry';
  const heading=el('h1',model.status==='choosing'?'Choose your character':model.status==='reading'?'Your role':model.matchId?'Lobby':'Mothership'),top=el('header');top.className='planet-setup-top';
  const settings=labelPhoneControl(button('Settings',()=>{setupSettings=!setupSettings;sessionKey=null;render(model);}), 'Settings','settings');settings.id='planet-setup-settings';settings.setAttribute('aria-expanded',String(setupSettings));top.append(heading,settings);content.append(top);
  if(setupSettings){const panel=el('section');panel.className='planet-setup-settings';preferences.controls(panel);if(model.isHost&&model.status!=='lobby')hostControls(panel);content.append(panel);}
  const status=el('p',model.message??(model.connection==='connecting'?'Connecting…':''));status.setAttribute('role','status');status.hidden=!status.textContent;content.append(status);
  if(model.uncertain){const retry=button('Retry original session request',()=>void session.retry());retry.disabled=model.busy;content.append(retry);return;}
  if(model.connection!=='live'){content.append(button('Reconnect',()=>void session.refresh()));return;}
  // Release 4: with no match, the pre-game screens draw the menu and its four screens (pregame-screens.mjs).
  if(!model.matchId)return;
  if(model.status==='lobby'){
   const roomCode=el('section');roomCode.className='planet-room-code';const text=el('strong',model.roomCode??'…'),feedback=el('span');feedback.setAttribute('role','status');feedback.id='planet-copy-status';
   const copy=button('Copy room code',async()=>{try{await win.navigator.clipboard.writeText(model.roomCode);feedback.textContent='Copied';copy.textContent='Copied ✓';}catch{feedback.textContent='Select the room code to copy.';const range=document.createRange();range.selectNodeContents(text);win.getSelection()?.removeAllRanges();win.getSelection()?.addRange(range);}});copy.id='planet-copy-room-code';roomCode.append(el('small','Room code'),text,copy,feedback);content.append(roomCode);
  }
  // Release 4: a seated phone's choosing and reading are the pre-game screens' (character selection, the role stage).
  if(model.status==='boarding'){
   content.append(el('h2','Boarding'),el('p','The crew is boarding. The match will begin when the server confirms it.'));
  }else if(model.status==='aborted'){
   content.append(el('h2','Match aborted · No winner'));
   if(canReturnToLobby())content.append(returnButton());
   else if(foodPending()){const recovery=food.controller.getModel(),check=button('Check original receipt',async()=>{await food?.controller.checkReceipts();sessionKey=null;render(session.getModel());});check.id='planet-terminal-food-receipts';check.disabled=!recovery.canCheck;content.append(el('p',recovery.message??'The previous Food input still needs its original receipt.'),check);}
   else if(game){const recovery=game.getModel(),check=button('Check original receipt',async()=>{await game?.checkReceipt();sessionKey=null;render(session.getModel());});check.id='planet-terminal-check-receipt';check.disabled=!recovery.recovery?.canCheck;content.append(el('p',recovery.message??'The previous command still needs its original receipt.'),check);}
  }
  else content.append(el('p',model.isHost?'Host lobby':'Waiting for admission or the next stage.'));
  const roster=el('ul');for(const member of model.members)roster.append(el('li',`Player ${member.seatId.slice(5)} · ${member.displayName}${member.controller==='bot'?' · Bot':''}${member.ready?' · Ready':''}`));if(['reading','lobby'].includes(model.status)){const details=el('details');details.append(el('summary',model.status==='reading'?`${model.members.filter(m=>m.ready).length} of ${model.playerCount} players ready`:`${model.members.length} of ${model.playerCount} seats filled`),roster);content.append(details);}
  const timer=el('p');timer.id='planet-setup-timer';content.append(timer);updateTimer();
 }
 function hostControls(parent){
  if(model.uncertain){const status=el('p',model.message),retry=button('Retry original session request',()=>void session.retry());status.setAttribute('role','status');retry.disabled=model.busy;parent.append(status,retry);return;}
  for(const admission of model.pendingAdmissions)parent.append(button(`Admit ${admission.displayName} (${admission.kind})`,()=>operate({operation:'approveAdmission',matchId:model.matchId,admissionId:admission.id})));
  if(['running','reading','choosing','boarding'].includes(model.status)){
   parent.append(button('Check server deadline',()=>operate({operation:'advance',matchId:model.matchId})),button('Run eligible bots',()=>operate({operation:'runBots',matchId:model.matchId})));
   const end=button(abortConfirm?'Confirm abort · No winner':'Abort match',()=>{if(!abortConfirm){abortConfirm=true;sessionKey=null;render(model);}else {abortConfirm=false;operate({operation:'abort',matchId:model.matchId});}});parent.append(end);
  }
  if(['running','reading','choosing','boarding'].includes(model.status))for(const member of model.members.filter(m=>m.controller==='human'))parent.append(button(`Issue recovery for Player ${member.seatId.slice(5)}`,()=>operate({operation:'issueRecovery',matchId:model.matchId,seatId:member.seatId})));
  if(model.recoveryCode){const recovery=el('section');recovery.className='planet-recovery-secret';recovery.setAttribute('aria-label','Private seat recovery');const match=el('p',`Match ID: ${model.matchId}`);match.id='planet-issued-match-id';recovery.append(match,button(recoveryShown?'Hide recovery code':'Reveal recovery code',()=>{recoveryShown=!recoveryShown;sessionKey=null;renderer?.settingsChanged();if(!game)render(model);}));if(recoveryShown){const code=el('p',model.recoveryCode);code.id='planet-issued-recovery-code';recovery.append(code);}parent.append(recovery);}
 }
 function updateTimer(){const t=document.getElementById('planet-setup-timer');if(t)t.textContent=model.remainingMs===null?'':model.status==='reading'?model.remainingMs>0?model.setupFlowVersion===3&&model.setupClock.status==='synced'?`${model.setupClock.serverNowMs<model.setup.roleFilmStartsAt?'Role card':'Role film'} · ${Math.ceil(model.remainingMs/1000)}s`:`Read for ${Math.ceil(model.remainingMs/1000)}s`:'Ready when you are':`${Math.ceil(model.remainingMs/1000)}s`;}
 function disposeGame(){matchSettings?.dispose();matchSettings=null;food?.dispose();food=null;foodPublic?.dispose();foodPublic=null;renderer?.dispose();renderer=null;game?.dispose();game=null;}
 function connectFood(surface){
  if(!planetHasFood(model.versions))return;
  if(surface==='display'){const host=el('div');gameRoot.append(host);foodPublic=mountFoodPublic(host,game,model.versions);return;}
  const binding=foodBinding(),recovery=foodRecoveryStore(binding);
  food=mountFoodApp(gameRoot,{session,game,transport:session.gameTransport(surface),binding,versions:model.versions,ports,recovery,assets:foodAssets,preferences:preferences.get,musicControl:music?.mountControl,
   renderer:renderer??{navigate(){},foodSurface(){},get view(){return 'room';},bars(){return {top:0,bottom:0};}}});
 }
 function setRoomArt(versions){
  const drawing=roomArtFor(versions),data=document.documentElement.dataset;
  if(drawing===null)delete data.roomArt;
  else if(data.roomArt!==drawing)data.roomArt=drawing;
 }
 function render(next){
  if(disposed)return;model=next;
  if(entry?.sync(model,()=>session.reconnectEntry(matchId)))return;
  if(PREGAME_MEDIA&&!music)music=mountLobbyMusic(root,session,PREGAME_MEDIA.musicUrl,{initialEnabled:entry?.musicEnabled()});
  if(planetHasFood(model.versions)&&!foodAssets){foodAssets=createFoodAssets(document);void foodAssets.load();}
  // Both surfaces share the approved CSS properties. Keep those pictures across a transient read of
  // the same match, and clear the selector after an admission error or a change of match.
  if(model.connection==='error')setRoomArt(null);
  else if(model.versions||model.matchId!==artSeen?.matchId)setRoomArt(model.versions);
  // pre-game connection: while the same match's data is withheld (reconnecting, or back before the first fresh read), its art stays on the last versions seen for it, so a screen kept as last seen keeps its pictures; another match, or none, sets them as before.
  const art=keptArt(model,artSeen);artSeen=art.seen;setCrewPictureSurface(root,art.versions);libraryAssets.setVersions(art.versions);
  if(!model.ownRole)roleOpen=false;
  pregame.update(model,{visible:document.visibilityState==='visible',focused:document.hasFocus(),uid:connection.currentUid()});
  const authorizedAbort=model.status==='aborted'&&model.matchViewKind==='ABORTED';
  const inMatch=['running','finished'].includes(model.status)||authorizedAbort,surface=model.selfSeatId?'player':'display';
  if(model.status==='aborted'){
   // A confirmed abort supersedes the pre-game acknowledgement of a recovered seat.
   screens.ui.recover.pending=null;screens.ui.recover.recovered=null;
  }
  const screenMounted=screens.sync(model);
  roleStory.sync();
  presentation.sync();
  syncPregameMedia();
  if(screenMounted){if(key&&!inMatch){disposeGame();key=null;}lastStatus=model.status;sessionKey=null;return;}
  if(inMatch){
   const nextKey=`${model.matchId}:${surface}:${model.selfSeatId}${planetHasFood(model.versions)?`:${connection.currentUid()}`:''}`;
   if(key!==nextKey){
    disposeGame();root.className='planet-container';root.replaceChildren();gameRoot=el('div');root.append(gameRoot);key=nextKey;
    game=createPlanetController(session.gameTransport(surface),ports,{matchId:model.matchId,surface});
    // The shell's Retry reads the session again at once, as the lobby's Reconnect does.
    matchSettings=createMatchSettings({session,preferences,game,win,rerender:()=>renderer?.settingsChanged()});
    renderer=mountPlanetRenderer(gameRoot,game,{music,cinematics:planetHasLibraryArt(model.versions)?PLANET_LIBRARY_MEDIA:[],returnToLobby:{activate:returnToLobby,enabled:canReturnToLobby},reconnect:()=>void session.refresh(),
     food:planetHasFood(model.versions)?{canOpenTasks:current=>food?.canOpenTasks(current)===true,openTasks:()=>food?.openTasks()}:null,
     // BEGIN pre-game connection (part 8): today's controls and host buttons leave the match's Settings.
     settings:parent=>{matchSettings?.settings(parent);music?.mountControl(parent);},hostSheet:matchSettings?.hostSheet});
     // END pre-game connection
    connectFood(surface);void game.start();
   }
   if(authorizedAbort)food?.detach();else food?.refresh();
   if(model.status==='finished'||authorizedAbort)renderer?.terminalChanged();
   matchSettings?.sync();return;
  }
  // A stale/hidden session does not discard a command's controller or recovery identifiers.
  if(game&&renderer&&(model.connection!=='live'||model.status===null&&model.matchId!==null)){root.querySelector('.planet-host-menu')?.remove();return;}
  if(model.status==='aborted'&&hasCommandRecovery()){
   // An abort closes gameplay, but the original command receipt remains readable.
   // Keep its controller, or reconstruct it from UID-bound identifiers after reload.
   food?.detach();foodPublic?.dispose();foodPublic=null;matchSettings?.dispose();matchSettings=null;renderer?.dispose();renderer=null;
   if(!game){key=`${model.matchId}:${surface}:${model.selfSeatId}`;gameRoot=el('div');game=createPlanetController(session.gameTransport(surface),ports,{matchId:model.matchId,surface});connectFood(surface);food?.detach();void game.start();}
  }else if(key){disposeGame();key=null;}
  if(lastStatus!==model.status){roleOpen=false;lastStatus=model.status;}
  const nextSessionKey=JSON.stringify({...model,remainingMs:null,setupClock:null,canChoose:model.canChoose,canReady:model.canReady,commandRecovery:game?.getModel().recovery,commandMessage:game?.getModel().message,foodRecovery:food?.controller.getModel().pendingCount,foodMessage:food?.controller.getModel().message});
  if(sessionKey!==nextSessionKey){const focus=document.activeElement?.id;sessionKey=nextSessionKey;lobbyView();syncPregameMedia();if(focus)document.getElementById(focus)?.focus({preventScroll:true});}updateTimer();
 }
 const visibility=()=>{const visible=document.visibilityState==='visible';food?.setVisible(visible);session.setVisible(visible&&(document.hasFocus()||!!food));if(!visible)roleOpen=false;};
 const artReady=()=>{sessionKey=null;if(model)render(session.getModel());};
 const concealRole=()=>{roleOpen=false;recoveryShown=false;setupSettings=false;food?.setVisible(false);session.setVisible(false);roleStory.clear();presentation.clear();};
 document.addEventListener('visibilitychange',visibility);document.addEventListener('mothership:art-ready',artReady);win.addEventListener('blur',concealRole);win.addEventListener('focus',visibility);unsubscribe=session.subscribe(render);session.setVisible(document.visibilityState==='visible');await session.start(matchId);
 return {session,artReady:Promise.all([commonArt,libraryAssets.ready,foodAssets?.load()]),get game(){return game;},get food(){return food?.controller??null;},get presentationStats(){return presentation.stats},dispose(){disposed=true;unsubscribe?.();music?.dispose();roleStory.dispose();screens.dispose();document.removeEventListener('visibilitychange',visibility);document.removeEventListener('mothership:art-ready',artReady);win.removeEventListener('blur',concealRole);win.removeEventListener('focus',visibility);win.removeEventListener('pagehide',stopLobbyFilm);presentation.dispose();pregame.dispose();if(!injectedPreferences)preferences.dispose();disposeGame();session.dispose();libraryAssets.dispose();foodAssets?.dispose();void connection.dispose?.();setRoomArt(null);delete root.dataset.crewArt;root.replaceChildren();}};
}
