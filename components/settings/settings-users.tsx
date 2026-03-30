'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { format } from 'date-fns'
import { Plus, Trash2, UserCog } from 'lucide-react'

const ALL_PERMS = [
  { key: 'view_all_leads',    label: 'View All Leads'    },
  { key: 'edit_leads',        label: 'Edit Leads'        },
  { key: 'send_emails',       label: 'Send Emails'       },
  { key: 'manage_campaigns',  label: 'Manage Campaigns'  },
  { key: 'manage_users',      label: 'Manage Users'      },
]

interface User {
  id: string
  name: string
  email: string
  role: string
  permissions: string[]
  dailyEmailCap: number
  createdAt: Date | string
  _count: { leads: number }
}

interface SettingsUsersProps {
  users: User[]
}

export default function SettingsUsers({ users: initialUsers }: SettingsUsersProps) {
  const [users, setUsers] = useState<User[]>(initialUsers)
  const [showAdd, setShowAdd] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member', dailyEmailCap: 100 })
  const [editPerms, setEditPerms] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startEdit = (user: User) => {
    setEditId(user.id)
    setEditPerms([...user.permissions])
  }

  const savePerms = async (userId: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, permissions: editPerms }),
      })
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, permissions: editPerms } : u))
        setEditId(null)
      }
    } finally {
      setSaving(false)
    }
  }

  const deleteUser = async (id: string) => {
    if (!confirm('Delete this user? Their leads will remain but become unassigned.')) return
    const res = await fetch(`/api/users?id=${id}`, { method: 'DELETE' })
    if (res.ok) setUsers((prev) => prev.filter((u) => u.id !== id))
  }

  const createUser = async () => {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, permissions: [] }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error?.formErrors?.join(', ') ?? 'Failed to create user'); return }
      setUsers((prev) => [...prev, { ...data, _count: { leads: 0 } }])
      setShowAdd(false)
      setForm({ name: '', email: '', password: '', role: 'member', dailyEmailCap: 100 })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{users.length} user{users.length !== 1 ? 's' : ''}</p>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="w-4 h-4 mr-1.5" /> Add User
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardHeader className="px-5 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold">New User</CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Password</Label>
                <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Daily Email Cap</Label>
                <Input type="number" min={1} max={500} value={form.dailyEmailCap} onChange={(e) => setForm({ ...form, dailyEmailCap: parseInt(e.target.value) || 100 })} />
              </div>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button size="sm" onClick={createUser} disabled={saving}>
                {saving ? 'Creating…' : 'Create User'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {users.map((user) => (
          <Card key={user.id}>
            <CardContent className="px-5 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm">{user.name}</span>
                    <Badge variant={user.role === 'admin' ? 'default' : 'outline'} className="text-xs py-0">
                      {user.role}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {user._count.leads} leads · cap {user.dailyEmailCap}/day · joined {format(new Date(user.createdAt), 'MMM d, yyyy')}
                  </div>

                  {editId === user.id ? (
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {ALL_PERMS.map(({ key, label }) => (
                          <label key={key} className="flex items-center gap-1.5 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editPerms.includes(key)}
                              onChange={(e) =>
                                setEditPerms((prev) =>
                                  e.target.checked ? [...prev, key] : prev.filter((p) => p !== key)
                                )
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => savePerms(user.id)} disabled={saving}>Save</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {user.permissions.map((p) => (
                        <Badge key={p} variant="secondary" className="text-xs py-0">
                          {ALL_PERMS.find((x) => x.key === p)?.label ?? p}
                        </Badge>
                      ))}
                      {user.permissions.length === 0 && user.role !== 'admin' && (
                        <span className="text-xs text-muted-foreground italic">No permissions set</span>
                      )}
                    </div>
                  )}
                </div>

                {user.role !== 'admin' && (
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(user)} title="Edit permissions">
                      <UserCog className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteUser(user.id)} title="Delete user">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
