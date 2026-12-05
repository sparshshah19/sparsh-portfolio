import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { removeByName, readMisses } from '@/lib/outlier/store'
import { dayKey } from '@/lib/outlier/engine'

export const dynamic = 'force-dynamic'

// Removes every leaderboard entry with a given name.
// curl -X DELETE https://sparshshah.me/api/outlier/admin -H "x-admin-token: $ADMIN_TOKEN" -d '{"name":"..."}'
function allowed(req: Request) {
  const expected = process.env.ADMIN_TOKEN
  const given = req.headers.get('x-admin-token') ?? ''
  return !!expected && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

// The most common answers that didn't count, over the last N days (default 7).
// curl "https://sparshshah.me/api/outlier/admin?days=7" -H "x-admin-token: $ADMIN_TOKEN"
export async function GET(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  const n = Math.min(30, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 7))
  const days = Array.from({ length: n }, (_, i) => dayKey(Date.now() - i * 86400000))
  return NextResponse.json({ days, misses: await readMisses(days) })
}

export async function DELETE(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (typeof body?.name !== 'string' || !body.name.trim()) return NextResponse.json({ error: 'Give a name.' }, { status: 400 })
  return NextResponse.json({ removed: await removeByName(body.name.trim()) })
}
