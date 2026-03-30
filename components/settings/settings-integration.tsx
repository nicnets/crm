'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

interface Settings {
  instantlyApiKey: string | null
  webhookSecret: string | null
  syncEnabled: boolean
  emailNotifications: boolean
}

interface SettingsIntegrationProps {
  settings: Settings | null
}

export default function SettingsIntegration({ settings }: SettingsIntegrationProps) {
  const [apiKey, setApiKey] = useState(settings?.instantlyApiKey ?? '')
  const [secret, setSecret] = useState(settings?.webhookSecret ?? '')
  const [syncEnabled, setSyncEnabled] = useState(settings?.syncEnabled ?? true)
  const [emailNotif, setEmailNotif] = useState(settings?.emailNotifications ?? true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = async () => {
    setSaving(true)
    setSaved(false)
    try {
      await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instantlyApiKey: apiKey, webhookSecret: secret, syncEnabled, emailNotifications: emailNotif }),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testOnly: true }) })
      const data = await res.json()
      setTestResult(res.ok ? `✓ Connected — ${data.campaignCount ?? 0} campaigns found` : `✗ ${data.error ?? 'Connection failed'}`)
    } catch {
      setTestResult('✗ Network error')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="px-5 pt-5 pb-3">
          <CardTitle className="text-sm font-semibold">Instantly.io API</CardTitle>
          <CardDescription className="text-xs">Connect your Instantly.io account to sync leads and send emails.</CardDescription>
        </CardHeader>
        <CardContent className="px-5 pb-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="apiKey">API Key</Label>
            <Input
              id="apiKey"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="inst_••••••••"
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">Found in Instantly → Settings → API</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="secret">Webhook Secret</Label>
            <Input
              id="secret"
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="whsec_••••••••"
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Set webhook URL to <code className="bg-muted px-1 rounded text-xs">https://yourcrm.com/api/webhooks/instantly</code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={testConnection} disabled={testing}>
              {testing ? 'Testing…' : 'Test Connection'}
            </Button>
            {testResult && (
              <span className="text-xs text-muted-foreground">{testResult}</span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="px-5 pt-5 pb-3">
          <CardTitle className="text-sm font-semibold">Preferences</CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5 space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={syncEnabled}
              onChange={(e) => setSyncEnabled(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <div>
              <div className="text-sm font-medium">Enable automatic sync</div>
              <div className="text-xs text-muted-foreground">Sync leads and campaigns on schedule</div>
            </div>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={emailNotif}
              onChange={(e) => setEmailNotif(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <div>
              <div className="text-sm font-medium">Email notifications</div>
              <div className="text-xs text-muted-foreground">Send email alerts for replies, meetings, and overdue tasks</div>
            </div>
          </label>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save Changes'}
        </Button>
        {saved && <span className="text-sm text-emerald-600">Settings saved</span>}
      </div>
    </div>
  )
}
