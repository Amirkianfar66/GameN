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
  let origin;
  const sockets = new Set();
  async function stop() {
    for (const ws of sockets) { try { ws.close(1000); } catch { /* Already closed. */ } }
    sockets.clear();
    await mf?.dispose();
    mf = undefined;
  }
  t.after(async()=>{ await stop(); await rm(dir,{recursive:true,force:true}); });
  function start(appOrigin = config.APP_ORIGIN) {
    origin = appOrigin;
    mf = new Miniflare({modules:true, script, compatibilityDate:'2026-04-15',compatibilityFlags:['nodejs_compat'],
      bindings:{...config,APP_ORIGIN:origin},durableObjects:{MATCHES:{className:'MatchSession',useSQLite:true}},durableObjectsPersist:dir,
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
      headers:{Origin:origin,Authorization:'Bearer '+token,'X-Firebase-AppCheck':appToken,'Content-Type':'application/json'},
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
  async function connect(uid, {hello = true, observe = hello} = {}) {
    const grant = await post(uid,'/v1/access',access);
    assert.equal(grant.status,200);
    const {ticket} = grant.body;
    const socketHeaders = {Origin:origin,Upgrade:'websocket','Sec-WebSocket-Protocol':
      'gamen.v1, gamen.bind.'+createHash('sha256').update(ticket).digest('hex')};
    const url = 'https://worker.invalid/v1/rooms/'+roomCode;
    const upgrade = await mf.dispatchFetch(url,{headers:socketHeaders});
    assert.equal(upgrade.status,101);
    assert.equal((await mf.dispatchFetch(url,{headers:socketHeaders})).status,403);
    const ws = upgrade.webSocket;
    const frames = [];
    const received = [];
    const waiters = new Set();
    ws.addEventListener('message',e=>{
      const receivedAt = Date.now();
      const frame = JSON.parse(e.data);
      frames.push(frame);
      received.push({frame,receivedAt});
      for (const check of waiters) check();
    });
    let closeCode;
    ws.addEventListener('close',event=>{
      closeCode = event.code;
      for (const check of waiters) check();
    },{once:true});
    ws.accept(); sockets.add(ws);
    const send = frame=>ws.send(JSON.stringify(frame));
    function waitFor(read, description) {
      return new Promise((resolve,reject)=>{
        const timer = setTimeout(()=>{ waiters.delete(check); reject(Error('Timed out waiting for '+description)); },6_000);
        function check() {
          const value = read();
          if (value !== undefined) { waiters.delete(check); clearTimeout(timer); resolve(value); }
        }
        waiters.add(check); check();
      });
    }
    function next(predicate) {
      return waitFor(()=>{
        const index = frames.findIndex(predicate);
        if (index >= 0) return frames.splice(index,1)[0];
      },'a match frame');
    }
    const closed = ()=>waitFor(()=>closeCode,'the socket to close');
    if (hello) {
      send({type:'hello',ticket});
      await next(f=>f.type==='ready');
    }
    if (observe) send({type:'observe',matchId});
    return {send,next,received,closed};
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
  const observeTiming = {type:'observe',matchId,timing:'room-return-1'};
  const checkLegacyView = view=>assert.deepEqual(Object.keys(view),['type','revision','serverTimeMs','snapshot']);
  function assertNoTiming(peer, from = 0) {
    assert.ok(peer.received.slice(from).every(({frame})=>frame.type!=='viewTiming'));
  }
  async function checkNoTiming(peer, from) {
    peer.send({type:'clock',id:'q-0'});
    await peer.next(f=>f.type==='clock' && f.id==='q-0');
    assertNoTiming(peer,from);
  }
  async function nextTimedView(peer, startedAt) {
    const timing = await peer.next(f=>f.type==='viewTiming');
    const view = await peer.next(f=>f.type==='view' && f.revision===timing.revision);
    checkLegacyView(view);
    assert.deepEqual(Object.keys(timing),['type','revision','sentAtMs']);
    assert.equal(timing.revision,view.revision);
    assert.ok(Number.isSafeInteger(timing.sentAtMs));
    const viewIndex = peer.received.findIndex(({frame})=>frame===view);
    const receivedView = peer.received[viewIndex];
    assert.equal(peer.received[viewIndex+1].frame,timing);
    // Workerd and the test client run on the same host clock.
    assert.ok(startedAt<=timing.sentAtMs && timing.sentAtMs<=receivedView.receivedAt);
    assert.ok(view.serverTimeMs<=timing.sentAtMs);
    return view;
  }

  await t.test('timing requires authentication, ordinary observation and the bound match',async()=>{
    const beforeHello = await connect('host',{hello:false});
    beforeHello.send(observeTiming);
    assert.equal(await beforeHello.closed(),4001);
    assert.deepEqual(beforeHello.received,[]);

    const beforeObserve = await connect('host',{observe:false});
    beforeObserve.send(observeTiming);
    assert.equal(await beforeObserve.closed(),1008);
    assert.deepEqual(beforeObserve.received.map(({frame})=>frame.type),['ready']);

    const wrongRoom = await connect('host');
    await wrongRoom.next(f=>f.type==='view');
    wrongRoom.send({...observeTiming,matchId:matchId+'-different'});
    assert.equal(await wrongRoom.closed(),1008);
    assertNoTiming(wrongRoom);
  });

  await t.test('timing follows authorized views only on the opted-in staging socket',async()=>{
    checkLegacyView(resumed);
    const sibling = await connect('host');
    const siblingView = await sibling.next(f=>f.type==='view');
    checkLegacyView(siblingView);
    assert.deepEqual(siblingView.snapshot,resumed.snapshot);

    const optedAt = Date.now();
    host.send(observeTiming);
    const optedView = await nextTimedView(host,optedAt);
    assert.ok(optedView.revision>resumed.revision);
    assert.deepEqual(optedView.snapshot,resumed.snapshot);
    await checkNoTiming(sibling);

    const plainStart = host.received.length;
    host.send({type:'observe',matchId});
    const plainView = await host.next(f=>f.type==='view' && f.revision>optedView.revision);
    checkLegacyView(plainView);
    await checkNoTiming(host,plainStart);

    const request = await post('guest','/v1/request',{operation:'requestAdmission',requestId:'guest-ask',
      kind:'player',displayName:'Guest',roomCode});
    assert.equal(request.status,200);
    host.send({type:'call',id:'q-3',request:{operation:'approveAdmission',requestId:'guest-approve',matchId,
      admissionId:request.body.result.admissionId}});
    assert.ok((await host.next(f=>f.type==='reply'&&f.id==='q-3')).response.ok);
    const guest = await connect('guest');
    const guestInitial = await guest.next(f=>f.type==='view');
    assert.equal(guestInitial.snapshot.selfSeatId,'seat-2');
    const guestOptedAt = Date.now();
    guest.send(observeTiming);
    const guestOpted = await nextTimedView(guest,guestOptedAt);
    assert.ok(guestOpted.revision>guestInitial.revision);

    host.send({type:'call',id:'q-4',request:{operation:'issueRecovery',requestId:'guest-recover',matchId,seatId:'seat-2'}});
    const issued = (await host.next(f=>f.type==='reply'&&f.id==='q-4')).response;
    assert.ok(issued.ok);
    const revokedStart = guest.received.length;
    const redeemed = await post('replacement','/v1/request',{operation:'redeemRecovery',requestId:'guest-redeem',matchId,
      recoveryCode:issued.result.recoveryCode});
    assert.equal(redeemed.status,200);
    assert.equal(await guest.closed(),4003);
    assert.deepEqual(guest.received.slice(revokedStart),[]);
    assert.equal((await post('guest','/v1/access',access)).status,403);
    const replacement = await connect('replacement');
    const replacementView = await replacement.next(f=>f.type==='view');
    assert.equal(replacementView.snapshot.selfSeatId,guestOpted.snapshot.selfSeatId);
    checkLegacyView(replacementView);
    await checkNoTiming(replacement);

    await checkNoTiming(host,plainStart);
    const reoptedAt = Date.now();
    host.send(observeTiming);
    const reoptedView = await nextTimedView(host,reoptedAt);
    assert.ok(reoptedView.revision>plainView.revision);

    const abortedAt = Date.now();
    host.send({type:'call',id:'q-5',request:{operation:'abort',requestId:'abort',matchId}});
    assert.ok((await host.next(f=>f.type==='reply'&&f.id==='q-5')).response.ok);
    const terminal = await nextTimedView(host,abortedAt);
    assert.equal(terminal.snapshot.status,'aborted');
    assert.ok(terminal.revision>reoptedView.revision);
    const siblingTerminal = await sibling.next(f=>f.type==='view'&&f.snapshot.status==='aborted');
    assert.deepEqual(terminal.snapshot,siblingTerminal.snapshot);
    checkLegacyView(siblingTerminal);
    await checkNoTiming(sibling);
  });

  await t.test('other origins retain ordinary packets and reject the staging extension',async()=>{
    await stop();
    start('https://other.example.test');
    const peer = await connect('host');
    checkLegacyView(await peer.next(f=>f.type==='view'));
    peer.send(observeTiming);
    assert.equal(await peer.closed(),1008);
    assertNoTiming(peer);
  });
});
