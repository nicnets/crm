import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

// POST /api/leads/[id]/activities — add a manual note
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const schema = z.object({
    type: z.string().default('note_added'),
    body: z.string().min(1),
  })

  const parsed = schema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const activity = await db.activity.create({
    data: {
      leadId: params.id,
      userId: session.user.id,
      type: parsed.data.type,
      body: parsed.data.body,
    },
    include: { user: { select: { name: true } } },
  })

  await db.lead.update({
    where: { id: params.id },
    data: { lastActivityAt: new Date() },
  })

  return NextResponse.json(activity, { status: 201 })
}
