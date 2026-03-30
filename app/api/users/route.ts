import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'
import bcrypt from 'bcryptjs'

const VALID_PERMISSIONS = [
  'view_all_leads',
  'edit_leads',
  'send_emails',
  'manage_campaigns',
  'manage_users',
]

// GET /api/users
export async function GET() {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const users = await db.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      permissions: true,
      dailyEmailCap: true,
      createdAt: true,
      _count: { select: { leads: true } },
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(users)
}

const CreateUserSchema = z.object({
  name:          z.string().min(1),
  email:         z.string().email(),
  password:      z.string().min(8),
  role:          z.enum(['admin', 'member']).default('member'),
  permissions:   z.array(z.string()).default([]),
  dailyEmailCap: z.number().int().min(1).max(500).default(100),
})

// POST /api/users — create user
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = CreateUserSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { name, email, password, role, permissions, dailyEmailCap } = parsed.data

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) return NextResponse.json({ error: 'Email already in use' }, { status: 409 })

  const hashed = await bcrypt.hash(password, 12)
  const user = await db.user.create({
    data: {
      name,
      email,
      password: hashed,
      role,
      permissions: permissions.filter((p) => VALID_PERMISSIONS.includes(p)),
      dailyEmailCap,
    },
    select: { id: true, name: true, email: true, role: true, permissions: true, dailyEmailCap: true, createdAt: true },
  })

  return NextResponse.json(user, { status: 201 })
}

const UpdateUserSchema = z.object({
  id:            z.string(),
  name:          z.string().min(1).optional(),
  role:          z.enum(['admin', 'member']).optional(),
  permissions:   z.array(z.string()).optional(),
  dailyEmailCap: z.number().int().min(1).max(500).optional(),
  password:      z.string().min(8).optional(),
})

// PATCH /api/users — update user
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = UpdateUserSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { id, name, role, permissions, dailyEmailCap, password } = parsed.data
  const data: Record<string, unknown> = {}
  if (name !== undefined)          data.name = name
  if (role !== undefined)          data.role = role
  if (permissions !== undefined)   data.permissions = permissions.filter((p) => VALID_PERMISSIONS.includes(p))
  if (dailyEmailCap !== undefined) data.dailyEmailCap = dailyEmailCap
  if (password !== undefined)      data.password = await bcrypt.hash(password, 12)

  const user = await db.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, role: true, permissions: true, dailyEmailCap: true },
  })

  return NextResponse.json(user)
}

// DELETE /api/users?id=xxx
export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  if (id === session.user.id)
    return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 })

  await db.user.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
