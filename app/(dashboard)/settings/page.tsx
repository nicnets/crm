import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import SettingsIntegration from '@/components/settings/settings-integration'
import SettingsUsers from '@/components/settings/settings-users'
import SettingsCampaigns from '@/components/settings/settings-campaigns'
import SettingsTemplates from '@/components/settings/settings-templates'
import SettingsAuditLog from '@/components/settings/settings-audit-log'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const session = await auth()
  if (!session || session.user.role !== 'admin') redirect('/')

  const [settings, users, campaigns, templates, auditLogs] = await Promise.all([
    db.settings.findUnique({ where: { id: 'singleton' } }),
    db.user.findMany({
      select: { id: true, name: true, email: true, role: true, permissions: true, dailyEmailCap: true, createdAt: true, _count: { select: { leads: true } } },
      orderBy: { name: 'asc' },
    }),
    db.campaign.findMany({ orderBy: { name: 'asc' } }),
    db.emailTemplate.findMany({ orderBy: { name: 'asc' } }),
    db.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { name: true, email: true } },
        lead: { select: { email: true, firstName: true, lastName: true } },
      },
    }),
  ])

  const maskedSettings = settings
    ? {
        ...settings,
        instantlyApiKey: settings.instantlyApiKey
          ? settings.instantlyApiKey.slice(0, 4) + '••••••••' + settings.instantlyApiKey.slice(-4)
          : '',
      }
    : null

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage integrations, users, and preferences</p>
      </div>

      <Tabs defaultValue="integration">
        <TabsList className="mb-4">
          <TabsTrigger value="integration">Integration</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="templates">Email Templates</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="integration">
          <SettingsIntegration settings={maskedSettings} />
        </TabsContent>

        <TabsContent value="users">
          <SettingsUsers users={users} />
        </TabsContent>

        <TabsContent value="campaigns">
          <SettingsCampaigns campaigns={campaigns} />
        </TabsContent>

        <TabsContent value="templates">
          <SettingsTemplates templates={templates} />
        </TabsContent>

        <TabsContent value="audit">
          <SettingsAuditLog logs={auditLogs.map((l) => ({
            ...l,
            createdAt: l.createdAt.toISOString(),
            before: l.before as Record<string, unknown> | null,
            after: l.after as Record<string, unknown> | null,
            user: l.user,
            lead: l.lead,
          }))} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
