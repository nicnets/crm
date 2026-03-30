'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Mail, Plus, CheckCircle, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import StatusBadge, { STATUS_LABELS } from './status-badge'
import ClaimBanner from './claim-banner'
import EmailThread from './email-thread'
import ComposeEmailModal from './compose-email-modal'
import { formatDistanceToNow, format } from 'date-fns'
import { cn } from '@/lib/utils'

const STATUSES = ['new','contacted','replied','interested','meeting_booked','won','lost','unsubscribed','bounced']
const LOST_REASONS = ['No budget','Wrong timing','Competitor','No response','Other']

interface Lead {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  company: string | null
  title: string | null
  phone: string | null
  website: string | null
  linkedinUrl: string | null
  status: string
  tags: string[]
  notes: string | null
  lostReason: string | null
  wonValue: number | null
  nextActionAt: string | null
  lastActivityAt: string | null
  campaignId: string | null
  assignedToId: string | null
  assignedTo: { id: string; name: string; email: string } | null
  campaign: { id: string; name: string } | null
  tasks: Task[]
  activities: Activity[]
}

interface Task {
  id: string
  title: string
  type: string
  dueAt: string
  completedAt: string | null
  user: { name: string } | null
}

interface Activity {
  id: string
  type: string
  direction: string | null
  subject: string | null
  body: string | null
  fromEmail: string | null
  toEmail: string | null
  threadId: string | null
  createdAt: string
  user: { name: string } | null
}

interface Template { id: string; name: string; subject: string; body: string }
interface User { id: string; name: string }

interface Props {
  lead: Lead
  templates: Template[]
  users: User[]
  currentUserId: string
  canEdit: boolean
  canSend: boolean
  lockedByName: string | null
  isAdmin: boolean
}

