import { notFound } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import LeadDetailClient from '@/components/leads/lead-detail-client'

export default async function LeadDetailPage({ params }: { params: { id: string } }) {
  const session = await auth()

  const [lead, templates, users] = await Promise.all([
    db.lead.findUnique({
      where: { id: params.id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        campaign:   { select: { id: true, name: true } },
        tasks: {
          orderBy: { dueAt: 'asc' },
          include: { user: { select: { name: true } } },
        },
        activities: {
          orderBy: { createdAt: 'asc' },
          include: { user: { select: { name: true } } },
        },
      },
    }),
    db.emailTemplate.findMany({ orderBy: { name: 'asc' } }),
    db.user.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ])

  if (!lead) notFound()

  const isAdmin = session?.user.role === 'admin'
  const canEdit = isAdmin || session?.user.permissions.includes('edit_leads') || false
  const canSend = isAdmin || session?.user.permissions.includes('send_emails') || false

  // Determine if locked by someone else
  const LOCK_TTL_MS = 5 * 60 * 1000
  const lockActive =
    lead.lockedBy &&
    lead.lockedBy !== session?.user.id &&
    lead.lockedAt &&
    Date.now() - new Date(lead.lockedAt).getTime() < LOCK_TTL_MS

  let lockedByName: string | null = null
  if (lockActive) {
    const locker = await db.user.findUnique({
      where: { id: lead.lockedBy! },
      select: { name: true },
    })
    lockedByName = locker?.name ?? 'Someone'
  }

  return (
    <LeadDetailClient
      lead={JSON.parse(JSON.stringify(lead))}
      templates={templates}
      users={users}
      currentUserId={session?.user.id ?? ''}
      canEdit={canEdit}
      canSend={canSend}
      lockedByName={lockedByName}
      isAdmin={isAdmin}
    />
  )
}
