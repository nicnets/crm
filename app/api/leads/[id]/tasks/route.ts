import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

// POST /api/leads/[id]/tasks — create task
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const schema = z.object({
    title: z.string().min(1),
    type:  z.string().default('follow_up'),
    dueAt: z.string().datetime(),
  })

  const parsed = schema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const task = await db.task.create({
    data: {
      leadId: params.id,
      userId: session.user.id,
      title:  parsed.data.title,
      type:   parsed.data.type,
      dueAt:  new Date(parsed.data.dueAt),
    },
    include: { user: { select: { name: true } } },
  })

  return NextResponse.json(task, { status: 201 })
}

// PATCH /api/leads/[id]/tasks — complete a task
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { taskId } = await req.json()
  if (!taskId) return NextResponse.json({ error: 'taskId required' }, { status: 400 })

  const task = await db.task.update({
    where: { id: taskId, leadId: params.id },
    data: { completedAt: new Date() },
  })

  return NextResponse.json(task)
}
