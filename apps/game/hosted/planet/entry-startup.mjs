/** The startup cover belongs to the first authorized screen only. */
export function createEntryStartup({paint,release,hasSavedRoom,initialize,reload}){
 let state='loading',retrySession=null,flight=null,app=null,disposed=false,reloadRequired=false;
 const pending=model=>hasSavedRoom()||model?.matchId?'reconnecting':'connecting';
 function show(next){state=next;paint(next);}
 function sync(model,retry){
  if(disposed)return true;
  if(state===null)return false;
  if(model.uncertain||model.pendingAdmission||
   model.connection==='live'&&(model.matchId===null||model.status!==null)){
   state=null;retrySession=null;release();
   return false;
  }
  retrySession=retry;
  const next=model.connection==='error'||model.connection==='stale'?'failed':pending(model);
  if(next!==state)show(next);
  return true;
 }
 async function start(){
  if(disposed||flight||app)return;
  const attempt=new AbortController();flight=attempt;
  try{
   const mounted=await initialize({
    signal:attempt.signal,sync,
    authenticate:()=>{if(!disposed)show(pending());},
    moduleLoadFailed:()=>{reloadRequired=true;},
   });
   if(disposed)mounted.dispose();
   else app=mounted;
  }catch{
   if(!disposed){retrySession=null;show('failed');}
  }finally{flight=null;}
 }
 function reconnect(){
  if(disposed||state!=='failed')return;
  if(retrySession){void retrySession();return;}
  if(flight)return;
  show(pending());
  // A browser can cache a failed module import for the document's entire lifetime.
  if(reloadRequired)reload();
  else void start();
 }
 return {
  start,reconnect,
  dispose(){
   if(disposed)return;
   disposed=true;flight?.abort();retrySession=null;release();
   app?.dispose();app=null;
  },
 };
}
