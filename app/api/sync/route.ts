import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { listCampaigns, listLeads, InstantlyError } from '@/lib/instantly'
import { autoAssignLead } from '@/lib/assignment'

/**
 * POST /api/sync
 * Syncs campaigns and leads from Instantly.io into the CRM database.
 *
 * Body: { testOnly?: boolean }  — testOnly just counts campaigns without syncing leads
 *
 * Flow:
 * 1. Fetch all campaigns from Instantly → upsert Campaign rows
 * 2. For each campaign, paginate through all leads (100/page)
 * 3. Upsert leads by email (don't overwrite manually-set statuses)
 * 4. Auto-assign new leads per campaign's assignmentMode
 * 5. Record sync timestamp in Settings
 */
export async function POST(req: NextRequest) {
  // Allow internal cron (x-cron-secret) or authenticated admin
  const cronSecret = req.headers.get('x-cron-secret')
  const validCron = cronSecret && cronSecret === process.env.CRON_SECRET

  if (!validCron) {
    const session = await auth()
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  const body = await req.json().catch(() => ({}))
  const testOnly = body?.testOnly === true

  try {
    // ── Step 1: Fetch + upsert campaigns ──────────────────────────────────────
    const remoteCampaigns = await listCampaigns()

    if (testOnly) {
      return NextResponse.json({ ok: true, campaignCount: remoteCampaigns.length })
    }

    for (const rc of remoteCampaigns) {
      await db.campaign.upsert({
        where: { instantlyCampaignId: rc.id },
        create: {
          instantlyCampaignId: rc.id,
          name: rc.name,
          status: normalizeCampaignStatus(rc.status),
        },
        update: {
          name: rc.name,
          status: normalizeCampaignStatus(rc.status),
        },
      })
    }

    // Reload from DB to get our internal IDs
    const dbCampaigns = await db.campaign.findMany()
    const idMap = Object.fromEntries(dbCampaigns.map((c) => [c.instantlyCampaignId, c]))

    // ── Step 2-4: Fetch + upsert leads per campaign ──────────────────────────
    let totalImported = 0
    let totalNew = 0

    for (const rc of remoteCampaigns) {
      const dbCampaign = idMap[rc.id]
      if (!dbCampaign) continue

      let startingAfter: string | undefined
      let page = 0
      const MAX_PAGES = 50 // safety cap: 50 × 100 = 5000 leads per campaign

      while (page < MAX_PAGES) {
        const { items: remoteleads, next_starting_after: next } = await listLeads({
          campaignId: rc.id,
          limit: 100,
          startingAfter,
        })

        for (const rl of remoteleads) {
          // Check if lead already exists (by email)
          const existing = await db.lead.findUnique({ where: { email: rl.email } })

          if (existing) {
            // Update non-status fields only (don't overwrite manual status changes)
            await db.lead.update({
              where: { email: rl.email },
              data: {
                firstName:       rl.first_name ?? existing.firstName,
                lastName:        rl.last_name  ?? existing.lastName,
                company:         rl.company_name ?? existing.company,
                title:           rl.title      ?? existing.title,
                phone:           rl.phone      ?? existing.phone,
                website:         rl.website    ?? existing.website,
                linkedinUrl:     rl.linkedin_url ?? existing.linkedinUrl,
                instantlyLeadId: rl.id,
                campaignId:      dbCampaign.id,
              },
            })
          } else {
            // New lead — create and auto-assign
            const newLead = await db.lead.create({
              data: {
                email:           rl.email,
                firstName:       rl.first_name,
                lastName:        rl.last_name,
                company:         rl.company_name,
                title:           rl.title,
                phone:           rl.phone,
                website:         rl.website,
                linkedinUrl:     rl.linkedin_url,
                instantlyLeadId: rl.id,
                campaignId:      dbCampaign.id,
                status:          'new',
              },
            })

            await autoAssignLead(newLead.id, dbCampaign.id)
            totalNew++
          }

          totalImported++
        }

        if (!next) break
        startingAfter = next
        page++
      }
    }

    // ── Step 5: Record sync timestamp ────────────────────────────────────────
    await db.settings.upsert({
      where: { id: 'singleton' },
      create: { id: 'singleton' },
      update: {},
    })

    return NextResponse.json({
      ok: true,
      campaigns: remoteCampaigns.length,
      totalImported,
      newLeads: totalNew,
      updatedLeads: totalImported - totalNew,
    })
  } catch (err) {
    if (err instanceof InstantlyError) {
      return NextResponse.json(
        { error: err.message, status: err.status },
        { status: err.status === 401 ? 401 : 502 }
      )
    }
    console.error('[sync]', err)
    return NextResponse.json({ error: 'Sync failed' }, { status: 500 })
  }
}

function normalizeCampaignStatus(s: string): string {
  if (s === 'active' || s === 'paused' || s === 'completed') return s
  return 'active'
}
