import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

// GET /api/campaigns — list all campaigns with lead stats
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const campaigns = await db.campaign.findMany({
    include: {
      _count: { select: { leads: true } },
      leads: { select: { status: true } },
    },
    orderBy: { name: 'asc' },
  })

  const result = campaigns.map((c) => {
    const total = c._count.leads
    const count = (s: string) => c.leads.filter((l) => l.status === s).length
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)

    return {
      id: c.id,
      instantlyCampaignId: c.instantlyCampaignId,
      name: c.name,
      status: c.status,
      assignmentMode: c.assignmentMode,
      assignedUserId: c.assignedUserId,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      stats: {
        total,
        new:            count('new'),
        contacted:      count('contacted'),
        replied:        count('replied'),
        interested:     count('interested'),
        meetingBooked:  count('meeting_booked'),
        won:            count('won'),
        lost:           count('lost'),
        bounced:        count('bounced'),
        unsubscribed:   count('unsubscribed'),
        replyRate:      pct(count('replied') + count('interested') + count('meeting_booked') + count('won')),
        wonRate:        pct(count('won')),
      },
    }
  })

  return NextResponse.json(result)
}

const UpdateCampaignSchema = z.object({
  id:             z.string(),
  assignmentMode: z.enum(['manual', 'round_robin', 'campaign_owner']).optional(),
  assignedUserId: z.string().nullable().optional(),
  status:         z.enum(['active', 'paused', 'completed']).optional(),
})

// PATCH /api/campaigns — update campaign settings
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session || !can(session, 'manage_campaigns'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = UpdateCampaignSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { id, ...data } = parsed.data
  const campaign = await db.campaign.update({ where: { id }, data })

  return NextResponse.json(campaign)
}
