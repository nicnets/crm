import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { createAuditLog } from '@/lib/audit'
import { z } from 'zod'

// GET /api/leads/[id]
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const lead = await db.lead.findUnique({
    where: { id: params.id },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
      campaign:   { select: { id: true, name: true } },
      tasks: {
        where: { completedAt: null },
        orderBy: { dueAt: 'asc' },
        include: { user: { select: { name: true } } },
      },
      activities: {
        orderBy: { createdAt: 'asc' },
        include: { user: { select: { name: true } } },
      },
    },
  })

  if (!lead) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Check lock expiry
  const LOCK_TTL_MS = 5 * 60 * 1000
  const lockExpired = !lead.lockedAt || Date.now() - lead.lockedAt.getTime() > LOCK_TTL_MS
  if (lockExpired && lead.lockedBy) {
    await db.lead.update({ where: { id: params.id }, data: { lockedBy: null, lockedAt: null } })
  }

  return NextResponse.json(lead)
}

// PATCH /api/leads/[id]
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session || !can(session, 'edit_leads'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const schema = z.object({
    status:      z.string().optional(),
    firstName:   z.string().optional(),
    lastName:    z.string().optional(),
    company:     z.string().optional(),
    title:       z.string().optional(),
    phone:       z.string().optional(),
    website:     z.string().optional(),
    linkedinUrl: z.string().optional(),
    notes:       z.string().optional(),
    tags:        z.array(z.string()).optional(),
    lostReason:  z.string().optional().nullable(),
    wonValue:    z.number().optional().nullable(),
  })

  const parsed = schema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const before = await db.lead.findUnique({ where: { id: params.id } })
  const lead = await db.lead.update({
    where: { id: params.id },
    data: { ...parsed.data, lastActivityAt: new Date() },
  })

  if (before?.status !== lead.status) {
    await createAuditLog({
      userId: session.user.id,
      leadId: params.id,
      action: 'status_changed',
      before: { status: before?.status },
      after:  { status: lead.status },
      ip: req.headers.get('x-forwarded-for'),
    })

    // Log a status_changed activity
    await db.activity.create({
      data: {
        leadId: params.id,
        userId: session.user.id,
        type: 'status_changed',
        metadata: { from: before?.status, to: lead.status },
      },
    })
  }

  return NextResponse.json(lead)
}
