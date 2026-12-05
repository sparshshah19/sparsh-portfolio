// Shared by the server and the browser, so both clean up and hash answers
// the same way. The browser only ever receives hashes, never the answers.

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

// Plural forms tried for each answer ("bananas" -> "banana").
export function candidates(n: string) {
  if (!n) return []
  return Array.from(new Set([n, n.replace(/es$/, ''), n.replace(/s$/, ''), n + 's'])).filter(Boolean)
}

// Short fixed-width hash (6 characters, 36 bits) of an answer key, salted by
// prompt. Answer files are lists of these, so they stay small and contain no
// readable answers.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export const HASH_LEN = 6
export function answerHash(promptId: string, key: string) {
  const str = `outlier1:${promptId}:${key}`
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  // 30 bits from h1 + 6 bits from h2
  let out = ''
  let a = h1 >>> 2
  for (let i = 0; i < 5; i++) { out += B64[a & 63]; a >>>= 6 }
  return out + B64[h2 & 63]
}

// Reads an answer file: entries separated by ",", each a tier letter followed
// by that entry's hashes. Returns hash -> [entry index, tier letter].
export function parseAnswerFile(file: string) {
  const map = new Map<string, [number, keyof typeof TIER_CODES]>()
  file.split(',').forEach((s, idx) => {
    const tier = s[0] as keyof typeof TIER_CODES
    for (let j = 1; j + HASH_LEN <= s.length; j += HASH_LEN) map.set(s.slice(j, j + HASH_LEN), [idx, tier])
  })
  return map
}

// Only letters are ever removed, so numbers must match exactly
// ("kepler4b" is not a typo of "kepler3b").
function deletions(s: string) {
  const out: string[] = []
  for (let i = 0; i < s.length; i++) if (!/[0-9]/.test(s[i])) out.push(s.slice(0, i) + s.slice(i + 1))
  return out
}

// Typo keys: a word plus every version of it with one letter removed. Two words
// that share a typo key are about one typo apart ("durain" and "durian" both
// become "durin"). Only for words of 5+ letters, to avoid silly matches.
export function typoKeys(word: string, minLength = 5) {
  if (word.length < minLength) return []
  return Array.from(new Set([word, ...deletions(word)])).map(k => '~' + k)
}

// Everything to try for a typed answer, in order: exact spellings first
// (with plurals), then typo matches. Server and browser use the same order.
export function lookupKeys(raw: string) {
  const exact = candidates(normalize(String(raw).slice(0, 40)))
  return Array.from(new Set([...exact, ...exact.flatMap(c => typoKeys(c))]))
}

export const TIER_CODES = { c: 'common', u: 'uncommon', r: 'rare', x: 'legendary' } as const
