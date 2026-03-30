import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import LeadsTable from '@/components/leads/leads-table'

interface PageProps {
  searchParams: {
    page?: string
    status?: string
    campaignId?: string
    assignedTo?: string
    overdue?: string
    q?: string
  }
}

export default async function LeadsPage({ searchParams }: PageProps) {
  const session = await auth()
  const isAdmin = session?.user.role === 'admin'

  const [campaigns, users] = await Promise.all([
    db.campaign.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    isAdmin
      ? db.user.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } })
      : Promise.resolve([]),
  ])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Leads</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage and track your leads</p>
      </div>
      <LeadsTable
        initialSearchParams={searchParams}
        campaigns={campaigns}
        users={users}
        isAdmin={isAdmin}
      />
    </div>
  )
}
