import { NextRequest, NextResponse } from 'next/server'
import { auth, can } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

// GET /api/templates
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const templates = await db.emailTemplate.findMany({
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(templates)
}

const TemplateSchema = z.object({
  name:    z.string().min(1).max(100),
  subject: z.string().min(1).max(200),
  body:    z.string().min(1),
})

// POST /api/templates — create
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || !can(session, 'send_emails'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = TemplateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const template = await db.emailTemplate.create({
    data: { ...parsed.data, createdBy: session.user.id },
  })

  return NextResponse.json(template, { status: 201 })
}

const UpdateTemplateSchema = TemplateSchema.extend({ id: z.string() })

// PATCH /api/templates — update
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session || !can(session, 'send_emails'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = UpdateTemplateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { id, ...data } = parsed.data
  const template = await db.emailTemplate.update({ where: { id }, data })

  return NextResponse.json(template)
}

// DELETE /api/templates?id=xxx
export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  await db.emailTemplate.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
