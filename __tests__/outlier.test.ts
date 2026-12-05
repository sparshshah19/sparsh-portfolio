/**
 * @jest-environment node
 */
import { checkName } from '@/lib/outlier/names'
import { matchAnswer, normalize, promptsForDay, scoreGame, issueToken, readToken, gameForDay } from '@/lib/outlier/engine'
import { answerHash, candidates } from '@/lib/outlier/shared'
import { PROMPTS } from '@/lib/outlier/prompts'

describe('leaderboard name filter', () => {
  it.each([
    'Golden Heron', 'Sunny Day 7', 'Maple Leaf', 'Midnight Owl', 'Glass Tiger', 'Priya', 'Aryan', 'Gunnar', 'Hello Kitty',
    'Grassy Hill', 'Cassandra', 'Sadie', 'Diego', 'Heidi', "O'Brien", 'Mary-Kate', 'José', 'Sam 1988', 'Hancock',
    'Dickens Fan', 'Essex Girl', 'Michelle', 'Scunthorpe', 'Shelly', 'Matsushita', 'Assunta', 'Mr. Bassist', 'Raccoon Lord',
  ])('allows a normal name: %s', name => {
    expect(checkName(name)).toEqual({ ok: true, name })
  })

  it.each([
    'fuck', 'F u c k', 'fvck', 'phuk you', 'xXfuckXx', 'sh1t', 'a55hole', 'b1tch', 'bitchh', 'shiiit', 'kcuf', 'nazi', 'H1tler',
    'xxx', 'boobs', 'sexy', 's3x', 'p0rn', 'Kill Me', 'k y s', 'dumb', 'idiot man', 'dumbass', 'BigAss', 'big ass', 'my butt',
    'cl4ss4ss', 'nignight', 'BIG 69', 'bob420', 'Admin', 'sparsh', 'Official Bot', 'aclassss', 'pu55y', 'tw4t', 'wh0re',
  ])('rejects: %s', name => {
    expect(checkName(name).ok).toBe(false)
  })

  it('rejects bad formats', () => {
    for (const n of ['', 'ab', 'x'.repeat(17), 'hi<script>', 'emoji 🙂', '12345', 'aaa', '   ', '-dash']) expect(checkName(n).ok).toBe(false)
    expect(checkName(42).ok).toBe(false)
  })
})

describe('answer matching', () => {
  it('normalizes text', () => {
    expect(normalize('  The Lion King! ')).toBe('lionking')
    expect(normalize('C++')).toBe('cpp')
    expect(normalize('Crème Brûlée')).toBe('cremebrulee')
  })
  it('matches spellings, plurals and small typos', () => {
    expect(matchAnswer('fruit', 'Bananas')?.label).toBe('banana')
    expect(matchAnswer('fruit', 'litchi')?.label).toBe('lychee')
    expect(matchAnswer('fruit', 'durian')?.tier).toBe('legendary')
    expect(matchAnswer('fruit', 'durain')).toBeNull()
    expect(matchAnswer('code', 'C#')?.label).toBe('c#')
    expect(matchAnswer('code', 'c++')?.label).toBe('c++')
    expect(matchAnswer('fruit', 'car')).toBeNull()
  })
  it('every prompt has answers in all four tiers and no empty entries', () => {
    for (const p of PROMPTS) for (const k of ['c', 'u', 'r', 'x'] as const) {
      expect(p[k].split('|').every(Boolean)).toBe(true)
    }
  })
})

describe('daily game', () => {
  it('picks the same 5 distinct prompts for a day', () => {
    const a = promptsForDay('2026-12-05'), b = promptsForDay('2026-12-05')
    expect(a).toEqual(b)
    expect(new Set(a.map(p => p.id)).size).toBe(5)
  })
  it('scores on the server, ignoring duplicates and junk', () => {
    const day = '2026-12-05'
    const [first] = promptsForDay(day)
    const p = PROMPTS.find(x => x.id === first.id)!
    const common = p.c.split('|')[0].split('/')[0]
    const legend = p.x.split('|')[0].split('/')[0]
    const { total } = scoreGame(day, { [first.id]: [common, common, legend, 'zzzz', 123] })
    expect(total).toBe(110)
  })
  it('signs tokens and rejects tampering', () => {
    const t = issueToken()
    expect(readToken(t)).not.toBeNull()
    expect(readToken(t.replace(/\.\d+\./, '.1.'))).toBeNull()
    expect(readToken('nope')).toBeNull()
  })
  it('ships hashes the browser can check, with no plain answers', () => {
    const day = '2026-12-05'
    const [first] = gameForDay(day)
    const p = PROMPTS.find(x => x.id === first.id)!
    const word = p.x.split('|')[0].split('/')[0]
    expect(JSON.stringify(first)).not.toContain(word)
    const hit = candidates(normalize(word + 's')).map(c => first.answers[answerHash(day, first.id, c)]).find(Boolean)
    expect(hit?.[1]).toBe('x')
  })
})
