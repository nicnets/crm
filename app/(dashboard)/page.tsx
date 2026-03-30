import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { startOfDay } from 'date-fns'
import StatsCards from '@/components/dashboard/stats-cards'
import OverdueTasks from '@/components/dashboard/overdue-tasks'
import ActivityFeed from '@/components/dashboard/activity-feed'
import ConversionSnapshot from '@/components/dashboard/conversion-snapshot'

export default async function DashboardPage() {
  const session = await auth()
  const userId = session!.user.id
  const todayStart = startOfDay(new Date())

  const [
    totalLeads,
    repliedToday,
    interested,
    meetingsBooked,
    overdueTasks,
    recentActivity,
    funnelCounts,
  ] = await Promise.all([
    db.lead.count(),
    db.lead.count({
      where: { status: 'replied', updatedAt: { gte: todayStart } },
    }),
    db.lead.count({ where: { status: 'interested' } }),
    db.lead.count({ where: { status: 'meeting_booked' } }),
    db.task.findMany({
      where: {
        completedAt: null,
        dueAt: { lt: new Date() },
        userId,
      },
      include: { lead: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { dueAt: 'asc' },
      take: 5,
    }),
    db.activity.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        lead: { select: { id: true, email: true, firstName: true, lastName: true } },
        user: { select: { name: true } },
      },
    }),
    Promise.all(
      ['contacted', 'replied', 'interested', 'meeting_booked', 'won'].map((s) =>
        db.lead.count({ where: { status: s } }).then((count) => ({ status: s, count }))
      )
    ),
  ])

  const FUNNEL_LABELS: Record<string, string> = {
    contacted: 'Contacted',
    replied: 'Replied',
    interested: 'Interested',
    meeting_booked: 'Meeting Booked',
    won: 'Won',
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Welcome back, {session?.user?.name}
        </p>
      </div>

      <StatsCards
        stats={{ totalLeads, repliedToday, interested, meetingsBooked, overdueTasks: overdueTasks.length }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ActivityFeed activities={recentActivity} />
        </div>
        <div className="space-y-4">
          <OverdueTasks tasks={overdueTasks} />
          <ConversionSnapshot
            stages={funnelCounts.map((s) => ({
              ...s,
              label: FUNNEL_LABELS[s.status],
            }))}
          />
        </div>
      </div>
    </div>
  )
}
