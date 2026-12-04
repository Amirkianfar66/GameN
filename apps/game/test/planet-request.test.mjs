import assert from 'node:assert/strict';
import {test} from 'node:test';
import {postHostedPlanetFoodDelivery,postHostedPlanetPhaseWait,postHostedPlanetRequest} from '../dist/browser/planet-request.js';
const projectId='mothership-test-project';
const config={projectId,apiKey:'A'.repeat(30),appId:'1:1234567890:web:abc123',messagingSenderId:'1234567890',authDomain:`${projectId}.firebaseapp.com`,pageOrigin:`https://${projectId}.web.app`,recaptchaEnterpriseSiteKey:'B'.repeat(30)};
test('planned planetApi connection sends current Auth and App Check proof with exact protocol-3 body',async()=>{
 let captured=null;const body={operation:'read',matchId:'planet-local'};
 const response=await postHostedPlanetRequest(config,{getIdToken:async()=>'test-id-token',getAppCheckToken:async()=>'test-app-check',fetch:async(url,options)=>{captured={url,options};return {text:async()=>JSON.stringify({ok:true,serverTimeMs:1000,result:null})};}},body);
 assert.equal(captured.url,`https://us-central1-${projectId}.cloudfunctions.net/planetApi`);assert.equal(captured.options.redirect,'error');assert.equal(captured.options.credentials,'omit');assert.equal(captured.options.cache,'no-store');assert.equal(captured.options.headers.authorization,'Bearer test-id-token');assert.equal(captured.options.headers['X-Firebase-AppCheck'],'test-app-check');assert.deepEqual(JSON.parse(captured.options.body),body);assert.equal(response.ok,true);
});
test('invalid body cannot choose a UID, endpoint or legacy protocol before network access',async()=>{
 let calls=0;const ports={getIdToken:async()=>{calls++;return 'x';},getAppCheckToken:async()=>'y',fetch:async()=>{throw Error('must not send');}};
 await assert.rejects(postHostedPlanetRequest(config,ports,{operation:'read',matchId:'planet-local',uid:'foreign'}));
 await assert.rejects(postHostedPlanetRequest(config,ports,{operation:'command',request:{protocolVersion:2,matchId:'planet-local',phaseId:'phase-1',commandId:'command-1',command:{type:'PASS_TURN'}}}));assert.equal(calls,0);
});
const scope={version:1,matchId:'planet-local',phaseId:'food-phase',foodStepId:'food-step'};
test('Food watch uses the existing authenticated endpoint and delivers complete UTF-8 events only',async()=>{
 const request={operation:'foodWatch',...scope},controller=new AbortController(),received=[];
 const encoder=new TextEncoder();
 const bytes=encoder.encode(': arbitrary\r\n\r\n: food-alive\r\n\r\ndata: {"value":"é"}\r\n\r\n: food-alive\ndata: {"value":2}\n\n: food-alive\n');
 const response=new Response(new ReadableStream({start(reader){for(const byte of bytes)reader.enqueue(Uint8Array.of(byte));reader.close();}}),{headers:{'content-type':'text/event-stream; charset=utf-8'}});
 const ports={getIdToken:async()=>'id-token',getAppCheckToken:async()=>'app-check',async fetch(url,options){
  assert.equal(url,`https://us-central1-${projectId}.cloudfunctions.net/planetApi`);
  assert.equal(options.method,'POST');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
  assert.equal(options.headers.authorization,'Bearer id-token');assert.equal(options.headers['X-Firebase-AppCheck'],'app-check');
  assert.deepEqual(JSON.parse(options.body),request);assert.equal(options.signal,controller.signal);return response;
 }};
 await postHostedPlanetFoodDelivery(config,ports,request,controller.signal,frame=>received.push(frame),()=>received.push('keepalive'));
 assert.deepEqual(received,['keepalive',{value:'é'},{value:2}]);
});
test('Food delivery exposes paired JSON and safe refusals and aborts delayed credentials before dispatch',async()=>{
 const controller=new AbortController(),receive=()=>assert.fail('a refusal is not a frame');
 const refusal={ok:false,serverTimeMs:6000,error:{code:'FORBIDDEN'}};
 const clock={ok:true,scope,receivedAt:6001,serverTimeMs:6002};
 const ports={getIdToken:async()=>'id-token',getAppCheckToken:async()=>'app-check',async fetch(_url,options){
  return JSON.parse(options.body).operation==='foodClock'?Response.json(clock):Response.json(refusal,{status:403});
 }};
 assert.deepEqual(await postHostedPlanetFoodDelivery(config,ports,{operation:'foodWatch',...scope},controller.signal,receive),refusal);
 assert.deepEqual(await postHostedPlanetFoodDelivery(config,ports,{operation:'foodClock',...scope},controller.signal),clock);
 let release,calls=0;
 const pending=postHostedPlanetFoodDelivery(config,{...ports,getIdToken:()=>new Promise(r=>{release=r;}),fetch:async()=>{calls++;throw Error('must not send');}},
  {operation:'foodWatch',...scope},controller.signal,receive);
 controller.abort();await assert.rejects(pending,{name:'AbortError'});release('late-token');await Promise.resolve();assert.equal(calls,0);
});

