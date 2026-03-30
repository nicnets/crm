import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

const LEAD_STATUSES = ['new','contacted','replied','interested','meeting_booked','won','lost','unsubscribed','bounced'] as const

// GET /api/leads — paginated, filterable
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const page   = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const limit  = 50
  const offset = (page - 1) * limit

  const status     = searchParams.get('status') ?? undefined
  const campaignId = searchParams.get('campaignId') ?? undefined
  const assignedTo = searchParams.get('assignedTo') ?? undefined
  const overdue    = searchParams.get('overdue') === 'true'
  const q          = searchParams.get('q')?.trim()

  // Non-admins without view_all_leads only see their own leads
  const restrictToSelf = !can(session, 'view_all_leads')

  const where: Record<string, unknown> = {}
  if (restrictToSelf) where.assignedToId = session.user.id
  if (status)       where.status = status
  if (campaignId)   where.campaignId = campaignId
  if (assignedTo)   where.assignedToId = assignedTo
  if (overdue)      where.nextActionAt = { lt: new Date() }
  if (q) {
    where.OR = [
      { email:     { contains: q, mode: 'insensitive' } },
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName:  { contains: q, mode: 'insensitive' } },
      { company:   { contains: q, mode: 'insensitive' } },
    ]
  }

  const [leads, total] = await Promise.all([
    db.lead.findMany({
      where,
      orderBy: { lastActivityAt: 'desc' },
      skip: offset,
      take: limit,
      include: {
        assignedTo: { select: { id: true, name: true } },
        campaign:   { select: { id: true, name: true } },
        _count:     { select: { tasks: { where: { completedAt: null, dueAt: { lt: new Date() } } } } },
      },
    }),
    db.lead.count({ where }),
  ])

  return NextResponse.json({
    leads,
    total,
    page,
    pages: Math.ceil(total / limit),
  })
}

// POST /api/leads — create lead manually
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || !can(session, 'edit_leads'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const schema = z.object({
    email:     z.string().email(),
    firstName: z.string().optional(),
    lastName:  z.string().optional(),
    company:   z.string().optional(),
    title:     z.string().optional(),
    phone:     z.string().optional(),
  })

  const parsed = schema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const lead = await db.lead.create({ data: parsed.data })
  return NextResponse.json(lead, { status: 201 })
}
