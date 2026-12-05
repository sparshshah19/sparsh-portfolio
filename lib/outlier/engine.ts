import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { PROMPTS } from './prompts'
import { normalize, answerHash, lookupKeys, typoKeys } from './shared'

export const ROUNDS = 5
export const ROUND_SECONDS = 25
export const MAX_ANSWERS_PER_ROUND = 40

export type Tier = 'common' | 'uncommon' | 'rare' | 'legendary'
export const POINTS: Record<Tier, number> = { common: 10, uncommon: 25, rare: 50, legendary: 100 }
const TIER_KEYS: [keyof (typeof PROMPTS)[number], Tier][] = [['c', 'common'], ['u', 'uncommon'], ['r', 'rare'], ['x', 'legendary']]

export { normalize }

type Entry = { key: string; label: string; tier: Tier; idx: number }
type Compiled = { id: string; text: string; entries: Entry[]; lookup: Map<string, Entry> }

const COMPILED: Map<string, Compiled> = new Map(PROMPTS.map(p => {
  const entries: Entry[] = []
  const lookup = new Map<string, Entry>()
  for (const [k, tier] of TIER_KEYS) {
    for (const group of String(p[k]).split('|').filter(Boolean)) {
      const spellings = group.split('/').map(s => s.trim()).filter(Boolean)
      const entry: Entry = { key: normalize(spellings[0]), label: spellings[0], tier, idx: entries.length }
      if (lookup.has(entry.key)) continue
      entries.push(entry)
      for (const sp of spellings) {
        const n = normalize(sp)
        if (n && !lookup.has(n)) lookup.set(n, entry)
      }
    }
  }
  // typo keys for each spelling (4+ letters), added after all exact spellings
  for (const [alias, e] of Array.from(lookup.entries())) {
    if (alias.startsWith('~')) continue
    for (const k of typoKeys(alias, 4)) if (!lookup.has(k)) lookup.set(k, e)
  }
  return [p.id, { id: p.id, text: p.text, entries, lookup }]
}))

// Exact spellings and plurals first, then answers about one typo away.
// The browser runs the same lookup against hashes, so both always agree.
export function matchAnswer(promptId: string, raw: string): Entry | null {
  const p = COMPILED.get(promptId)
  if (!p) return null
  for (const k of lookupKeys(raw)) {
    const hit = p.lookup.get(k)
    if (hit) return hit
  }
  return null
}

const TIER_CODE: Record<Tier, string> = { common: 'c', uncommon: 'u', rare: 'r', legendary: 'x' }

// Today's prompts with their answers as salted hashes, for checking in the browser.
export function gameForDay(day: string) {
  return promptsForDay(day).map(p => {
    const answers: Record<string, [number, string]> = {}
    for (const [alias, e] of Array.from(COMPILED.get(p.id)!.lookup.entries())) answers[answerHash(day, p.id, alias)] = [e.idx, TIER_CODE[e.tier]]
    return { ...p, answers }
  })
}

// One shared set of prompts per day, Toronto time.
export function dayKey(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

function seeded(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

export function promptsForDay(day: string) {
  const rand = seeded(`outlier:${day}`)
  const ids = PROMPTS.map(p => p.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids.slice(0, ROUNDS).map(id => ({ id, text: COMPILED.get(id)!.text }))
}

export type RoundResult = { promptId: string; found: { label: string; tier: Tier; points: number }[]; points: number }

export function scoreGame(day: string, answers: Record<string, unknown>) {
  const rounds: RoundResult[] = promptsForDay(day).map(p => {
    const list = Array.isArray(answers?.[p.id]) ? (answers[p.id] as unknown[]).slice(0, MAX_ANSWERS_PER_ROUND) : []
    const seen = new Set<string>()
    const found: RoundResult['found'] = []
    for (const a of list) {
      if (typeof a !== 'string') continue
      const m = matchAnswer(p.id, a)
      if (!m || seen.has(m.key)) continue
      seen.add(m.key)
      found.push({ label: m.label, tier: m.tier, points: POINTS[m.tier] })
    }
    return { promptId: p.id, found, points: found.reduce((s, f) => s + f.points, 0) }
  })
  return { rounds, total: rounds.reduce((s, r) => s + r.points, 0) }
}

// Signed game tokens, so scores can only come from a real game started today.
export function gameSecret() {
  return process.env.GAME_SECRET || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || (process.env.NODE_ENV !== 'production' ? 'outlier-dev-secret' : '')
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function issueToken(now = Date.now()) {
  const secret = gameSecret()
  if (!secret) throw new Error('GAME_SECRET is not configured')
  const payload = `${dayKey(now)}.${now}.${randomBytes(9).toString('base64url')}`
  return `${payload}.${sign(payload, secret)}`
}

export function readToken(token: unknown) {
  if (typeof token !== 'string' || token.length > 200) return null
  const parts = token.split('.')
  if (parts.length !== 4) return null
  const [day, start, nonce, sig] = parts
  const secret = gameSecret()
  if (!secret) return null
  const expected = sign(`${day}.${start}.${nonce}`, secret)
  const a = Buffer.from(sig), b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const startedAt = Number(start)
  if (!Number.isFinite(startedAt)) return null
  return { day, startedAt, id: nonce }
}
