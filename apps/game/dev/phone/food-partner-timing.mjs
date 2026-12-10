// mothership:dev-only
globalThis[Symbol.for('mothership:dev-only')]=true;
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// One private receipt and one allowed partner event share the authoritative lift
// time for an immediate pickup. A queued or unmatched gesture stays unmeasured.
export function summarizeFoodTiming(winch, panel) {
 const trials = [], locks = [];
 const only = (rows, test) => {const found=rows.filter(test);return found.length===1?found[0]:null;};
 for (const [operator, rows] of [['WINCH',winch],['PANEL',panel]]) {
  for (const input of rows.filter(r=>r.control===operator&&r.stage==='input')) {
   const own = (r, stage) => r.control===operator&&r.taskStart===input.taskStart&&r.attempt===input.attempt&&r.input===input.input&&r.stage===stage;
   const dispatch = only(rows,r=>own(r,'dispatch'));
   const receipt = only(rows,r=>own(r,'receipt'));
   const accepted = receipt?.status==='accepted'&&Number.isFinite(receipt.acceptedAt);
   const paired = panel.filter(r=>r.taskStart===input.taskStart&&r.control==='PANEL');
   if (input.input==='PANEL_RELEASE') {
    const lock=accepted?only(paired,r=>r.stage==='panel-usable'&&r.action==='lock'&&r.bladeAt===receipt.acceptedAt):null;
    locks.push({status:receipt?.status??'unknown',releaseToLockUsableMs:lock?lock.localMs-input.localMs:null,lockSurface:lock?.source??null});
   }
   if (input.input!=='HOLD_DOWN') continue;
   const lift = (r,stage) => accepted&&r.liftAt===receipt.acceptedAt&&r.stage===stage;
   const view=only(paired,r=>lift(r,'partner-lift-view'));
   const frame=only(paired,r=>lift(r,'partner-moving-frame'));
   const release=paired.find(r=>lift(r,'panel-usable')&&r.action==='release');
   trials.push({
    status:receipt?.status??'unknown',
    inputToDispatchMs:dispatch?dispatch.localMs-input.localMs:null,
    dispatchToRegisteredMs:accepted&&dispatch?receipt.acceptedAt-dispatch.serverMs:null,
    registeredToPartnerViewMs:view?view.serverMs-receipt.acceptedAt:null,
    viewToMovingFrameMs:view&&frame?frame.localMs-view.localMs:null,
    inputToPartnerFrameMs:frame?frame.serverMs-input.serverMs:null,
    frameSurface:frame?.source??null,
    clockUncertaintyMs:frame?frame.uncertaintyMs+input.uncertaintyMs:null,
    inputToReleaseUsableMs:release?release.serverMs-input.serverMs:null,
    releaseSurface:release?.source??null,
   });
  }
 }
 const samples=trials.map(t=>t.inputToPartnerFrameMs).filter(Number.isFinite).sort((a,b)=>a-b);
 return {holds:trials.length, paired:samples.length, missing:trials.length-samples.length,
  p95PartnerMs:samples.length?samples[Math.ceil(samples.length*.95)-1]:null,trials,locks};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 if (process.argv.length!==4) throw Error('Provide the Winch and Panel JSON exports from the same playtest.');
 const [winch,panel]=await Promise.all(process.argv.slice(2).map(async p=>JSON.parse(await readFile(p,'utf8'))));
 console.log(JSON.stringify(summarizeFoodTiming(winch,panel),null,2));
}
