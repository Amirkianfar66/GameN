import { DurableObject } from 'cloudflare:workers';
import { createHash, randomBytes } from 'node:crypto';
import { PlanetServiceRequestSchema } from '@mothership/contracts';
import { openMatchActor, snapshotContentKey } from './actor/index.ts';
import { createGateway } from './gateway.mjs';
import { errorEnvelope, requestMatchId, roomOf } from './routing.mjs';

const TICKET_TTL_MS = 30_000;
const MAX_SOCKETS = 96;
const ROOM_RETURN_TIMING = 'room-return-1';
const hashTicket = ticket => createHash('sha256').update(ticket).digest('hex');
const isCallId = id => typeof id === 'string' && /^q-[0-9]{1,14}$/.test(id);
const exact = (object, fields) => object !== null && typeof object === 'object' && !Array.isArray(object)
  && Object.keys(object).length === fields.length && fields.every(field => Object.hasOwn(object,field));
const out = (socket, message) => socket.send(JSON.stringify(message));
function close(socket, code) {
  try { socket.close(code); } catch { /* The peer may already have disconnected. */ }
}

export class MatchSession extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.inbound = new WeakMap();
    this.viewEpoch = 0;
    this.dirty = false;
    this.push = null;
    this.roomReturnTimingEnabled = env.FIREBASE_PROJECT_ID === 'gamen-mothership-staging'
      && env.APP_ORIGIN === 'https://gamen-mothership-staging.web.app';
    this.ready = ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS socket_ticket (
        digest TEXT PRIMARY KEY, uid TEXT NOT NULL, match_id TEXT NOT NULL,
        valid_until INTEGER NOT NULL, auth_until INTEGER NOT NULL)`);
      this.actor = await openMatchActor({
        storage: ctx.storage,
        creationArtVersion: env.NEW_MATCH_ART_VERSION,
        creationCharacterSelectionMs: env.NEW_MATCH_CHARACTER_SELECTION_MS,
        onCommit: event => { if (event.sessionChanged) this.scheduleViews(); },
      });
    });
  }

  async bootstrap(uid, request, identity) {
    await this.ready;
    if (identity && this.actor.matchId && this.actor.matchId !== identity.matchId) return {collision:true};
    if (!identity && !this.actor.matchId) return {response:errorEnvelope('FORBIDDEN')};
    const response = await this.actor.request(uid,request,identity ?? undefined);
    // Two creators may have concurrently proposed the same unused room code.
    if (identity && this.actor.matchId && this.actor.matchId !== identity.matchId) return {collision:true};
    return {response};
  }

  async access(uid, authUntil, matchId) {
    await this.ready;
    if (matchId !== this.actor.matchId || !await this.actor.snapshot(uid,matchId,'match-screens-1')) return errorEnvelope('FORBIDDEN');
    const now = Date.now();
    if (now >= authUntil) return errorEnvelope('UNAUTHENTICATED');
    const expiresAt = Math.min(now + TICKET_TTL_MS,authUntil);
    const ticket = randomBytes(32).toString('base64url');
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM socket_ticket WHERE valid_until <= ?',now);
    const [{n}] = sql.exec('SELECT COUNT(*) AS n FROM socket_ticket WHERE uid = ?', uid).toArray();
    if (n >= 12) return errorEnvelope('RATE_LIMITED');
    sql.exec('INSERT INTO socket_ticket VALUES (?, ?, ?, ?, ?)',hashTicket(ticket),uid,matchId,expiresAt,authUntil);
    return {ticket,expiresAt,roomCode:roomOf(matchId)};
  }

  async fetch(request) {
    await this.ready;
    const protocols = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map(p=>p.trim());
    const binding = protocols[1]?.match(/^gamen\.bind\.([0-9a-f]{64})$/)?.[1];
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
        || request.headers.get('Origin') !== this.env.APP_ORIGIN || protocols.length !== 2 || protocols[0] !== 'gamen.v1' || !binding) {
      return new Response(null,{status:403});
    }
    const now = Date.now();
    const peers = this.ctx.getWebSockets();
    let active = 0;
    for (const peer of peers) {
      if (this.liveAttachment(peer,now)) active++;
    }
    if (active >= MAX_SOCKETS) return new Response(null,{status:429});
    const [lease] = this.ctx.storage.sql.exec('DELETE FROM socket_ticket WHERE digest = ? AND valid_until > ? RETURNING *',binding,now).toArray();
    if (!lease) return new Response(null,{status:403});
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({uid:lease.uid,matchId:lease.match_id,authUntil:lease.auth_until,
      helloUntil:lease.valid_until,binding,observing:false,seatId:null,revision:0,signature:null});
    return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':'gamen.v1'}});
  }

  liveAttachment(socket,now = Date.now()) {
    const auth = socket.deserializeAttachment();
    if (auth && socket.readyState === WebSocket.OPEN && now < auth.authUntil && (!auth.binding || now < auth.helloUntil)) return auth;
    close(socket,4001);
    return null;
  }

  webSocketMessage(socket,message) {
    if (typeof message !== 'string' || message.length > 17_000 || new TextEncoder().encode(message).length > 17_000) {
      close(socket,1009); return;
    }
    let queue = this.inbound.get(socket);
    if (!queue) { queue = {tail:Promise.resolve(),pending:0}; this.inbound.set(socket,queue); }
    if (queue.pending >= 32) { close(socket,1013); return; }
    queue.pending++;
    queue.tail = queue.tail.then(()=>this.handleMessage(socket,message))
      .catch(()=>close(socket,1013)).finally(()=>{ queue.pending--; });
    return queue.tail;
  }

  async handleMessage(socket,message) {
    await this.ready;
    const auth = this.liveAttachment(socket);
    if (!auth) return;
    let frame;
    try { frame = JSON.parse(message); } catch { close(socket,1007); return; }
    if (auth.binding) {
      if (!exact(frame,['type','ticket']) || frame.type !== 'hello' || typeof frame.ticket !== 'string' ||
          frame.ticket.length !== 43 || hashTicket(frame.ticket) !== auth.binding) { close(socket,4001); return; }
      auth.binding = null;
      socket.serializeAttachment(auth);
      out(socket,{type:'ready'});
      return;
    }
    if (frame?.type === 'observe' && frame.matchId === auth.matchId) {
      const timing = this.roomReturnTimingEnabled && auth.observing && frame.timing === ROOM_RETURN_TIMING
        && exact(frame,['type','matchId','timing']);
      if (timing || exact(frame,['type','matchId'])) {
        auth.observing = true;
        auth.signature = null;
        // The socket keeps its own opt-in through hibernation.
        if (timing) auth.roomReturnTiming = true;
        else delete auth.roomReturnTiming;
        socket.serializeAttachment(auth);
        this.scheduleViews();
        return;
      }
    }
    if (frame?.type === 'clock' && exact(frame,['type','id']) && isCallId(frame.id)) {
      const receivedAt = Date.now();
      out(socket,{type:'clock',id:frame.id,receivedAt,serverTimeMs:Date.now()});
      return;
    }
    if (frame?.type !== 'call' || !isCallId(frame.id) || !exact(frame,['type','id','request'])) { close(socket,1008); return; }
    const parsed = PlanetServiceRequestSchema.safeParse(frame.request);
    if (!parsed.success || requestMatchId(parsed.data) !== auth.matchId || parsed.data.operation === 'redeemRecovery') {
      out(socket,{type:'reply',id:frame.id,response:errorEnvelope('INVALID_REQUEST')}); return;
    }
    const response = await this.actor.request(auth.uid,parsed.data);
    if (this.liveAttachment(socket)) out(socket,{type:'reply',id:frame.id,response});
  }

  scheduleViews() {
    this.viewEpoch++;
    this.dirty = true;
    if (this.push) return;
    this.push = Promise.resolve().then(async () => {
      while (this.dirty) {
        this.dirty = false;
        const epoch = this.viewEpoch;
        await Promise.all(this.ctx.getWebSockets().map(socket=>this.pushOne(socket,epoch).catch(()=>close(socket,1013))));
      }
    }).finally(()=>{ this.push=null; if(this.dirty) this.scheduleViews(); });
    this.ctx.waitUntil(this.push);
  }

  async pushOne(socket,epoch) {
    let auth = this.liveAttachment(socket);
    if (!auth?.observing) return;
    const snapshot = await this.actor.snapshot(auth.uid,auth.matchId,'match-screens-1');
    const signature = await snapshotContentKey(snapshot);
    auth = this.liveAttachment(socket);
    if (!auth?.observing || epoch !== this.viewEpoch) return;
    if (!snapshot || auth.seatId && auth.seatId !== snapshot.selfSeatId) { close(socket,4003); return; }
    if (signature === auth.signature) return;
    if ((socket.bufferedAmount ?? 0) > 1024 * 1024) { close(socket,1013); return; }
    auth.seatId = snapshot.selfSeatId;
    auth.signature = signature;
    auth.revision++;
    socket.serializeAttachment(auth);
    const view = {type:'view',revision:auth.revision,
      serverTimeMs:snapshot.foodPlayerView?.serverNowMs ?? snapshot.foodPublicView?.serverNowMs ?? Date.now(),snapshot};
    if (!this.roomReturnTimingEnabled || auth.roomReturnTiming !== true) {
      out(socket,view);
      return;
    }
    const bytes = JSON.stringify(view);
    const sentAtMs = Date.now();
    socket.send(bytes);
    // Delivery diagnostics are best effort after the ordinary packet was enqueued.
    try { out(socket,{type:'viewTiming',revision:view.revision,sentAtMs}); }
    catch { /* The socket can close between the two sends. */ }
  }

  async alarm() { await this.ready; await this.actor.alarm(); }
  webSocketClose(socket,code) { close(socket,code === 1000 ? 1000 : 1001); }
  webSocketError(socket) { close(socket,1013); }
}

export default createGateway();
