import { db } from '@/lib/db'

interface AuditParams {
  userId?: string | null
  leadId?: string | null
  action: string
  before?: unknown
  after?: unknown
  ip?: string | null
}

export async function createAuditLog(params: AuditParams): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: params.userId ?? undefined,
      leadId: params.leadId ?? undefined,
      action: params.action,
      before: params.before ?? undefined,
      after: params.after ?? undefined,
      ip: params.ip ?? undefined,
    },
  })
}
