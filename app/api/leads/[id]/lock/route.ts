import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

const LOCK_TTL_MS = 5 * 60 * 1000 // 5 minutes

// POST /api/leads/[id]/lock — acquire lock
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const lead = await db.lead.findUnique({
    where: { id: params.id },
    select: { lockedBy: true, lockedAt: true },
  })
  if (!lead) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Check if another user holds a valid lock
  const lockExpired =
    !lead.lockedAt || Date.now() - lead.lockedAt.getTime() > LOCK_TTL_MS

  if (lead.lockedBy && lead.lockedBy !== session.user.id && !lockExpired) {
    const holder = await db.user.findUnique({
      where: { id: lead.lockedBy },
      select: { name: true },
    })
    return NextResponse.json(
      { error: 'locked', lockedBy: holder?.name ?? 'Someone' },
      { status: 409 }
    )
  }

  await db.lead.update({
    where: { id: params.id },
    data: { lockedBy: session.user.id, lockedAt: new Date() },
  })

  return NextResponse.json({ ok: true })
}

// DELETE /api/leads/[id]/lock — release lock
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await db.lead.updateMany({
    where: { id: params.id, lockedBy: session.user.id },
    data: { lockedBy: null, lockedAt: null },
  })

  return NextResponse.json({ ok: true })
}
