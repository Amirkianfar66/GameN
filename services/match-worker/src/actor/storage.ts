import type { PlanetDeadlineJob, PlanetPersistence, PlanetTransaction } from '../../../game-api/dist/planet-game.js'

type SqlValue = ArrayBuffer | string | number | null

export interface MatchDurableStorage {
  readonly sql: {
    exec<Row extends Record<string, SqlValue>>(
      statement: string,
      ...bindings: SqlValue[]
    ): Iterable<Row>
  }
  transactionSync<T>(operation: () => T): T
  sync(): Promise<void>
}

export interface MatchAuthorityHead {
  readonly fence: number
  readonly revision: number
  readonly matchId: string | null
  readonly clockMs: number
}

export interface MatchAuthorityCommit {
  readonly revision: number
  readonly sessionChanged: boolean
}

interface AuthorityRecords {
  get<T>(key: string): T | null
  entries<T>(namespace: string): [string, T][]
  pendingDeadlines(): PlanetDeadlineJob[]
}

export interface MatchAuthorityTurn extends AuthorityRecords {
  readonly store: PlanetPersistence
  changed(key: string): boolean
  commit(next: { matchId: string | null; clockMs: number }): MatchAuthorityCommit | null
}

export interface MatchAuthority extends AuthorityRecords {
  readonly head: MatchAuthorityHead
  assertOwner(): void
  turn(): MatchAuthorityTurn
  sync(): Promise<void>
}

export class MatchActorFencedError extends Error {
  constructor() {
    super('Another turn or actor owns the current match revision')
    this.name = 'MatchActorFencedError'
  }
}

type HeadRow = { fence: number; revision: number; matchId: string | null; clockMs: number }
type PartRow = { part: number; payload: string }
type RecordRow = PartRow & { key: string }
type Payload = string | null

// Each chunk uses fewer than 1.6 million UTF-8 bytes even when every code unit
// takes three bytes. This also supports SQLite builds with a 2 MB row limit.
const CHUNK_CODE_UNITS = 512 * 1024

function encode(value: unknown): string {
  const payload = JSON.stringify(value)
  if (payload === undefined) throw new Error('Invalid match authority value')
  return payload
}

function decode<T>(payload: Payload): T | null {
  return payload === null ? null : JSON.parse(payload) as T
}

function intoParts(payload: string): string[] {
  const parts: string[] = []
  for (let start = 0; start < payload.length;) {
    let end = Math.min(start + CHUNK_CODE_UNITS, payload.length)
    const last = payload.charCodeAt(end - 1)
    if (end < payload.length && last >= 0xd800 && last <= 0xdbff) end--
    parts.push(payload.slice(start, end))
    start = end
  }
  return parts
}

function collectPart(parts: string[], row: PartRow): void {
  if (row.part !== parts.length) throw new Error('Missing match authority part')
  parts.push(row.payload)
}

function collectRecords(rows: Iterable<RecordRow>): [string, string][] {
  const partsByKey = new Map<string, string[]>()
  for (const row of rows) {
    const parts = partsByKey.get(row.key) ?? []
    collectPart(parts, row)
    partsByKey.set(row.key, parts)
  }
  return [...partsByKey].map(([key, parts]) => [key, parts.join('')])
}

function activeDeadline(payload: Payload): PlanetDeadlineJob | null {
  const job = decode<PlanetDeadlineJob>(payload)
  if (!job || job.status === 'complete' || job.sessionWriterRecovery || job.ingressSequence !== undefined) return null
  return job
}

/** A local single writer. Each service transaction sees the previous successful
 * ones in its turn, and their changes become durable together under one fence.
 */
