/**
 * @jest-environment node
 */
import { checkName } from '@/lib/outlier/names'
import { matchAnswer, normalize, promptsForDay, scoreGame, issueToken, readToken, answerFile, answerCount } from '@/lib/outlier/engine'
import { answerHash, lookupKeys, parseAnswerFile } from '@/lib/outlier/shared'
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
    expect(matchAnswer('elements', 'Carbons')?.label).toBe('carbon')
    expect(matchAnswer('elements', 'aluminium')?.label).toBe('aluminum')
    expect(matchAnswer('elements', 'molybdnum')?.tier).toBe('legendary')
    expect(matchAnswer('code', 'C#')?.label).toBe('c#')
    expect(matchAnswer('code', 'c++')?.label).toBe('c++')
    expect(matchAnswer('europe', 'switzerlnd')?.label).toBe('switzerland')
    expect(matchAnswer('constellations', 'Big Dipper')?.label).toBe('ursa major')
    expect(matchAnswer('presidents', 'Abe Lincoln')?.label).toBe('abraham lincoln')
    expect(matchAnswer('elements', 'car')).toBeNull()
  })
  it('knows famous exoplanets, and never treats a different number as a typo', () => {
    expect(matchAnswer('space', 'Kepler-3b')?.tier).toBe('legendary')
    expect(matchAnswer('space', 'kepler 3b')?.tier).toBe('legendary')
    expect(matchAnswer('space', 'TRAPPIST-1e')?.label).toBe('trappist 1e')
    expect(matchAnswer('space', 'Proxima Centauri b')?.label).toBe('proxima b')
    expect(matchAnswer('space', 'Keplr-22b')?.label).toBe('kepler 22b')
    expect(matchAnswer('space', 'Kepler-4b')).toBeNull()
    expect(matchAnswer('space', 'Kepler-9999z')).toBeNull()
    expect(matchAnswer('code', 'C#')?.label).toBe('c#')
    expect(matchAnswer('code', 'c++')?.label).toBe('c++')
    expect(matchAnswer('fruit', 'car')).toBeNull()
  })
  it('every prompt has a full answer set with common, uncommon and rare answers', () => {
    for (const p of PROMPTS) {
      for (const k of ['c', 'u', 'r'] as const) expect(p[k].split('|').filter(Boolean).length).toBeGreaterThan(0)
      expect(answerCount(p.id)).toBeGreaterThanOrEqual(p.id === 'canada' ? 13 : 25)
    }
  })
  it('has every chemical element, constellation and US state', () => {
    expect(answerCount('elements')).toBe(118)
    expect(answerCount('constellations')).toBe(88)
    expect(answerCount('states')).toBe(50)
  })
  it('accepts niche answers from the Wikidata lists as legendary', () => {
    expect(matchAnswer('dogs', 'Azawakh')?.tier).toBe('legendary')
    expect(matchAnswer('dogs', 'Danish Swedish Farmdog')?.tier).toBe('legendary')
    expect(matchAnswer('cheese', 'Castelrosso')?.tier).toBe('legendary')
    expect(matchAnswer('pokemon', 'Falinks')?.tier).toBe('legendary')
    expect(matchAnswer('moons', 'x')).toBeNull()
    expect(matchAnswer('space', 'Thelxinoe')?.tier).toBe('legendary')
    expect(matchAnswer('dogs', 'golden retriever')?.tier).toBe('common')
  })

})

describe('daily game', () => {
  const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)
  it('keeps the prompts already played before the loop started', () => {
    expect(promptsForDay('2026-12-05').map(p => p.id)).toEqual(['africa', 'elements', 'dogs', 'potter', 'code'])
  })
  it('runs prompts in a 27-day loop, each exactly 5 times, never on back-to-back days', () => {
    const counts: Record<string, number> = {}
    let prev: string[] = []
    for (let i = 0; i < 27; i++) {
      const day = addDays('2026-12-06', i)
      const ids = promptsForDay(day).map(p => p.id)
      expect(new Set(ids).size).toBe(5)
      expect(ids.some(id => prev.includes(id))).toBe(false)
      ids.forEach(id => { counts[id] = (counts[id] ?? 0) + 1 })
      expect(promptsForDay(addDays(day, 27))).toEqual(promptsForDay(day))
      prev = ids
    }
    expect(Object.keys(counts).length).toBe(PROMPTS.length)
    expect(Object.values(counts).every(c => c === 5)).toBe(true)
  })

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
  it('answer files let the browser find answers without containing them', () => {
    for (const id of ['space', 'pokemon', 'elements']) {
      const file = answerFile(id)!
      const p = PROMPTS.find(x => x.id === id)!
      const word = p.u.split('|')[0].split('/')[0]
      expect(file).not.toContain(word)
      const map = parseAnswerFile(file)
      const hit = lookupKeys(word + 's').map(k => map.get(answerHash(id, k))).find(Boolean)
      expect(hit?.[1]).toBe('u')
      const typo = word.length >= 6 ? word.slice(0, 2) + word.slice(3) : ''
      if (typo) expect(lookupKeys(typo).map(k => map.get(answerHash(id, k))).find(Boolean)?.[1]).toBe('u')
    }
  })

})
