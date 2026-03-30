import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { sendEmail } from '@/lib/instantly'
import { startOfDay } from 'date-fns'
import { z } from 'zod'
import { createId } from '@paralleldrive/cuid2'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || !can(session, 'send_emails'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const schema = z.object({
    leadId:     z.string(),
    subject:    z.string().min(1),
    body:       z.string().min(1),
    threadId:   z.string().optional(),   // pass to continue an existing thread
  })

  const parsed = schema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  // Enforce daily send cap
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { dailyEmailCap: true, email: true },
  })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const sentToday = await db.activity.count({
    where: {
      userId: session.user.id,
      type: 'email_sent',
      createdAt: { gte: startOfDay(new Date()) },
    },
  })

  if (sentToday >= user.dailyEmailCap) {
    return NextResponse.json(
      { error: `Daily email limit of ${user.dailyEmailCap} reached` },
      { status: 429 }
    )
  }

  const lead = await db.lead.findUnique({
    where: { id: parsed.data.leadId },
    select: { email: true, campaignId: true },
  })
  if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

  if (!lead.campaignId) {
    return NextResponse.json({ error: 'Lead has no campaign assigned' }, { status: 400 })
  }

  const threadId = parsed.data.threadId ?? createId()
  const idempotencyKey = createId()

  // Send via Instantly
  const result = await sendEmail({
    campaignId:     lead.campaignId,
    toEmail:        lead.email,
    subject:        parsed.data.subject,
    body:           parsed.data.body,
    idempotencyKey,
  })

  // Log activity
  const activity = await db.activity.create({
    data: {
      leadId:    parsed.data.leadId,
      userId:    session.user.id,
      type:      'email_sent',
      direction: 'outbound',
      subject:   parsed.data.subject,
      body:      parsed.data.body,
      fromEmail: user.email,
      toEmail:   lead.email,
      messageId: result.message_id ?? undefined,
      threadId,
    },
  })

  await db.lead.update({
    where: { id: parsed.data.leadId },
    data: { lastActivityAt: new Date(), status: 'contacted' },
  })

  return NextResponse.json({ ok: true, activityId: activity.id, threadId })
}
