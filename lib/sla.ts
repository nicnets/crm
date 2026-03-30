import { addDays } from 'date-fns'
import { db } from '@/lib/db'

interface SlaRule {
  createTask: boolean
  followUpDays: number
  taskTitle: string
}

const SLA_RULES: Record<string, SlaRule> = {
  replied: {
    createTask: true,
    followUpDays: 1,
    taskTitle: 'Follow up on reply',
  },
  interested: {
    createTask: true,
    followUpDays: 3,
    taskTitle: 'Nurture interested lead',
  },
  meeting_booked: {
    createTask: true,
    followUpDays: 1,
    taskTitle: 'Confirm meeting details',
  },
}

export async function applySlaRules(
  leadId: string,
  newStatus: string,
  assignedToId?: string | null
): Promise<void> {
  const rule = SLA_RULES[newStatus]
  if (!rule?.createTask) return

  const dueAt = addDays(new Date(), rule.followUpDays)

  await db.task.create({
    data: {
      leadId,
      userId: assignedToId ?? undefined,
      title: rule.taskTitle,
      type: 'follow_up',
      dueAt,
    },
  })

  await db.lead.update({
    where: { id: leadId },
    data: { nextActionAt: dueAt },
  })
}
