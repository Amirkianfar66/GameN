import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const source=process.env.GAMEN_QA_SOURCE, hosted=process.env.GAMEN_HOSTED_DIR;
if(!source||!hosted)throw Error('Set GAMEN_QA_SOURCE to the GameN review source and GAMEN_HOSTED_DIR to its approved hosted artifact. Pass the built phone harness, output directory and match or pregame.');
const {createHostedPreviewHeaders}=await import(pathToFileURL(resolve(source,'scripts/hosted-preview-policy.mjs')));
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
const {connect,launchBrowser,openPage,sleep}=await import(pathToFileURL(resolve(source,'design/tools/lib/chrome.mjs')));
const [dir,out,mode='match']=process.argv.slice(2);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.mp4':'video/mp4','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
const policy=createHostedPreviewHeaders('gamen-mothership-staging');
const verifiedHeaders=Object.fromEntries(policy.map(({key,value})=>[key.toLowerCase(),value]));
const pins=JSON.parse(await readFile(new URL('./gameplay-art-pins.json',import.meta.url)));
const server=createServer(async (req,res)=>{for(const {key,value} of policy)res.setHeader(key,value);const u=new URL(req.url,'http://127.0.0.1');const f=join(dir,u.pathname==='/'?'index.html':u.pathname);try{const bytes=await readFile(f).catch(async error=>{
 if(error.code!=='ENOENT'||!u.pathname.startsWith('/art/food-supply/')||u.pathname.includes('..'))throw error;
 return readFile(join(hosted,u.pathname));
});res.setHeader('content-type',mime[extname(f)]??'application/octet-stream');res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const chrome=await launchBrowser();const browser=await connect(chrome.endpoint);
const captures=[];
async function classify(v){
 if(v.directive!=='script-src'||v.blocked!=='eval'||!v.source)return 'unexpected';
 const line=(await readFile(join(dir,v.source),'utf8').catch(()=> '')).split('\n')[v.line-1]??'';
 return /Cloudflare[\s\S]*?try\{return Function\(.*?\),!0\}catch\{return!1\}/.test(line.slice(Math.max(0,v.column-170),v.column+65))?'caught zod capability probe':'unexpected';
}
const listener="window.reviewCsp=[];document.addEventListener('securitypolicyviolation',e=>window.reviewCsp.push({directive:e.effectiveDirective,blocked:e.blockedURI,source:e.sourceFile?new URL(e.sourceFile,location.href).pathname:'',line:e.lineNumber,column:e.columnNumber}));";

const tab=id=>`[data-intent="tab"][data-value="${id}"]`;
const tile=id=>`[data-intent="tile"][data-value="${id}"]`;
const steps={
 actions:['doctor',`click(${JSON.stringify(tab('actions'))});`,'.ms-actions'],
 card:['board',`click(${JSON.stringify(tab('card'))});`,'.ms-card-sheet'],
 'card-knowledge':['board',`const n=structuredClone(h.value),p=n.playerView;p.viewRevision++;p.knowledge.scanResults.push({round:p.round-1,targetSeatId:'seat-7',guess:'Red',matched:true,inCode:false});n.publicView=h.publicPlanet(p);await h.replace(n);click(${JSON.stringify(tab('card'))});byText('Knowledge');`,'.ms-card-sheet'],
 'card-resources':['board',`click(${JSON.stringify(tab('card'))});byText('Resources');`,'.ms-card-sheet'],
 scan:['hacker',`click(${JSON.stringify(tab('actions'))});click(${JSON.stringify(tile('SCAN'))});`,'.ms-ps-target'],
 'scan-result':['hacker',`g.openPanel('actions');g.begin('SCAN');g.choose('seat-7');g.choose('Red');await g.confirm();const n=structuredClone(h.value),p=n.playerView;p.viewRevision++;p.knowledge.scanResults.push({round:p.round,targetSeatId:'seat-7',guess:'Red',matched:true,inCode:false});p.offers=p.offers.filter(o=>o.type!=='SCAN');n.publicView=h.publicPlanet(p);await h.replace(n);await h.app.session.refresh(true);if(!g.getModel().privateArea?.scanResult)throw Error('Missing projected Scan result: '+JSON.stringify([g.getModel().connection,g.getModel().message,g.getModel().revision,g.getModel().action?.step]));`,'.ms-hacker'],
 'code-blackout-result':['hacker',`const n=structuredClone(h.value),p=n.playerView,t=h.now();p.viewRevision++;p.phase={id:'silent-blackout',kind:'BLACKOUT',startedAt:t-6000,endsAt:t+9000};p.blackout={windowId:'silent-blackout',previewEndsAt:t-1000,endsAt:t+9000};p.activeSeatId=null;p.offers=p.offers.filter(o=>o.type==='SUBMIT_CODE');n.publicView=h.publicPlanet(p);await h.replace(n);g.openPanel('actions');g.begin('SUBMIT_CODE',{manualCode:true});for(let i=1;i<=4;i++)g.choose('seat-'+i);g.reviewCode(true);await g.confirm();p.viewRevision++;p.abilities.codeAttempted=true;p.abilities.shipHackUnlocked=false;p.offers=[];n.publicView=h.publicPlanet(p);await h.replace(n);await h.app.session.refresh(true);if(g.getModel().privateArea?.codeResult!==false)throw Error('Missing projected Code result: '+JSON.stringify([g.getModel().connection,g.getModel().message,g.getModel().revision,g.getModel().action?.step]));`,'.ms-hacker'],
 code:['hacker',`click(${JSON.stringify(tab('actions'))});click(${JSON.stringify(tile('SUBMIT_CODE'))});`,'.ms-hacker'],
 'hospital-panel':['hospital',`g.openPanel('hospital');`,'.ms-hospital-panel'],
 'hospital-unavailable':['hospital',`g.openPanel('hospital');g.begin('PANEL_CODE');g.choose('seat-2');h.setLost(true);await g.confirm();const req=h.requests.findLast(r=>r.operation==='command').request;const {command,...context}=req;h.setReceipt({...context,status:'rejected',code:'NO_INJECTION'});await g.checkReceipt();`,'.ms-hospital-panel'],
 'captain-console':['appointment',`const n=structuredClone(h.value),p=n.playerView,t=h.now();p.viewRevision++;p.phase={id:'captain-turn',kind:'ORDINARY_TURN',startedAt:t-500,endsAt:t+59500};p.activeSeatId=p.self.seatId;p.offers=[{type:'CAPTAIN_EJECT',targetSeatIds:[],slotIds:[],windowIds:[]}];await h.replace(n);g.openPanel('captain');`,'.ms-captain-console'],
 'jail-ballot':['board',`await h.openJailVote(); await tick();click('[data-intent="hero"]');`,'.ms-vote-ballot'],
 runoff:['board',`const n=structuredClone(h.value),p=n.playerView,t=h.now(),ids=p.board.seats.map(s=>s.seatId);p.viewRevision++;p.phase={id:'runoff',kind:'CAPTAIN_ELECTION',startedAt:t,endsAt:t+60000};p.activeSeatId=null;p.ballot={eligibleVoters:ids,eligibleTargets:['seat-2','seat-3'],runoff:true,unavailableReasons:Object.fromEntries(ids.filter(id=>!['seat-2','seat-3'].includes(id)).map(id=>[id,'NOT_IN_RUNOFF']))};p.offers=[{type:'VOTE',targetSeatIds:p.ballot.eligibleTargets,slotIds:[],windowIds:[]}];n.publicView=h.publicPlanet(p);await h.replace(n);g.openPanel('vote');`,'.ms-vote-ballot'],
 'engineer-capture':['engineer',`g.openPanel('actions');g.begin('ENGINEER_SUPPRESS');await g.confirm();const n=structuredClone(h.value),p=n.playerView;p.viewRevision++;p.abilities.engineerSpent=true;p.abilities.engineerCapture={round:p.round,seatIds:['seat-1','seat-2','seat-3']};p.offers=p.offers.filter(o=>o.type!=='ENGINEER_SUPPRESS');n.publicView=h.publicPlanet(p);await h.replace(n);await h.app.session.refresh(true);if(!g.getModel().privateArea?.engineerCapture)throw Error('Missing projected Engineer capture');`,'.ms-actions[data-part="after"]'],
 'jail-result':['vote',`await h.scene('vote');`,'.ms-vote-result'],
 appointment:['appointment','', '.ms-office-decisions'],
 block:['block','','.ms-office-decisions'],
 tie:['tie','','.ms-office-decisions'],
 'nav-ack':['navigation',`const n=structuredClone(h.value);n.playerView.viewRevision++;n.playerView.privateNavigation.next='R2';await h.replace(n);`,'.ms-office-decisions'],
 'nav-public':['board',`g.openPanel('navigation');`,'.ms-ps-sheet'],
 'private-talk-claim':['board',`const n=structuredClone(h.value),p=n.playerView,t=h.now();p.viewRevision++;p.hackSession={id:'synthetic-claim',actorSeatId:p.self.seatId,targetSeatId:'seat-1'};p.hackFeedback={id:'synthetic-claim',status:'DECLARED',declaredSide:'Blue'};p.phase={id:'claim-test',kind:'HACK_RESULT',startedAt:t,endsAt:t+5000};p.offers=[];n.publicView=h.publicPlanet(p);await h.replace(n);`,'.ms-private-talk'],
 end:['board',`const n=h.fixture('finished'),p=n.playerView;p.viewRevision=h.value.playerView.viewRevision+1;p.phase.startedAt=h.now()-7000;n.publicView=h.publicPlanet(p);await h.replace(n);`,'.ms-end-roles [data-intent=return-lobby]'],
 aborted:['board',`const n=structuredClone(h.value),p=n.playerView,t=h.now();p.viewRevision++;p.phase={id:'abort-test',kind:'ABORTED',startedAt:t-2000,endsAt:null};p.result={winner:null,reason:'ABORTED',alienCoWinner:false};p.activeSeatId=null;p.offers=[];p.endReveal=null;n.publicView=h.publicPlanet(p);n.status='aborted';await h.replace(n);`,'.ms-end-scene'],
};
const pregame={
 boarding:['host',`const n=structuredClone(h.value);const t=h.now()-1000;n.status='boarding';n.selfSeatId=n.members[0].seatId;n.setup={id:'synthetic-boarding',startedAt:t,endsAt:t+10000};n.members.forEach((m,i)=>{m.characterId='c'+(i+1);m.ready=true;});n.pendingAdmissions=[];await h.replace(n);await h.app.session.refresh(true);const m=h.app.session.getModel();if(m.status!=='boarding')throw Error('Boarding snapshot: '+JSON.stringify([m.status,m.connection,m.message,n.members.length,n.setupFlowVersion]));`,'.planet-pregame-host[data-screen="boarding"], .ms-boarding-stage','flow=3'],
 menu:['join','await new Promise(r=>setTimeout(r,4300));','.planet-pregame-host'],
 'host-setup':['join',`await new Promise(r=>setTimeout(r,4250));byText('Host');`,'.planet-pregame-host'],
 'host-lobby':['host','','.planet-pregame-host'],
 join:['join',`await new Promise(r=>setTimeout(r,4250));byText('Join');`,'.planet-pregame-host'],
 recover:['join',`await new Promise(r=>setTimeout(r,4250));byText('Recover');`,'.planet-pregame-host'],
 characters:['choosing','','.planet-pregame-host','flow=3'],
 'role-card':['reading','','.planet-pregame-host','flow=3&elapsed=4000'],
 'role-film':['reading','','.planet-pregame-host','flow=3&elapsed=24000'],
 'role-ready':['reading','','.planet-pregame-host','flow=3&elapsed=30500'],
 'round-stamp':['board',`const n=structuredClone(h.value),p=n.playerView,t=h.now();p.viewRevision++;p.phase={id:'first-preround',kind:'PRE_TURN',startedAt:t-230,endsAt:t+14770};p.activeSeatId=null;p.offers=[];n.publicView=h.publicPlanet(p);await h.replace(n);await h.app.session.refresh(true);`,'.ms-round-stamp','initial=1'],
 'settings-entry':['join',`await new Promise(r=>setTimeout(r,4250));byText('Settings');`,'.planet-pregame-host'],
 'host-controls':['board',`const n=structuredClone(h.value);n.isHost=true;await h.replace(n);g.openPanel('settings');await tick();byText('Host controls');`,'.ms-ps-sheet'],
};

const screen=name=>'.planet-pregame-host[data-screen="'+name+'"]';
for(const id of ['menu','host-setup','host-lobby','join','recover','characters'])pregame[id][2]=screen(id);
pregame['settings-entry'][2]=screen('display');
for(const [id,intent] of [['host-setup','host'],['join','join'],['recover','recover'],['settings-entry','settings']]){
 pregame[id][1]="await new Promise(r=>setTimeout(r,4300));click('[data-intent="+intent+"]');";
}
pregame['host-controls'][1]="const n=structuredClone(h.value);n.isHost=true;await h.replace(n);await h.app.session.refresh(true);click('.ms-ps-tb [data-intent=menu]');await tick();click('.ms-settings-sheet [data-intent=host-controls]');";
pregame['host-controls'][2]='.ms-host-controls, .ms-ps-sheet [data-intent=deadline], .ms-host-controls-sheet';

pregame['join-wait']=['join',"await new Promise(r=>setTimeout(r,4200));click('[data-intent=join]');const enter=(s,v)=>{const el=document.querySelector(s);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));};enter('.planet-pregame-host input:not([autocomplete=nickname])','PLANET');enter('.planet-pregame-host input[autocomplete=nickname]','Dev');click('[data-intent=ask]');",screen('join-wait')];
const startRole='const c=h.fixture("choosing",{flow:3});c.versions='+JSON.stringify(pins)+';c.foodPlayerView=null;c.foodPublicView=null;h.setNextCreated(c);await h.app.session.operate({operation:"create",playerCount:9});await h.app.session.refresh(true);const n=h.fixture("reading",{flow:3});n.versions=c.versions;n.foodPlayerView=null;n.foodPublicView=null;const t=h.now()-3500;n.setup={id:"synthetic-role-review",startedAt:t,roleFilmStartsAt:t+20000,endsAt:t+30000};await h.replace(n);await h.app.session.refresh(true);h.app.session.revealRole(true);';
const liveFilm=kind=>'.pregame-overlay[data-pregame="'+kind+'"] .pregame-picture-root svg';
pregame['role-card']=['join',startRole,'.ms-role-stage[data-view="card"]','flow=3'];
pregame['role-film']=['join',startRole+'await h.advanceClock(19000);await h.app.session.refresh(true);',liveFilm('role'),'flow=3'];
pregame['role-ready']=['join',startRole+'await h.advanceClock(27900);await h.app.session.refresh(true);','.ms-role-stage[data-view="after"]','flow=3'];
pregame['boarding']=['join',startRole+'const b=structuredClone(h.value),u=h.now()-1200;b.status="boarding";b.privateRole=null;b.setup={id:"synthetic-boarding",startedAt:u,endsAt:u+10000};b.members.forEach((m,i)=>{m.characterId="c"+(i+1);m.ready=true});await h.replace(b);await h.app.session.refresh(true);',liveFilm('boarding'),'flow=3'];
steps['aborted'][1]=steps['aborted'][1].replace('p.endReveal=null;','p.endReveal=null;p.ballot={eligibleVoters:[],eligibleTargets:[]};');

try {
 await mkdir(out,{recursive:true});
 for (const [width,height,text] of (process.env.GAMEN_SMALL_TEXT==='1'?[[320,568,200]]:[[390,844,100],[430,932,100]])) {
  for(const [id,[scenario,actions,selector,params='']] of Object.entries(mode==='pregame'?pregame:steps).filter(([id])=>!process.env.GAMEN_CAPTURE_ONLY||process.env.GAMEN_CAPTURE_ONLY.split(',').includes(id))){
   const page=await openPage(browser,{width,height,mobile:true});
   const eventStart=browser.events.length;
   try {
    await page.send('Page.addScriptToEvaluateOnNewDocument',{source:listener});
    await page.send('Emulation.setFocusEmulationEnabled',{enabled:true});
    await page.goto(`${origin}/?scenario=${scenario}&tuple=${['round-stamp','aborted'].includes(id)?'blackout':'phone'}&${params}`,'window.planetHarness');
    await page.evaluate(`(async()=>{const h=window.planetHarness;await h.candidateReady;await h.app.session.refresh();
     document.documentElement.style.fontSize='${text}%';document.dispatchEvent(new CustomEvent('mothership:preferences-change'));
     const g=h.app.game;const tick=()=>new Promise(r=>setTimeout(r,150));
     const click=sel=>{const el=document.querySelector(sel);if(!el)throw Error('Control missing: '+sel);el.click();};
     const byText=text=>{const el=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===text||x.getAttribute('aria-label')===text);if(!el)throw Error('Control missing: '+text);el.click();};
     ${actions} await tick();return true;})()`);
    await page.waitFor('document.querySelector('+JSON.stringify(selector)+')?.getBoundingClientRect().width>0',id,4500);
    if(['role-film','boarding'].includes(id))await page.waitFor('document.querySelector('+JSON.stringify(selector)+')?.getBoundingClientRect().width>100 && window.planetHarness.app.presentationStats?.samples>1',id+' live film',5000);
    const received=browser.events.slice(eventStart).filter(e=>e.method==='Network.responseReceived').map(e=>e.params).filter(e=>e.response.url.startsWith(origin+'/'));
    for(const kind of ['Document','Script'])assert(received.some(e=>e.type===kind),kind+' missing');
    for(const e of received)for(const [k,value] of Object.entries(verifiedHeaders))assert.equal(Object.fromEntries(Object.entries(e.response.headers).map(([k,v])=>[k.toLowerCase(),v]))[k],value,k);
    const warnings=await page.evaluate('window.reviewCsp');
    for(const v of warnings)v.classification=await classify(v);
    assert(!warnings.some(v=>v.classification==='unexpected'),'Unexpected CSP violation '+JSON.stringify(warnings));
    const hostPaths=received.filter(e=>e.type==='Document'||e.type==='Script').map(e=>({type:e.type,path:new URL(e.response.url).pathname}));
    const shown=await page.evaluate(`document.body.innerText.trim().slice(0,1000)`);
    const name=`${id}-${width}x${height}-${text}.png`;
    const {data}=await page.send('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width,height,scale:1}});
    await writeFile(join(out,name),Buffer.from(data,'base64'));
    const problems=page.problems();captures.push({id,width,height,text,name,shown,problems,hostPaths,requestsWithVerifiedHeaders:received.length,warnings});
    console.log('ok',name,problems.length?JSON.stringify([...new Set(problems)].slice(0,4)):'');
   }catch(error){captures.push({id,width,height,text,error:error.message,problems:page.problems().slice(0,5)});console.log('FAIL',id,width,error.message,...[...new Set(page.problems())].slice(0,3));}
   finally {await page.close();}
  }
 }
 const provenance=JSON.parse(await readFile(join(dir,'review-provenance.json'),'utf8'));
 await writeFile(join(out,'captures.json'),JSON.stringify({headers:verifiedHeaders,browser:chrome.version,candidate:provenance.candidate.head,dirty:provenance.candidate.dirty,artwork:provenance.artwork.head,captures},null,2)+'\n');
 if(captures.some(c=>c.error||c.problems.length))process.exitCode=1;
 console.log('Screenshots',captures.filter(c=>c.name).length,'of',captures.length);
}finally{browser.close();await chrome.close();server.close();}
