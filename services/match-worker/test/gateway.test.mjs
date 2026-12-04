import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createGateway } from '../src/gateway.mjs';
import { verifyCaller } from '../src/identity.mjs';
import { createIdentity, roomOf } from '../src/routing.mjs';
import { createHostedPreviewCsp } from '../../../scripts/hosted-preview-policy.mjs';

const config = { FIREBASE_PROJECT_ID:'gamen-mothership-staging',FIREBASE_PROJECT_NUMBER:'742846764120',
  FIREBASE_APP_ID:'1:742846764120:web:318965fbc3aa7adcb4e62d',APP_ORIGIN:'https://gamen-mothership-staging.web.app' };

test('Firebase user and App Check attest the same staging app before a socket can be issued',async()=>{
  const {publicKey,privateKey} = await generateKeyPair('RS256');
  const key = createLocalJWKSet({keys:[{...await exportJWK(publicKey),kid:'k',alg:'RS256'}]});
  const now = Math.floor(Date.now()/1000);
  const signed = (claims) => new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'k',typ:'JWT'})
    .setIssuedAt(now-1).setExpirationTime(now+300).sign(privateKey);
  const user = {iss:'https://securetoken.google.com/'+config.FIREBASE_PROJECT_ID,aud:config.FIREBASE_PROJECT_ID,sub:'playing-host',auth_time:now-5};
  const app = {iss:'https://firebaseappcheck.googleapis.com/'+config.FIREBASE_PROJECT_NUMBER,aud:['projects/'+config.FIREBASE_PROJECT_NUMBER],sub:config.FIREBASE_APP_ID};
  async function check(u,a) {
    const headers = new Headers({'Authorization':'Bearer '+await signed(u),'X-Firebase-AppCheck':await signed(a)});
    return verifyCaller(headers,config,{auth:key,app:key});
  }
  assert.deepEqual(await check(user,app),{uid:'playing-host',expiresAt:(now+300)*1000});
  await assert.rejects(check({...user,aud:'other-project'},app),{code:'UNAUTHENTICATED'});
  await assert.rejects(check(user,{...app,sub:'other-app'}),{code:'FORBIDDEN'});
  await assert.rejects(check(user,{...app,aud:'projects/other'}),{code:'FORBIDDEN'});
});

test('a concurrent room-code collision routes retries of the same original to the same owner',async()=>{
  const uid = 'host';
  const req = {operation:'create',requestId:'host-original',hostPlayerName:'Pilot',playerCount:7};
  const occupied = createIdentity(uid,req.requestId,0);
  const target = createIdentity(uid,req.requestId,1);
  const calls = [];
  const gateway = createGateway(async()=>({uid,expiresAt:Date.now()+1_000}));
  const env = {...config,MATCHES:{getByName:code=>({bootstrap:async(caller,request,identity)=>{
    assert.equal(caller,uid); assert.deepEqual(request,req); assert.equal(roomOf(identity.matchId),code);
    calls.push(code);
    return code === occupied.roomCode ? {collision:true} : {response:{ok:true,serverTimeMs:0,result:identity}};
  }})}};
  const send = () => gateway.fetch(new Request('https://worker.invalid/v1/request',{
    method:'POST',headers:{Origin:config.APP_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify(req),
  }),env);
  for (const result of await Promise.all([send(),send()])) assert.deepEqual((await result.json()).result,target);
  assert.equal(calls.filter(code=>code===occupied.roomCode).length,2);
  assert.equal(calls.filter(code=>code===target.roomCode).length,2);
  assert.equal(roomOf('7cf1242f-bffb-4517-a223-d879ef799deb'),undefined);
});

test('only staging gets the exact HTTPS and WSS origins and browser credentials require its origin',async()=>{
  const origin = 'https://gamen-match-staging.example-account.workers.dev';
  const authority = {version:'cloudflare-1',origin};
  const csp = createHostedPreviewCsp(config.FIREBASE_PROJECT_ID,authority);
  assert.ok(csp.split('; ').find(d=>d.startsWith('connect-src ')).endsWith(origin+' '+origin.replace('https:','wss:')));
  assert.ok(!createHostedPreviewCsp(config.FIREBASE_PROJECT_ID).includes('workers.dev'));
  assert.throws(()=>createHostedPreviewCsp('production',authority));
  assert.throws(()=>createHostedPreviewCsp(config.FIREBASE_PROJECT_ID,{...authority,origin:origin+'/other'}));
  let calls = 0;
  const gateway = createGateway(async()=>{calls++; throw Error('Must not authenticate');});
  const result = await gateway.fetch(new Request('https://worker.invalid/v1/request',{
    method:'POST',headers:{Origin:'https://elsewhere.invalid'},
  }),config);
  assert.equal(result.status,403);
  assert.equal(result.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal(calls,0);
});
