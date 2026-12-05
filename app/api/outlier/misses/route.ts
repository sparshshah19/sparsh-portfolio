import { NextResponse } from 'next/server'
import { readToken, promptsForDay, normalize } from '@/lib/outlier/engine'
import { logMisses, leaderboardEnabled } from '@/lib/outlier/store'

export const dynamic = 'force-dynamic'

// Called once at the end of a game with the answers that didn't count.
export async function POST(req: Request) {
  if (!leaderboardEnabled()) return NextResponse.json({ ok: false })
  const body = await req.json().catch(() => null)
  const game = readToken(body?.token)
  if (!game || Date.now() - game.startedAt > 30 * 60 * 1000) return NextResponse.json({ ok: false }, { status: 401 })
  const misses: Record<string, string[]> = {}
  for (const p of promptsForDay(game.day)) {
    const list = Array.isArray(body?.misses?.[p.id]) ? body.misses[p.id] : []
    const clean = list
      .filter((a: unknown): a is string => typeof a === 'string')
      .slice(0, 40)
      .map((a: string) => a.trim().toLowerCase().slice(0, 40))
      .filter((a: string) => normalize(a).length >= 2)
    if (clean.length) misses[p.id] = clean
  }
  if (!Object.keys(misses).length) return NextResponse.json({ ok: true })
  return NextResponse.json({ ok: await logMisses(game.day, game.id, misses) })
}
