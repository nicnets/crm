/**
 * Cron endpoint — called every 5 minutes via crontab:
 *   * /5 * * * * curl -s -X POST https://yourcrm.com/api/cron -H "x-cron-secret: ..."
 *
 * Handles:
 * 1. Retry failed webhooks (status=failed, attempts<5)
 * 2. Task overdue notifications (runs hourly check each call)
 */

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { applySlaRules } from '@/lib/sla'
import { createNotification, createTaskOverdueNotification } from '@/lib/notifications'

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-cron-secret')
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [retryResults, overdueCount] = await Promise.all([
    retryFailedWebhooks(),
    notifyOverdueTasks(),
  ])

  return NextResponse.json({ ok: true, retried: retryResults, overdue: overdueCount })
}

// ─── Retry failed webhooks ────────────────────────────────────────────────────

async function retryFailedWebhooks(): Promise<number> {
  const failed = await db.webhookLog.findMany({
    where: { status: 'failed', attempts: { lt: 5 } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  })

  let retried = 0

  for (const log of failed) {
    try {
      const payload = log.payload as Record<string, unknown>
      const eventType = log.eventType

      // Re-process by hitting our own webhook endpoint internally
      await reprocessWebhookPayload(eventType, payload)

      await db.webhookLog.update({
        where: { id: log.id },
        data: { status: 'processed', processedAt: new Date() },
      })
      retried++
    } catch (err) {
      await db.webhookLog.update({
        where: { id: log.id },
        data: {
          error: err instanceof Error ? err.message : String(err),
          attempts: { increment: 1 },
          status: log.attempts + 1 >= 5 ? 'failed' : 'failed',
        },
      })
    }
  }

  return retried
}

async function reprocessWebhookPayload(
  eventType: string,
  payload: Record<string, unknown>
): Promise<void> {
  const leadEmail = (payload.lead_email ?? payload.email) as string | undefined
  if (!leadEmail) throw new Error('No lead email in payload')

  const lead = await db.lead.findUnique({ where: { email: leadEmail } })
  if (!lead) return

  const STATUS_MAP: Record<string, string | null> = {
    reply_received: 'replied',
    lead_interested: 'interested',
    lead_meeting_booked: 'meeting_booked',
    email_bounced: 'bounced',
    lead_unsubscribed: 'unsubscribed',
  }

  const newStatus = STATUS_MAP[eventType]
  if (newStatus) {
    await db.lead.update({
      where: { id: lead.id },
      data: { status: newStatus, lastActivityAt: new Date() },
    })
    await applySlaRules(lead.id, newStatus, lead.assignedToId)
    if (lead.assignedToId) {
      await createNotification(eventType, lead, lead.assignedToId)
    }
  }
}

// ─── Overdue task notifications ───────────────────────────────────────────────

async function notifyOverdueTasks(): Promise<number> {
  const overdue = await db.task.findMany({
    where: {
      completedAt: null,
      dueAt: { lt: new Date() },
      userId: { not: null },
    },
    include: { lead: true },
    take: 100,
  })

  let count = 0
  for (const task of overdue) {
    if (!task.userId) continue

    // Check we haven't already notified for this task recently
    const recent = await db.notification.findFirst({
      where: {
        userId: task.userId,
        taskId: task.id,
        type: 'task_overdue',
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    })
    if (recent) continue

    await createTaskOverdueNotification(task.userId, task.leadId, task.title)
    count++
  }

  return count
}
