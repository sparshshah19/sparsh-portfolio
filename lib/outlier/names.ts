import { BLOCKLIST_B64 } from './blocklist'

// Leaderboard name filter. Runs on the server for every submission.
//
// Two kinds of blocked words:
//  - strong: offensive almost anywhere, so blocked even inside a longer name
//    ("xXfuckXx"), after undoing leetspeak, look-alike letters and reversal.
//  - weak: words that also hide inside normal names ("ass" in Cassandra, "gun"
//    in Gunnar, "hell" in Hello). These are blocked only when a word of the
//    name is made up entirely of weak words and filler ("dumbass", "BigAss",
//    "Kill Me"), so real names and everyday words get through.

const L: { s: string[]; w: string[]; f: string[]; r: string[]; n: string[] } = JSON.parse(Buffer.from(BLOCKLIST_B64, 'base64').toString('utf8'))
const WEAK = new Set(L.w)
const FILLER = new Set(L.f)
const ENDINGS = ['s', 'es', 'y', 'ie', 'ies', 'er', 'ers', 'z', 'ing', 'ed']

// Everyday words that contain a strong or weak word. Removed before checking;
// the pieces either side are joined, so "nig" + "night" is still caught.
const SAFE_WORDS = [
  'night', 'knight', 'class', 'glass', 'grass', 'brass', 'bass', 'pass', 'mass', 'assist', 'assemble', 'classic',
  'title', 'titan', 'petite', 'butter', 'button', 'scunthorpe', 'cucumber', 'document', 'circumference',
  'dickens', 'dickinson', 'shell', 'hello', 'cocktail', 'peacock', 'hancock', 'cockatoo', 'cockatiel', 'woodcock',
  'shuttlecock', 'cockroach', 'scrap', 'therapist', 'grape', 'drape', 'snigger', 'sussex', 'essex', 'middlesex',
  'skill', 'shiitake', 'matsushita', 'arsenal', 'parse', 'canal', 'analyst', 'analysis', 'diet', 'soldier',
  'studies', 'dice', 'diesel', 'shooting star', 'bassist', 'mississippi', 'raccoon', 'tycoon', 'cocoon',
]

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '2': 'z', '6': 'g', '$': 's', '@': 'a' }
const lookalike = (v: string) => v.replace(/ph/g, 'f').replace(/v/g, 'u').replace(/z/g, 's').replace(/q/g, 'k').replace(/ck/g, 'k')
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

function stripSafe(s: string) {
  let out = s
  for (const w of SAFE_WORDS) out = out.split(squash(w)).join('')
  return out
}

// Spellings of a piece of text that a filter-dodger might use.
function spellings(text: string, withReverse: boolean) {
  const base = squash(text)
  const letters = base.replace(/[0-9]/g, '')
  const leet = base.replace(/[0-9]/g, d => LEET[d] ?? '')
  const out = new Set<string>()
  for (const v of [letters, leet, lookalike(letters), lookalike(leet)]) {
    out.add(v)
    out.add(v.replace(/(.)\1+/g, '$1')) // shiiit -> shit
    if (withReverse) out.add(v.split('').reverse().join(''))
  }
  out.delete('')
  return Array.from(out)
}

// True when the whole string is weak/filler words (at least one weak), with an
// optional ending like "s" or "er". "dumbass", "bigasses", "killer" -> true.
function allWeak(t: string) {
  if (!t) return false
  const n = t.length
  // reach[i] = 0 unreachable, 1 reachable using only filler, 2 reachable with a weak word
  const reach = new Array(n + 1).fill(0)
  reach[0] = 1
  for (let i = 0; i < n; i++) {
    if (!reach[i]) continue
    for (let j = i + 1; j <= n; j++) {
      const piece = t.slice(i, j)
      const next = WEAK.has(piece) ? 2 : FILLER.has(piece) ? reach[i] : 0
      if (next) reach[j] = Math.max(reach[j], next === 2 ? 2 : reach[i])
    }
  }
  if (reach[n] === 2) return true
  return ENDINGS.some(e => t.endsWith(e) && t.length > e.length && reach[n - e.length] === 2)
}

const REJECT = { ok: false as const, reason: "That name isn't allowed. Try a different one." }

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string }

export function checkName(input: unknown): NameCheck {
  if (typeof input !== 'string') return { ok: false, reason: 'Pick a name to show on the board.' }
  const name = input.normalize('NFC').replace(/\s+/g, ' ').trim()
  const plain = stripAccents(name)
  if (name.length < 3 || name.length > 16) return { ok: false, reason: 'Names need to be 3 to 16 characters.' }
  if (!/^[A-Za-z0-9][A-Za-z0-9 '.\-]*$/.test(plain)) return { ok: false, reason: "Use letters, numbers, spaces, ' . or -" }
  if ((plain.match(/[A-Za-z]/g) ?? []).length < 2) return { ok: false, reason: 'Names need at least two letters.' }
  if (/(.)\1{2,}/i.test(squash(plain))) return REJECT

  // offensive numbers, but only as a whole number ("Sam 1988" is fine, "bob420" isn't)
  const numbers = plain.match(/[0-9]+/g) ?? []
  if (numbers.some(n => L.n.includes(n))) return REJECT

  // words of the name: split on spaces, punctuation and camelCase ("BigAss" -> big, ass)
  const words = plain.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  if (words.some(w => L.r.includes(w))) return REJECT

  // strong words, anywhere
  for (const v of spellings(plain, true)) {
    const checked = stripSafe(v)
    if (L.s.some(s => checked.includes(s))) return REJECT
  }

  // weak words, as whole words or glued to filler; also try the name with spaces removed
  for (const piece of [...words, squash(plain)]) {
    for (const v of spellings(piece, false)) {
      if (allWeak(v) || allWeak(stripSafe(v))) return REJECT
    }
  }
  return { ok: true, name }
}