export function openMatchAuthority(storage: MatchDurableStorage): MatchAuthority {
  const { sql } = storage

  function selectHead(): MatchAuthorityHead {
    for (const row of sql.exec<HeadRow>(`
      SELECT fence, revision, match_id AS matchId, clock_ms AS clockMs
      FROM match_actor_head WHERE singleton = 1
    `)) return Object.freeze({ ...row })
    throw new Error('Missing match authority head')
  }

  let head = storage.transactionSync(() => {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS match_actor_head (
        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
        fence INTEGER NOT NULL,
        revision INTEGER NOT NULL,
        match_id TEXT,
        clock_ms INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS match_actor_record (
        record_key TEXT NOT NULL,
        part INTEGER NOT NULL CHECK (part >= 0),
        payload TEXT NOT NULL,
        PRIMARY KEY (record_key, part)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS match_actor_pending_deadline (record_key TEXT PRIMARY KEY NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS match_actor_migration (schema_version INTEGER PRIMARY KEY);
      INSERT OR IGNORE INTO match_actor_head VALUES (1, 0, 0, NULL, 0);
      UPDATE match_actor_head SET fence = fence + 1 WHERE singleton = 1;
    `)
    const migrated = [...sql.exec('SELECT 1 FROM match_actor_migration WHERE schema_version = 1')].length > 0
    if (!migrated) {
      for (const [key, payload] of readNamespace('deadline')) updateDeadlineIndex(key, payload)
      sql.exec('INSERT INTO match_actor_migration VALUES (1)')
    }
    return selectHead()
  })

  function verifyHead(expected: MatchAuthorityHead): void {
    const current = selectHead()
    if (current.fence !== expected.fence || current.revision !== expected.revision) {
      throw new MatchActorFencedError()
    }
  }

  function readPayload(key: string): Payload {
    const parts: string[] = []
    for (const row of sql.exec<PartRow>(`
      SELECT part, payload FROM match_actor_record WHERE record_key = ? ORDER BY part
    `, key)) collectPart(parts, row)
    return parts.length === 0 ? null : parts.join('')
  }

  function readNamespace(namespace: string): [string, string][] {
    // '/' and '0' are adjacent in SQLite's binary collation.
    return collectRecords(sql.exec<RecordRow>(`
      SELECT record_key AS key, part, payload FROM match_actor_record
      WHERE record_key >= ? AND record_key < ? ORDER BY record_key, part
    `, namespace + '/', namespace + '0'))
  }

  function indexDeadlines(): Map<string, PlanetDeadlineJob> {
    // CROSS JOIN fixes the narrow pending-key scan as the outer loop.
    const rows = sql.exec<RecordRow>(`
      SELECT d.record_key AS key, r.part, r.payload
      FROM match_actor_pending_deadline AS d CROSS JOIN match_actor_record AS r
      ON r.record_key = d.record_key ORDER BY d.record_key, r.part
    `)
    return new Map(collectRecords(rows).map(([key, payload]) => [key, JSON.parse(payload) as PlanetDeadlineJob]))
  }

  function updateDeadlineIndex(key: string, payload: Payload): void {
    if (activeDeadline(payload)) {
      sql.exec('INSERT OR IGNORE INTO match_actor_pending_deadline VALUES (?)', key)
    } else {
      sql.exec('DELETE FROM match_actor_pending_deadline WHERE record_key = ?', key)
    }
  }

  function writePayload(key: string, payload: Payload): void {
    const parts = payload === null ? [] : intoParts(payload)
    for (const [part, text] of parts.entries()) {
      sql.exec(`
        INSERT INTO match_actor_record (record_key, part, payload) VALUES (?, ?, ?)
        ON CONFLICT (record_key, part) DO UPDATE SET payload = excluded.payload
      `, key, part, text)
    }
    sql.exec('DELETE FROM match_actor_record WHERE record_key = ? AND part >= ?', key, parts.length)
  }

  function turn(): MatchAuthorityTurn {
    const base = head
    verifyHead(base)
    const read = new Map<string, Payload>()
    const staged = new Map<string, Payload>()
    let closed = false

    function ensureOpen(): void {
      if (closed) throw new Error('Match authority turn is closed')
    }

    function original(key: string): Payload {
      if (!read.has(key)) read.set(key, readPayload(key))
      return read.get(key) ?? null
    }

    function lookup(key: string): Payload {
      return staged.has(key) ? staged.get(key) ?? null : original(key)
    }

    function entries<T>(namespace: string): [string, T][] {
      ensureOpen()
      const current = new Map(readNamespace(namespace))
      for (const [key, payload] of current) if (!read.has(key)) read.set(key, payload)
      const prefix = namespace + '/'
      for (const [key, payload] of staged) {
        if (!key.startsWith(prefix)) continue
        if (payload === null) current.delete(key)
        else current.set(key, payload)
      }
      return [...current].map(([key, payload]) => [key, JSON.parse(payload) as T])
    }

    function pendingDeadlines(): PlanetDeadlineJob[] {
      ensureOpen()
      const current = indexDeadlines()
      for (const [key, payload] of staged) {
        if (!key.startsWith('deadline/')) continue
        const job = activeDeadline(payload)
        if (job) current.set(key, job)
        else current.delete(key)
      }
      return [...current.values()]
    }

    function changed(key: string): boolean {
      ensureOpen()
      return staged.has(key) && staged.get(key) !== original(key)
    }

    const store: PlanetPersistence = {
      async transaction<T>(operation: (tx: PlanetTransaction) => Promise<T>): Promise<T> {
        ensureOpen()
        const pending = new Map<string, Payload>()
        const result = await operation({
          get: async <V>(key: string) => decode<V>(pending.has(key) ? pending.get(key) ?? null : lookup(key)),
          set: (key, value) => { pending.set(key, encode(value)) },
          delete: key => { pending.set(key, null) },
        })
        ensureOpen()
        for (const [key, payload] of pending) staged.set(key, payload)
        return result
      },
      readOnly: operation => {
        ensureOpen()
        return operation({ get: async <T>(key: string) => decode<T>(lookup(key)) })
      },
      async listKeys(namespace, limit) {
        return entries<{ status?: string; nextAttemptAt?: number }>(namespace)
          .filter(([, value]) => namespace !== 'deadline' || value?.status !== 'complete')
          .sort(([aKey, a], [bKey, b]) =>
            (a?.nextAttemptAt ?? 0) - (b?.nextAttemptAt ?? 0) || aKey.localeCompare(bKey))
          .slice(0, limit)
          .map(([key]) => key)
      },
    }

    return {
      store,
      get: <T>(key: string) => {
        ensureOpen()
        return decode<T>(lookup(key))
      },
      entries,
      pendingDeadlines,
      changed,
      commit({ matchId, clockMs }) {
        ensureOpen()
        if (!Number.isSafeInteger(clockMs) || clockMs < base.clockMs) {
          throw new Error('Invalid match authority clock')
        }
        if (base.matchId !== null && matchId !== base.matchId) {
          throw new Error('Match authority cannot switch matches')
        }
        const changes = [...staged].filter(([key]) => changed(key))
        closed = true
        const revision = base.revision + 1
        const committed = storage.transactionSync(() => {
          verifyHead(base)
          if (changes.length === 0 && matchId === base.matchId) return false
          for (const [key, payload] of changes) {
            writePayload(key, payload)
            if (key.startsWith('deadline/')) updateDeadlineIndex(key, payload)
          }
          sql.exec(`
            UPDATE match_actor_head SET revision = ?, match_id = ?, clock_ms = ?
            WHERE singleton = 1
          `, revision, matchId, clockMs)
          return true
        })
        if (!committed) return null
        head = Object.freeze({ fence: base.fence, revision, matchId, clockMs })
        return { revision, sessionChanged: changes.some(([key]) => key === 'session/' + matchId) }
      },
    }
  }

  return {
    get head() { return head },
    assertOwner: () => verifyHead(head),
    pendingDeadlines: () => [...indexDeadlines().values()],
    turn,
    sync: () => storage.sync(),
    get: <T>(key: string) => decode<T>(readPayload(key)),
    entries: <T>(namespace: string) =>
      readNamespace(namespace).map(([key, payload]) => [key, JSON.parse(payload) as T]),
  }
}
