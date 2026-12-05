import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { PROMPTS } from './prompts'

export const ROUNDS = 5
export const ROUND_SECONDS = 25
export const MAX_ANSWERS_PER_ROUND = 40

export type Tier = 'common' | 'uncommon' | 'rare' | 'legendary'
export const POINTS: Record<Tier, number> = { common: 10, uncommon: 25, rare: 50, legendary: 100 }
const TIER_KEYS: [keyof (typeof PROMPTS)[number], Tier][] = [['c', 'common'], ['u', 'uncommon'], ['r', 'rare'], ['x', 'legendary']]

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\+\+/g, 'pp').replace(/#/g, 'sharp').replace(/&/g, ' and ')
    .replace(/[''`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '')
    .replace(/ /g, '')
}

type Entry = { key: string; label: string; tier: Tier }
type Compiled = { id: string; text: string; entries: Entry[]; lookup: Map<string, Entry> }

const COMPILED: Map<string, Compiled> = new Map(PROMPTS.map(p => {
  const entries: Entry[] = []
  const lookup = new Map<string, Entry>()
  for (const [k, tier] of TIER_KEYS) {
    for (const group of String(p[k]).split('|').filter(Boolean)) {
      const spellings = group.split('/').map(s => s.trim()).filter(Boolean)
      const entry: Entry = { key: normalize(spellings[0]), label: spellings[0], tier }
      if (lookup.has(entry.key)) continue
      entries.push(entry)
      for (const sp of spellings) {
        const n = normalize(sp)
        if (n && !lookup.has(n)) lookup.set(n, entry)
      }
    }
  }
  return [p.id, { id: p.id, text: p.text, entries, lookup }]
}))

// Edit distance where swapping two neighbouring letters counts as one typo.
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1)
      best = Math.min(best, cur[j])
    }
    if (best > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[b.length]
}

export function matchAnswer(promptId: string, raw: string): Entry | null {
  const p = COMPILED.get(promptId)
  if (!p) return null
  const n = normalize(String(raw).slice(0, 40))
  if (!n) return null
  const direct = p.lookup.get(n) ?? p.lookup.get(n.replace(/es$/, '')) ?? p.lookup.get(n.replace(/s$/, '')) ?? p.lookup.get(n + 's')
  if (direct) return direct
  if (n.length < 5) return null
  const max = n.length >= 9 ? 2 : 1
  let best: Entry | null = null
  let bestD = max + 1
  for (const [alias, entry] of Array.from(p.lookup.entries())) {
    if (alias.length < 4) continue
    const d = editDistance(n, alias, max)
    if (d < bestD) { bestD = d; best = entry }
  }
  return bestD <= max ? best : null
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
