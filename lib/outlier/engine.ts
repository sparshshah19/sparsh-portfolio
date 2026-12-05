import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { PROMPTS } from './prompts'
import { normalize, answerHash, lookupKeys, typoKeys } from './shared'
import SOURCED from './data/sourced.json'

export const ROUNDS = 5
export const ROUND_SECONDS = 25
export const MAX_ANSWERS_PER_ROUND = 40

export type Tier = 'common' | 'uncommon' | 'rare' | 'legendary'
export const POINTS: Record<Tier, number> = { common: 10, uncommon: 25, rare: 50, legendary: 100 }
const TIER_KEYS: ['c' | 'u' | 'r' | 'x', Tier][] = [['c', 'common'], ['u', 'uncommon'], ['r', 'rare'], ['x', 'legendary']]
const SRC = SOURCED as Record<string, string[][]>

export { normalize }

type Entry = { key: string; label: string; tier: Tier; idx: number }
type Compiled = { id: string; text: string; entries: Entry[]; lookup: Map<string, Entry> }

// Builds each prompt's lookup table: every accepted spelling, then typo keys.
// Hand-tiered answers come first; anything else on the prompt's Wikidata list
// is added as legendary.
const COMPILED: Map<string, Compiled> = new Map(PROMPTS.map(p => {
  const entries: Entry[] = []
  const lookup = new Map<string, Entry>()
  const typoWords: [string, Entry][] = []
  const add = (names: string[], tier: Tier, typoAll: boolean) => {
    const keys = names.map(normalize).filter(Boolean)
    if (!keys.length) return
    const existing = keys.map(k => lookup.get(k)).find(Boolean)
    const entry = existing ?? { key: keys[0], label: names[0], tier, idx: entries.length }
    if (!existing) entries.push(entry)
    keys.forEach((k, i) => {
      if (!lookup.has(k)) lookup.set(k, entry)
      if (typoAll || i === 0) typoWords.push([k, entry])
    })
  }
  for (const [k, tier] of TIER_KEYS) {
    for (const group of p[k].split('|').filter(Boolean)) add(group.split('/').map(s => s.trim()).filter(Boolean), tier, true)
  }
  // sourced names: every spelling matches exactly; typos are allowed on the main name
  for (const names of p.src ? SRC[p.src] ?? [] : []) add(names, 'legendary', false)
  for (const [word, e] of typoWords) for (const k of typoKeys(word, 4)) if (!lookup.has(k)) lookup.set(k, e)
  return [p.id, { id: p.id, text: p.text, entries, lookup }]
}))

export const PROMPT_IDS = PROMPTS.map(p => p.id)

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

// The answer file the browser downloads for a prompt (see parseAnswerFile).
export function answerFile(promptId: string) {
  const p = COMPILED.get(promptId)
  if (!p) return null
  const parts = p.entries.map(e => TIER_CODE[e.tier])
  for (const [key, e] of Array.from(p.lookup.entries())) parts[e.idx] += answerHash(promptId, key)
  return parts.join(',')
}

export function answerCount(promptId: string) {
  return COMPILED.get(promptId)?.entries.length ?? 0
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

function shuffled(seed: string) {
  const rand = seeded(seed)
  const ids = PROMPTS.map(p => p.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}

// Daily prompts run in a loop. All prompts sit in one fixed shuffled order and
// each day takes the next 5, wrapping around. With 27 prompts the schedule
// repeats every 27 days, each prompt comes up exactly 5 times per loop, and
// back-to-back days never share a prompt. (The loop length is the number of
// prompts, as long as that number isn't a multiple of 5.)
export const LOOP_START = '2026-12-06'
const LOOP_ORDER = shuffled('outlier:loop:v1')

function dayNumber(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 6)) / 86400000)
}

export function promptsForDay(day: string) {
  // days before the loop started keep the prompts they were played with
  const ids = day < LOOP_START
    ? shuffled(`outlier:${day}`).slice(0, ROUNDS)
    : Array.from({ length: ROUNDS }, (_, k) => {
        const n = ((dayNumber(day) % LOOP_ORDER.length) + LOOP_ORDER.length) % LOOP_ORDER.length
        return LOOP_ORDER[(n * ROUNDS + k) % LOOP_ORDER.length]
      })
  return ids.map(id => ({ id, text: COMPILED.get(id)!.text }))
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
