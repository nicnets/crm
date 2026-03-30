'use client'

import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const ASSIGNMENT_MODES = [
  { value: 'manual',         label: 'Manual' },
  { value: 'round_robin',    label: 'Round Robin' },
  { value: 'campaign_owner', label: 'Campaign Owner' },
]

interface Campaign {
  id: string
  name: string
  status: string
  assignmentMode: string
}

interface SettingsCampaignsProps {
  campaigns: Campaign[]
}

export default function SettingsCampaigns({ campaigns: initialCampaigns }: SettingsCampaignsProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns)
  const [saving, setSaving] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const update = async (id: string, assignmentMode: string) => {
    setSaving(id)
    try {
      const res = await fetch('/api/campaigns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, assignmentMode }),
      })
      if (res.ok) {
        setCampaigns((prev) => prev.map((c) => c.id === id ? { ...c, assignmentMode } : c))
        setSaved(id)
        setTimeout(() => setSaved(null), 2000)
      }
    } finally {
      setSaving(null)
    }
  }

  if (campaigns.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-sm text-muted-foreground">No campaigns yet. Run a sync to import campaigns from Instantly.io.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {campaigns.map((c) => (
        <Card key={c.id}>
          <CardContent className="px-5 py-3 flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm truncate">{c.name}</span>
                <Badge variant={c.status === 'active' ? 'default' : 'secondary'} className="text-xs py-0">
                  {c.status}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={c.assignmentMode}
                onChange={(e) => update(c.id, e.target.value)}
                disabled={saving === c.id}
                className="text-xs border border-border rounded px-2 py-1 bg-background"
              >
                {ASSIGNMENT_MODES.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {saved === c.id && <span className="text-xs text-emerald-600">Saved</span>}
              {saving === c.id && <span className="text-xs text-muted-foreground">Saving…</span>}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
