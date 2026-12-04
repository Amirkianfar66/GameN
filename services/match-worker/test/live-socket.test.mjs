import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const config = { FIREBASE_PROJECT_ID:'gamen-mothership-staging',FIREBASE_PROJECT_NUMBER:'742846764120',
  FIREBASE_APP_ID:'1:742846764120:web:318965fbc3aa7adcb4e62d',APP_ORIGIN:'https://gamen-mothership-staging.web.app' };

// Only the two public-key HTTPS responses are supplied locally. The deployed entry,
// signature verification, SQLite actor and native WebSocket upgrade run unchanged.
test('real Worker entry verifies credentials, pushes separate audiences and recovers the original room', {timeout:80_000},async t=>{
  const {publicKey,privateKey} = await generateKeyPair('RS256');
  const keys = {keys:[{...await exportJWK(publicKey),kid:'local-public-key',alg:'RS256'}]};
  const dir = await mkdtemp(join(tmpdir(),'gamen-match-gateway-'));
  const built = await build({entryPoints:[fileURLToPath(new URL('../src/worker.mjs',import.meta.url))],
    format:'esm',target:'es2022',platform:'browser',external:['node:*','cloudflare:workers'],bundle:true,write:false});
  const script = built.outputFiles[0].text;
  assert.ok(!script.includes('food-overlap-1') && !script.includes('__privatePlanetQA'));
  let mf;
  const sockets = new Set();
  async function stop() {
    for (const ws of sockets) { try { ws.close(1000); } catch { /* Already closed. */ } }
    sockets.clear();
    await mf?.dispose();
    mf = undefined;
  }
  t.after(async()=>{ await stop(); await rm(dir,{recursive:true,force:true}); });
  function start() {
    mf = new Miniflare({modules:true, script, compatibilityDate:'2026-04-15',compatibilityFlags:['nodejs_compat'],
      bindings:config,durableObjects:{MATCHES:{className:'MatchSession',useSQLite:true}},durableObjectsPersist:dir,
      outboundService:request=>{
        assert.ok(['https://firebaseappcheck.googleapis.com/v1/jwks','https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'].includes(request.url));
        return new Response(JSON.stringify(keys),{headers:{'Content-Type':'application/json'}});
      }});
  }
  const now = Math.floor(Date.now()/1000);
  const signed = claims=>new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'local-public-key',typ:'JWT'})
    .setIssuedAt(now-1).setExpirationTime(now+300).sign(privateKey);
  const appToken = await signed({iss:'https://firebaseappcheck.googleapis.com/'+config.FIREBASE_PROJECT_NUMBER,
    aud:['projects/'+config.FIREBASE_PROJECT_NUMBER],sub:config.FIREBASE_APP_ID});
  async function post(uid,path,body) {
    const token = await signed({iss:'https://securetoken.google.com/'+config.FIREBASE_PROJECT_ID,
      aud:config.FIREBASE_PROJECT_ID,sub:uid,auth_time:now-2});
    const res = await mf.dispatchFetch('https://worker.invalid'+path,{method:'POST',
      headers:{Origin:config.APP_ORIGIN,Authorization:'Bearer '+token,'X-Firebase-AppCheck':appToken,'Content-Type':'application/json'},
      body:JSON.stringify(body)});
    return {status:res.status,body:await res.json()};
  }
  const create = {operation:'create',requestId:'same-original',playerCount:7,hostPlayerName:'Pilot'};
  start();
  const created = await post('host','/v1/request',create);
  assert.equal(created.status,200,JSON.stringify(created.body.error));
  const {matchId,roomCode} = created.body.result;
  const access = {matchId,projection:'match-screens-1'};
  assert.equal((await post('unadmitted','/v1/access',access)).status,403);
  async function connect(uid) {
    const grant = await post(uid,'/v1/access',access);
    assert.equal(grant.status,200);
    const {ticket} = grant.body;
    const socketHeaders = {Origin:config.APP_ORIGIN,Upgrade:'websocket','Sec-WebSocket-Protocol':
      'gamen.v1, gamen.bind.'+createHash('sha256').update(ticket).digest('hex')};
    const url = 'https://worker.invalid/v1/rooms/'+roomCode;
    const upgrade = await mf.dispatchFetch(url,{headers:socketHeaders});
    assert.equal(upgrade.status,101);
    assert.equal((await mf.dispatchFetch(url,{headers:socketHeaders})).status,403);
    const ws = upgrade.webSocket;
    const frames = [];
    const waiters = new Set();
    ws.addEventListener('message',e=>{
      frames.push(JSON.parse(e.data));
      for (const check of waiters) check();
    });
    ws.accept(); sockets.add(ws);
    const send = frame=>ws.send(JSON.stringify(frame));
    function next(predicate) {
      return new Promise((resolve,reject)=>{
        const timer = setTimeout(()=>{ waiters.delete(check); reject(Error('Timed out waiting for a match frame')); },6_000);
        function check() {
          const index = frames.findIndex(predicate);
          if (index >= 0) { waiters.delete(check); clearTimeout(timer); resolve(frames.splice(index,1)[0]); }
        }
        waiters.add(check); check();
      });
    }
    send({type:'hello',ticket}); await next(f=>f.type==='ready');
    send({type:'observe',matchId});
    return {send,next};
  }
  let host = await connect('host');
  const initial = await host.next(f=>f.type==='view');
  assert.equal(initial.snapshot.isHost,true); assert.equal(initial.snapshot.selfSeatId,'seat-1');
  assert.equal(initial.snapshot.members.length,1);
  const asked = await post('table','/v1/request',{operation:'requestAdmission',requestId:'ask-table',
    kind:'display',displayName:'Table',roomCode});
  assert.equal(asked.status,200);
  const table = await connect('table');
  const pending = await table.next(f=>f.type==='view');
  assert.deepEqual(pending.snapshot.members,[]); assert.deepEqual(pending.snapshot.pendingAdmissions,[]);
  const toApprove = await host.next(f=>f.type==='view' && f.snapshot.pendingAdmissions.length===1);
  assert.ok(toApprove.revision>initial.revision);
  host.send({type:'call',id:'q-1',request:{operation:'approveAdmission',requestId:'approve',matchId,
    admissionId:asked.body.result.admissionId}});
  assert.ok((await host.next(f=>f.type==='reply'&&f.id==='q-1')).response.ok);
  const admitted = await table.next(f=>f.type==='view'&&f.snapshot.admission?.status==='admitted');
  assert.equal(admitted.snapshot.selfSeatId,null); assert.equal(admitted.snapshot.privateRole,null);
  table.send({type:'clock',id:'q-2'});
  const clock = await table.next(f=>f.type==='clock'&&f.id==='q-2');
  assert.ok(clock.receivedAt<=clock.serverTimeMs);
  await stop(); start();
  assert.deepEqual((await post('host','/v1/request',create)).body.result,created.body.result);
  host = await connect('host');
  const resumed = await host.next(f=>f.type==='view');
  assert.equal(resumed.snapshot.selfSeatId,'seat-1'); assert.equal(resumed.snapshot.members.length,1);
  host.send({type:'call',id:'q-3',request:{operation:'abort',requestId:'abort',matchId}});
  assert.ok((await host.next(f=>f.type==='reply'&&f.id==='q-3')).response.ok);
  assert.equal((await host.next(f=>f.type==='view'&&f.snapshot.status==='aborted')).snapshot.status,'aborted');
});
