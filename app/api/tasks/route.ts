import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

// GET /api/tasks — all tasks for current user (or all tasks if admin)
// ?filter=overdue|upcoming|all  &page=1
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const filter = searchParams.get('filter') ?? 'upcoming'
  const page   = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const limit  = 50
  const skip   = (page - 1) * limit

  const isAdmin = session.user.role === 'admin'
  const now = new Date()

  const where: Record<string, unknown> = {
    completedAt: null,
    ...(!isAdmin && { userId: session.user.id }),
  }

  if (filter === 'overdue')  where.dueAt = { lt: now }
  if (filter === 'upcoming') where.dueAt = { gte: now }
  // 'all' shows both overdue and upcoming (no dueAt filter)

  const [tasks, total] = await Promise.all([
    db.task.findMany({
      where,
      orderBy: { dueAt: 'asc' },
      skip,
      take: limit,
      include: {
        lead: { select: { id: true, firstName: true, lastName: true, email: true, company: true } },
        user: { select: { id: true, name: true } },
      },
    }),
    db.task.count({ where }),
  ])

  return NextResponse.json({ tasks, total, page, pages: Math.ceil(total / limit) })
}

// PATCH /api/tasks  — complete a task by id
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { id, completedAt } = body as { id: string; completedAt?: string | null }

  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  const task = await db.task.update({
    where: { id },
    data: { completedAt: completedAt === null ? null : (completedAt ? new Date(completedAt) : new Date()) },
  })

  return NextResponse.json(task)
}