test('phase-wait POST conveys only its strict hint envelope and current authentication',async()=>{
 const signal=new AbortController().signal;
 const request={operation:'phaseWait',matchId:'planet-local',phaseId:'phase-1'};
 const ports={getIdToken:async()=>'id-token',getAppCheckToken:async()=>'app-check',async fetch(url,options){
  assert.equal(url,`https://us-central1-${projectId}.cloudfunctions.net/planetApi`);
  assert.equal(options.method,'POST');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
  assert.equal(options.credentials,'omit');assert.equal(options.signal,signal);
  assert.equal(options.headers.authorization,'Bearer id-token');assert.equal(options.headers['X-Firebase-AppCheck'],'app-check');
  assert.deepEqual(JSON.parse(options.body),request);
  return Response.json({ok:true,serverTimeMs:123456,result:{changed:true}});
 }};
 assert.equal(await postHostedPlanetPhaseWait(config,ports,request,signal),'changed');
 await assert.rejects(postHostedPlanetPhaseWait(config,ports,{...request,uid:'private'},signal));
});

test('phase-wait admission failures and malformed successes cannot confirm a change',async()=>{
 const request={operation:'phaseWait',matchId:'planet-local',phaseId:'phase-1'};
 const changed={ok:true,serverTimeMs:6000,result:{changed:true}};
 for(const [status,answer,expected]of [
  [200,{...changed,result:{changed:false}},'unchanged'],
  [200,{...changed,result:{changed:true,view:{}}},null],
  [200,{...changed,serverTimeMs:-1},null],
  [400,{ok:false,serverTimeMs:6000,error:{code:'INVALID_REQUEST'}},'unsupported'],
  [400,changed,null],[401,changed,'denied'],[403,changed,'denied'],[503,changed,null],
 ]){
  const ports={getIdToken:async()=>'id',getAppCheckToken:async()=>'app',fetch:async()=>Response.json(answer,{status})};
  assert.equal(await postHostedPlanetPhaseWait(config,ports,request,new AbortController().signal),expected);
 }
});

test('aborting a wait fences delayed credentials and a late response body',async()=>{
 const request={operation:'phaseWait',matchId:'planet-local',phaseId:'phase-1'};
 let releaseToken,calls=0;
 const controller=new AbortController();
 const pending=postHostedPlanetPhaseWait(config,{
  getIdToken:()=>new Promise(resolve=>{releaseToken=resolve;}),getAppCheckToken:async()=>'app',
  fetch:async()=>{calls++;throw Error('must not dispatch');},
 },request,controller.signal);
 controller.abort();await assert.rejects(pending,{name:'AbortError'});
 releaseToken('late');await Promise.resolve();assert.equal(calls,0);
 const receiving=new AbortController();
 const answer=postHostedPlanetPhaseWait(config,{
  getIdToken:async()=>'id',getAppCheckToken:async()=>'app',async fetch(){
   return {ok:true,status:200,async text(){receiving.abort();return JSON.stringify({ok:true,serverTimeMs:1000,result:{changed:true}});}};
  },
 },request,receiving.signal);
 await assert.rejects(answer,{name:'AbortError'});
});
