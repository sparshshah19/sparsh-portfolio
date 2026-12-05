import { NextResponse } from 'next/server'
import { dayKey } from '@/lib/outlier/engine'
import { getBoards, leaderboardEnabled } from '@/lib/outlier/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!leaderboardEnabled()) return NextResponse.json({ enabled: false, today: [], allTime: [] })
  try {
    return NextResponse.json({ enabled: true, ...(await getBoards(dayKey())) })
  } catch {
    return NextResponse.json({ enabled: false, today: [], allTime: [] })
  }
}
