import { NextResponse } from 'next/server'
import { matchAnswer, promptsForDay, readToken, POINTS } from '@/lib/outlier/engine'
import { countCheck } from '@/lib/outlier/store'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const game = readToken(body?.token)
  if (!game || Date.now() - game.startedAt > 20 * 60 * 1000) return NextResponse.json({ error: 'This game has expired.' }, { status: 401 })
  const promptId = String(body?.promptId ?? '')
  if (!promptsForDay(game.day).some(p => p.id === promptId)) return NextResponse.json({ error: 'Unknown prompt.' }, { status: 400 })
  if (!(await countCheck(game.id))) return NextResponse.json({ error: 'Too many guesses.' }, { status: 429 })
  const m = matchAnswer(promptId, String(body?.answer ?? ''))
  if (!m) return NextResponse.json({ valid: false })
  return NextResponse.json({ valid: true, key: m.key, label: m.label, tier: m.tier, points: POINTS[m.tier] })
}
