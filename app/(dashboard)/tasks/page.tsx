'use client'

import { useEffect, useState, useCallback } from 'react'
import { format, isPast } from 'date-fns'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { CheckSquare, Clock, User, Building2, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

type TaskFilter = 'upcoming' | 'overdue' | 'all'

interface Task {
  id: string
  title: string
  type: string
  dueAt: string
  completedAt: string | null
  lead: { id: string; firstName: string | null; lastName: string | null; email: string; company: string | null }
  user: { id: string; name: string } | null
}

const TYPE_LABELS: Record<string, string> = {
  follow_up: 'Follow-up',
  call: 'Call',
  demo: 'Demo',
  other: 'Other',
}

export default function TasksPage() {
  const [filter, setFilter] = useState<TaskFilter>('upcoming')
  const [tasks, setTasks] = useState<Task[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [completing, setCompleting] = useState<string | null>(null)

  const load = useCallback(async (f: TaskFilter, p: number) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/tasks?filter=${f}&page=${p}`)
      const data = await res.json()
      setTasks(data.tasks)
      setTotal(data.total)
      setPage(data.page)
      setPages(data.pages)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(filter, 1) }, [filter, load])

  const complete = async (id: string) => {
    setCompleting(id)
    try {
      await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      setTasks((prev) => prev.filter((t) => t.id !== id))
      setTotal((prev) => Math.max(0, prev - 1))
    } finally {
      setCompleting(null)
    }
  }

  const FILTERS: { key: TaskFilter; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'overdue',  label: 'Overdue'  },
    { key: 'all',      label: 'All'      },
  ]

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-xl font-semibold">Tasks</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Your follow-ups and to-dos across all leads
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 border-b border-border">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => { setFilter(key); setPage(1) }}
            className={cn(
              'px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              filter === key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-muted-foreground pr-1">
          {total} task{total !== 1 ? 's' : ''}
        </span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>
      ) : tasks.length === 0 ? (
        <div className="py-12 text-center">
          <CheckSquare className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            {filter === 'overdue' ? 'No overdue tasks — nice work!' : 'No tasks here'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
          {tasks.map((task) => {
            const overdue = isPast(new Date(task.dueAt)) && !task.completedAt
            const name =
              [task.lead.firstName, task.lead.lastName].filter(Boolean).join(' ') ||
              task.lead.email

            return (
              <li key={task.id} className="flex items-start gap-3 p-3 bg-background hover:bg-muted/30 transition-colors">
                {/* Complete button */}
                <button
                  onClick={() => complete(task.id)}
                  disabled={completing === task.id}
                  className={cn(
                    'mt-0.5 w-4 h-4 rounded border border-border shrink-0 flex items-center justify-center hover:border-primary transition-colors',
                    completing === task.id && 'opacity-50',
                  )}
                  title="Mark complete"
                >
                  {completing === task.id && (
                    <div className="w-2 h-2 rounded-full bg-muted-foreground animate-pulse" />
                  )}
                </button>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{task.title}</span>
                    <Badge variant="outline" className="text-xs py-0">
                      {TYPE_LABELS[task.type] ?? task.type}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                    {/* Lead */}
                    <Link
                      href={`/leads/${task.lead.id}`}
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      <User className="w-3 h-3" />
                      {name}
                      <ChevronRight className="w-3 h-3" />
                    </Link>

                    {task.lead.company && (
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {task.lead.company}
                      </span>
                    )}

                    {/* Due date */}
                    <span className={cn('flex items-center gap-1', overdue && 'text-destructive font-medium')}>
                      <Clock className="w-3 h-3" />
                      {overdue ? 'Overdue · ' : ''}
                      {format(new Date(task.dueAt), 'MMM d, yyyy')}
                    </span>

                    {task.user && (
                      <span>{task.user.name}</span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            onClick={() => load(filter, page - 1)}
            disabled={page <= 1}
            className="px-3 py-1.5 text-sm border border-border rounded-md disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-3 py-1.5 text-sm text-muted-foreground">
            {page} / {pages}
          </span>
          <button
            onClick={() => load(filter, page + 1)}
            disabled={page >= pages}
            className="px-3 py-1.5 text-sm border border-border rounded-md disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
