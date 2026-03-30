import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { createAuditLog } from '@/lib/audit'
import { createNotification } from '@/lib/notifications'

const REASSIGN_STALE_DAYS = 7

// POST /api/leads/[id]/claim — claim or reassign lead
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!can(session, 'edit_leads')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const lead = await db.lead.findUnique({
    where: { id: params.id },
    select: { assignedToId: true, lastActivityAt: true, email: true, firstName: true, lastName: true },
  })
  if (!lead) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const targetUserId: string = body.userId ?? session.user.id

  // Non-admin can only reassign if currently unassigned or stale (>7 days inactive)
  if (lead.assignedToId && lead.assignedToId !== session.user.id) {
    const isAdmin = session.user.role === 'admin'
    const staleMs = lead.lastActivityAt
      ? Date.now() - lead.lastActivityAt.getTime()
      : Infinity
    const isStale = staleMs > REASSIGN_STALE_DAYS * 24 * 60 * 60 * 1000

    if (!isAdmin && !isStale) {
      return NextResponse.json({ error: 'Lead is assigned to another rep' }, { status: 409 })
    }
  }

  const before = { assignedToId: lead.assignedToId }
  await db.lead.update({
    where: { id: params.id },
    data: { assignedToId: targetUserId },
  })

  await createAuditLog({
    userId: session.user.id,
    leadId: params.id,
    action: lead.assignedToId ? 'reassigned' : 'claimed',
    before,
    after: { assignedToId: targetUserId },
    ip: req.headers.get('x-forwarded-for'),
  })

  // Notify newly assigned rep (if different from actor)
  if (targetUserId !== session.user.id) {
    await createNotification('lead_assigned', lead as any, targetUserId)
  }

  return NextResponse.json({ ok: true })
}
