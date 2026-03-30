'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

interface AuditEntry {
  id: string
  action: string
  createdAt: string
  ip: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  user: { name: string; email: string } | null
  lead: { email: string; firstName: string | null; lastName: string | null } | null
}

interface SettingsAuditLogProps {
  logs: AuditEntry[]
}

const ACTION_COLORS: Record<string, string> = {
  status_changed:       'text-blue-600 dark:text-blue-400',
  assigned:             'text-purple-600 dark:text-purple-400',
  email_sent:           'text-emerald-600 dark:text-emerald-400',
  lead_claimed:         'text-yellow-600 dark:text-yellow-400',
  permission_changed:   'text-orange-600 dark:text-orange-400',
}

export default function SettingsAuditLog({ logs }: SettingsAuditLogProps) {
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const filtered = search
    ? logs.filter((l) =>
        l.action.includes(search.toLowerCase()) ||
        l.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.lead?.email?.toLowerCase().includes(search.toLowerCase())
      )
    : logs

  return (
    <div className="space-y-3">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by action, user, or lead…"
        className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
      />

      <div className="text-xs text-muted-foreground">
        Showing {filtered.length} of {logs.length} entries (last 100)
      </div>

      <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">No audit entries</div>
        ) : (
          filtered.map((log) => {
            const leadName =
              [log.lead?.firstName, log.lead?.lastName].filter(Boolean).join(' ') ||
              log.lead?.email

            return (
              <div key={log.id} className="px-4 py-2.5 hover:bg-muted/30 transition-colors">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn('font-medium', ACTION_COLORS[log.action] ?? 'text-foreground')}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    {log.user && (
                      <span className="text-muted-foreground">by {log.user.name}</span>
                    )}
                    {leadName && (
                      <span className="text-muted-foreground">→ {leadName}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-muted-foreground">
                    {log.ip && <span>{log.ip}</span>}
                    <span>{format(new Date(log.createdAt), 'MMM d, HH:mm')}</span>
                    {(log.before || log.after) && (
                      <button
                        onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                        className="text-primary hover:underline"
                      >
                        {expanded === log.id ? 'hide' : 'details'}
                      </button>
                    )}
                  </div>
                </div>

                {expanded === log.id && (log.before || log.after) && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {log.before && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Before</div>
                        <pre className="text-xs bg-muted rounded p-2 overflow-x-auto">
                          {JSON.stringify(log.before, null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.after && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">After</div>
                        <pre className="text-xs bg-muted rounded p-2 overflow-x-auto">
                          {JSON.stringify(log.after, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
