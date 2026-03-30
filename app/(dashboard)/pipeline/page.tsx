import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import KanbanBoard from '@/components/pipeline/kanban-board'

export const dynamic = 'force-dynamic'

export default async function PipelinePage() {
  const session = await auth()
  const isAdmin = session?.user.role === 'admin'
  const hasViewAll = isAdmin || session?.user.permissions?.includes('view_all_leads')

  const leads = await db.lead.findMany({
    where: hasViewAll ? {} : { assignedToId: session?.user.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      company: true,
      title: true,
      status: true,
      nextActionAt: true,
      lastActivityAt: true,
      assignedTo: { select: { id: true, name: true } },
    },
    orderBy: { lastActivityAt: 'desc' },
    take: 270, // max 30 × 9 statuses
  })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Pipeline</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Drag leads between columns to update their status
        </p>
      </div>
      <KanbanBoard
        initialLeads={leads.map((l) => ({
          ...l,
          nextActionAt: l.nextActionAt?.toISOString() ?? null,
          lastActivityAt: l.lastActivityAt?.toISOString() ?? null,
        }))}
      />
    </div>
  )
}
