import { db } from '@/lib/db'

/**
 * Auto-assign a lead based on its campaign's assignmentMode.
 * Returns the userId assigned, or null if mode is manual / no users available.
 */
export async function autoAssignLead(
  leadId: string,
  campaignId: string
): Promise<string | null> {
  const campaign = await db.campaign.findUnique({ where: { id: campaignId } })
  if (!campaign) return null

  if (campaign.assignmentMode === 'campaign_owner' && campaign.assignedUserId) {
    await db.lead.update({
      where: { id: leadId },
      data: { assignedToId: campaign.assignedUserId },
    })
    return campaign.assignedUserId
  }

  if (campaign.assignmentMode === 'round_robin') {
    // Get all active users atomically using roundRobinIndex
    const users = await db.user.findMany({
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    })
    if (users.length === 0) return null

    // Increment index atomically
    const settings = await db.settings.update({
      where: { id: 'singleton' },
      data: { roundRobinIndex: { increment: 1 } },
      select: { roundRobinIndex: true },
    })

    const idx = (settings.roundRobinIndex - 1) % users.length
    const assignedId = users[idx].id

    await db.lead.update({
      where: { id: leadId },
      data: { assignedToId: assignedId },
    })
    return assignedId
  }

  return null // manual mode
}
