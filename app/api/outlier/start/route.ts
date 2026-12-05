import { NextResponse } from 'next/server'
import { issueToken, promptsForDay, dayKey, ROUND_SECONDS } from '@/lib/outlier/engine'

export const dynamic = 'force-dynamic'

export async function POST() {
  const now = Date.now()
  try {
    return NextResponse.json({ token: issueToken(now), day: dayKey(now), prompts: promptsForDay(dayKey(now)), roundSeconds: ROUND_SECONDS })
  } catch {
    return NextResponse.json({ error: 'The game is not set up yet.' }, { status: 503 })
  }
}