export default function LeadDetailClient({
  lead: initialLead, templates, users,
  currentUserId, canEdit, canSend, lockedByName, isAdmin,
}: Props) {
  const router = useRouter()
  const [lead, setLead]             = useState(initialLead)
  const [composeOpen, setCompose]   = useState(false)
  const [noteBody, setNoteBody]     = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [newTaskTitle, setNewTask]  = useState('')
  const [newTaskDue, setNewTaskDue] = useState('')
  const [saving, setSaving]         = useState(false)
  const [wonValueInput, setWonValue] = useState(lead.wonValue?.toString() ?? '')
  const [lostReasonInput, setLostReason] = useState(lead.lostReason ?? '')
  const [showWonModal, setShowWonModal]   = useState(false)
  const [showLostModal, setShowLostModal] = useState(false)

  // Acquire soft lock on mount, release on unmount
  useEffect(() => {
    fetch(`/api/leads/${lead.id}/lock`, { method: 'POST' })
    return () => {
      fetch(`/api/leads/${lead.id}/lock`, { method: 'DELETE' })
    }
  }, [lead.id])

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/leads/${lead.id}`)
    if (res.ok) setLead(await res.json())
  }, [lead.id])

  async function updateStatus(newStatus: string) {
    if (newStatus === 'won') { setShowWonModal(true); return }
    if (newStatus === 'lost') { setShowLostModal(true); return }
    await patch({ status: newStatus })
  }

  async function patch(data: Record<string, unknown>) {
    setSaving(true)
    const res = await fetch(`/api/leads/${lead.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setSaving(false)
    if (res.ok) setLead(await res.json())
  }

  async function submitWon() {
    await patch({ status: 'won', wonValue: wonValueInput ? parseFloat(wonValueInput) : null })
    setShowWonModal(false)
  }

  async function submitLost() {
    await patch({ status: 'lost', lostReason: lostReasonInput || null })
    setShowLostModal(false)
  }

  async function addNote() {
    if (!noteBody.trim()) return
    setAddingNote(true)
    const res = await fetch(`/api/leads/${lead.id}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'note_added', body: noteBody }),
    })
    setAddingNote(false)
    if (res.ok) { setNoteBody(''); await refresh() }
  }

  async function addTask() {
    if (!newTaskTitle.trim() || !newTaskDue) return
    const res = await fetch(`/api/leads/${lead.id}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newTaskTitle, dueAt: new Date(newTaskDue).toISOString() }),
    })
    if (res.ok) { setNewTask(''); setNewTaskDue(''); await refresh() }
  }

  async function completeTask(taskId: string) {
    await fetch(`/api/leads/${lead.id}/tasks`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    })
    await refresh()
  }

  async function claim() {
    await fetch(`/api/leads/${lead.id}/claim`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    await refresh()
  }

  const fullName = [lead.firstName, lead.lastName].filter(Boolean).join(' ')
  const latestThreadId = [...lead.activities].reverse().find((a) => a.threadId)?.threadId ?? undefined
  const pendingTasks = lead.tasks.filter((t) => !t.completedAt)

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold truncate">{fullName || lead.email}</h1>
          {fullName && <p className="text-sm text-muted-foreground">{lead.email}</p>}
        </div>
        <StatusBadge status={lead.status} />
        {canSend && (
          <Button size="sm" className="gap-1.5" onClick={() => setCompose(true)}>
            <Mail className="w-3.5 h-3.5" />
            Compose
          </Button>
        )}
      </div>

      {lockedByName && <ClaimBanner lockedByName={lockedByName} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Left: Thread + Notes */}
        <div className="lg:col-span-2 space-y-4">
          {/* Email thread */}
          <div className="border rounded-lg p-4">
            <h2 className="text-sm font-semibold mb-3">Conversation</h2>
            {lead.activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet</p>
            ) : (
              <EmailThread activities={lead.activities} />
            )}
          </div>

          {/* Add note */}
          {canEdit && (
            <div className="border rounded-lg p-4 space-y-2">
              <h2 className="text-sm font-semibold">Add Note</h2>
              <Textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write a note…"
                rows={3}
                className="resize-none"
              />
              <Button size="sm" disabled={addingNote || !noteBody.trim()} onClick={addNote}>
                {addingNote ? 'Saving…' : 'Save Note'}
              </Button>
            </div>
          )}
        </div>

        {/* Right: Contact card + tasks */}
        <div className="space-y-4">
          {/* Contact info */}
          <div className="border rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold">Contact</h2>

            {/* Status selector */}
            {canEdit && (
              <div>
                <label className="text-xs text-muted-foreground">Status</label>
                <select
                  value={lead.status}
                  disabled={saving}
                  onChange={(e) => updateStatus(e.target.value)}
                  className="mt-1 w-full border rounded-md px-2 py-1.5 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s] ?? s}</option>
                  ))}
                </select>
              </div>
            )}

            {lead.wonValue != null && (
              <p className="text-sm"><span className="text-muted-foreground">Deal value: </span>
                <strong>${lead.wonValue.toLocaleString()}</strong></p>
            )}
            {lead.lostReason && (
              <p className="text-sm"><span className="text-muted-foreground">Lost reason: </span>{lead.lostReason}</p>
            )}

            {[
              { label: 'Company', value: lead.company },
              { label: 'Title',   value: lead.title },
              { label: 'Phone',   value: lead.phone },
            ].map(({ label, value }) => value ? (
              <p key={label} className="text-sm">
                <span className="text-muted-foreground">{label}: </span>{value}
              </p>
            ) : null)}

            {lead.website && (
              <a href={lead.website} target="_blank" rel="noopener noreferrer"
                className="text-sm text-primary hover:underline flex items-center gap-1">
                Website <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {lead.linkedinUrl && (
              <a href={lead.linkedinUrl} target="_blank" rel="noopener noreferrer"
                className="text-sm text-primary hover:underline flex items-center gap-1">
                LinkedIn <ExternalLink className="w-3 h-3" />
              </a>
            )}

            <div className="border-t pt-3 space-y-1.5">
              <p className="text-sm">
                <span className="text-muted-foreground">Campaign: </span>
                {lead.campaign?.name ?? <span className="italic text-muted-foreground">None</span>}
              </p>
              <div className="flex items-center justify-between">
                <p className="text-sm">
                  <span className="text-muted-foreground">Assigned: </span>
                  {lead.assignedTo?.name ?? <span className="italic text-muted-foreground">Unassigned</span>}
                </p>
                {canEdit && !lead.assignedToId && (
                  <Button variant="outline" size="sm" className="h-6 text-xs" onClick={claim}>
                    Claim
                  </Button>
                )}
              </div>
              {lead.nextActionAt && (
                <p className="text-sm">
                  <span className="text-muted-foreground">Next action: </span>
                  {format(new Date(lead.nextActionAt), 'MMM d, yyyy')}
                </p>
              )}
            </div>

            {lead.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {lead.tags.map((tag) => (
                  <span key={tag} className="text-xs bg-muted px-1.5 py-0.5 rounded">{tag}</span>
                ))}
              </div>
            )}

            {lead.notes && (
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground font-medium mb-1">Notes</p>
                <p className="text-sm whitespace-pre-wrap">{lead.notes}</p>
              </div>
            )}
          </div>

          {/* Tasks */}
          <div className="border rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold">Tasks ({pendingTasks.length})</h2>

            {pendingTasks.length === 0 && (
              <p className="text-xs text-muted-foreground">No pending tasks</p>
            )}
            {pendingTasks.map((task) => (
              <div key={task.id} className="flex items-start gap-2">
                <button onClick={() => completeTask(task.id)} className="mt-0.5 text-muted-foreground hover:text-green-600 transition-colors">
                  <CheckCircle className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <p className="text-sm">{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(task.dueAt) < new Date()
                      ? <span className="text-red-500">Overdue · </span>
                      : null}
                    Due {format(new Date(task.dueAt), 'MMM d')}
                    {task.user && ` · ${task.user.name}`}
                  </p>
                </div>
              </div>
            ))}

            {/* Add task */}
            {canEdit && (
              <div className="border-t pt-3 space-y-2">
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Task title…"
                  className="w-full border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <input
                  type="datetime-local"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="w-full border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button size="sm" variant="outline" className="w-full gap-1.5"
                  disabled={!newTaskTitle.trim() || !newTaskDue}
                  onClick={addTask}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Task
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Won value modal */}
      {showWonModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-80 space-y-4 shadow-xl">
            <h2 className="font-semibold">Mark as Won</h2>
            <div>
              <label className="text-sm text-muted-foreground">Deal value (USD)</label>
              <input
                type="number" min="0" step="0.01"
                value={wonValueInput}
                onChange={(e) => setWonValue(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowWonModal(false)}>Cancel</Button>
              <Button onClick={submitWon}>Confirm</Button>
            </div>
          </div>
        </div>
      )}

      {/* Lost reason modal */}
      {showLostModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-80 space-y-4 shadow-xl">
            <h2 className="font-semibold">Mark as Lost</h2>
            <div>
              <label className="text-sm text-muted-foreground">Reason</label>
              <select
                value={lostReasonInput}
                onChange={(e) => setLostReason(e.target.value)}
                className="mt-1 w-full border rounded-md px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select reason…</option>
                {LOST_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowLostModal(false)}>Cancel</Button>
              <Button onClick={submitLost}>Confirm</Button>
            </div>
          </div>
        </div>
      )}

      <ComposeEmailModal
        open={composeOpen}
        onClose={() => setCompose(false)}
        onSent={refresh}
        leadId={lead.id}
        leadFirstName={lead.firstName}
        leadCompany={lead.company}
        leadTitle={lead.title}
        threadId={latestThreadId}
        templates={templates}
      />
    </div>
  )
}
