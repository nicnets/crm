'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

interface Template {
  id: string
  name: string
  subject: string
  body: string
}

interface Props {
  open: boolean
  onClose: () => void
  onSent: () => void
  leadId: string
  leadFirstName?: string | null
  leadCompany?: string | null
  leadTitle?: string | null
  threadId?: string
  templates: Template[]
}

function interpolate(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`)
}

export default function ComposeEmailModal({
  open, onClose, onSent, leadId,
  leadFirstName, leadCompany, leadTitle,
  threadId, templates,
}: Props) {
  const [subject, setSubject] = useState('')
  const [body, setBody]       = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError]     = useState('')

  const vars = {
    first_name: leadFirstName ?? '',
    company:    leadCompany   ?? '',
    title:      leadTitle     ?? '',
  }

  function applyTemplate(t: Template) {
    setSubject(interpolate(t.subject, vars))
    setBody(interpolate(t.body, vars))
  }

  async function handleSend() {
    if (!subject.trim() || !body.trim()) {
      setError('Subject and body are required')
      return
    }
    setSending(true)
    setError('')

    const res = await fetch('/api/emails/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, subject, body, threadId }),
    })

    setSending(false)

    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? 'Failed to send')
      return
    }

    setSubject('')
    setBody('')
    onClose()
    onSent()
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Compose Email</DialogTitle>
        </DialogHeader>

        {templates.length > 0 && (
          <div>
            <Label className="text-xs text-muted-foreground">Template</Label>
            <select
              className="mt-1 w-full border rounded-md px-2 py-1.5 text-sm"
              onChange={(e) => {
                const t = templates.find((t) => t.id === e.target.value)
                if (t) applyTemplate(t)
              }}
              defaultValue=""
            >
              <option value="">Select a template…</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="body">Body</Label>
            <Textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Email body…"
              rows={8}
              className="mt-1 resize-none"
            />
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
          <Button onClick={handleSend} disabled={sending}>
            {sending ? 'Sending…' : 'Send via Instantly'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
