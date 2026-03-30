import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

// GET /api/analytics
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [
    statusCounts,
    wonLeads,
    lostLeads,
    campaigns,
    users,
    repActivities,
  ] = await Promise.all([
    // Conversion funnel counts
    db.lead.groupBy({
      by: ['status'],
      _count: { id: true },
    }),

    // Won leads for deal value analysis
    db.lead.findMany({
      where: { status: 'won', wonValue: { not: null } },
      select: { wonValue: true, assignedToId: true },
    }),

    // Lost leads for reason breakdown
    db.lead.groupBy({
      by: ['lostReason'],
      where: { status: 'lost' },
      _count: { id: true },
    }),

    // Campaign stats
    db.campaign.findMany({
      include: {
        _count: { select: { leads: true } },
        leads: {
          select: { status: true },
        },
      },
      orderBy: { name: 'asc' },
    }),

    // All users for rep stats
    db.user.findMany({
      where: { role: { not: 'admin' } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),

    // Rep activities (emails sent + replies received)
    db.activity.groupBy({
      by: ['userId', 'type'],
      _count: { id: true },
      where: {
        type: { in: ['email_sent', 'reply_received'] },
        userId: { not: null },
      },
    }),
  ])

  // --- Funnel ---
  const FUNNEL_STAGES = ['contacted', 'replied', 'interested', 'meeting_booked', 'won']
  const countMap = Object.fromEntries(
    statusCounts.map((r) => [r.status, r._count.id]),
  )
  const funnel = FUNNEL_STAGES.map((s, i) => ({
    status: s,
    label: s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    count: countMap[s] ?? 0,
    dropOff:
      i === 0
        ? 0
        : Math.round(
            (1 -
              (countMap[s] ?? 0) /
                Math.max(1, countMap[FUNNEL_STAGES[i - 1]] ?? 0)) *
              100,
          ),
  }))

  // --- Won/Lost ---
  const totalWonValue = wonLeads.reduce((sum, l) => sum + (l.wonValue ?? 0), 0)
  const avgDealSize = wonLeads.length ? totalWonValue / wonLeads.length : 0
  const lostByReason = lostLeads.map((r) => ({
    reason: r.lostReason ?? 'Unspecified',
    count: r._count.id,
  }))

  // --- Campaigns ---
  const campaignStats = campaigns.map((c) => {
    const total = c._count.leads
    const count = (s: string) => c.leads.filter((l) => l.status === s).length
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      total,
      replied:        count('replied'),
      interested:     count('interested'),
      meetingBooked:  count('meeting_booked'),
      won:            count('won'),
      replyRate:      pct(count('replied') + count('interested') + count('meeting_booked') + count('won')),
      interestedRate: pct(count('interested') + count('meeting_booked') + count('won')),
      wonRate:        pct(count('won')),
    }
  })

  // --- Rep Stats ---
  const actMap: Record<string, Record<string, number>> = {}
  for (const row of repActivities) {
    if (!row.userId) continue
    if (!actMap[row.userId]) actMap[row.userId] = {}
    actMap[row.userId][row.type] = row._count.id
  }

  const repWonMap: Record<string, { count: number; value: number }> = {}
  for (const lead of wonLeads) {
    if (!lead.assignedToId) continue
    if (!repWonMap[lead.assignedToId]) repWonMap[lead.assignedToId] = { count: 0, value: 0 }
    repWonMap[lead.assignedToId].count++
    repWonMap[lead.assignedToId].value += lead.wonValue ?? 0
  }

  const repLeadCounts = await db.lead.groupBy({
    by: ['assignedToId'],
    _count: { id: true },
    where: { assignedToId: { not: null } },
  })
  const repLeadMap = Object.fromEntries(
    repLeadCounts.map((r) => [r.assignedToId!, r._count.id]),
  )

  const repStats = users.map((u) => ({
    id: u.id,
    name: u.name,
    leadsAssigned: repLeadMap[u.id] ?? 0,
    emailsSent:    actMap[u.id]?.email_sent ?? 0,
    repliesRcvd:   actMap[u.id]?.reply_received ?? 0,
    dealsWon:      repWonMap[u.id]?.count ?? 0,
    wonValue:      repWonMap[u.id]?.value ?? 0,
  })).sort((a, b) => b.wonValue - a.wonValue)

  return NextResponse.json({
    funnel,
    won: { total: wonLeads.length, totalValue: totalWonValue, avgDealSize },
    lost: { total: lostLeads.reduce((s, r) => s + r._count.id, 0), byReason: lostByReason },
    campaigns: campaignStats,
    reps: repStats,
  })
}
