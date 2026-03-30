import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { z } from 'zod'

// GET /api/settings
export async function GET() {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const settings = await db.settings.findUnique({ where: { id: 'singleton' } })
  if (!settings) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Mask API key
  const masked = settings.instantlyApiKey
    ? settings.instantlyApiKey.slice(0, 4) + '••••••••' + settings.instantlyApiKey.slice(-4)
    : null

  return NextResponse.json({ ...settings, instantlyApiKey: masked })
}

const SettingsSchema = z.object({
  instantlyApiKey:    z.string().optional(),
  webhookSecret:      z.string().optional(),
  syncEnabled:        z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
})

// PATCH /api/settings
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session || session.user.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = SettingsSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const data: Record<string, unknown> = {}
  if (parsed.data.instantlyApiKey !== undefined && !parsed.data.instantlyApiKey.includes('••••'))
    data.instantlyApiKey = parsed.data.instantlyApiKey
  if (parsed.data.webhookSecret !== undefined)
    data.webhookSecret = parsed.data.webhookSecret
  if (parsed.data.syncEnabled !== undefined)
    data.syncEnabled = parsed.data.syncEnabled
  if (parsed.data.emailNotifications !== undefined)
    data.emailNotifications = parsed.data.emailNotifications

  const settings = await db.settings.upsert({
    where: { id: 'singleton' },
    create: { id: 'singleton', ...data },
    update: data,
  })

  return NextResponse.json({ success: true, settings })
}
