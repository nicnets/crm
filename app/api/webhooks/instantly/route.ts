import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { db } from '@/lib/db'
import { applySlaRules } from '@/lib/sla'
import { createNotification } from '@/lib/notifications'

// ─── Signature verification ───────────────────────────────────────────────────

function verifySignature(payload: string, signature: string, secret: string): boolean {
  try {
    const expected = createHmac('sha256', secret).update(payload).digest('hex')
    const expectedBuf = Buffer.from(`sha256=${expected}`)
    const receivedBuf = Buffer.from(signature)
    if (expectedBuf.length !== receivedBuf.length) return false
    return timingSafeEqual(expectedBuf, receivedBuf)
  } catch {
    return false
  }
}

// ─── Event → lead status mapping ─────────────────────────────────────────────

const EVENT_STATUS: Record<string, string | null> = {
  reply_received: 'replied',
  lead_interested: 'interested',
  lead_meeting_booked: 'meeting_booked',
  email_sent: null,
  email_opened: null,
  email_bounced: 'bounced',
  lead_unsubscribed: 'unsubscribed',
  auto_reply_received: null,
}

const EVENT_ACTIVITY_TYPE: Record<string, string> = {
  reply_received: 'reply_received',
  lead_interested: 'status_changed',
  lead_meeting_booked: 'meeting_booked',
  email_sent: 'email_sent',
  email_opened: 'email_opened',
  email_bounced: 'bounced',
  lead_unsubscribed: 'unsubscribed',
  auto_reply_received: 'auto_reply',
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  let payload: Record<string, unknown>

  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // 1. Verify webhook signature
  const settings = await db.settings.findUnique({ where: { id: 'singleton' } })
  const secret = settings?.webhookSecret

  if (secret) {
    const sig = req.headers.get('x-webhook-secret') ?? req.headers.get('x-hub-signature-256') ?? ''
    if (!verifySignature(rawBody, sig, secret)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
  }

  const eventType = (payload.event_type ?? payload.type) as string
  const instantlyId = (payload.event_id ?? payload.id) as string | undefined

  // 2. Log to WebhookLog
  const log = await db.webhookLog.create({
    data: {
      eventType,
      payload: payload as any,
      status: 'pending',
    },
  })

  // 3. Check idempotency
  if (instantlyId) {
    const existing = await db.activity.findUnique({
      where: { instantlyId },
    })
    if (existing) {
      await db.webhookLog.update({
        where: { id: log.id },
        data: { status: 'duplicate', processedAt: new Date() },
      })
      return NextResponse.json({ ok: true, status: 'duplicate' })
    }
  }

  // 4. Process event
  try {
    await processEvent(eventType, payload, log.id)
    await db.webhookLog.update({
      where: { id: log.id },
      data: { status: 'processed', processedAt: new Date() },
    })
  } catch (err) {
    await db.webhookLog.update({
      where: { id: log.id },
      data: {
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
        attempts: { increment: 1 },
      },
    })
    // Always return 200 so Instantly doesn't retry endlessly
  }

  return NextResponse.json({ ok: true })
}

// ─── Event processing ─────────────────────────────────────────────────────────

async function processEvent(
  eventType: string,
  payload: Record<string, unknown>,
  logId: string
) {
  const leadEmail = (payload.lead_email ?? payload.email) as string | undefined
  if (!leadEmail) throw new Error('No lead email in payload')

  // Find or create lead
  let lead = await db.lead.findUnique({ where: { email: leadEmail } })
  if (!lead) {
    lead = await db.lead.create({
      data: {
        email: leadEmail,
        firstName: (payload.first_name as string) ?? undefined,
        lastName: (payload.last_name as string) ?? undefined,
        company: (payload.company_name as string) ?? undefined,
        instantlyLeadId: (payload.lead_id as string) ?? undefined,
        status: 'new',
      },
    })
  }

  // Determine new status
  const newStatus = EVENT_STATUS[eventType]
  const activityType = EVENT_ACTIVITY_TYPE[eventType] ?? eventType

  // Email thread reconstruction
  const inReplyTo = payload.in_reply_to as string | undefined
  const messageId = payload.message_id as string | undefined
  let threadId = payload.thread_id as string | undefined

  if (!threadId && inReplyTo) {
    const original = await db.activity.findFirst({
      where: { messageId: inReplyTo },
      select: { threadId: true },
    })
    threadId = original?.threadId ?? undefined
  }

  // If still no threadId for an outbound email, create a new thread
  if (!threadId && eventType === 'email_sent') {
    const { createId } = await import('@paralleldrive/cuid2')
    threadId = createId()
  }

  // Create activity
  const instantlyId = (payload.event_id ?? payload.id) as string | undefined
  await db.activity.create({
    data: {
      leadId: lead.id,
      type: activityType,
      direction: eventType === 'reply_received' || eventType === 'auto_reply_received'
        ? 'inbound'
        : eventType === 'email_sent'
        ? 'outbound'
        : undefined,
      subject: (payload.subject as string) ?? undefined,
      body: (payload.body ?? payload.email_body) as string | undefined,
      fromEmail: (payload.from_email as string) ?? undefined,
      toEmail: leadEmail,
      messageId: messageId ?? undefined,
      threadId: threadId ?? undefined,
      replyToId: inReplyTo ?? undefined,
      instantlyId: instantlyId ?? undefined,
      metadata: payload as any,
    },
  })

  // Update lead status and lastActivityAt
  const updateData: Record<string, unknown> = {
    lastActivityAt: new Date(),
  }
  if (newStatus) {
    updateData.status = newStatus
  }

  await db.lead.update({
    where: { id: lead.id },
    data: updateData,
  })

  // Apply SLA rules on status change
  if (newStatus) {
    await applySlaRules(lead.id, newStatus, lead.assignedToId)
  }

  // Send in-app notification
  if (lead.assignedToId) {
    await createNotification(eventType, lead, lead.assignedToId)
  }
}
