import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { removeByName } from '@/lib/outlier/store'

export const dynamic = 'force-dynamic'

// Removes every leaderboard entry with a given name.
// curl -X DELETE https://sparshshah.me/api/outlier/admin -H "x-admin-token: $ADMIN_TOKEN" -d '{"name":"..."}'
export async function DELETE(req: Request) {
  const expected = process.env.ADMIN_TOKEN
  const given = req.headers.get('x-admin-token') ?? ''
  const ok = !!expected && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  if (!ok) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (typeof body?.name !== 'string' || !body.name.trim()) return NextResponse.json({ error: 'Give a name.' }, { status: 400 })
  return NextResponse.json({ removed: await removeByName(body.name.trim()) })
}
