import { DurableObject } from 'cloudflare:workers';
import { openMatchActor, snapshotContentKey } from '../src/actor/index.ts';

const CLOCK_KEY = 'workerd-fixture-clock';
const PLATFORM_ALARM_KEY = 'workerd-fixture-platform-alarm-count';
const initialTime = 1_800_000_000_000;

export class MatchFixture extends DurableObject {
  #now = initialTime;
  #failNextWrite = false;
  #injectedWriteFailure = false;
  #commits = 0;
  #sessionChanges = 0;
  #actor;

  constructor(state, env) {
    super(state, env);
    const sqlStorage = state.storage;
    const fixtureStorage = new Proxy(sqlStorage, {
      get: (target, property) => {
        if (property === 'transactionSync') {
          return callback => target.transactionSync(() => {
            const result = callback();
            if (this.#failNextWrite) {
              this.#failNextWrite = false;
              this.#injectedWriteFailure = true;
              throw new Error('injected writer failure before commit');
            }
            return result;
          });
        }
        const value = Reflect.get(target, property, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    this.#actor = state.blockConcurrencyWhile(async () => {
      this.#now = await state.storage.get(CLOCK_KEY) ?? initialTime;
      return openMatchActor({
        storage: fixtureStorage,
        clock: () => this.#now,
        randomSamples: () => Array(64).fill(0.999999),
        onCommit: commit => {
          this.#commits++;
          if (commit.sessionChanged) this.#sessionChanges++;
        },
      });
    });
  }

  async alarm() {
    const actor = await this.#actor;
    await actor.alarm();
    const previous = await this.ctx.storage.get(PLATFORM_ALARM_KEY) ?? 0;
    await this.ctx.storage.put(PLATFORM_ALARM_KEY, previous + 1);
  }

  async #setClock(at) {
    this.#now = at;
    await this.ctx.storage.put(CLOCK_KEY, at);
  }

  async fetch(request) {
    const actor = await this.#actor;
    const input = await request.json();
    switch (input.action) {
      case 'request':
        return Response.json(await actor.request(input.uid, input.request, input.createRoute));
      case 'lost-reply': {
        const response = await actor.request(input.uid, input.request, input.createRoute);
        if (!response.ok || response.result.receipt?.status !== 'accepted') {
          return Response.json(response, { status: 422 });
        }
        return new Response(null, { status: 503 });
      }
      case 'faulted-request':
        this.#failNextWrite = true;
        this.#injectedWriteFailure = false;
        try {
          const value = await actor.request(input.uid, input.request, input.createRoute);
          return Response.json({ failed: !value.ok, injected: this.#injectedWriteFailure });
        } catch {
          return Response.json({ failed: true, injected: this.#injectedWriteFailure });
        } finally {
          this.#failNextWrite = false;
        }
      case 'snapshot':
        return Response.json(await actor.snapshot(input.uid, input.matchId));
      case 'snapshot-content': {
        const snapshot = await actor.snapshot(input.uid, input.matchId);
        return Response.json({
          key: await snapshotContentKey(snapshot),
          revision: actor.revision,
          serverNowMs: snapshot?.foodPublicView?.serverNowMs ?? null,
        });
      }
      case 'clock':
        await this.#setClock(input.at);
        return Response.json(null);
      case 'advance':
        await this.#setClock(input.at);
        return Response.json(await actor.alarm());
      case 'next-due':
        return Response.json(await actor.nextDueAt());
      case 'platform-alarm':
        await this.#setClock(input.at);
        await this.ctx.storage.setAlarm(Date.now() + input.delayMs);
        return Response.json(null);
      case 'storage':
        return Response.json({
          scheduledAt: await this.ctx.storage.getAlarm(),
          platformAlarms: await this.ctx.storage.get(PLATFORM_ALARM_KEY) ?? 0,
          observedCommits: this.#commits,
          observedSessionChanges: this.#sessionChanges,
        });
      default:
        return new Response(null, { status: 400 });
    }
  }
}

export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
};
