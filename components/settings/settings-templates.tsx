'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Pencil, Trash2, X, Check } from 'lucide-react'

interface Template {
  id: string
  name: string
  subject: string
  body: string
}

interface SettingsTemplatesProps {
  templates: Template[]
}

const BLANK: Omit<Template, 'id'> = { name: '', subject: '', body: '' }

export default function SettingsTemplates({ templates: initialTemplates }: SettingsTemplatesProps) {
  const [templates, setTemplates] = useState<Template[]>(initialTemplates)
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<Omit<Template, 'id'>>(BLANK)
  const [saving, setSaving] = useState(false)

  const startNew = () => {
    setEditing('new')
    setForm(BLANK)
  }

  const startEdit = (t: Template) => {
    setEditing(t.id)
    setForm({ name: t.name, subject: t.subject, body: t.body })
  }

  const cancel = () => { setEditing(null); setForm(BLANK) }

  const save = async () => {
    if (!form.name || !form.subject || !form.body) return
    setSaving(true)
    try {
      if (editing === 'new') {
        const res = await fetch('/api/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
        const data = await res.json()
        if (res.ok) {
          setTemplates((prev) => [...prev, data])
          cancel()
        }
      } else if (editing) {
        const res = await fetch('/api/templates', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editing, ...form }),
        })
        const data = await res.json()
        if (res.ok) {
          setTemplates((prev) => prev.map((t) => t.id === editing ? data : t))
          cancel()
        }
      }
    } finally {
      setSaving(false)
    }
  }

  const del = async (id: string) => {
    if (!confirm('Delete this template?')) return
    const res = await fetch(`/api/templates?id=${id}`, { method: 'DELETE' })
    if (res.ok) setTemplates((prev) => prev.filter((t) => t.id !== id))
  }

  const VARS = ['{{first_name}}', '{{last_name}}', '{{company}}', '{{title}}']

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-xs text-muted-foreground">
          Use variables: {VARS.map((v) => <code key={v} className="bg-muted px-1 rounded mx-0.5">{v}</code>)}
        </p>
        <Button size="sm" onClick={startNew} disabled={editing !== null}>
          <Plus className="w-4 h-4 mr-1.5" /> New Template
        </Button>
      </div>

      {editing === 'new' && (
        <Card>
          <CardHeader className="px-5 pt-4 pb-2">
            <CardTitle className="text-sm">New Template</CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-3">
            <TemplateForm form={form} setForm={setForm} />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving}><Check className="w-3.5 h-3.5 mr-1" />{saving ? 'Saving…' : 'Save'}</Button>
              <Button size="sm" variant="ghost" onClick={cancel}><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {templates.map((t) => (
          <Card key={t.id}>
            <CardContent className="px-5 py-3">
              {editing === t.id ? (
                <div className="space-y-3">
                  <TemplateForm form={form} setForm={setForm} />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={save} disabled={saving}><Check className="w-3.5 h-3.5 mr-1" />{saving ? 'Saving…' : 'Save'}</Button>
                    <Button size="sm" variant="ghost" onClick={cancel}><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm">{t.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 truncate">Subject: {t.subject}</div>
                    <div className="text-xs text-muted-foreground truncate">{t.body.slice(0, 100)}{t.body.length > 100 ? '…' : ''}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(t)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => del(t.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
        {templates.length === 0 && editing !== 'new' && (
          <p className="text-sm text-muted-foreground text-center py-8">No templates yet</p>
        )}
      </div>
    </div>
  )
}

function TemplateForm({
  form,
  setForm,
}: {
  form: Omit<Template, 'id'>
  setForm: React.Dispatch<React.SetStateAction<Omit<Template, 'id'>>>
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>Template Name</Label>
          <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Follow-up #1" />
        </div>
        <div className="space-y-1">
          <Label>Subject</Label>
          <Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Re: {{first_name}}" />
        </div>
      </div>
      <div className="space-y-1">
        <Label>Body</Label>
        <Textarea
          value={form.body}
          onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
          rows={5}
          placeholder="Hi {{first_name}}, just following up…"
          className="text-sm"
        />
      </div>
    </>
  )
}
