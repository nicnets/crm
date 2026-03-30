import { db } from '@/lib/db'
import { sendEmailAlert } from '@/lib/mailer'

type LeadRow = {
  id: string
  email: string
  firstName?: string | null
  lastName?: string | null
  assignedToId?: string | null
}

const NOTIFICATION_TEMPLATES: Record<
  string,
  (lead: LeadRow) => { type: string; title: string; body: string } | null
> = {
  reply_received: (lead) => ({
    type: 'reply_received',
    title: 'New reply received',
    body: `${leadName(lead)} replied to your email`,
  }),
  lead_interested: (lead) => ({
    type: 'lead_interested',
    title: 'Lead classified as Interested',
    body: `${leadName(lead)} was classified as Interested`,
  }),
  lead_meeting_booked: (lead) => ({
    type: 'meeting_booked',
    title: 'Meeting booked',
    body: `Meeting booked with ${leadName(lead)}`,
  }),
  lead_assigned: (lead) => ({
    type: 'lead_assigned',
    title: 'Lead assigned to you',
    body: `${leadName(lead)} has been assigned to you`,
  }),
}

function leadName(lead: LeadRow): string {
  const name = [lead.firstName, lead.lastName].filter(Boolean).join(' ')
  return name || lead.email
}

export async function createNotification(
  eventType: string,
  lead: LeadRow,
  userId: string
): Promise<void> {
  const template = NOTIFICATION_TEMPLATES[eventType]
  if (!template) return

  const tpl = template(lead)
  if (!tpl) return

  await db.notification.create({
    data: {
      userId,
      type: tpl.type,
      title: tpl.title,
      body: tpl.body,
      leadId: lead.id,
    },
  })

  // Email alert (if enabled in settings)
  const settings = await db.settings.findUnique({ where: { id: 'singleton' } })
  if (!settings?.emailNotifications) return

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user?.email) return

  await sendEmailAlert({
    to: user.email,
    subject: tpl.title,
    text: `${tpl.body}\n\nView lead: ${process.env.NEXTAUTH_URL}/leads/${lead.id}`,
  }).catch(() => {
    // Non-fatal — don't fail the webhook if email fails
  })
}

export async function createTaskOverdueNotification(
  userId: string,
  leadId: string,
  taskTitle: string
): Promise<void> {
  await db.notification.create({
    data: {
      userId,
      type: 'task_overdue',
      title: 'Task overdue',
      body: `Task overdue: ${taskTitle}`,
      leadId,
    },
  })
}
