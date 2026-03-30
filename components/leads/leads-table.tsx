'use client'

import { useState, useEffect, useCallback, useTransition } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import StatusBadge from './status-badge'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

interface Lead {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  company: string | null
  status: string
  lastActivityAt: string | null
  assignedTo: { name: string } | null
  campaign: { name: string } | null
  _count: { tasks: number }
}

interface Props {
  initialSearchParams: Record<string, string | undefined>
  campaigns: { id: string; name: string }[]
  users: { id: string; name: string }[]
  isAdmin: boolean
}

const STATUSES = ['new','contacted','replied','interested','meeting_booked','won','lost','unsubscribed','bounced']

export default function LeadsTable({ initialSearchParams, campaigns, users, isAdmin }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParamsHook = useSearchParams()
  const [, startTransition] = useTransition()

  const [leads, setLeads] = useState<Lead[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const params = {
    page:       searchParamsHook.get('page')       ?? '1',
    status:     searchParamsHook.get('status')     ?? '',
    campaignId: searchParamsHook.get('campaignId') ?? '',
    assignedTo: searchParamsHook.get('assignedTo') ?? '',
    overdue:    searchParamsHook.get('overdue')    ?? '',
    q:          searchParamsHook.get('q')          ?? '',
  }

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => { if (v) qs.set(k, v) })
    const res = await fetch(`/api/leads?${qs}`)
    if (!res.ok) { setLoading(false); return }
    const data = await res.json()
    setLeads(data.leads)
    setTotal(data.total)
    setPages(data.pages)
    setLoading(false)
    setSelected(new Set())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParamsHook.toString()])

  useEffect(() => { fetchLeads() }, [fetchLeads])

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(searchParamsHook.toString())
    if (value) next.set(key, value); else next.delete(key)
    next.delete('page')
    startTransition(() => router.push(`${pathname}?${next}`))
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function exportSelected() {
    const ids = selected.size > 0 ? Array.from(selected) : leads.map((l) => l.id)
    const res = await fetch(`/api/leads/export?ids=${ids.join(',')}`)
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'leads.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const page = parseInt(params.page)

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          defaultValue={params.q}
          placeholder="Search…"
          className="border rounded-md px-3 py-1.5 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-ring"
          onKeyDown={(e) => { if (e.key === 'Enter') setParam('q', (e.target as HTMLInputElement).value) }}
        />
        <select
          value={params.status}
          onChange={(e) => setParam('status', e.target.value)}
          className="border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
        {campaigns.length > 0 && (
          <select
            value={params.campaignId}
            onChange={(e) => setParam('campaignId', e.target.value)}
            className="border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">All Campaigns</option>
            {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {isAdmin && users.length > 0 && (
          <select
            value={params.assignedTo}
            onChange={(e) => setParam('assignedTo', e.target.value)}
            className="border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">All Reps</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        <label className="flex items-center gap-1.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={params.overdue === 'true'}
            onChange={(e) => setParam('overdue', e.target.checked ? 'true' : '')}
          />
          Overdue only
        </label>
        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 && (
            <span className="text-xs text-muted-foreground">{selected.size} selected</span>
          )}
          <Button variant="outline" size="sm" onClick={exportSelected} className="gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Export {selected.size > 0 ? `(${selected.size})` : 'all'}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={selected.size === leads.length && leads.length > 0}
                  onChange={(e) => setSelected(e.target.checked ? new Set(leads.map((l) => l.id)) : new Set())}
                />
              </th>
              <th className="text-left px-3 py-2.5 font-medium">Lead</th>
              <th className="text-left px-3 py-2.5 font-medium">Status</th>
              <th className="text-left px-3 py-2.5 font-medium hidden md:table-cell">Campaign</th>
              <th className="text-left px-3 py-2.5 font-medium hidden lg:table-cell">Assigned</th>
              <th className="text-left px-3 py-2.5 font-medium hidden lg:table-cell">Last Activity</th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Loading…</td></tr>
            ) : leads.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No leads found</td></tr>
            ) : leads.map((lead) => {
              const name = [lead.firstName, lead.lastName].filter(Boolean).join(' ')
              return (
                <tr key={lead.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selected.has(lead.id)}
                      onChange={() => toggleSelect(lead.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <Link href={`/leads/${lead.id}`} className="hover:underline">
                      <p className="font-medium">{name || lead.email}</p>
                      {name && <p className="text-xs text-muted-foreground">{lead.email}</p>}
                      {lead.company && <p className="text-xs text-muted-foreground">{lead.company}</p>}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={lead.status} />
                      {lead._count.tasks > 0 && (
                        <span title="Overdue tasks">
                          <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 hidden md:table-cell text-muted-foreground">
                    {lead.campaign?.name ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 hidden lg:table-cell text-muted-foreground">
                    {lead.assignedTo?.name ?? <span className="italic">Unassigned</span>}
                  </td>
                  <td className="px-3 py-2.5 hidden lg:table-cell text-muted-foreground text-xs">
                    {lead.lastActivityAt
                      ? formatDistanceToNow(new Date(lead.lastActivityAt), { addSuffix: true })
                      : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total.toLocaleString()} leads</span>
        <div className="flex items-center gap-1">
          <Button
            variant="outline" size="icon" className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => setParam('page', String(page - 1))}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <span className="px-2">Page {page} of {pages}</span>
          <Button
            variant="outline" size="icon" className="h-7 w-7"
            disabled={page >= pages}
            onClick={() => setParam('page', String(page + 1))}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
