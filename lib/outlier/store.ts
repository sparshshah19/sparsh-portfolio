import { Redis } from '@upstash/redis'

// Leaderboard storage. Uses Upstash Redis when its keys are set (Vercel adds
// them automatically when the Upstash integration is connected). Without keys,
// local development falls back to memory; production reports the board as off.

export type Row = { name: string; score: number }

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
const redis = url && token ? new Redis({ url, token }) : null

// Shared across route modules in development (each route gets its own module copy).
type Memory = { boards: Map<string, Map<string, number>>; flags: Map<string, number>; lists: Map<string, string[]> }
const g = globalThis as typeof globalThis & { __outlierMemory?: Memory }
const memory: Memory = (g.__outlierMemory ??= { boards: new Map(), flags: new Map(), lists: new Map() })
memory.lists ??= new Map() // a store made by older code during a dev reload

export const leaderboardEnabled = () => !!redis || process.env.NODE_ENV !== 'production'

const KEEP = 100
const dayBoard = (day: string) => `outlier:board:${day}`
const ALL_TIME = 'outlier:board:all'

// Members look like "<id>:<name>" so two players can share a name.
const toRow = (member: string, score: number): Row => ({ name: member.slice(member.indexOf(':') + 1), score })

async function top(key: string, n: number): Promise<Row[]> {
  if (redis) {
    const flat = await redis.zrange<(string | number)[]>(key, 0, n - 1, { rev: true, withScores: true })
    const rows: Row[] = []
    for (let i = 0; i < flat.length; i += 2) rows.push(toRow(String(flat[i]), Number(flat[i + 1])))
    return rows
  }
  const board = memory.boards.get(key) ?? new Map()
  return Array.from(board.entries()).sort((a, b) => b[1] - a[1]).slice(0, n).map(([m, s]) => toRow(m, s))
}

export async function getBoards(day: string, n = 10) {
  const [today, allTime] = await Promise.all([top(dayBoard(day), n), top(ALL_TIME, n)])
  return { today, allTime }
}

async function add(key: string, member: string, score: number, ttlSeconds?: number) {
  if (redis) {
    await redis.zadd(key, { score, member })
    await redis.zremrangebyrank(key, 0, -(KEEP + 1))
    if (ttlSeconds) await redis.expire(key, ttlSeconds)
    return
  }
  const board = memory.boards.get(key) ?? new Map<string, number>()
  board.set(member, score)
  memory.boards.set(key, board)
}

export async function addScore(day: string, entryId: string, name: string, score: number) {
  const member = `${entryId}:${name}`
  await add(dayBoard(day), member, score, 60 * 60 * 24 * 14)
  await add(ALL_TIME, member, score)
}

// Each game token can be put on the board once.
export async function claimToken(id: string) {
  const key = `outlier:used:${id}`
  if (redis) return (await redis.set(key, 1, { nx: true, ex: 60 * 60 * 24 * 2 })) === 'OK'
  if (memory.flags.has(key)) return false
  memory.flags.set(key, 1)
  return true
}

// Answers that didn't count, saved once per game so the lists can be improved.
// A few database commands per game; each day's log deletes itself after 30 days.
const missKey = (day: string) => `outlier:misses:${day}`
export async function logMisses(day: string, gameId: string, misses: Record<string, string[]>) {
  if (!(await claim(`outlier:missed:${gameId}`))) return false
  const entry = JSON.stringify(misses)
  if (redis) {
    const p = redis.pipeline()
    p.lpush(missKey(day), entry)
    p.ltrim(missKey(day), 0, 19999)
    p.expire(missKey(day), 60 * 60 * 24 * 30)
    await p.exec()
    return true
  }
  const list = memory.lists.get(missKey(day)) ?? []
  list.unshift(entry)
  memory.lists.set(missKey(day), list)
  return true
}

// Counts the most common misses per prompt over the given days.
export async function readMisses(days: string[], top = 40) {
  const counts: Record<string, Record<string, number>> = {}
  for (const day of days) {
    const rows: unknown[] = redis ? await redis.lrange(missKey(day), 0, -1) : memory.lists.get(missKey(day)) ?? []
    for (const row of rows) {
      const misses = (typeof row === 'string' ? JSON.parse(row) : row) as Record<string, string[]>
      for (const [prompt, answers] of Object.entries(misses)) {
        const c = (counts[prompt] ??= {})
        for (const a of new Set(answers)) c[a] = (c[a] ?? 0) + 1
      }
    }
  }
  return Object.fromEntries(Object.entries(counts).map(([prompt, c]) => [prompt, Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, top)]))
}

async function claim(key: string) {
  if (redis) return (await redis.set(key, 1, { nx: true, ex: 60 * 60 * 24 })) === 'OK'
  if (memory.flags.has(key)) return false
  memory.flags.set(key, 1)
  return true
}

// Owner-only removal, as a last-resort safety net for the board.
export async function removeByName(name: string) {
  const keys = [ALL_TIME]
  let removed = 0
  if (redis) {
    const dayKeys = await redis.keys('outlier:board:2*')
    keys.push(...dayKeys)
    for (const key of keys) {
      const members = await redis.zrange<string[]>(key, 0, -1)
      const doomed = members.map(String).filter(m => m.slice(m.indexOf(':') + 1).toLowerCase() === name.toLowerCase())
      if (doomed.length) removed += await redis.zrem(key, ...doomed)
    }
    return removed
  }
  for (const board of Array.from(memory.boards.values())) {
    for (const m of Array.from(board.keys())) {
      if (m.slice(m.indexOf(':') + 1).toLowerCase() === name.toLowerCase()) { board.delete(m); removed++ }
    }
  }
  return removed
}
