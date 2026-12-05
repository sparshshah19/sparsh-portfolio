// Edit the live Outlier leaderboard (today's board and all-time).
// Needs the Upstash keys in .env.local (never committed):
//   KV_REST_API_URL=...      (or UPSTASH_REDIS_REST_URL)
//   KV_REST_API_TOKEN=...    (or UPSTASH_REDIS_REST_TOKEN)
//
// node --env-file=.env.local scripts/outlier-board.mjs list
// node --env-file=.env.local scripts/outlier-board.mjs score <name> <newScore>
// node --env-file=.env.local scripts/outlier-board.mjs rename <oldName> <newName>

import { Redis } from '@upstash/redis'

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
if (!url || !token) {
  console.error('Missing Upstash keys. Put KV_REST_API_URL and KV_REST_API_TOKEN in .env.local.')
  process.exit(1)
}
const redis = new Redis({ url, token })

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now())
const BOARDS = [`outlier:board:${day}`, 'outlier:board:all']
const nameOf = m => m.slice(m.indexOf(':') + 1)

async function rows(key) {
  const flat = await redis.zrange(key, 0, -1, { rev: true, withScores: true })
  const out = []
  for (let i = 0; i < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) })
  return out
}

async function list() {
  for (const key of BOARDS) {
    console.log(`\n${key === 'outlier:board:all' ? 'All time' : `Today (${day})`}`)
    for (const [i, r] of (await rows(key)).slice(0, 15).entries()) console.log(`  ${i + 1}. ${nameOf(r.member)}  ${r.score}`)
  }
}

async function edit(match, change) {
  let n = 0
  for (const key of BOARDS) {
    for (const r of await rows(key)) {
      if (nameOf(r.member).toLowerCase() !== match.toLowerCase()) continue
      const next = change(r)
      if (next.member !== r.member) await redis.zrem(key, r.member)
      await redis.zadd(key, { score: next.score, member: next.member })
      n++
    }
  }
  if (!n) console.log(`No entry named "${match}" on today's or the all-time board.`)
  else console.log(`Updated ${n} entr${n === 1 ? 'y' : 'ies'}.`)
}

const [cmd, a, b] = process.argv.slice(2)
if (cmd === 'list') await list()
else if (cmd === 'score' && a && Number.isFinite(Number(b))) { await edit(a, r => ({ member: r.member, score: Number(b) })); await list() }
else if (cmd === 'rename' && a && b) { await edit(a, r => ({ member: `${r.member.slice(0, r.member.indexOf(':'))}:${b}`, score: r.score })); await list() }
else console.log('Usage: list | score <name> <newScore> | rename <oldName> <newName>')
