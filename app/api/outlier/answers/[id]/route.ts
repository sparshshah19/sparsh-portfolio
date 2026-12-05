import { NextResponse } from 'next/server'
import { answerFile, PROMPT_IDS } from '@/lib/outlier/engine'

// One file of hashed answers per prompt. Built once at deploy time and served
// from Vercel's cache, so downloading them costs no server calls.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return PROMPT_IDS.map(id => ({ id }))
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const file = answerFile(params.id)
  if (!file) return NextResponse.json({ error: 'Unknown prompt.' }, { status: 404 })
  return new NextResponse(file, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
