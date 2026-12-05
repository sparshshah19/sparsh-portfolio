import { NextResponse } from 'next/server'
import { readToken, scoreGame, ROUNDS, ROUND_SECONDS } from '@/lib/outlier/engine'
import { checkName } from '@/lib/outlier/names'
import { addScore, claimToken, getBoards, leaderboardEnabled } from '@/lib/outlier/store'

export const dynamic = 'force-dynamic'

const MIN_PLAY_MS = (ROUNDS * ROUND_SECONDS - 10) * 1000
const MAX_PLAY_MS = 20 * 60 * 1000

export async function POST(req: Request) {
  if (!leaderboardEnabled()) return NextResponse.json({ error: 'The leaderboard is offline right now.' }, { status: 503 })
  const body = await req.json().catch(() => null)
  const game = readToken(body?.token)
  if (!game) return NextResponse.json({ error: 'This game could not be verified.' }, { status: 401 })
  const elapsed = Date.now() - game.startedAt
  if (elapsed < MIN_PLAY_MS || elapsed > MAX_PLAY_MS) return NextResponse.json({ error: 'This game could not be verified.' }, { status: 400 })

  const name = checkName(body?.name)
  if (!name.ok) return NextResponse.json({ error: name.reason, nameRejected: true }, { status: 422 })

  // The server re-scores every answer itself; the browser's total is ignored.
  const { total } = scoreGame(game.day, body?.answers ?? {})
  if (total <= 0) return NextResponse.json({ error: 'Score some points first!' }, { status: 400 })

  if (!(await claimToken(game.id))) return NextResponse.json({ error: 'This game is already on the board.' }, { status: 409 })
  await addScore(game.day, game.id, name.name, total)
  return NextResponse.json({ ok: true, score: total, ...(await getBoards(game.day)) })
}
