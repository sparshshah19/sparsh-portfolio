// Pulls Outlier answer lists from Wikidata and saves them to
// lib/outlier/data/sourced.json. The site never calls Wikidata itself; rerun
// this (node scripts/outlier-fetch-lists.mjs) to refresh the lists.
//
// Only items with an English Wikipedia article are kept, so every answer is
// something real and documented.

import { writeFileSync, mkdirSync } from 'node:fs'

const ENWIKI = '?art schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> .'

const QUERIES = {
  dogs: `?i wdt:P31 wd:Q39367 . ${ENWIKI}`,
  cheese: `?i (wdt:P31|wdt:P279)/wdt:P279* wd:Q10943 . ${ENWIKI}`,
  pasta: `?i (wdt:P31|wdt:P279)/wdt:P279* wd:Q178 ; wdt:P495 wd:Q38 . ${ENWIKI}`, // Italian pasta; the wider tree drifts into noodles and dumplings
  pokemon: `?i wdt:P31/wdt:P279* wd:Q3966183 .`, // filed under types ("electric-type Pokémon"); most have no article
  potter: `?i wdt:P1080 wd:Q5410773 . ?i wdt:P31/wdt:P279* wd:Q95074 . ${ENWIKI}`, // characters only, not places or objects
  marvel: `{ ?i wdt:P1080 wd:Q642878 } UNION { ?i wdt:P1080 wd:Q931597 } UNION { ?i wdt:P123 wd:Q173496 . ${ENWIKI} } ?i wdt:P31/wdt:P279* wd:Q95074 .`,
  disney: `?i wdt:P31/wdt:P279* wd:Q11424 . { ?i wdt:P272 wd:Q1047410 } UNION { ?i wdt:P272 wd:Q127552 } ${ENWIKI}`,
  code: `?i wdt:P31/wdt:P279* wd:Q9143 . ${ENWIKI}`,
  swift: `?i wdt:P175 wd:Q26876 ; wdt:P31 ?t . VALUES ?t { wd:Q7366 wd:Q134556 wd:Q2188189 wd:Q105543609 }`,
  bestpicture: `?i wdt:P166 wd:Q102427 . FILTER NOT EXISTS { ?i wdt:P31 wd:Q5 }`, // films, not the producers
  moons: `?i wdt:P31/wdt:P279* wd:Q2537 . ${ENWIKI}`,
  greekgods: `?i wdt:P31/wdt:P279* wd:Q22989102 . ${ENWIKI}`,
  capitals: `?c wdt:P31 wd:Q3624078 ; wdt:P36 ?i . ${ENWIKI}`, // capitals of sovereign states
}

const ENDPOINT = 'https://query.wikidata.org/sparql'

async function run(where, tries = 4) {
  for (let t = 1; ; t++) {
    try { return await runOnce(where) } catch (e) {
      if (t >= tries) throw e
      console.log('  retrying after', String(e.message).slice(0, 40))
      await new Promise(r => setTimeout(r, 5000 * t))
    }
  }
}

async function runOnce(where) {
  const query = `SELECT ?i ?label (GROUP_CONCAT(DISTINCT ?alt; SEPARATOR="|") AS ?alts) WHERE {
    ${where}
    ?i rdfs:label ?label . FILTER(LANG(?label) = "en")
    OPTIONAL { ?i skos:altLabel ?alt . FILTER(LANG(?alt) = "en") }
  } GROUP BY ?i ?label`
  const res = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'trivia-list-builder/1.0' },
  })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  const json = await res.json()
  return json.results.bindings.map(b => [b.label.value, ...(b.alts?.value ? b.alts.value.split('|') : [])])
}

// "Gouda (cheese)" -> "Gouda"; drop codes like "S/2004 S 12" and odd symbols.
function clean(name) {
  const s = name.replace(/\s*\([^)]*\)\s*$/, '').replace(/[‘’]/g, "'").trim()
  if (s.length < 2 || s.length > 40) return null
  if (/[/\\|<>{}\[\]@=_]/.test(s)) return null
  if (!/[a-z]/i.test(s)) return null
  if (/^[0-9]/.test(s)) return null // catalogue numbers like "152830 I Selam"
  return s
}

const out = {}
for (const [id, where] of Object.entries(QUERIES)) {
  const rows = await run(where)
  const seen = new Set()
  const items = []
  for (const [label, ...alts] of rows) {
    const main = clean(label)
    if (!main || seen.has(main.toLowerCase())) continue
    seen.add(main.toLowerCase())
    // aliases help with other spellings; skip very short ones (codes, symbols)
    const extra = alts.map(clean).filter(a => a && a.length >= 4 && a.toLowerCase() !== main.toLowerCase())
    // "Castelrosso cheese" should also match "Castelrosso"; drop label tags like "PDO"
    const short = main.replace(/\s+(cheese|PDO|PGI|AOC|DOP)$/i, '').replace(/\s+(cheese|PDO|PGI|AOC|DOP)$/i, '')
    if (short !== main && short.length >= 4) extra.unshift(short)
    items.push([main, ...new Set(extra)].slice(0, 6))
  }
  items.sort((a, b) => a[0].localeCompare(b[0]))
  out[id] = items
  console.log(id.padEnd(12), items.length)
  await new Promise(r => setTimeout(r, 1500)) // be polite to the endpoint
}

mkdirSync(new URL('../lib/outlier/data/', import.meta.url), { recursive: true })
writeFileSync(new URL('../lib/outlier/data/sourced.json', import.meta.url), JSON.stringify(out))
