import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { can } from '@/lib/auth'
import { db } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ConversionFunnel from '@/components/analytics/conversion-funnel'
import CampaignTable from '@/components/analytics/campaign-table'
import RepLeaderboard from '@/components/analytics/rep-leaderboard'

export const dynamic = 'force-dynamic'

export default async function AnalyticsPage() {
  const session = await auth()
  if (!session) redirect('/login')
  if (!can(session, 'view_all_leads')) redirect('/')

  // Fetch all analytics data in parallel
  const [statusCounts, wonLeads, lostLeads, campaigns, users, repActivities, repLeadCounts] =
    await Promise.all([
      db.lead.groupBy({ by: ['status'], _count: { id: true } }),
      db.lead.findMany({
        where: { status: 'won', wonValue: { not: null } },
        select: { wonValue: true, assignedToId: true },
      }),
      db.lead.groupBy({
        by: ['lostReason'],
        where: { status: 'lost' },
        _count: { id: true },
      }),
      db.campaign.findMany({
        include: { _count: { select: { leads: true } }, leads: { select: { status: true } } },
        orderBy: { name: 'asc' },
      }),
      db.user.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.activity.groupBy({
        by: ['userId', 'type'],
        _count: { id: true },
        where: { type: { in: ['email_sent', 'reply_received'] }, userId: { not: null } },
      }),
      db.lead.groupBy({
        by: ['assignedToId'],
        _count: { id: true },
        where: { assignedToId: { not: null } },
      }),
    ])

  // --- Funnel ---
  const FUNNEL_STAGES = ['contacted', 'replied', 'interested', 'meeting_booked', 'won']
  const countMap = Object.fromEntries(statusCounts.map((r) => [r.status, r._count.id]))
  const funnel = FUNNEL_STAGES.map((s, i) => ({
    status: s,
    label: s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    count: countMap[s] ?? 0,
    dropOff:
      i === 0
        ? 0
        : Math.round(
            (1 - (countMap[s] ?? 0) / Math.max(1, countMap[FUNNEL_STAGES[i - 1]] ?? 0)) * 100,
          ),
  }))

  // --- Won/Lost ---
  const totalWonValue = wonLeads.reduce((sum, l) => sum + (l.wonValue ?? 0), 0)
  const avgDealSize = wonLeads.length ? totalWonValue / wonLeads.length : 0
  const lostByReason = lostLeads.map((r) => ({ reason: r.lostReason ?? 'Unspecified', count: r._count.id }))
  const totalLost = lostLeads.reduce((s, r) => s + r._count.id, 0)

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
      replied: count('replied'),
      interested: count('interested'),
      meetingBooked: count('meeting_booked'),
      won: count('won'),
      replyRate: pct(count('replied') + count('interested') + count('meeting_booked') + count('won')),
      interestedRate: pct(count('interested') + count('meeting_booked') + count('won')),
      wonRate: pct(count('won')),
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
  const repLeadMap = Object.fromEntries(repLeadCounts.map((r) => [r.assignedToId!, r._count.id]))
  const repStats = users
    .map((u) => ({
      id: u.id,
      name: u.name,
      leadsAssigned: repLeadMap[u.id] ?? 0,
      emailsSent: actMap[u.id]?.email_sent ?? 0,
      repliesRcvd: actMap[u.id]?.reply_received ?? 0,
      dealsWon: repWonMap[u.id]?.count ?? 0,
      wonValue: repWonMap[u.id]?.value ?? 0,
    }))
    .sort((a, b) => b.wonValue - a.wonValue)

  const fmt$ = (n: number) =>
    n > 0
      ? `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
      : '$0'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Campaign and rep performance</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-normal">Total Won</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{wonLeads.length}</div>
            <div className="text-sm text-muted-foreground">{fmt$(totalWonValue)} pipeline</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-normal">Avg Deal Size</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{fmt$(avgDealSize)}</div>
            <div className="text-sm text-muted-foreground">per won deal</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-normal">Total Lost</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{totalLost}</div>
            <div className="text-sm text-muted-foreground">
              {wonLeads.length + totalLost > 0
                ? `${Math.round((wonLeads.length / (wonLeads.length + totalLost)) * 100)}% win rate`
                : 'No closed deals'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs text-muted-foreground font-normal">Campaigns</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{campaigns.length}</div>
            <div className="text-sm text-muted-foreground">active campaigns</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Conversion Funnel */}
        <Card>
          <CardHeader className="px-5 pt-5 pb-3">
            <CardTitle className="text-sm font-semibold">Conversion Funnel</CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ConversionFunnel stages={funnel} />
          </CardContent>
        </Card>

        {/* Won/Lost Analysis */}
        <Card>
          <CardHeader className="px-5 pt-5 pb-3">
            <CardTitle className="text-sm font-semibold">Lost Reasons</CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            {lostByReason.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No lost leads yet</p>
            ) : (
              <div className="space-y-2">
                {lostByReason
                  .sort((a, b) => b.count - a.count)
                  .map((r) => (
                    <div key={r.reason} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{r.reason}</span>
                      <span className="font-medium tabular-nums">{r.count}</span>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Campaign Performance */}
      <Card>
        <CardHeader className="px-5 pt-5 pb-3">
          <CardTitle className="text-sm font-semibold">Campaign Performance</CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <CampaignTable campaigns={campaignStats} />
        </CardContent>
      </Card>

      {/* Rep Leaderboard */}
      <Card>
        <CardHeader className="px-5 pt-5 pb-3">
          <CardTitle className="text-sm font-semibold">Rep Performance</CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <RepLeaderboard reps={repStats} />
        </CardContent>
      </Card>
    </div>
  )
}
