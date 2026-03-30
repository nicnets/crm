'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { RefreshCw, TrendingUp, Users } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface CampaignStats {
  id: string
  instantlyCampaignId: string
  name: string
  status: string
  assignmentMode: string
  stats: {
    total: number
    replied: number
    interested: number
    meetingBooked: number
    won: number
    bounced: number
    unsubscribed: number
    replyRate: number
    wonRate: number
  }
}

function StatPill({ label, value, highlight }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div className={cn('text-center', highlight && 'text-emerald-600 dark:text-emerald-400')}>
      <div className="text-base font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignStats[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/campaigns')
      setCampaigns(await res.json())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const sync = async () => {
    setSyncing(true)
    setSyncResult(null)
    try {
      const res = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      const data = await res.json()
      if (res.ok) {
        setSyncResult(`Sync complete — ${data.newLeads} new leads, ${data.updatedLeads} updated across ${data.campaigns} campaigns`)
        load()
      } else {
        setSyncResult(`Error: ${data.error}`)
      }
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Campaigns</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Instantly.io campaign performance</p>
        </div>
        <Button onClick={sync} disabled={syncing} size="sm">
          <RefreshCw className={cn('w-4 h-4 mr-1.5', syncing && 'animate-spin')} />
          {syncing ? 'Syncing…' : 'Sync Now'}
        </Button>
      </div>

      {syncResult && (
        <div className="text-sm text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
          {syncResult}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>
      ) : campaigns.length === 0 ? (
        <div className="py-16 text-center">
          <TrendingUp className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium">No campaigns yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Click &ldquo;Sync Now&rdquo; to import campaigns from Instantly.io.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {campaigns.map((c) => (
            <Card key={c.id}>
              <CardContent className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{c.name}</span>
                      <Badge
                        variant={c.status === 'active' ? 'default' : 'secondary'}
                        className="text-xs py-0"
                      >
                        {c.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground capitalize">
                        {c.assignmentMode.replace('_', ' ')} assignment
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">{c.instantlyCampaignId}</p>
                  </div>

                  <Link href={`/leads?campaignId=${c.id}`} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 shrink-0">
                    <Users className="w-3.5 h-3.5" />
                    View leads
                  </Link>
                </div>

                <div className="flex items-center gap-6 mt-3 pt-3 border-t border-border">
                  <StatPill label="Total" value={c.stats.total} />
                  <StatPill label="Replied" value={c.stats.replied} />
                  <StatPill label="Interested" value={c.stats.interested} />
                  <StatPill label="Meetings" value={c.stats.meetingBooked} />
                  <StatPill label="Won" value={c.stats.won} highlight />
                  <div className="ml-auto flex items-center gap-4">
                    <StatPill label="Reply Rate" value={`${c.stats.replyRate}%`} highlight={c.stats.replyRate >= 10} />
                    <StatPill label="Won Rate" value={`${c.stats.wonRate}%`} highlight={c.stats.wonRate >= 5} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
